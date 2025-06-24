export interface RetrospectivePluginSettings {
	baseApiUrl: string;
	apiKey: string;
	selectedModel: string;
	retrospectiveFilename: string;
	alwaysUseDefaultFilename: boolean;
	analysisType: string;
	customPrompts: Record<string, string>;
}

export const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	baseApiUrl: 'http://127.0.0.1:1234',
	apiKey: '',
	selectedModel: '',
	retrospectiveFilename: 'Retrospective Insights.md',
	alwaysUseDefaultFilename: false,
	analysisType: 'detailed',
	customPrompts: {},
};
