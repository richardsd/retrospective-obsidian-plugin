import RetrospectivePlugin, { RetrospectiveSettingTab } from '../main';
import { App, TFolder, TFile } from 'obsidian';
import userEvent from '@testing-library/user-event';

jest.mock('obsidian');
jest.mock('p-limit', () => () => (fn: (...args: unknown[]) => unknown) => fn);
jest.mock('prompts/retrospective-summary.prompt', () => ({ RETROSPECTIVE_ANALYSIS_PROMPT: '' }));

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

	it('refreshes models when refresh button clicked', async () => {
		const container = document.createElement('div');
		const tab = new RetrospectiveSettingTab(app, plugin);
		tab.containerEl = container;
		const refreshSpy = jest.spyOn(plugin, 'refreshAvailableModels').mockResolvedValue();

		tab.display();

		const refreshButton = Array.from(container.querySelectorAll('button')).find(
			btn => btn.textContent === 'Refresh'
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
			btn => btn.textContent === 'Refresh'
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
		).generateSummary('path/summary.md', [{ file: new TFile('note.md'), content: 'c' }]);

		expect(summaryFile.content).toBe('existing');
	});
});
