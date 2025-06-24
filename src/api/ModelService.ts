export class ModelService {
	constructor(private baseApiUrl: string) {}

	async fetchAvailableModels(): Promise<string[]> {
		const response = await fetch(`${this.baseApiUrl}/v1/models`);
		if (!response.ok) {
			throw new Error('Failed to fetch available models');
		}
		const data = await response.json();
		return data.data.map((model: { id: string }) => model.id);
	}
}
