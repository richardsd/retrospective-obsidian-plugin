import { PromptManagerModal } from '../prompt-manager-modal';
import { App } from 'obsidian';
import { DEFAULT_ANALYSIS_PROMPTS } from 'prompts/analysis-prompts';

jest.mock('obsidian');
jest.mock('prompts/analysis-prompts', () => ({
	DEFAULT_ANALYSIS_PROMPTS: { detailed: 'd1', concise: 'c1' },
}));

const mockedPrompts = require('prompts/analysis-prompts').DEFAULT_ANALYSIS_PROMPTS;

describe('PromptManagerModal', () => {
	it('hides reset icon when default prompt is unchanged', () => {
		const app = new App();
		const plugin: any = {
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
		const plugin: any = {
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
