import { App, PluginSettingTab, Setting, DropdownComponent, Notice } from 'obsidian';
import { RetrospectivePlugin } from '../../main';
import { DEFAULT_SETTINGS } from './settings.data';
import { isValidUrl } from '../utils/helpers';
import { Logger } from '../utils/logger';

export class RetrospectiveSettingTab extends PluginSettingTab {
    plugin: RetrospectivePlugin;

    constructor(app: App, plugin: RetrospectivePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl('h2', { text: 'Retrospective Plugin Settings' });

        // API Url Setting
        new Setting(containerEl)
            .setName('API Url')
            .setDesc('The URL of the API endpoint to use for text summarization.')
            .addText(text => text
                .setPlaceholder(DEFAULT_SETTINGS.baseApiUrl)
                .setValue(this.plugin.settings.baseApiUrl)
                .onChange(async (value) => {
                    if (isValidUrl(value)) {
                        this.plugin.settings.baseApiUrl = value;
                        await this.plugin.saveSettings();
                    } else {
                        new Notice('Invalid API URL format.');
                        Logger.warn('User entered invalid API URL:', value);
                    }
                }));

        // API Key Setting
        new Setting(containerEl)
            .setName('API Key')
            .setDesc('The API key to access the summarization services.')
            .addText(text => text
                .setPlaceholder('Enter your API key')
                .setValue(this.plugin.settings.apiKey)
                .onChange(async (value) => {
                    this.plugin.settings.apiKey = value;
                    await this.plugin.saveSettings();
                }));

        // Summarization Model Setting
        new Setting(containerEl)
            .setName('Summarization Model')
            .setDesc('The model used for text summarization.')
            .addDropdown(dropdown => {
                this.plugin.availableModels.forEach(model => {
                    dropdown.addOption(model, model);
                });

                dropdown
                    .setValue(this.plugin.settings.selectedModel || DEFAULT_SETTINGS.selectedModel)
                    .onChange(async (value) => {
                        this.plugin.settings.selectedModel = value;
                        await this.plugin.saveSettings();
                    });
            });
    }
}
