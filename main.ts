import {
	App,
	Plugin,
	PluginSettingTab,
	Setting,
	TFile,
	Notice,
	Modal,
	ButtonComponent,
	TFolder,
	FuzzySuggestModal,
} from 'obsidian';
import { SummarizationFailedModal } from './summarization-failed-modal';
import pLimit from 'p-limit';
import { DEFAULT_ANALYSIS_PROMPTS } from 'prompts/analysis-prompts';
import { PromptEditorModal } from './prompt-editor-modal';
import { PromptManagerModal } from './prompt-manager-modal';
import { PromptNameModal } from './prompt-name-modal';
import { ConfirmModal } from './confirm-modal';

interface RetrospectivePluginSettings {
	baseApiUrl: string;
	apiKey: string;
	selectedModel: string;
	retrospectiveFilename: string;
	alwaysUseDefaultFilename: boolean;
	analysisType: string;
	customPrompts: Record<string, string>;
}

const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	baseApiUrl: 'http://127.0.0.1:1234',
	apiKey: '',
	selectedModel: '',
	retrospectiveFilename: 'Retrospective Insights.md',
	alwaysUseDefaultFilename: false,
	analysisType: 'detailed',
	customPrompts: {},
};

export default class RetrospectivePlugin extends Plugin {
	settings: RetrospectivePluginSettings;
	requestInProgress = false;
	controller: AbortController | null = null;
	button: HTMLElement | null = null;
	availableModels: string[] = [];
	availableAnalysisTypes: string[] = [];
	prompts: Record<string, string> = {};
	partialSummaryWritten = false;
	originalSummaryContent: string | null = null;
	summaryFileWasCreated = false;
	summaryFilePath: string | null = null;
	appendToExistingFile = false;

	private prepareRequest() {
		if (this.controller) {
			this.controller.abort();
		}

		this.partialSummaryWritten = false;
		this.requestInProgress = true;
		this.controller = new AbortController();
		this.appendToExistingFile = false;

		if (this.button) {
			this.toggleButtonState(this.button, true);
			this.button.setAttribute('aria-label', 'Click to cancel the current request');
			this.button.classList.add('in-progress');
		}
	}

	async onload() {
		await this.loadSettings();
		this.prompts = { ...DEFAULT_ANALYSIS_PROMPTS, ...this.settings.customPrompts };
		this.availableAnalysisTypes = Object.keys(this.prompts);
		if (!this.availableAnalysisTypes.includes(this.settings.analysisType)) {
			this.settings.analysisType = this.availableAnalysisTypes[0];
			await this.saveSettings();
		}
		await this.fetchAvailableModels();
		this.createRibbonButton();
		this.addSettingTab(new RetrospectiveSettingTab(this.app, this));
		this.addCommands();
		this.registerFileExplorerContextMenu();
	}

	async refreshAvailableModels() {
		await this.fetchAvailableModels();
	}

	private async fetchAvailableModels() {
		try {
			const response = await fetch(`${this.settings.baseApiUrl}/v1/models`);
			if (!response.ok) {
				throw new Error('Failed to fetch available models');
			}
			const data = await response.json();
			this.availableModels = data.data.map((model: { id: string }) => model.id);
			if (this.availableModels.length > 0) {
				if (!this.availableModels.includes(this.settings.selectedModel)) {
					this.settings.selectedModel = this.availableModels[0];
					await this.saveSettings();
				}
			} else {
				this.settings.selectedModel = '';
				await this.saveSettings();
			}
		} catch (error) {
			console.error('Error fetching models:', error);
			this.availableModels = [];
			this.settings.selectedModel = '';
			new Notice('Unable to load available models. Please check your API settings.');
		}
	}

	private createRibbonButton() {
		this.button = this.addRibbonIcon('book', 'Generate Sprint Retrospective Summary', async () => {
			if (this.requestInProgress) {
				this.abortRequest();
				return;
			}

			// Get the active file and its parent folder if available
			const activeFile = this.app.workspace.getActiveFile?.();
			let defaultFolder: string | undefined = undefined;
			if (activeFile && activeFile.parent) {
				defaultFolder = activeFile.parent.path;
			}

			new AnalysisOptionsModal(
				this.app,
				defaultFolder,
				this.settings.retrospectiveFilename,
				this.settings.alwaysUseDefaultFilename,
				this.settings.analysisType,
				this.availableAnalysisTypes,
				(folderPath, filename, analysisType) => {
					if (folderPath) {
						this.startRequest(folderPath, filename, analysisType);
					}
				}
			).open();
		});
	}

