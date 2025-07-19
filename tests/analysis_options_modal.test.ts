import { AnalysisOptionsModal } from '../main';
import { App, TFolder, TFile, TAbstractFile } from 'obsidian';
import userEvent from '@testing-library/user-event';

jest.mock('obsidian');
jest.mock('p-limit', () => () => (fn: (...args: unknown[]) => unknown) => fn);
jest.mock('prompts/analysis-prompts');

describe('AnalysisOptionsModal', () => {
	it('calls onSubmit with selected notes on confirm', async () => {
		const app = new App();
		const folder = new TFolder('folder1');
		const note1 = new TFile('folder1/n1.md');
		const note2 = new TFile('folder1/n2.md');
		folder.children.push(note1, note2);
		(app.vault.files as Record<string, TAbstractFile>)['folder1'] = folder;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n1.md'] = note1;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n2.md'] = note2;
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const summary = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary);
		const checkboxes = modal.contentEl.querySelectorAll('.note-entry input[type="checkbox"]');
		const cb0 = checkboxes[0] as HTMLInputElement;
		cb0.checked = false;
		cb0.dispatchEvent(new Event('change'));

		const confirmButton = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirmButton);

		expect(onSubmit).toHaveBeenCalledWith('folder1', 'summary.md', 'detailed', ['n2.md']);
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

		expect(onSubmit).toHaveBeenCalledWith(null, 'summary.md', 'detailed', []);
	});

	it('notes list is collapsed by default', () => {
		const app = new App();
		const folder = new TFolder('folder1');
		(app.vault.files as Record<string, TAbstractFile>)['folder1'] = folder;
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const details = modal.contentEl.querySelector('details');
		expect(details?.hasAttribute('open')).toBe(false);
	});

	it('select/unselect all toggles every note', async () => {
		const app = new App();
		const folder = new TFolder('folder1');
		const note1 = new TFile('folder1/n1.md');
		const note2 = new TFile('folder1/n2.md');
		folder.children.push(note1, note2);
		(app.vault.files as Record<string, TAbstractFile>)['folder1'] = folder;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n1.md'] = note1;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n2.md'] = note2;
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const summary = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary);

		const toggleAll = modal.contentEl.querySelector('.select-all-row input[type="checkbox"]') as HTMLInputElement;
		toggleAll.checked = false;
		toggleAll.dispatchEvent(new Event('change'));

		const confirm = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirm);

		expect(onSubmit).toHaveBeenCalledWith('folder1', 'summary.md', 'detailed', []);

		// toggle back to select all
		modal.display();
		const summary2 = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary2);
		const toggleAll2 = modal.contentEl.querySelector('.select-all-row input[type="checkbox"]') as HTMLInputElement;
		toggleAll2.checked = true;
		toggleAll2.dispatchEvent(new Event('change'));
		const confirm2 = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirm2);

		expect(onSubmit).toHaveBeenLastCalledWith('folder1', 'summary.md', 'detailed', ['n1.md', 'n2.md']);
	});

	it('select/unselect all toggles every note when clicking label', async () => {
		const app = new App();
		const folder = new TFolder('folder1');
		const note1 = new TFile('folder1/n1.md');
		const note2 = new TFile('folder1/n2.md');
		folder.children.push(note1, note2);
		(app.vault.files as Record<string, TAbstractFile>)['folder1'] = folder;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n1.md'] = note1;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n2.md'] = note2;
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const summary = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary);

		const toggleLabel = modal.contentEl.querySelector('.select-all-row span') as HTMLElement;
		await userEvent.click(toggleLabel);

		const confirm = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirm);

		expect(onSubmit).toHaveBeenCalledWith('folder1', 'summary.md', 'detailed', []);

		modal.display();
		const summary2 = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary2);
		const toggleLabel2 = modal.contentEl.querySelector('.select-all-row span') as HTMLElement;
		await userEvent.click(toggleLabel2); // unselect all
		await userEvent.click(toggleLabel2); // select all
		const confirm2 = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirm2);

		expect(onSubmit).toHaveBeenLastCalledWith('folder1', 'summary.md', 'detailed', ['n1.md', 'n2.md']);
	});

	it('orders notes alphabetically by name', async () => {
		const app = new App();
		const folder = new TFolder('folder1');
		const noteA = new TFile('folder1/2025-10-02.md');
		const noteB = new TFile('folder1/2025-09-01.md');
		const noteC = new TFile('folder1/2025-11-15.md');
		folder.children.push(noteA, noteB, noteC);
		(app.vault.files as Record<string, TAbstractFile>)['folder1'] = folder;
		(app.vault.files as Record<string, TAbstractFile>)[noteA.path] = noteA;
		(app.vault.files as Record<string, TAbstractFile>)[noteB.path] = noteB;
		(app.vault.files as Record<string, TAbstractFile>)[noteC.path] = noteC;
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const summary = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary);
		const names = Array.from(modal.contentEl.querySelectorAll('.note-entry span')).map(label => label.textContent);
		expect(names).toEqual(['2025-09-01.md', '2025-10-02.md', '2025-11-15.md']);
	});

	it('toggles note selection when clicking its name', async () => {
		const app = new App();
		const folder = new TFolder('folder1');
		const note1 = new TFile('folder1/n1.md');
		const note2 = new TFile('folder1/n2.md');
		folder.children.push(note1, note2);
		(app.vault.files as Record<string, TAbstractFile>)['folder1'] = folder;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n1.md'] = note1;
		(app.vault.files as Record<string, TAbstractFile>)['folder1/n2.md'] = note2;
		const onSubmit = jest.fn();
		const modal = new AnalysisOptionsModal(app, 'folder1', 'summary.md', false, 'detailed', ['detailed'], onSubmit);
		modal.open();

		const summary = modal.contentEl.querySelector('details > summary') as HTMLElement;
		await userEvent.click(summary);
		const labels = modal.contentEl.querySelectorAll('.note-entry span');
		await userEvent.click(labels[0]);

		const confirmButton = modal.contentEl.querySelector('button')!;
		await userEvent.click(confirmButton);

		expect(onSubmit).toHaveBeenCalledWith('folder1', 'summary.md', 'detailed', ['n2.md']);
	});
});
