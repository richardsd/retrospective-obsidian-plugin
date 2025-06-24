import RetrospectivePlugin, { RetrospectiveSettingTab } from '../main';
import { App, TFolder, TFile } from 'obsidian';
import userEvent from '@testing-library/user-event';
import { TextEncoder, TextDecoder } from 'util';

(global as unknown as { TextEncoder: typeof TextEncoder }).TextEncoder = TextEncoder;
(global as unknown as { TextDecoder: typeof TextDecoder }).TextDecoder = TextDecoder;

jest.mock('obsidian');
jest.mock('p-limit', () => () => (fn: (...args: unknown[]) => unknown) => fn);
jest.mock('prompts/analysis-prompts', () => ({
	DEFAULT_ANALYSIS_PROMPTS: { detailed: '' },
	ANALYSIS_PROMPTS: { detailed: '' },
}));
interface MockModalInstance {
	onRetry: () => void;
	onEditApiKey: () => void;
	onCancel: () => void;
	open: jest.Mock;
}

jest.mock('../src/modals/SummarizationFailedModal', () => {
	const modalInstances: MockModalInstance[] = [];
	return {
		modalInstances,
		SummarizationFailedModal: jest
			.fn()
			.mockImplementation(
				(_app: unknown, _msg: string, onRetry: () => void, onEdit: () => void, onCancel: () => void) => {
					const instance: MockModalInstance = {
						onRetry,
						onEditApiKey: onEdit,
						onCancel,
						open: jest.fn(),
					};
					modalInstances.push(instance);
					return instance;
				}
			),
	};
});
const { modalInstances } = jest.requireMock('../src/modals/SummarizationFailedModal') as {
	modalInstances: MockModalInstance[];
};

