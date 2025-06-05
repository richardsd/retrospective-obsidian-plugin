import { App, PluginSettingTab, Setting } from 'obsidian';
import { DEFAULT_SETTINGS, RetrospectivePluginSettings } from '../settings';

export class RetrospectiveSettingTab extends PluginSettingTab {
	plugin: { settings: RetrospectivePluginSettings; saveSettings: () => Promise<void>; availableModels: string[] };

	constructor(
		app: App,
		plugin: { settings: RetrospectivePluginSettings; saveSettings: () => Promise<void>; availableModels: string[] }
	) {
		super(app, plugin as any);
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
	}
}
