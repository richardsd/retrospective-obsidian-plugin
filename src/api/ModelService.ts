/**
 * Simple wrapper around the `/v1/models` endpoint of the summarisation API.
 * It is responsible for retrieving a list of available models so the plugin
 * can present them in the settings screen.
 */
export class ModelService {
	constructor(
		private baseApiUrl: string,
		private apiKey: string
	) {}

	setApiKey(apiKey: string) {
		this.apiKey = apiKey;
	}

	setBaseApiUrl(url: string) {
		this.baseApiUrl = url;
	}

	/**
	 * Fetches the list of models supported by the remote API.
	 *
	 * @returns Promise resolving to an array of model identifiers.
	 * @throws Error when the request fails or returns a non OK status.
	 */
	async fetchAvailableModels(): Promise<string[]> {
		const headers: Record<string, string> = {};
		if (this.apiKey) {
			headers['Authorization'] = `Bearer ${this.apiKey}`;
		}
		const response = await fetch(`${this.baseApiUrl}/v1/models`, { headers });
		if (!response.ok) {
			throw new Error('Failed to fetch available models');
		}
		const data = await response.json();
		return data.data.map((model: { id: string }) => model.id);
	}
}
