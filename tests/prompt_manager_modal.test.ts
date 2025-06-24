import { PromptManagerModal } from '../src/modals/PromptManagerModal';
import { App } from 'obsidian';
import { DEFAULT_ANALYSIS_PROMPTS } from 'prompts/analysis-prompts';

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
    ConfirmModal: jest
      .fn()
      .mockImplementation((_app: unknown, message: string, onYes: () => void) => {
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
});
