import { App, Plugin, PluginSettingTab, Setting, TFile, Notice, Modal, ButtonComponent } from 'obsidian';
import pLimit from 'p-limit';

interface RetrospectivePluginSettings {
	baseApiUrl: string;
	apiKey: string;
	selectedModel: string;
}

const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	baseApiUrl: 'http://127.0.0.1:1234',
	apiKey: '',
	selectedModel: '',
};

const retrospectiveAnalysisPrompt = `
	Please analyze the following work logs and generate a summary of key achievements and comments.
	Write the summary in **markdown format**, using a reflective and personal tone, as if I am writing it myself for a Scrum retrospective.

	### Output Requirements:
	- **Key Achievements**: Include tasks that were fully completed during the sprint. Each task must reference its source note by including a link in markdown format, like this: \`[note_file_path](note_file_path)\`. Every key achievement must be linked to the specific note where it was logged.
	- **Comments**: If applicable, reflect on any issues, blockers, or relevant thoughts that were logged during the sprint. Comments should also include links to the original notes in markdown format.

	### Example Summary (in Markdown):
	---
	**Key Achievements:**
	- Completed integration of user authentication flow [2024-10-14.md](2024-10-14.md).
	- Refactored the data fetching mechanism for better performance [2024-10-24.md](2024-10-24.md).

	**Comments:**
	- Realized that using hooks improved component performance, which will be helpful in future components [2024-10-14.md](2024-10-14.md).
	- Encountered blockers with API rate limits, which delayed data syncing by a day [2024-10-14.md](2024-10-14.md).
	---

	### Input Structure:
	The logs to analyze are in **markdown format**. Each note contains one or multiple sections, and these sections are used to categorize the work. Notes may have the following sections:

	- **To Do / Doing**: These sections list ongoing tasks and planned activities. You do not need to summarize tasks that were still in progress.
	- **Done**: This section contains tasks that were completed during the sprint. Focus on extracting these tasks for **Key Achievements**.
	- **Comments**: This section may include reflections, observations, or additional details. Use these for **Comments** in the summary.
	- **Blockers**: This section lists obstacles or blockers encountered. Use this information in the **Comments** to reflect on issues faced during the sprint.

	If a section is not present, omit it. If a note contains other sections, analyze their relevance and include any valuable information.

	Please ensure that both the input and output are in **markdown format**, and use links in the format \`[note_file_path](note_file_path)\`.

	### Logs to Analyze:
`;

export default class RetrospectivePlugin extends Plugin {
	settings: RetrospectivePluginSettings;
	requestInProgress = false;
	controller: AbortController | null = null;
	button: HTMLElement | null = null;
	availableModels: string[] = [];

	async onload() {
		await this.loadSettings();
		await this.fetchAvailableModels();
		this.createRibbonButton();
		this.addSettingTab(new RetrospectiveSettingTab(this.app, this));
	}

	private async fetchAvailableModels() {
		try {
			const response = await fetch(`${this.settings.baseApiUrl}/v1/models`);
			if (!response.ok) {
				throw new Error('Failed to fetch available models');
			}
			const data = await response.json();
			this.availableModels = data.data.map((model: { id: string }) => model.id);
			if (this.availableModels.length > 0 && !this.settings.selectedModel) {
				this.settings.selectedModel = this.availableModels[0];
				await this.saveSettings();
			}
		} catch (error) {
			console.error('Error fetching models:', error);
			new Notice('Unable to load available models. Please check your API settings.');
		}
	}

	private createRibbonButton() {
		this.button = this.addRibbonIcon('book', 'Generate Sprint Retrospective Summary', async () => {
			if (this.requestInProgress) {
				this.abortRequest();
				return;
			}

			this.startRequest();
		});
	}