describe('RetrospectivePlugin core features', () => {
	let app: App;
	let plugin: RetrospectivePlugin;

	beforeEach(() => {
		app = new App();
		plugin = new RetrospectivePlugin(app);
		// basic settings
		plugin.settings = {
			baseApiUrl: 'http://localhost',
			apiKey: '',
			selectedModel: '',
			retrospectiveFilename: 'summary.md',
			alwaysUseDefaultFilename: false,
			analysisType: 'detailed',
			customPrompts: {},
		};
	});

	it('fetches available models and selects default', async () => {
		const models = { data: [{ id: 'gpt-4' }, { id: 'gemma' }] };
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => models });
		plugin.saveSettings = jest.fn();
		await (plugin as unknown as { fetchAvailableModels(): Promise<void> }).fetchAvailableModels();
		expect(plugin.availableModels).toEqual(['gpt-4', 'gemma']);
		expect(plugin.settings.selectedModel).toBe('gpt-4');
		expect(plugin.saveSettings).toHaveBeenCalled();
	});

	it('clears selected model when no models returned', async () => {
		const models = { data: [] };
		plugin.settings.selectedModel = 'gpt-4';
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => models });
		plugin.saveSettings = jest.fn();
		await (plugin as unknown as { fetchAvailableModels(): Promise<void> }).fetchAvailableModels();
		expect(plugin.availableModels).toEqual([]);
		expect(plugin.settings.selectedModel).toBe('');
		expect(plugin.saveSettings).toHaveBeenCalled();
	});

	it('collects notes in folder excluding summary file', () => {
		const folder = new TFolder('path');
		const note1 = new TFile('path/1.md');
		const note2 = new TFile('path/2.md');
		const summary = new TFile('path/summary.md');
		folder.children.push(note1, note2, summary);
		app.vault.files['path'] = folder;
		const result = (
			plugin as unknown as {
				getNotesInFolder(path: string, summaryFilename: string): TFile[];
			}
		).getNotesInFolder('path', 'summary.md');
		expect(result).toEqual([note1, note2]);
	});

	it('appends content to file', async () => {
		const file = new TFile('path/file.md', 'a');
		app.vault.files['path/file.md'] = file;
		await (
			plugin as unknown as {
				appendToFile(path: string, content: string): Promise<void>;
			}
		).appendToFile('path/file.md', 'b');
		expect(file.content).toBe('a\nb');
	});

	it('appends streamed summary to existing content', async () => {
		const existing = new TFile('path/summary.md', 'orig');
		app.vault.files['path/summary.md'] = existing;

		plugin.summaryFilePath = 'path/summary.md';
		plugin.originalSummaryContent = 'orig';
		plugin.summaryFileWasCreated = false;
		plugin.appendToExistingFile = true;

		const encoded = new TextEncoder().encode('data: {"choices":[{"delta":{"content":"new"}}]}\n');
		(plugin as unknown as { fetchSummary: () => Promise<unknown> }).fetchSummary = jest.fn().mockResolvedValue({
			body: {
				getReader: () => ({
					read: jest
						.fn()
						.mockResolvedValueOnce({ done: false, value: encoded })
						.mockResolvedValueOnce({ done: true, value: undefined }),
				}),
			},
			ok: true,
		});

		await (
			plugin as unknown as {
				generateSummary(path: string, content: { file: TFile; content: string }[]): Promise<void>;
			}
		).generateSummary('path/summary.md', [{ file: new TFile('n.md'), content: 'c' }]);

		expect(existing.content).toBe('orig\nnew\n\n---\n*This summary was AI-assisted.*');
	});

	it('toggles button disabled state', () => {
		const btn = document.createElement('button');
		(
			plugin as unknown as {
				toggleButtonState(btn: HTMLElement, disabled: boolean): void;
			}
		).toggleButtonState(btn, true);
		expect(btn.getAttribute('aria-disabled')).toBe('true');
		expect(btn.classList.contains('in-progress')).toBe(true);
		(
			plugin as unknown as {
				toggleButtonState(btn: HTMLElement, disabled: boolean): void;
			}
		).toggleButtonState(btn, false);
		expect(btn.getAttribute('aria-disabled')).toBe('false');
		expect(btn.classList.contains('in-progress')).toBe(false);
	});

	it('renders RetrospectiveSettingTab', () => {
		const container = document.createElement('div');
		const tab = new RetrospectiveSettingTab(app, plugin);
		tab.containerEl = container;
		expect(() => tab.display()).not.toThrow();
	});

	it('masks API key input by default and toggles visibility', async () => {
		const container = document.createElement('div');
		const tab = new RetrospectiveSettingTab(app, plugin);
		plugin.settings.apiKey = 'secret';
		tab.containerEl = container;
		tab.display();

		const apiKeyInput = container.querySelector('input[type="password"]') as HTMLInputElement;
		expect(apiKeyInput).toBeTruthy();
		expect(apiKeyInput.value).toBe('secret');

		const toggleButton = Array.from(container.querySelectorAll('button')).find(
			btn => btn.getAttribute('aria-label') === 'Toggle API key visibility'
		) as HTMLButtonElement;

		await userEvent.click(toggleButton);

		expect(apiKeyInput.type).toBe('text');
		expect(apiKeyInput.value).toBe('secret');

		tab.display();
		const newInput = Array.from(container.querySelectorAll('input')).find(
			i => (i as HTMLInputElement).value === 'secret'
		) as HTMLInputElement;
		expect(newInput.type).toBe('text');
		expect(newInput.value).toBe('secret');
	});

	it('refreshes models when refresh button clicked', async () => {
		const container = document.createElement('div');
		const tab = new RetrospectiveSettingTab(app, plugin);
		tab.containerEl = container;
		const refreshSpy = jest.spyOn(plugin, 'refreshAvailableModels').mockResolvedValue();

		tab.display();

		const refreshButton = Array.from(container.querySelectorAll('button')).find(
			btn => btn.getAttribute('aria-label') === 'Refresh models'
		) as HTMLButtonElement;

		await userEvent.click(refreshButton);
		expect(refreshSpy).toHaveBeenCalled();
	});

	it('clears dropdown when refresh returns no models', async () => {
		const container = document.createElement('div');
		const tab = new RetrospectiveSettingTab(app, plugin);
		tab.containerEl = container;
		plugin.availableModels = ['a'];
		plugin.settings.selectedModel = 'a';
		jest.spyOn(plugin, 'refreshAvailableModels').mockImplementation(async () => {
			plugin.availableModels = [];
			plugin.settings.selectedModel = '';
		});

		tab.display();
		let options = container.querySelectorAll('option');
		expect(options.length).toBe(1);

		const refreshButton = Array.from(container.querySelectorAll('button')).find(
			btn => btn.getAttribute('aria-label') === 'Refresh models'
		) as HTMLButtonElement;

		await userEvent.click(refreshButton);

		options = container.querySelectorAll('option');
		expect(options.length).toBe(0);
	});

	it('does not modify summary file when generation fails', async () => {
		const summaryFile = new TFile('path/summary.md', 'existing');
		app.vault.files['path/summary.md'] = summaryFile;

		(
			plugin as unknown as {
				fetchSummary: () => Promise<unknown>;
			}
		).fetchSummary = jest.fn().mockRejectedValue(new Error('fail'));

		await (
			plugin as unknown as {
				generateSummary(path: string, content: { file: TFile; content: string }[]): Promise<void>;
			}
		).generateSummary('path/summary.md', [{ file: new TFile('note.md'), content: 'c' }], 'detailed');

		expect(summaryFile.content).toBe('existing');
	});

	it('restores or removes summary file on cancel after failed generation', async () => {
		// existing file scenario
		const folder = new TFolder('path');
		const existing = new TFile('path/existing.md', 'orig');
		folder.children.push(existing);
		app.vault.files['path'] = folder;
		app.vault.files['path/existing.md'] = existing;

		existing.content = '*Loading summary...*';
		plugin.summaryFilePath = 'path/existing.md';
		plugin.originalSummaryContent = 'orig';
		plugin.summaryFileWasCreated = false;

		(
			plugin as unknown as {
				fetchSummary: () => Promise<unknown>;
			}
		).fetchSummary = jest.fn().mockRejectedValue(new Error('fail'));

		await (
			plugin as unknown as {
				generateSummary(path: string, content: { file: TFile; content: string }[]): Promise<void>;
			}
		).generateSummary('path/existing.md', [{ file: new TFile('n.md'), content: 'c' }], 'detailed');

		await modalInstances.pop().onCancel();
		expect((app.vault.getAbstractFileByPath('path/existing.md') as TFile).content).toBe('orig');

		// newly created file scenario
		const newFolder = new TFolder('new');
		app.vault.files['new'] = newFolder;
		const created = new TFile('new/summary.md', '*Loading summary...*');
		app.vault.files['new/summary.md'] = created;
		newFolder.children.push(created);

		plugin.summaryFilePath = 'new/summary.md';
		plugin.originalSummaryContent = null;
		plugin.summaryFileWasCreated = true;

		(
			plugin as unknown as {
				fetchSummary: () => Promise<unknown>;
			}
		).fetchSummary = jest.fn().mockRejectedValue(new Error('fail'));

		await (
			plugin as unknown as {
				generateSummary(path: string, content: { file: TFile; content: string }[]): Promise<void>;
			}
		).generateSummary('new/summary.md', [{ file: new TFile('n2.md'), content: 'c' }], 'detailed');

		await modalInstances.pop().onCancel();
		expect((app.vault.getAbstractFileByPath('new/summary.md') as TFile).content).toBe('*Loading summary...*');
	});

	it('keeps partial summary when canceling after stream error', async () => {
		const folder = new TFolder('partial');
		const existing = new TFile(
			'partial/summary.md',
			'*Loading summary...*\n\n---\n*This summary was AI-assisted.*'
		);
		folder.children.push(existing);
		app.vault.files['partial'] = folder;
		app.vault.files['partial/summary.md'] = existing;

		plugin.summaryFilePath = 'partial/summary.md';
		plugin.originalSummaryContent = 'orig';
		plugin.summaryFileWasCreated = false;

		const encoded = new TextEncoder().encode('data: {"choices":[{"delta":{"content":"part"}}]}\n');
		let calls = 0;
		(
			plugin as unknown as {
				fetchSummary: () => Promise<unknown>;
			}
		).fetchSummary = jest.fn().mockResolvedValue({
			body: {
				getReader: () => ({
					read: jest.fn().mockImplementation(async () => {
						calls++;
						if (calls === 1) {
							return { done: false, value: encoded };
						}
						throw new Error('stream fail');
					}),
				}),
			},
			ok: true,
		});

		await (
			plugin as unknown as {
				generateSummary(path: string, content: { file: TFile; content: string }[]): Promise<void>;
			}
		).generateSummary('partial/summary.md', [{ file: new TFile('n.md'), content: 'c' }], 'detailed');

		await modalInstances.pop().onCancel();
		expect(existing.content).toContain('part');
		expect(existing.content).not.toBe('orig');
	});

	it('shows in-progress state when retrying after failure', async () => {
		plugin.button = document.createElement('button');

		(plugin as unknown as { fetchSummary: () => Promise<unknown> }).fetchSummary = jest
			.fn()
			.mockRejectedValueOnce(new Error('fail'));

		await (
			plugin as unknown as {
				generateSummary(path: string, content: { file: TFile; content: string }[]): Promise<void>;
			}
		).generateSummary('retry/summary.md', [{ file: new TFile('n.md'), content: 'c' }], 'detailed');

		const modal = modalInstances.pop();

		let resolveFetch: (value: Response) => void = () => {};
		(plugin as unknown as { fetchSummary: () => Promise<Response> }).fetchSummary = jest.fn(
			() =>
				new Promise<Response>(resolve => {
					resolveFetch = resolve;
				})
		);

		modal.onRetry();

		expect(plugin.button.classList.contains('in-progress')).toBe(true);
		expect(plugin.button.getAttribute('aria-disabled')).toBe('true');
		expect(plugin.requestInProgress).toBe(true);

		resolveFetch({ ok: true } as Response);
		plugin.controller?.abort();
	});
});
