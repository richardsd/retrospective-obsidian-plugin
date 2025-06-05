import { TFile } from 'obsidian';
import { RETROSPECTIVE_ANALYSIS_PROMPT } from '../prompts/retrospective-summary.prompt';

export async function fetchAvailableModels(baseApiUrl: string): Promise<string[]> {
	const response = await fetch(`${baseApiUrl}/v1/models`);
	if (!response.ok) {
		throw new Error('Failed to fetch available models');
	}
	const data = await response.json();
	return data.data.map((model: { id: string }) => model.id);
}

interface FetchSummaryOptions {
	baseApiUrl: string;
	apiKey: string;
	model: string;
	contentByNote: { file: TFile; content: string }[];
	stream?: boolean;
	signal?: AbortSignal;
}

export async function fetchSummary({
	baseApiUrl,
	apiKey,
	model,
	contentByNote,
	stream = false,
	signal,
}: FetchSummaryOptions): Promise<Response> {
	return fetch(`${baseApiUrl}/v1/chat/completions`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${apiKey}`,
		},
		body: JSON.stringify({
			model,
			messages: [
				{
					role: 'user',
					content: [
						RETROSPECTIVE_ANALYSIS_PROMPT,
						contentByNote.map(note => `note_file_path: ${note.file.name}\n${note.content}`).join('\n\n'),
					].join('\n'),
				},
			],
			stream,
		}),
		signal,
	});
}
