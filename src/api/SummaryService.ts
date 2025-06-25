import { TFile } from 'obsidian';

/** Represents the text content of a single note within the vault. */
export interface NoteContent {
        file: TFile;
        content: string;
}

/**
 * Client responsible for communicating with the summarisation API.
 * A new instance is created whenever the base URL or API key changes.
 */
export class SummaryService {
        constructor(
                private baseApiUrl: string,
                private apiKey: string
        ) {}

        /**
         * Sends the provided notes to the API using the supplied prompt and
         * returns the raw streaming Response object.
         */
        async fetchSummary(
                selectedModel: string,
                prompt: string,
                notes: NoteContent[],
                signal?: AbortSignal,
                stream = false
        ): Promise<Response> {
                const response = await fetch(`${this.baseApiUrl}/v1/chat/completions`, {
                        method: 'POST',
                        headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${this.apiKey}`,
                        },
                        body: JSON.stringify({
                                model: selectedModel,
                                messages: [
                                        {
                                                role: 'user',
                                                content: [
                                                        prompt,
                                                        notes.map(n => `note_file_path: ${n.file.name}\n${n.content}`).join('\n\n'),
                                                ].join('\n'),
                                        },
                                ],
                                stream,
                        }),
                        signal,
                });

                if (!response.ok) {
                        let detailedMessage = response.statusText;
                        try {
                                const data = await response.json();
                                if (data.error?.message) detailedMessage = data.error.message;
                        } catch {
                                try {
                                        detailedMessage = await response.text();
                                } catch {
                                        // ignore
                                }
                        }
                        console.error(`Summarization request failed ${response.status}: ${detailedMessage}`);
                        throw new Error('Summarization service not available. Try again later.');
                }

                return response;
        }
}
