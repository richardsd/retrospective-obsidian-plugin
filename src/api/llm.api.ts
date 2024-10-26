import { RetrospectivePluginSettings } from '../settings/settings.data';
import { RETROSPECTIVE_ANALYSIS_PROMPT } from '../prompts/retrospective-summary.prompt';
import { TFile } from 'obsidian';
import { Logger } from '../utils/logger';

interface ModelResponse {
    data: { id: string }[];
}

export class ApiClient {
    constructor(
        private settings: RetrospectivePluginSettings,
        private signal?: AbortSignal
    ) {}

    /**
     * Fetches available models from the API.
     */
    async fetchModels(): Promise<string[]> {
        try {
            const response = await fetch(`${this.settings.baseApiUrl}/v1/models`, { signal: this.signal });
            if (!response.ok) {
                throw new Error('Failed to fetch available models');
            }
            const data: ModelResponse = await response.json();
            return data.data.map(model => model.id);
        } catch (error) {
            Logger.error('Error fetching models:', error);
            throw error;
        }
    }

    /**
     * Fetches summary from the API.
     */
    async fetchSummary(contentByNote: { file: TFile; content: string; }[], stream: boolean = false): Promise<Response> {
        try {
            return await fetch(`${this.settings.baseApiUrl}/v1/chat/completions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.settings.apiKey}`
                },
                body: JSON.stringify({
                    "model": this.settings.selectedModel,
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                RETROSPECTIVE_ANALYSIS_PROMPT,
                                contentByNote.map(note => `note_file_path: ${note.file.name}\n${note.content}`).join("\n\n"),
                            ].join("\n")
                        }
                    ],
                    "stream": stream
                }),
                signal: this.signal,
            });
        } catch (error) {
            Logger.error('Error fetching summary:', error);
            throw error;
        }
    }
}