	private async startRequest() {
		if (!this.button) return;
		if (this.controller) {
			this.controller.abort();
		}

		this.requestInProgress = true;
		this.controller = new AbortController();

		this.toggleButtonState(this.button, true);
		this.button.setAttribute('aria-label', 'Click to Cancel Current Request');
		this.button.classList.add('in-progress');

		const activeFolder = this.getActiveFolder();
		const notesInFolder = this.getNotesInActiveFolder();

		const limit = pLimit(5); // Limit the number of concurrent file reads to 5
		const contentByNote = await Promise.all(
			notesInFolder.map(note =>
				limit(async () => {
					return {
						file: note,
						content: await this.app.vault.read(note),
					};
				})
			)
		);

		if (contentByNote.length === 0) {
			this.endRequest();
			return;
		}

		// Check if the summary file already exists
		const summarizeFilePath = `${activeFolder}/Retrospective Insights.md`;
		const existingFile = this.app.vault.getAbstractFileByPath(summarizeFilePath);

		if (existingFile) {
			// Prompt user for action if the file exists
			new RetrospectiveFileExistsModal(this.app, async (action) => {
				if (action === 'append') {
					await this.appendToFile(summarizeFilePath, "*Loading summary...*\n\n---\n*This summary was AI-assisted.*");
					await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, { state: { mode: "preview"} });
				} else if (action === 'overwrite') {
					await this.app.vault.modify(existingFile as TFile, "*Loading summary...*\n\n---\n*This summary was AI-assisted.*");
					await this.generateSummary(summarizeFilePath, contentByNote);
				} else {
					this.endRequest();
				}
			}).open();
		} else {
			// Create and open summary file in view mode if it does not exist
			const summaryFile = await this.app.vault.create(summarizeFilePath, "*Loading summary...*\n\n---\n*This summary was AI-assisted.*");
			await this.app.workspace.getLeaf(true).openFile(summaryFile, { state: { mode: "preview" } });
			await this.generateSummary(summarizeFilePath, contentByNote);
		}
	}

	private async generateSummary(summarizeFilePath: string, contentByNote: { file: TFile; content: string; }[]) {
		try {
			const response = await this.fetchSummary(contentByNote, true);
			if (response.body) {
				const reader = response.body.getReader();
				let decoder = new TextDecoder("utf-8");
				let partialContent = "";

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					const chunk = decoder.decode(value, { stream: true });

					// Extract and append only the content part from each chunk
					const lines = chunk.split("\n");
					for (const line of lines) {
						if (line.trim() === "data: [DONE]") {
							continue;
						}
						if (line.trim().startsWith("data: ")) {
							try {
								const json = JSON.parse(line.replace("data: ", ""));
								if (json.choices && json.choices[0].delta && json.choices[0].delta.content) {
									partialContent += json.choices[0].delta.content;
								}
							} catch (e) {
								console.warn('Failed to parse JSON:', e);
							}
						}
					}

					// Update the summary file with the latest content
					await this.app.vault.modify(await this.app.vault.getAbstractFileByPath(summarizeFilePath) as TFile, `${partialContent}\n\n---\n*This summary was AI-assisted.*`);
				}
			} else {
				new Notice(`Error: Unable to read response stream.`);
			}
		} catch (error) {
			if (error.name === 'AbortError') {
				new Notice('Summary generation aborted.');
			} else {
				console.error(error);
				new Notice('Cannot summarize content. Please try again later.');
			}
		} finally {
			this.endRequest();
		}
	}

	private async appendToFile(filePath: string, content: string) {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		if (file instanceof TFile) {
			const existingContent = await this.app.vault.read(file);
			await this.app.vault.modify(file, `${existingContent}\n${content}`);
		}
	}

	private endRequest() {
		if (!this.button) return;
		this.requestInProgress = false;
		this.controller = null;

		this.toggleButtonState(this.button, false);
		this.button.setAttribute('aria-label', 'Generate Sprint Retrospective Summary');
		this.button.classList.remove('in-progress');
	}

	onunload() {
		// nothing to do here for now
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private getNotesInActiveFolder(): TFile[] {
		const activeFolder = this.getActiveFolder();
		if (!activeFolder) {
			new Notice('No active folder open');
			return [];
		}
		return this.app.vault.getFiles().filter(file => file.path.startsWith(activeFolder) && !file.name.contains('Retrospective Insights'));
	}

	private getActiveFolder(): string {
		const activeFile = this.app.workspace.getActiveFile();
		return activeFile?.parent?.path ?? '';
	}

	private toggleButtonState(button: HTMLElement, isDisabled: boolean) {
		if (isDisabled) {
			button.classList.add("request-in-progress");
			button.setAttribute("aria-disabled", "true");
			this.addSpinner(button);
		} else {
			button.classList.remove("request-in-progress");
			button.setAttribute("aria-disabled", "false");
			this.removeSpinner(button);
		}
	}

	private addSpinner(button: HTMLElement) {
		const spinner = document.createElement("div");
		spinner.className = "spinner";
		button.appendChild(spinner);
	}

	private removeSpinner(button: HTMLElement) {
		const spinner = button.querySelector(".spinner");
		if (spinner) button.removeChild(spinner);
	}

	private async fetchSummary(contentByNote: { file: TFile; content: string; }[], stream: boolean = false): Promise<Response> {
		return fetch(`${this.settings.baseApiUrl}/v1/chat/completions`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"Authorization": `Bearer ${this.settings.apiKey}`
			},
			body: JSON.stringify({
				"model": this.settings.selectedModel,
				"messages": [
					{
						"role": "user",
						"content": [
							retrospectiveAnalysisPrompt,
							contentByNote.map((note) => `note_file_path: ${note.file.name}
${note.content}`).join("\n\n"),
						].join("\n")
					}
				],
				"stream": stream
			}),
			signal: this.controller?.signal,
		});
	}

	private abortRequest() {
		if (this.controller) {
			this.controller.abort();
			this.controller = null;
			this.requestInProgress = false;
			new Notice('Request aborted successfully.');
			this.endRequest();
		}
	}
}

