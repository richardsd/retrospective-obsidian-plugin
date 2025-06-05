import { Plugin } from 'obsidian';

export interface RetrospectivePluginSettings {
	baseApiUrl: string;
	apiKey: string;
	selectedModel: string;
}

export const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	baseApiUrl: 'http://127.0.0.1:1234',
	apiKey: '',
	selectedModel: '',
};

export async function loadSettings(plugin: Plugin): Promise<RetrospectivePluginSettings> {
	return Object.assign({}, DEFAULT_SETTINGS, await plugin.loadData());
}

export async function saveSettings(plugin: Plugin, settings: RetrospectivePluginSettings): Promise<void> {
	await plugin.saveData(settings);
}
