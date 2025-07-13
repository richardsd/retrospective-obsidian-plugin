import { PromptManagerModal } from '../main';
import { App } from 'obsidian';
import { DEFAULT_ANALYSIS_PROMPTS } from 'prompts/analysis-prompts';

interface PluginMock {
	prompts: Record<string, string>;
	settings: { customPrompts: Record<string, string> };
	availableAnalysisTypes: string[];
	saveSettings: jest.Mock;
}

jest.mock('../src/modals/ConfirmModal.ts', () => {
	return {
		__esModule: true,
		ConfirmModal: jest.fn().mockImplementation((_app: unknown, _msg: string, onYes: () => void) => {
			onYes();
			return { open: jest.fn() };
		}),
	};
});
jest.mock('p-limit', () => () => (fn: (...args: unknown[]) => unknown) => fn);

jest.mock('obsidian');
jest.mock('prompts/analysis-prompts');

const mockedPrompts = DEFAULT_ANALYSIS_PROMPTS;

describe('PromptManagerModal', () => {
	it('hides reset icon when default prompt is unchanged', () => {
		const app = new App();
		const plugin: PluginMock = {
			prompts: { ...mockedPrompts },
			settings: { customPrompts: {} },
			availableAnalysisTypes: Object.keys(mockedPrompts),
			saveSettings: jest.fn(),
		};
		const modal = new PromptManagerModal(app, plugin);
		modal.open();
		const resetBtns = modal.contentEl.querySelectorAll('[data-icon="rotate-ccw"]');
		expect(resetBtns.length).toBe(0);
	});

	it('shows reset icon when default prompt is changed', () => {
		const app = new App();
		const plugin: PluginMock = {
			prompts: { detailed: 'custom', concise: mockedPrompts.concise },
			settings: { customPrompts: { detailed: 'custom' } },
			availableAnalysisTypes: Object.keys(mockedPrompts),
			saveSettings: jest.fn(),
		};
		const modal = new PromptManagerModal(app, plugin);
		modal.open();
		const resetBtns = modal.contentEl.querySelectorAll('[data-icon="rotate-ccw"]');
		expect(resetBtns.length).toBe(1);
	});
});