	private async startRequest(folderPath: string, summaryFilename: string, analysisType: string) {
		if (!this.button) return;

		this.prepareRequest();

		const notesInFolder = this.getNotesInFolder(folderPath, summaryFilename);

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
		const summarizeFilePath = `${folderPath}/${summaryFilename}`;
		const existingFile = this.app.vault.getAbstractFileByPath(summarizeFilePath);

		if (existingFile) {
			// Prompt user for action if the file exists
			new RetrospectiveFileExistsModal(this.app, async action => {
				if (action === 'append') {
					this.appendToExistingFile = true;
					this.summaryFilePath = summarizeFilePath;
					this.originalSummaryContent = await this.app.vault.read(existingFile as TFile);
					this.summaryFileWasCreated = false;
					await this.appendToFile(
						summarizeFilePath,
						'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
					);
					await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, {
						state: { mode: 'preview' },
					});
					await this.generateSummary(summarizeFilePath, contentByNote, analysisType);
				} else if (action === 'overwrite') {
					this.appendToExistingFile = false;
					this.summaryFilePath = summarizeFilePath;
					this.originalSummaryContent = await this.app.vault.read(existingFile as TFile);
					this.summaryFileWasCreated = false;
					await this.app.vault.modify(
						existingFile as TFile,
						'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
					);
					await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, {
						state: { mode: 'preview' },
					});
					await this.generateSummary(summarizeFilePath, contentByNote, analysisType);
				} else {
					this.endRequest();
				}
			}).open();
		} else {
			// Create and open summary file in view mode if it does not exist
			this.appendToExistingFile = false;
			this.summaryFilePath = summarizeFilePath;
			this.originalSummaryContent = null;
			this.summaryFileWasCreated = true;
			const summaryFile = await this.app.vault.create(
				summarizeFilePath,
				'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
			);
			await this.app.workspace.getLeaf(true).openFile(summaryFile, { state: { mode: 'preview' } });
			await this.generateSummary(summarizeFilePath, contentByNote, analysisType);
		}
	}

	private addCommands() {
		this.addCommand({
			id: 'generate-retrospective-command',
			name: 'Generate Retrospective Summary',
			callback: () => this.promptForFolder(),
		});
	}

	private promptForFolder() {
		const activeFile = this.app.workspace.getActiveFile?.();
		let defaultFolder: string | undefined = undefined;
		if (activeFile && activeFile.parent) {
			defaultFolder = activeFile.parent.path;
		}

		new AnalysisOptionsModal(
			this.app,
			defaultFolder,
			this.settings.retrospectiveFilename,
			this.settings.alwaysUseDefaultFilename,
			this.settings.analysisType,
			this.availableAnalysisTypes,
			(folderPath, filename, analysisType) => {
				if (folderPath) {
					this.startRequest(folderPath, filename, analysisType);
				} else {
					new Notice('No folder was selected. Request canceled.');
				}
			}
		).open();
	}

	private registerFileExplorerContextMenu() {
		this.registerEvent(
			this.app.workspace.on('file-menu', (menu, file) => {
				if (file instanceof TFolder) {
					menu.addItem(item => {
						item.setTitle('Generate Retrospective for this Folder')
							.setIcon('book')
							.onClick(() => {
								new AnalysisOptionsModal(
									this.app,
									file.path,
									this.settings.retrospectiveFilename,
									this.settings.alwaysUseDefaultFilename,
									this.settings.analysisType,
									this.availableAnalysisTypes,
									(folderPath, filename, analysisType) => {
										if (folderPath) {
											this.startRequest(folderPath, filename, analysisType);
										} else {
											new Notice('Request canceled.');
										}
									}
								).open();
							});
					});
				}
			})
		);
	}

	private getNotesInFolder(folderPath: string, summaryFilename: string): TFile[] {
		const folder = this.app.vault.getAbstractFileByPath(folderPath);
		if (!(folder instanceof TFolder)) {
			new Notice('Invalid folder path provided.');
			return [];
		}
		return folder.children.filter(file => file instanceof TFile && file.name !== summaryFilename) as TFile[];
	}

	private async generateSummary(
		summarizeFilePath: string,
		contentByNote: { file: TFile; content: string }[],
		analysisType: string
	) {
		this.partialSummaryWritten = false;
		try {
			const response = await this.fetchSummary(contentByNote, analysisType, true);
			if (response.body) {
				const reader = response.body.getReader();
				const decoder = new TextDecoder('utf-8');
				let partialContent = '';
				const prefix =
					this.appendToExistingFile && this.originalSummaryContent !== null
						? `${this.originalSummaryContent}\n`
						: '';

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					const chunk = decoder.decode(value, { stream: true });

					// Extract and append only the content part from each chunk
					const lines = chunk.split('\n');
					for (const line of lines) {
						if (line.trim() === 'data: [DONE]') {
							continue;
						}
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

					// Update the summary file with the latest content
					await this.app.vault.modify(
						(await this.app.vault.getAbstractFileByPath(summarizeFilePath)) as TFile,
						`${prefix}${partialContent}\n\n---\n*This summary was AI-assisted.*`
					);
					this.partialSummaryWritten = true;
				}
			} else {
				new Notice(`Error: Could not read response stream.`);
			}
		} catch (error) {
			if (error.name === 'AbortError') {
				new Notice('Summary generation canceled.');
			} else {
				console.error('Summary generation error:', error);
				const friendlyMessage = 'Summarization service not available. Try again later.';
				new SummarizationFailedModal(
					this.app,
					friendlyMessage,
					async () => {
						this.prepareRequest();
						await this.generateSummary(summarizeFilePath, contentByNote, analysisType);
					},
					() => {
						const setting = (
							this.app as unknown as {
								setting: {
									open: () => void;
									openTabById: (id: string) => void;
								};
							}
						).setting;
						setting.open();
						setting.openTabById(this.manifest.id);
					},
					async () => {
						await this.restoreSummaryFile();
					}
				).open();
			}
		} finally {
			this.endRequest();
			this.appendToExistingFile = false;
		}
	}

	private async fetchSummary(
		contentByNote: { file: TFile; content: string }[],
		analysisType: string,
		stream: boolean = false
	): Promise<Response> {
		const response = await fetch(`${this.settings.baseApiUrl}/v1/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${this.settings.apiKey}`,
			},
			body: JSON.stringify({
				model: this.settings.selectedModel,
				messages: [
					{
						role: 'user',
						content: [
							this.prompts[analysisType] || this.prompts.detailed,
							contentByNote
								.map(
									note => `note_file_path: ${note.file.name}
${note.content}`
								)
								.join('\n\n'),
						].join('\n'),
					},
				],
				stream: stream,
			}),
			signal: this.controller?.signal,
		});

		if (!response.ok) {
			let detailedMessage = response.statusText;
			try {
				const data = await response.json();
				if (data.error?.message) detailedMessage = data.error.message;
			} catch {
				try {
					detailedMessage = await response.text();
				} catch {
					// ignore
				}
			}
			console.error(`Summarization request failed ${response.status}: ${detailedMessage}`);
			throw new Error('Summarization service not available. Try again later.');
		}

		return response;
	}

	private abortRequest() {
		if (this.controller) {
			this.controller.abort();
			this.controller = null;
			this.requestInProgress = false;
			new Notice('The request was canceled.');
			this.endRequest();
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

	private async appendToFile(filePath: string, content: string) {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		if (file instanceof TFile) {
			const existingContent = await this.app.vault.read(file);
			await this.app.vault.modify(file, `${existingContent}\n${content}`);
		}
	}

	private async restoreSummaryFile() {
		if (!this.summaryFilePath) return;
		const file = this.app.vault.getAbstractFileByPath(this.summaryFilePath);

		if (!this.partialSummaryWritten) {
			if (!this.summaryFileWasCreated && file instanceof TFile && this.originalSummaryContent !== null) {
				await this.app.vault.modify(file, this.originalSummaryContent);
			}
		}

		this.originalSummaryContent = null;
		this.summaryFileWasCreated = false;
		this.summaryFilePath = null;
		this.partialSummaryWritten = false;
		this.appendToExistingFile = false;
	}

	private toggleButtonState(button: HTMLElement, isDisabled: boolean) {
		if (isDisabled) {
			button.classList.add('in-progress');
			button.setAttribute('aria-disabled', 'true');
			this.addSpinner(button);
		} else {
			button.classList.remove('in-progress');
			button.setAttribute('aria-disabled', 'false');
			this.removeSpinner(button);
		}
	}

	private addSpinner(button: HTMLElement) {
		const spinner = document.createElement('div');
		spinner.className = 'spinner';
		button.appendChild(spinner);
	}

	private removeSpinner(button: HTMLElement) {
		const spinner = button.querySelector('.spinner');
		if (spinner) button.removeChild(spinner);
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

		contentEl.createEl('h2', {
			text: 'Retrospective Insights file already exists.',
		});
		contentEl.createEl('p', {
			text: 'Would you like to append to the existing file, overwrite it, or cancel the operation?',
		});

		const buttonContainer = contentEl.createDiv({
			cls: 'button-container',
		});

		new ButtonComponent(buttonContainer).setButtonText('Append').onClick(() => {
			this.onChoose('append');
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Overwrite').onClick(() => {
			this.onChoose('overwrite');
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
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

class FolderSuggestModal extends FuzzySuggestModal<TFolder> {
	folders: TFolder[];
	onChoose: (folder: TFolder) => void;

	constructor(app: App, folders: TFolder[], onChoose: (folder: TFolder) => void) {
		super(app);
		this.folders = folders;
		this.onChoose = onChoose;
	}

	getItems(): TFolder[] {
		return this.folders;
	}

	getItemText(item: TFolder): string {
		return item.path;
	}

	onChooseItem(item: TFolder) {
		this.onChoose(item);
		this.close();
	}
}

class AnalysisOptionsModal extends Modal {
	onSubmit: (folder: string | null, filename: string, analysisType: string) => void;
	defaultFolder?: string;
	defaultFilename: string;
	alwaysUseDefaultFilename: boolean;
	analysisType: string;
	analysisTypes: string[];

	constructor(
		app: App,
		defaultFolder: string | undefined,
		defaultFilename: string,
		alwaysUseDefaultFilename: boolean,
		analysisType: string,
		analysisTypes: string[],
		onSubmit: (folder: string | null, filename: string, analysisType: string) => void
	) {
		super(app);
		this.onSubmit = onSubmit;
		this.defaultFolder = defaultFolder;
		this.defaultFilename = defaultFilename;
		this.alwaysUseDefaultFilename = alwaysUseDefaultFilename;
		this.analysisType = analysisType;
		this.analysisTypes = analysisTypes;
	}

	display() {
		const { contentEl } = this;
		contentEl.empty();

		const container = contentEl.createDiv({ cls: 'analysis-options-container' });

		container.createEl('h2', {
			text: 'Choose Analysis Folder and Summary File Name',
		});

		const folderList = this.getAllFolders();
		const folderRow = container.createDiv({ cls: 'option-row' });
		folderRow.createEl('label', { text: 'Analysis Folder' });
		const folderInput = folderRow.createEl('input', {
			type: 'text',
		});
		folderInput.setAttribute('data-folder-input', 'true');
		folderInput.value = this.defaultFolder || '';
		let selectedFolder = folderInput.value;

		folderInput.addEventListener('change', () => {
			selectedFolder = folderInput.value.trim();
		});

		const openFolderModal = () => {
			new FolderSuggestModal(this.app, folderList, folder => {
				selectedFolder = folder.path;
				folderInput.value = folder.path;
			}).open();
		};
		folderInput.addEventListener('focus', openFolderModal);
		folderInput.addEventListener('click', openFolderModal);

		let input: HTMLInputElement | null = null;
		if (!this.alwaysUseDefaultFilename) {
			const fileRow = container.createDiv({ cls: 'option-row' });
			fileRow.createEl('label', { text: 'Summary File Name' });
			input = fileRow.createEl('input', {
				type: 'text',
				value: this.defaultFilename,
			});
		}

		const typeRow = container.createDiv({ cls: 'option-row' });
		typeRow.createEl('label', { text: 'Analysis Type' });
		const typeSelect = typeRow.createEl('select');
		this.analysisTypes.forEach(type => {
			const option = typeSelect.createEl('option', { text: type });
			option.value = type;
		});
		typeSelect.value = this.analysisType;

		const buttonContainer = container.createDiv({ cls: 'button-container' });

		new ButtonComponent(buttonContainer).setButtonText('Confirm').onClick(() => {
			const filename = this.alwaysUseDefaultFilename
				? this.defaultFilename
				: input?.value.trim() || this.defaultFilename;
			this.onSubmit(selectedFolder, filename, typeSelect.value);
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			this.onSubmit(null, this.defaultFilename, typeSelect.value);
			this.close();
		});
	}

	getAllFolders(): TFolder[] {
		const allFiles = this.app.vault.getAllLoadedFiles();
		return allFiles.filter(file => file instanceof TFolder) as TFolder[];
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
			.setDesc('URL of the API endpoint for text summarization.')
			.addText(text =>
				text
					.setPlaceholder(`${DEFAULT_SETTINGS.baseApiUrl}`)
					.setValue(this.plugin?.settings?.baseApiUrl || DEFAULT_SETTINGS.baseApiUrl)
					.onChange(async value => {
						this.plugin.settings.baseApiUrl = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('API Key')
			.setDesc('API key used to access the summarization service.')
			.addText(text =>
				text
					.setPlaceholder(`${DEFAULT_SETTINGS.apiKey}`)
					.setValue(this.plugin?.settings?.apiKey || DEFAULT_SETTINGS.apiKey)
					.onChange(async value => {
						this.plugin.settings.apiKey = value;
						await this.plugin.saveSettings();
					})
			);

		const modelSetting = new Setting(containerEl)
			.setName('Summarization Model')
			.setDesc('The model used for text summarization.');

		modelSetting.addDropdown(dropdown => {
			this.plugin.availableModels.forEach(model => {
				dropdown.addOption(model, model);
			});

			dropdown
				.setValue(this.plugin?.settings?.selectedModel || DEFAULT_SETTINGS.selectedModel)
				.onChange(async value => {
					this.plugin.settings.selectedModel = value;
					await this.plugin.saveSettings();
				});
		});

		modelSetting.addExtraButton(button =>
			button
				.setIcon('refresh-ccw')
				.setTooltip('Refresh models')
				.onClick(async () => {
					await this.plugin.refreshAvailableModels();
					this.display();
				})
		);

		new Setting(containerEl)
			.setName('Analysis Type')
			.setDesc('Select the type of analysis to perform.')
			.addDropdown(dropdown => {
				this.plugin.availableAnalysisTypes.forEach(type => {
					dropdown.addOption(type, type);
				});

				dropdown
					.setValue(this.plugin?.settings?.analysisType || DEFAULT_SETTINGS.analysisType)
					.onChange(async value => {
						this.plugin.settings.analysisType = value;
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName('Default Retrospective File Name')
			.setDesc('File name used when saving summaries by default.')
			.addText(text =>
				text
					.setPlaceholder(`${DEFAULT_SETTINGS.retrospectiveFilename}`)
					.setValue(this.plugin?.settings?.retrospectiveFilename || DEFAULT_SETTINGS.retrospectiveFilename)
					.onChange(async value => {
						this.plugin.settings.retrospectiveFilename = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Always Use Default Filename')
			.setDesc('Always use the default file name without prompting.')
			.addToggle(toggle =>
				toggle
					.setValue(
						this.plugin?.settings?.alwaysUseDefaultFilename || DEFAULT_SETTINGS.alwaysUseDefaultFilename
					)
					.onChange(async value => {
						this.plugin.settings.alwaysUseDefaultFilename = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Manage Analysis Prompts')
			.setDesc('Edit or reset any analysis prompt.')
			.addButton(button =>
				button.setButtonText('Open').onClick(() => {
					new PromptManagerModal(this.app, this.plugin).open();
				})
			);
	}
}

export {
	AnalysisOptionsModal,
	RetrospectiveSettingTab,
	PromptEditorModal,
	PromptManagerModal,
	PromptNameModal,
	ConfirmModal,
};
