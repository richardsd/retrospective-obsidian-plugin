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
