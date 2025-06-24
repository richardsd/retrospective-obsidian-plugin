import { TFile } from 'obsidian';

export interface NoteContent {
	file: TFile;
	content: string;
}

export class SummaryService {
	constructor(
		private baseApiUrl: string,
		private apiKey: string
	) {}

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
