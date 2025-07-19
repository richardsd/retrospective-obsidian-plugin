import { App, Plugin, PluginSettingTab, Setting, TFile, Notice, TFolder } from 'obsidian';
import { SummarizationFailedModal } from '../modals/SummarizationFailedModal';
import pLimit from 'p-limit';
import { DEFAULT_ANALYSIS_PROMPTS } from '../prompts/analysis-prompts';
import { PromptManagerModal } from '../modals/PromptManagerModal';
import { RetrospectiveFileExistsModal } from '../modals/RetrospectiveFileExistsModal';
import { AnalysisOptionsModal } from '../modals/AnalysisOptionsModal';
import { FileManager } from '../utils/FileManager';
import { SUMMARY_PLACEHOLDER } from '../utils/constants';
import { ModelService } from '../api/ModelService';
import { SummaryService } from '../api/SummaryService';
import { RetrospectivePluginSettings, DEFAULT_SETTINGS } from './settings';
/**
 * Main plugin class responsible for generating retrospective summaries from daily notes. Handles ribbon commands, context menu actions and all API interactions.
 */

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
	apiKeyVisible = false;
	modelService!: ModelService;
	summaryService!: SummaryService;
	fileManager!: FileManager;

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
		this.fileManager = new FileManager(this.app);
		this.modelService = new ModelService(this.settings.baseApiUrl, this.settings.apiKey);
		this.summaryService = new SummaryService(this.settings.baseApiUrl, this.settings.apiKey);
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
			if (!this.modelService) {
				this.modelService = new ModelService(this.settings.baseApiUrl, this.settings.apiKey);
			} else {
				this.modelService.setApiKey(this.settings.apiKey);
				this.modelService.setBaseApiUrl(this.settings.baseApiUrl);
			}
			this.availableModels = await this.modelService.fetchAvailableModels();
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
			await this.saveSettings();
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
				(folderPath, filename, analysisType, notes) => {
					if (folderPath) {
						this.startRequest(folderPath, filename, analysisType, notes);
					}
				}
			).open();
		});
	}

	private async startRequest(
		folderPath: string,
		summaryFilename: string,
		analysisType: string,
		selectedNotes: string[]
	) {
		if (!this.button) return;

		this.prepareRequest();

		if (!this.fileManager) {
			this.fileManager = new FileManager(this.app);
		}

		let notesInFolder = this.fileManager.getNotesInFolder(folderPath, summaryFilename);
		if (selectedNotes && selectedNotes.length > 0) {
			notesInFolder = notesInFolder.filter(n => selectedNotes.includes(n.name));
		}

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
			new Notice('No notes found in the selected folder');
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
					await this.appendToFile(summarizeFilePath, SUMMARY_PLACEHOLDER);
					await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, {
						state: { mode: 'preview' },
					});
					await this.generateSummary(summarizeFilePath, contentByNote, analysisType);
				} else if (action === 'overwrite') {
					this.appendToExistingFile = false;
					this.summaryFilePath = summarizeFilePath;
					this.originalSummaryContent = await this.app.vault.read(existingFile as TFile);
					this.summaryFileWasCreated = false;
					await this.app.vault.modify(existingFile as TFile, SUMMARY_PLACEHOLDER);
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
			const summaryFile = await this.app.vault.create(summarizeFilePath, SUMMARY_PLACEHOLDER);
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
			(folderPath, filename, analysisType, notes) => {
				if (folderPath) {
					this.startRequest(folderPath, filename, analysisType, notes);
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
									(folderPath, filename, analysisType, notes) => {
										if (folderPath) {
											this.startRequest(folderPath, filename, analysisType, notes);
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

	/**
	 * Stream summary content from the API and write it to the summary file.
	 */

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

				new Notice('Retrospective summary generated.');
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
	/**
	 * Helper that forwards the summarisation request to SummaryService.
	 */

	private async fetchSummary(
		contentByNote: { file: TFile; content: string }[],
		analysisType: string,
		stream: boolean = false
	): Promise<Response> {
		if (!this.summaryService) {
			this.summaryService = new SummaryService(this.settings.baseApiUrl, this.settings.apiKey);
		} else {
			this.summaryService.setApiKey(this.settings.apiKey);
			this.summaryService.setBaseApiUrl(this.settings.baseApiUrl);
		}
		return this.summaryService.fetchSummary(
			this.settings.selectedModel,
			this.prompts[analysisType] || this.prompts.detailed,
			contentByNote,
			this.controller?.signal,
			stream
		);
	}

	private abortRequest() {
		if (this.controller) {
			this.controller.abort();
			this.controller = null;
			this.requestInProgress = false;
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
		if (!this.fileManager) {
			this.fileManager = new FileManager(this.app);
		}
		await this.fileManager.appendToFile(filePath, content);
	}

	private async restoreSummaryFile() {
		if (!this.fileManager) {
			this.fileManager = new FileManager(this.app);
		}
		await this.fileManager.restoreSummaryFile(
			this.summaryFilePath,
			this.summaryFileWasCreated,
			this.originalSummaryContent,
			this.partialSummaryWritten
		);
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
						if (this.plugin.modelService) {
							this.plugin.modelService.setBaseApiUrl(value);
						}
						if (this.plugin.summaryService) {
							this.plugin.summaryService.setBaseApiUrl(value);
						}
						await this.plugin.saveSettings();
					})
			);

		const apiKeySetting = new Setting(containerEl)
			.setName('API Key')
			.setDesc('API key used to access the summarization service.');

		let apiKeyInput: { inputEl: HTMLInputElement };
		apiKeySetting.addText(text => {
			apiKeyInput = text as unknown as { inputEl: HTMLInputElement };
			text.setPlaceholder(`${DEFAULT_SETTINGS.apiKey}`)
				.setValue(this.plugin?.settings?.apiKey || DEFAULT_SETTINGS.apiKey)
				.onChange(async value => {
					this.plugin.settings.apiKey = value;
					await this.plugin.saveSettings();
				});
			apiKeyInput.inputEl.type = this.plugin.apiKeyVisible ? 'text' : 'password';
		});
		apiKeySetting.addExtraButton(button =>
			button
				.setIcon(this.plugin.apiKeyVisible ? 'eye-off' : 'eye')
				.setTooltip('Toggle API key visibility')
				.onClick(() => {
					this.plugin.apiKeyVisible = !this.plugin.apiKeyVisible;
					apiKeyInput.inputEl.type = this.plugin.apiKeyVisible ? 'text' : 'password';
					button.setIcon(this.plugin.apiKeyVisible ? 'eye-off' : 'eye');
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
			.addText(text => {
				text.setPlaceholder(`${DEFAULT_SETTINGS.retrospectiveFilename}`)
					.setValue(this.plugin?.settings?.retrospectiveFilename || DEFAULT_SETTINGS.retrospectiveFilename)
					.onChange(async value => {
						this.plugin.settings.retrospectiveFilename = value;
						await this.plugin.saveSettings();
					});
				text.inputEl.classList.add('retrospective-filename-input');
			});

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
				button
					.setButtonText('Open')
					.setCta()
					.onClick(() => {
						new PromptManagerModal(this.app, this.plugin).open();
					})
			);
	}
}

export { RetrospectiveSettingTab };
