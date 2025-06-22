import { AnalysisOptionsModal } from '../main';
import { App, TFolder } from 'obsidian';
import userEvent from '@testing-library/user-event';

jest.mock('obsidian');
jest.mock('p-limit', () => () => (fn: (...args: unknown[]) => unknown) => fn);
jest.mock('prompts/analysis-prompts', () => ({
	DEFAULT_ANALYSIS_PROMPTS: { detailed: '' },
	ANALYSIS_PROMPTS: { detailed: '' },
}));

describe('AnalysisOptionsModal', () => {
	it('calls onSubmit with folder and filename on confirm', async () => {
		const app = new App();
		app.vault.getAllLoadedFiles = () => [new TFolder('folder1'), new TFolder('folder2')];
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const confirmButton = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirmButton);

		expect(onSubmit).toHaveBeenCalledWith('folder1', 'summary.md', 'detailed');
	});

	it('uses updated folder when input value changes', async () => {
		const app = new App();
		app.vault.getAllLoadedFiles = () => [new TFolder('folder1'), new TFolder('folder2')];
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const input = modal.contentEl.querySelector('input[data-folder-input]') as HTMLInputElement;
		input.value = 'folder2';
		input.dispatchEvent(new Event('change'));

		const confirmButton = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirmButton);

		expect(onSubmit).toHaveBeenCalledWith('folder2', 'summary.md', 'detailed');
	});

	it('calls onSubmit with null on cancel', async () => {
		const app = new App();
		app.vault.getAllLoadedFiles = () => [new TFolder('folder1')];
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const buttons = modal.contentEl.querySelectorAll('button');
		const cancelButton = buttons[1];
		await userEvent.click(cancelButton);

		expect(onSubmit).toHaveBeenCalledWith(null, 'summary.md', 'detailed');
	});
});
