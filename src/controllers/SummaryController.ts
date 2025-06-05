import { App, Notice, TFile } from 'obsidian';
import pLimit from 'p-limit';
import { RetrospectivePluginSettings } from '../settings';
import { getNotesInFolder, appendToFile } from '../utils/fileUtils';
import { fetchSummary } from '../services/api';
import { RetrospectiveFileExistsModal } from '../ui/modals';

export default class SummaryController {
	private requestInProgress = false;
	private controller: AbortController | null = null;

	constructor(
		private app: App,
		private settings: RetrospectivePluginSettings
	) {}

	async startRequest(folderPath: string, summarizeFileName = 'Retrospective Insights.md') {
		if (this.controller) {
			this.controller.abort();
		}

		this.requestInProgress = true;
		this.controller = new AbortController();

		const notesInFolder = getNotesInFolder(this.app, folderPath);
		const limit = pLimit(5);
		const contentByNote = await Promise.all(
			notesInFolder.map(note => limit(async () => ({ file: note, content: await this.app.vault.read(note) })))
		);

		if (contentByNote.length === 0) {
			this.endRequest();
			return;
		}

		const summarizeFilePath = `${folderPath}/${summarizeFileName}`;
		const existingFile = this.app.vault.getAbstractFileByPath(summarizeFilePath);

		if (existingFile) {
			new RetrospectiveFileExistsModal(this.app, async action => {
				if (action === 'append') {
					await appendToFile(
						this.app,
						summarizeFilePath,
						'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
					);
					await this.app.workspace
						.getLeaf(true)
						.openFile(existingFile as TFile, { state: { mode: 'preview' } });
					await this.generateSummary(summarizeFilePath, contentByNote);
				} else if (action === 'overwrite') {
					await this.app.vault.modify(
						existingFile as TFile,
						'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
					);
					await this.app.workspace
						.getLeaf(true)
						.openFile(existingFile as TFile, { state: { mode: 'preview' } });
					await this.generateSummary(summarizeFilePath, contentByNote);
				} else {
					this.endRequest();
				}
			}).open();
		} else {
			const summaryFile = await this.app.vault.create(
				summarizeFilePath,
				'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
			);
			await this.app.workspace.getLeaf(true).openFile(summaryFile, { state: { mode: 'preview' } });
			await this.generateSummary(summarizeFilePath, contentByNote);
		}
	}

	abortRequest() {
		if (this.controller) {
			this.controller.abort();
			this.controller = null;
			this.requestInProgress = false;
			new Notice('Summary generation aborted.');
			this.endRequest();
		}
	}

	private async generateSummary(summarizeFilePath: string, contentByNote: { file: TFile; content: string }[]) {
		try {
			const response = await fetchSummary({
				baseApiUrl: this.settings.baseApiUrl,
				apiKey: this.settings.apiKey,
				model: this.settings.selectedModel,
				contentByNote,
				stream: true,
				signal: this.controller?.signal,
			});
			if (response.body) {
				const reader = response.body.getReader();
				const decoder = new TextDecoder('utf-8');
				let partialContent = '';

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					const chunk = decoder.decode(value, { stream: true });
					const lines = chunk.split('\n');
					for (const line of lines) {
						if (line.trim() === 'data: [DONE]') continue;
						if (line.trim().startsWith('data: ')) {
							try {
								const json = JSON.parse(line.replace('data: ', ''));
								if (json.choices && json.choices[0].delta && json.choices[0].delta.content) {
									partialContent += json.choices[0].delta.content;
								}
							} catch (e) {
								console.warn('Failed to parse JSON:', e);
							}
						}
					}
					await this.app.vault.modify(
						(await this.app.vault.getAbstractFileByPath(summarizeFilePath)) as TFile,
						`${partialContent}\n\n---\n*This summary was AI-assisted.*`
					);
				}
			} else {
				new Notice('Error: Unable to read response stream.');
			}
		} catch (error) {
			if ((error as any).name === 'AbortError') {
				new Notice('Summary generation aborted.');
			} else {
				console.error(error);
				new Notice('Cannot summarize content. Please try again later.');
			}
		} finally {
			this.endRequest();
		}
	}

	private endRequest() {
		this.requestInProgress = false;
		this.controller = null;
	}

	get inProgress() {
		return this.requestInProgress;
	}
}
