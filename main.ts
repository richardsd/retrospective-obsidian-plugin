import { App, Plugin, PluginSettingTab, Setting, TFile, Notice, Modal, ButtonComponent, TFolder, TextAreaComponent } from 'obsidian';
import SimpleMDE from 'simplemde';

import 'simplemde/dist/simplemde.min.css';
import pLimit from 'p-limit';
import { RETROSPECTIVE_ANALYSIS_PROMPT } from 'prompts/retrospective-summary.prompt';

interface RetrospectivePluginSettings {
	baseApiUrl: string;
	apiKey: string;
	selectedModel: string;
	retrospectiveFilename: string;
	alwaysUseDefaultFilename: boolean;
	analysisPrompt: string;
}

const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	baseApiUrl: 'http://127.0.0.1:1234',
	apiKey: '',
	selectedModel: '',
	retrospectiveFilename: 'Retrospective Insights.md',
	alwaysUseDefaultFilename: false,
	analysisPrompt: RETROSPECTIVE_ANALYSIS_PROMPT,
};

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
		this.addCommands();
		this.registerFileExplorerContextMenu();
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
				(folderPath, filename) => {
					if (folderPath) {
						this.startRequest(folderPath, filename);
					} else {
						new Notice('No folder selected. Operation canceled.');
					}
				}
			).open();
		});
	}

	private async startRequest(folderPath: string, summaryFilename: string) {
		if (!this.button) return;
		if (this.controller) {
			this.controller.abort();
		}

		this.requestInProgress = true;
		this.controller = new AbortController();

		this.toggleButtonState(this.button, true);
		this.button.setAttribute('aria-label', 'Click to Cancel Current Request');
		this.button.classList.add('in-progress');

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
					await this.appendToFile(
						summarizeFilePath,
						'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
					);
					await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, {
						state: { mode: 'preview' },
					});
					await this.generateSummary(summarizeFilePath, contentByNote);
				} else if (action === 'overwrite') {
					await this.app.vault.modify(
						existingFile as TFile,
						'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
					);
					await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, {
						state: { mode: 'preview' },
					});
					await this.generateSummary(summarizeFilePath, contentByNote);
				} else {
					this.endRequest();
				}
			}).open();
		} else {
			// Create and open summary file in view mode if it does not exist
			const summaryFile = await this.app.vault.create(
				summarizeFilePath,
				'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
			);
			await this.app.workspace.getLeaf(true).openFile(summaryFile, { state: { mode: 'preview' } });
			await this.generateSummary(summarizeFilePath, contentByNote);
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
			(folderPath, filename) => {
				if (folderPath) {
					this.startRequest(folderPath, filename);
				} else {
					new Notice('No folder selected. Operation canceled.');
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
									(folderPath, filename) => {
										if (folderPath) {
											this.startRequest(folderPath, filename);
										} else {
											new Notice('Operation canceled.');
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
			new Notice('Invalid folder path');
			return [];
		}
		return folder.children.filter(file => file instanceof TFile && file.name !== summaryFilename) as TFile[];
	}

	private async generateSummary(summarizeFilePath: string, contentByNote: { file: TFile; content: string }[]) {
		try {
			const response = await this.fetchSummary(contentByNote, true);
			if (response.body) {
				const reader = response.body.getReader();
				const decoder = new TextDecoder('utf-8');
				let partialContent = '';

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
						`${partialContent}\n\n---\n*This summary was AI-assisted.*`
					);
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

	private async fetchSummary(
		contentByNote: { file: TFile; content: string }[],
		stream: boolean = false
	): Promise<Response> {
		return fetch(`${this.settings.baseApiUrl}/v1/chat/completions`, {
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
							this.settings.analysisPrompt,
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

class AnalysisOptionsModal extends Modal {
	onSubmit: (folder: string | null, filename: string) => void;
	defaultFolder?: string;
	defaultFilename: string;
	alwaysUseDefaultFilename: boolean;

	constructor(
		app: App,
		defaultFolder: string | undefined,
		defaultFilename: string,
		alwaysUseDefaultFilename: boolean,
		onSubmit: (folder: string | null, filename: string) => void
	) {
		super(app);
		this.onSubmit = onSubmit;
		this.defaultFolder = defaultFolder;
		this.defaultFilename = defaultFilename;
		this.alwaysUseDefaultFilename = alwaysUseDefaultFilename;
	}

	display() {
		const { contentEl } = this;
		contentEl.empty();

		const container = contentEl.createDiv({ cls: 'analysis-options-container' });

		container.createEl('h2', {
			text: 'Select Folder and Filename',
		});

		const folderList = this.getAllFolders();
		const folderRow = container.createDiv({ cls: 'option-row' });
		folderRow.createEl('label', { text: 'Folder' });
		const folderSelect = folderRow.createEl('select');
		folderList.forEach(folder => {
			const option = folderSelect.createEl('option', { text: folder.path });
			option.value = folder.path;
		});

		if (this.defaultFolder) {
			folderSelect.value = this.defaultFolder;
		}

		let input: HTMLInputElement | null = null;
		if (!this.alwaysUseDefaultFilename) {
			const fileRow = container.createDiv({ cls: 'option-row' });
			fileRow.createEl('label', { text: 'Summary Filename' });
			input = fileRow.createEl('input', {
				type: 'text',
				value: this.defaultFilename,
			});
		}

		const buttonContainer = container.createDiv({ cls: 'button-container' });

		new ButtonComponent(buttonContainer).setButtonText('Confirm').onClick(() => {
			const filename = this.alwaysUseDefaultFilename
				? this.defaultFilename
				: input?.value.trim() || this.defaultFilename;
			this.onSubmit(folderSelect.value, filename);
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			this.onSubmit(null, this.defaultFilename);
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

class PromptEditorModal extends Modal {
       value: string;
       onSave: (value: string) => void;
       editor: SimpleMDE | null = null;
       textareaEl: HTMLTextAreaElement | null = null;

       constructor(app: App, initial: string, onSave: (value: string) => void) {
               super(app);
               this.value = initial;
               this.onSave = onSave;
       }

       onOpen() {
               const { contentEl } = this;
               contentEl.empty();

               contentEl.createEl('h2', { text: 'Edit Analysis Prompt' });

               const editorContainer = contentEl.createDiv({ cls: 'simplemde-container' });
               this.textareaEl = editorContainer.createEl('textarea');
               this.textareaEl.addClass('analysis-prompt-modal-textarea');

               this.editor = new SimpleMDE({
                       element: this.textareaEl,
                       initialValue: this.value,
                       spellChecker: false,
                       status: false,
                       autoDownloadFontAwesome: false,
               });

               const buttons = contentEl.createDiv({ cls: 'button-container' });
               new ButtonComponent(buttons)
                       .setButtonText('Save')
                       .onClick(() => {
                               this.value = this.editor?.value() || '';
                               this.onSave(this.value);
                               this.close();
                       });
               new ButtonComponent(buttons)
                       .setButtonText('Cancel')
                       .onClick(() => this.close());
       }

       onClose() {
               if (this.editor) {
                       this.editor.toTextArea();
                       this.editor = null;
               }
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
			.setDesc('The api key to access the summarization services.')
			.addText(text =>
				text
					.setPlaceholder(`${DEFAULT_SETTINGS.apiKey}`)
					.setValue(this.plugin?.settings?.apiKey || DEFAULT_SETTINGS.apiKey)
					.onChange(async value => {
						this.plugin.settings.apiKey = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Summarization Model')
			.setDesc('The model used for text summarization.')
			.addDropdown(dropdown => {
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

		new Setting(containerEl)
			.setName('Retrospective Filename')
			.setDesc('The filename to store generated retrospectives.')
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
			.setDesc('Skip filename prompt and use the default filename for every summary.')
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

               let promptEditor: TextAreaComponent;
               new Setting(containerEl)
                       .setName('Analysis Prompt')
                       .setDesc('Customize the prompt used when generating summaries.')
                       .addTextArea(cb => {
                               promptEditor = cb as TextAreaComponent;
                               promptEditor
                                       .setValue(this.plugin?.settings?.analysisPrompt || DEFAULT_SETTINGS.analysisPrompt)
                                       .onChange(async value => {
                                               this.plugin.settings.analysisPrompt = value;
                                               await this.plugin.saveSettings();
                                       });
                               promptEditor.inputEl.style.width = '100%';
                               promptEditor.inputEl.style.minHeight = '300px';
                               promptEditor.inputEl.style.fontFamily = 'var(--font-monospace)';
                               promptEditor.inputEl.addClass('analysis-prompt-textarea');
                       })
                       .addExtraButton(btn => {
                               btn.setIcon('pencil');
                               btn.setTooltip('Open larger editor');
                               btn.onClick(() => {
                                       new PromptEditorModal(
                                               this.app,
                                               this.plugin.settings.analysisPrompt,
                                               async value => {
                                                       this.plugin.settings.analysisPrompt = value;
                                                       await this.plugin.saveSettings();
                                                       promptEditor.setValue(value);
                                               }
                                       ).open();
                               });
                       });
	}
}
