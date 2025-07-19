import { App, Modal, ButtonComponent, TFile } from 'obsidian';
import { FileManager } from '../utils/FileManager';
import { FolderSuggest } from '../ui/FolderSuggest';

/**
 * Presents options for selecting the analysis folder, file name and prompt
 * type. The user's choices are returned via the onSubmit callback.
 */
export class AnalysisOptionsModal extends Modal {
	onSubmit: (folder: string | null, filename: string, analysisType: string, selectedNotes: string[]) => void;
	defaultFolder?: string;
	defaultFilename: string;
	alwaysUseDefaultFilename: boolean;
	analysisType: string;
	analysisTypes: string[];

	fileManager: FileManager;

	notes: TFile[] = [];
	selectedNotes: Record<string, boolean> = {};

	/** References for cleanup */
	folderInput: HTMLInputElement | null = null;
	filenameInput: HTMLInputElement | null = null;
	renderNotes: (() => void) | null = null;

	/**
	 * Creates a new modal allowing the user to configure where the analysis
	 * summary should be written and which prompt to use.
	 */
	constructor(
		app: App,
		defaultFolder: string | undefined,
		defaultFilename: string,
		alwaysUseDefaultFilename: boolean,
		analysisType: string,
		analysisTypes: string[],
		onSubmit: (folder: string | null, filename: string, analysisType: string, selectedNotes: string[]) => void
	) {
		super(app);
		this.onSubmit = onSubmit;
		this.defaultFolder = defaultFolder;
		this.defaultFilename = defaultFilename;
		this.alwaysUseDefaultFilename = alwaysUseDefaultFilename;
		this.analysisType = analysisType;
		this.analysisTypes = analysisTypes;
		this.fileManager = new FileManager(app);
	}

	/** Populate the modal UI with all input fields and buttons. */
	display() {
		const { contentEl } = this;
		contentEl.empty();

		this.setTitle('Configure Analysis Output and Options');

		const container = contentEl.createDiv({ cls: 'analysis-options-container' });

		const folderRow = container.createDiv({ cls: 'option-row' });
		folderRow.createEl('label', { text: 'Analysis Folder' });
		const folderInput = folderRow.createEl('input', {
			type: 'text',
			cls: 'folder-input',
		});
		if (this.defaultFolder) {
			folderInput.value = this.defaultFolder;
		}
		new FolderSuggest(this.app, folderInput);
		folderInput.blur();
		setTimeout(() => folderInput.blur());
		this.folderInput = folderInput;

		let input: HTMLInputElement | null = null;
		if (!this.alwaysUseDefaultFilename) {
			const fileRow = container.createDiv({ cls: 'option-row' });
			fileRow.createEl('label', { text: 'Summary File Name' });
			input = fileRow.createEl('input', {
				type: 'text',
				value: this.defaultFilename,
			});
		}
		this.filenameInput = input;

		const typeRow = container.createDiv({ cls: 'option-row' });
		typeRow.createEl('label', { text: 'Analysis Type' });
		const typeSelect = typeRow.createEl('select');
		this.analysisTypes.forEach(type => {
			const option = typeSelect.createEl('option', { text: type });
			option.value = type;
		});
		typeSelect.value = this.analysisType;

		const notesDetails = container.createEl('details', { cls: 'notes-section' });
		notesDetails.createEl('summary', { text: 'Notes to Include' });
		const selectAllRow = notesDetails.createDiv({ cls: 'select-all-row' });
		const selectAllCheckbox = selectAllRow.createEl('input', {
			type: 'checkbox',
			attr: { id: 'select-all-checkbox' },
		}) as HTMLInputElement;
		selectAllCheckbox.checked = true;
		const selectAllLabel = selectAllRow.createEl('span', { text: 'Select/Unselect All' });
		selectAllLabel.addEventListener('click', () => {
			selectAllCheckbox.checked = !selectAllCheckbox.checked;
			selectAllCheckbox.dispatchEvent(new Event('change'));
		});
		const notesContainer = notesDetails.createDiv({ cls: 'notes-list' });

		const renderNotes = () => {
			notesContainer.empty();
			this.notes = this.fileManager.getNotesInFolder(
				folderInput.value,
				this.alwaysUseDefaultFilename ? this.defaultFilename : input?.value.trim() || this.defaultFilename
			);
			this.selectedNotes = {};
			this.notes.forEach(note => {
				const row = notesContainer.createDiv({ cls: 'note-entry' });
				const checkbox = row.createEl('input', { type: 'checkbox' }) as HTMLInputElement;
				checkbox.dataset.name = note.name;
				checkbox.checked = true;
				this.selectedNotes[note.name] = true;
				checkbox.addEventListener('change', () => {
					this.selectedNotes[note.name] = checkbox.checked;
					selectAllCheckbox.checked = Object.values(this.selectedNotes).every(v => v);
				});
				const label = row.createEl('span', { text: note.name });
				label.addEventListener('click', () => {
					checkbox.checked = !checkbox.checked;
					checkbox.dispatchEvent(new Event('change'));
				});
			});
			selectAllCheckbox.checked = Object.values(this.selectedNotes).every(v => v);
		};
		this.renderNotes = renderNotes;

		selectAllCheckbox.addEventListener('change', () => {
			const checked = selectAllCheckbox.checked;
			notesContainer.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach(cb => {
				cb.checked = checked;
				const name = cb.dataset.name as string;
				this.selectedNotes[name] = checked;
			});
		});

		this.renderNotes();
		this.folderInput?.addEventListener('input', this.renderNotes!);
		this.filenameInput?.addEventListener('input', this.renderNotes!);

		const buttonContainer = container.createDiv({ cls: 'button-container' });

		new ButtonComponent(buttonContainer)
			.setButtonText('Confirm')
			.setCta()
			.onClick(() => {
				const filename = this.alwaysUseDefaultFilename
					? this.defaultFilename
					: input?.value.trim() || this.defaultFilename;
				const selected = Object.keys(this.selectedNotes).filter(k => this.selectedNotes[k]);
				this.onSubmit(folderInput.value, filename, typeSelect.value, selected);
				this.close();
			});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			const selected = Object.keys(this.selectedNotes).filter(k => this.selectedNotes[k]);
			this.onSubmit(null, this.defaultFilename, typeSelect.value, selected);
			this.close();
		});
	}

	/** Called automatically when the modal is opened. */
	onOpen() {
		this.display();
	}

	/** Clean up DOM elements when the modal is closed. */
	onClose() {
		if (this.folderInput && this.renderNotes) {
			this.folderInput.removeEventListener('input', this.renderNotes);
		}
		if (this.filenameInput && this.renderNotes) {
			this.filenameInput.removeEventListener('input', this.renderNotes);
		}
		this.folderInput = null;
		this.filenameInput = null;
		this.renderNotes = null;
		const { contentEl } = this;
		contentEl.empty();
	}
}
