import { AnalysisOptionsModal } from '../main';
import { App, TFolder } from 'obsidian';
import userEvent from '@testing-library/user-event';

jest.mock('obsidian');
jest.mock('p-limit', () => () => (fn: any) => fn);
jest.mock('prompts/retrospective-summary.prompt', () => ({ RETROSPECTIVE_ANALYSIS_PROMPT: '' }));

describe('AnalysisOptionsModal', () => {
  it('calls onSubmit with folder and filename on confirm', async () => {
    const app = new App();
    app.vault.getAllLoadedFiles = () => [new TFolder('folder1'), new TFolder('folder2')];
    const onSubmit = jest.fn();
    const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, onSubmit);
    modal.open();

    const confirmButton = modal.contentEl.querySelector('button')!;
    await userEvent.click(confirmButton);

    expect(onSubmit).toHaveBeenCalledWith('folder1', 'summary.md');
  });

  it('calls onSubmit with null on cancel', async () => {
    const app = new App();
    app.vault.getAllLoadedFiles = () => [new TFolder('folder1')];
    const onSubmit = jest.fn();
    const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, onSubmit);
    modal.open();

    const buttons = modal.contentEl.querySelectorAll('button');
    const cancelButton = buttons[1];
    await userEvent.click(cancelButton);

    expect(onSubmit).toHaveBeenCalledWith(null, 'summary.md');
  });
});