class RetrospectiveFileExistsModal extends Modal {
	onChoose: (action: 'append' | 'overwrite' | 'cancel') => void;

	constructor(app: App, onChoose: (action: 'append' | 'overwrite' | 'cancel') => void) {
		super(app);
		this.onChoose = onChoose;
	}

	display() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', { text: 'Retrospective Insights file already exists.' });
		contentEl.createEl('p', { text: 'Would you like to append to the existing file, overwrite it, or cancel the operation?' });

		const buttonContainer = contentEl.createDiv({ cls: 'button-container' });
		
		const appendButton = new ButtonComponent(buttonContainer)
			.setButtonText('Append')
			.onClick(() => {
				this.onChoose('append');
				this.close();
			});

		const overwriteButton = new ButtonComponent(buttonContainer)
			.setButtonText('Overwrite')
			.onClick(() => {
				this.onChoose('overwrite');
				this.close();
			});

		const cancelButton = new ButtonComponent(buttonContainer)
			.setButtonText('Cancel')
			.onClick(() => {
				this.onChoose('cancel');
				this.close();
			});
	}

	onOpen() {
		this.display();
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}

class RetrospectiveSettingTab extends PluginSettingTab {
	plugin: RetrospectivePlugin;

	constructor(app: App, plugin: RetrospectivePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('API Url')
			.setDesc('The Url of the API endpoint to use for text summarization.')
			.addText(text => text
				.setPlaceholder(`${DEFAULT_SETTINGS.baseApiUrl}`)
				.setValue(this.plugin?.settings?.baseApiUrl || DEFAULT_SETTINGS.baseApiUrl)
				.onChange(async (value) => {
					this.plugin.settings.baseApiUrl = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('API Key')
			.setDesc('The api key to access the summarization services.')
			.addText(text => text
				.setPlaceholder(`${DEFAULT_SETTINGS.apiKey}`)
				.setValue(this.plugin?.settings?.apiKey || DEFAULT_SETTINGS.apiKey)
				.onChange(async (value) => {
					this.plugin.settings.apiKey = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Summarization Model')
			.setDesc('The model used for text summarization.')
			.addDropdown(dropdown => {
				this.plugin.availableModels.forEach((model) => {
					dropdown.addOption(model, model);
				});

				dropdown
					.setValue(this.plugin?.settings?.selectedModel || DEFAULT_SETTINGS.selectedModel)
					.onChange(async (value) => {
						this.plugin.settings.selectedModel = value;
						await this.plugin.saveSettings();
					});
			});
	}
}
