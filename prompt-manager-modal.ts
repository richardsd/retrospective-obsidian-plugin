import { App, Modal, Setting } from 'obsidian';
import RetrospectivePlugin from './main';
import { DEFAULT_ANALYSIS_PROMPTS } from 'prompts/analysis-prompts';
import { PromptEditorModal } from './prompt-editor-modal';

export class PromptManagerModal extends Modal {
	plugin: RetrospectivePlugin;

	constructor(app: App, plugin: RetrospectivePlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		this.modalEl.addClass('prompt-manager-modal');
		contentEl.createEl('h2', { text: 'Manage Analysis Prompts' });

		this.plugin.availableAnalysisTypes.forEach(type => {
			new Setting(contentEl)
				.setName(`${type} prompt`)
				.addButton(btn => btn.setButtonText('Edit').onClick(() => this.openEditor(type)))
				.addExtraButton(btn =>
					btn
						.setIcon('rotate-ccw')
						.setTooltip('Reset to default')
						.onClick(() => this.resetPrompt(type))
				);
		});
	}

	openEditor(type: string) {
		new PromptEditorModal(
			this.app,
			type,
			this.plugin.prompts[type],
			DEFAULT_ANALYSIS_PROMPTS[type],
			async value => {
				this.plugin.prompts[type] = value;
				if (value === DEFAULT_ANALYSIS_PROMPTS[type]) {
					delete this.plugin.settings.customPrompts[type];
				} else {
					this.plugin.settings.customPrompts[type] = value;
				}
				await this.plugin.saveSettings();
			}
		).open();
	}

	resetPrompt(type: string) {
		this.plugin.prompts[type] = DEFAULT_ANALYSIS_PROMPTS[type];
		delete this.plugin.settings.customPrompts[type];
		this.plugin.saveSettings();
	}

	onClose() {
		this.contentEl.empty();
		this.modalEl.removeClass('prompt-manager-modal');
	}
}
