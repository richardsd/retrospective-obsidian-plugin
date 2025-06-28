import { PromptManagerModal } from '../src/modals/PromptManagerModal';
import { App } from 'obsidian';
import { DEFAULT_ANALYSIS_PROMPTS } from 'prompts/analysis-prompts';
import { fireEvent } from '@testing-library/dom';

interface MockConfirm {
	message: string;
	onYes: () => void;
	open: jest.Mock;
}

interface PluginMock {
	prompts: Record<string, string>;
	settings: { customPrompts: Record<string, string> };
	availableAnalysisTypes: string[];
	saveSettings: jest.Mock;
}

jest.mock('../src/modals/ConfirmModal', () => {
	const modalInstances: MockConfirm[] = [];
	return {
		modalInstances,
		ConfirmModal: jest.fn().mockImplementation((_app: unknown, message: string, onYes: () => void) => {
			const instance: MockConfirm = { message, onYes, open: jest.fn() };
			modalInstances.push(instance);
			return instance;
		}),
	};
});

jest.mock('obsidian');
jest.mock('prompts/analysis-prompts', () => ({
	DEFAULT_ANALYSIS_PROMPTS: { detailed: 'd1', concise: 'c1' },
}));

const { modalInstances } = jest.requireMock('../src/modals/ConfirmModal') as {
	modalInstances: MockConfirm[];
};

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

	it('confirms before resetting prompt', () => {
		const app = new App();
		const plugin: PluginMock = {
			prompts: { detailed: 'custom', concise: mockedPrompts.concise },
			settings: { customPrompts: { detailed: 'custom' } },
			availableAnalysisTypes: Object.keys(mockedPrompts),
			saveSettings: jest.fn(),
		};
		const modal = new PromptManagerModal(app, plugin);
		modal.open();
		const resetBtn = modal.contentEl.querySelector('[data-icon="rotate-ccw"]') as HTMLButtonElement;
		resetBtn.click();
		const confirm = modalInstances.pop()!;
		expect(confirm.message).toContain('Reset "detailed"');
		expect(confirm.open).toHaveBeenCalled();
		confirm.onYes();
		expect(plugin.prompts.detailed).toBe(mockedPrompts.detailed);
		expect(plugin.settings.customPrompts.detailed).toBeUndefined();
	});

	it('renames prompt with Enter key', async () => {
		const app = new App();
		const plugin: PluginMock = {
			prompts: { old: 'text' },
			settings: { customPrompts: {} },
			availableAnalysisTypes: ['old'],
			saveSettings: jest.fn().mockResolvedValue(undefined),
		};
		const modal = new PromptManagerModal(app, plugin);
		const nameEl = document.createElement('div');
		const controlEl = document.createElement('div');
		const setting = {
			nameEl,
			controlEl,
			addExtraButton(
				cb: (comp: {
					setIcon: () => unknown;
					setTooltip: () => unknown;
					onClick: (fn: () => void) => unknown;
				}) => void
			) {
				const button = document.createElement('button');
				cb({
					setIcon() {
						return this;
					},
					setTooltip() {
						return this;
					},
					onClick(fn: () => void) {
						button.addEventListener('click', fn);
						return this;
					},
				});
				controlEl.appendChild(button);
				return this;
			},
		} as unknown as Setting;
		modal.renamePrompt('old', setting);
		const input = nameEl.querySelector('input') as HTMLInputElement;
		input.value = 'new';
		fireEvent.keyDown(input, { key: 'Enter' });
		await Promise.resolve();
		expect(plugin.prompts.new).toBe('text');
		expect(plugin.prompts.old).toBeUndefined();
	});

	it('cancels rename with Escape key', () => {
		const app = new App();
		const plugin: PluginMock = {
			prompts: { old: 'text' },
			settings: { customPrompts: {} },
			availableAnalysisTypes: ['old'],
			saveSettings: jest.fn(),
		};
		const modal = new PromptManagerModal(app, plugin);
		const nameEl = document.createElement('div');
		const controlEl = document.createElement('div');
		const setting = {
			nameEl,
			controlEl,
			addExtraButton(
				cb: (comp: {
					setIcon: () => unknown;
					setTooltip: () => unknown;
					onClick: (fn: () => void) => unknown;
				}) => void
			) {
				const button = document.createElement('button');
				cb({
					setIcon() {
						return this;
					},
					setTooltip() {
						return this;
					},
					onClick(fn: () => void) {
						button.addEventListener('click', fn);
						return this;
					},
				});
				controlEl.appendChild(button);
				return this;
			},
		} as unknown as Setting;
		modal.renamePrompt('old', setting);
		const input = nameEl.querySelector('input') as HTMLInputElement;
		input.value = 'new';
		const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
		const stopSpy = jest.spyOn(event, 'stopPropagation');
		input.dispatchEvent(event);
		expect(stopSpy).toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(true);
		expect(plugin.prompts.old).toBe('text');
		expect(plugin.prompts.new).toBeUndefined();
	});

	it('registers and cleans up scope handlers while renaming', () => {
		const app = new App();
		const plugin: PluginMock = {
			prompts: { old: 'text' },
			settings: { customPrompts: {} },
			availableAnalysisTypes: ['old'],
			saveSettings: jest.fn(),
		};
		const modal = new PromptManagerModal(app, plugin);
		const nameEl = document.createElement('div');
		const controlEl = document.createElement('div');
		const setting = {
			nameEl,
			controlEl,
			addExtraButton(
				cb: (comp: {
					setIcon: () => unknown;
					setTooltip: () => unknown;
					onClick: (fn: () => void) => unknown;
				}) => void
			) {
				const button = document.createElement('button');
				cb({
					setIcon() {
						return this;
					},
					setTooltip() {
						return this;
					},
					onClick(fn: () => void) {
						button.addEventListener('click', fn);
						return this;
					},
				});
				controlEl.appendChild(button);
				return this;
			},
		} as unknown as Setting;

		modal.renamePrompt('old', setting);
		expect(Object.keys(modal.scope.handlers)).toEqual(expect.arrayContaining(['Escape', 'Enter']));
		const input = nameEl.querySelector('input') as HTMLInputElement;
		const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
		input.dispatchEvent(event);
		expect(Object.keys(modal.scope.handlers).length).toBe(0);
	});
});
