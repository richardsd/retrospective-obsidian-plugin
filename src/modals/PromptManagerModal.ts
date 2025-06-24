import { App, Modal, Setting } from 'obsidian';
import RetrospectivePlugin from '../core/RetrospectivePlugin';
import { DEFAULT_ANALYSIS_PROMPTS } from '../prompts/analysis-prompts';
import { PromptEditorModal } from './PromptEditorModal';
import { PromptNameModal } from './PromptNameModal';
import { ConfirmModal } from './ConfirmModal';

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
			const setting = new Setting(contentEl).setName(`${type}`).addExtraButton(btn =>
				btn
					.setIcon('pencil')
					.setTooltip('Edit prompt')
					.onClick(() => this.openEditor(type))
			);

			if (DEFAULT_ANALYSIS_PROMPTS[type]) {
				if (this.plugin.prompts[type] !== DEFAULT_ANALYSIS_PROMPTS[type]) {
					setting.addExtraButton(btn =>
						btn
							.setIcon('rotate-ccw')
							.setTooltip('Reset to default')
							.onClick(() => this.resetPrompt(type))
					);
				}
			} else {
				setting.addExtraButton(btn =>
					btn
						.setIcon('rectangle-ellipsis')
						.setTooltip('Rename prompt')
						.onClick(() => this.renamePrompt(type, setting))
				);
				setting.addExtraButton(btn =>
					btn
						.setIcon('trash')
						.setTooltip('Delete prompt')
						.onClick(() => this.deletePrompt(type))
				);
			}
		});

		new Setting(contentEl).addButton(btn => btn.setButtonText('Add Prompt').onClick(() => this.addPrompt()));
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
				this.onOpen();
			}
		).open();
	}

	addPrompt() {
		new PromptNameModal(this.app, '', async name => {
			if (this.plugin.prompts[name]) return;
			this.plugin.prompts[name] = '';
			this.plugin.settings.customPrompts[name] = '';
			this.plugin.availableAnalysisTypes = Object.keys(this.plugin.prompts);
			await this.plugin.saveSettings();
			this.onOpen();
			this.openEditor(name);
		}).open();
	}

	renamePrompt(oldName: string, setting: Setting) {
		const { nameEl, controlEl } = setting;
		nameEl.empty();
		const input = nameEl.createEl('input', {
			type: 'text',
			value: oldName,
		});
		controlEl.empty();

		setting.addExtraButton(btn =>
			btn
				.setIcon('check')
				.setTooltip('Save name')
				.onClick(async () => {
					const newName = input.value.trim();
					if (!newName || newName === oldName || this.plugin.prompts[newName]) {
						this.onOpen();
						return;
					}

					const content = this.plugin.prompts[oldName];
					delete this.plugin.prompts[oldName];
					this.plugin.prompts[newName] = content;
					if (this.plugin.settings.customPrompts[oldName] !== undefined) {
						this.plugin.settings.customPrompts[newName] = this.plugin.settings.customPrompts[oldName];
						delete this.plugin.settings.customPrompts[oldName];
					}
					if (this.plugin.settings.analysisType === oldName) {
						this.plugin.settings.analysisType = newName;
					}
					this.plugin.availableAnalysisTypes = Object.keys(this.plugin.prompts);
					await this.plugin.saveSettings();
					this.onOpen();
				})
		);
		setting.addExtraButton(btn =>
			btn
				.setIcon('x')
				.setTooltip('Cancel')
				.onClick(() => this.onOpen())
		);

		input.focus();
	}

	resetPrompt(type: string) {
		new ConfirmModal(this.app, `Reset "${type}" prompt? This will discard current changes.`, async () => {
			this.plugin.prompts[type] = DEFAULT_ANALYSIS_PROMPTS[type];
			delete this.plugin.settings.customPrompts[type];
			await this.plugin.saveSettings();
			this.onOpen();
		}).open();
	}

	deletePrompt(type: string) {
		new ConfirmModal(this.app, `Delete "${type}" prompt?`, async () => {
			delete this.plugin.prompts[type];
			delete this.plugin.settings.customPrompts[type];
			this.plugin.availableAnalysisTypes = Object.keys(this.plugin.prompts);
			if (this.plugin.settings.analysisType === type) {
				this.plugin.settings.analysisType = this.plugin.availableAnalysisTypes[0] || '';
			}
			await this.plugin.saveSettings();
			this.onOpen();
		}).open();
	}

	onClose() {
		this.contentEl.empty();
		this.modalEl.removeClass('prompt-manager-modal');
	}
}
