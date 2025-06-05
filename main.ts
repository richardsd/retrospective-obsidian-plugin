import { Plugin, Notice, TFolder } from 'obsidian';
import SummaryController from './src/controllers/SummaryController';
import { RetrospectivePluginSettings, loadSettings, saveSettings } from './src/settings';
import { fetchAvailableModels } from './src/services/api';
import { FolderPickerModal } from './src/ui/modals';
import { RetrospectiveSettingTab } from './src/ui/settingTab';

export default class RetrospectivePlugin extends Plugin {
	settings!: RetrospectivePluginSettings;
	controller!: SummaryController;
	button: HTMLElement | null = null;
	availableModels: string[] = [];

	async onload() {
		this.settings = await loadSettings(this);
		this.controller = new SummaryController(this.app, this.settings);
		await this.loadModels();
		this.createRibbonButton();
		this.addSettingTab(
			new RetrospectiveSettingTab(this.app, {
				settings: this.settings,
				saveSettings: () => this.saveSettings(),
				availableModels: this.availableModels,
			})
		);
		this.addCommand({
			id: 'generate-retrospective-command',
			name: 'Generate Retrospective Summary',
			callback: () => this.promptForFolder(),
		});
		this.registerFileExplorerContextMenu();
	}

	private async loadModels() {
		try {
			this.availableModels = await fetchAvailableModels(this.settings.baseApiUrl);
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
		this.button = this.addRibbonIcon('book', 'Generate Sprint Retrospective Summary', () => {
			if (this.controller.inProgress) {
				this.controller.abortRequest();
				return;
			}
			const activeFile = this.app.workspace.getActiveFile?.();
			let defaultFolder: string | undefined;
			if (activeFile && activeFile.parent) {
				defaultFolder = activeFile.parent.path;
			}
			new FolderPickerModal(
				this.app,
				folder => {
					if (folder) {
						this.controller.startRequest(folder);
					} else {
						new Notice('No folder selected. Operation canceled.');
					}
				},
				defaultFolder
			).open();
		});
	}

	private promptForFolder() {
		new FolderPickerModal(this.app, folder => {
			if (folder) {
				this.controller.startRequest(folder);
			} else {
				new Notice('No folder selected. Operation canceled.');
			}
		}).open();
	}

	private registerFileExplorerContextMenu() {
		this.registerEvent(
			this.app.workspace.on('file-menu', (menu, file) => {
				if (file instanceof TFolder) {
					menu.addItem(item => {
						item.setTitle('Generate Retrospective for this Folder')
							.setIcon('book')
							.onClick(() => {
								this.controller.startRequest(file.path);
							});
					});
				}
			})
		);
	}

	async saveSettings() {
		await saveSettings(this, this.settings);
	}
}
