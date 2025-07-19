import { ModelService } from '../src/api/ModelService';

describe('ModelService', () => {
	it('sends API key when fetching models', async () => {
		const mockFetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
		global.fetch = mockFetch as unknown as typeof fetch;
		const service = new ModelService('http://localhost', 'secret');
		await service.fetchAvailableModels();
		expect(mockFetch).toHaveBeenCalledWith('http://localhost/v1/models', {
			headers: { Authorization: 'Bearer secret' },
		});
	});

	it('omits Authorization header when api key is empty', async () => {
		const mockFetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
		global.fetch = mockFetch as unknown as typeof fetch;
		const service = new ModelService('http://localhost', '');
		await service.fetchAvailableModels();
		expect(mockFetch).toHaveBeenCalledWith('http://localhost/v1/models', { headers: {} });
	});

	it('updates API key after creation', async () => {
		const mockFetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
		global.fetch = mockFetch as unknown as typeof fetch;
		const service = new ModelService('http://localhost', 'old');
		service.setApiKey('new');
		await service.fetchAvailableModels();
		expect(mockFetch).toHaveBeenCalledWith('http://localhost/v1/models', {
			headers: { Authorization: 'Bearer new' },
		});
	});

	it('updates API url after creation', async () => {
		const mockFetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
		global.fetch = mockFetch as unknown as typeof fetch;
		const service = new ModelService('http://old', 'key');
		service.setBaseApiUrl('http://new');
		await service.fetchAvailableModels();
		expect(mockFetch).toHaveBeenCalledWith('http://new/v1/models', {
			headers: { Authorization: 'Bearer key' },
		});
	});
});
