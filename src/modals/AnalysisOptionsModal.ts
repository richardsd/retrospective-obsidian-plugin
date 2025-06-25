import { App, Modal, ButtonComponent } from 'obsidian';
import { FolderSuggest } from '../ui/FolderSuggest';

/**
 * Presents options for selecting the analysis folder, file name and prompt
 * type. The user's choices are returned via the onSubmit callback.
 */
export class AnalysisOptionsModal extends Modal {
	onSubmit: (folder: string | null, filename: string, analysisType: string) => void;
	defaultFolder?: string;
	defaultFilename: string;
	alwaysUseDefaultFilename: boolean;
	analysisType: string;
	analysisTypes: string[];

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
		onSubmit: (folder: string | null, filename: string, analysisType: string) => void
	) {
		super(app);
		this.onSubmit = onSubmit;
		this.defaultFolder = defaultFolder;
		this.defaultFilename = defaultFilename;
		this.alwaysUseDefaultFilename = alwaysUseDefaultFilename;
		this.analysisType = analysisType;
		this.analysisTypes = analysisTypes;
	}

	/** Populate the modal UI with all input fields and buttons. */
	display() {
		const { contentEl } = this;
		contentEl.empty();

		const container = contentEl.createDiv({ cls: 'analysis-options-container' });

		container.createEl('h2', {
			text: 'Choose Analysis Folder and Summary File Name',
		});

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

		let input: HTMLInputElement | null = null;
		if (!this.alwaysUseDefaultFilename) {
			const fileRow = container.createDiv({ cls: 'option-row' });
			fileRow.createEl('label', { text: 'Summary File Name' });
			input = fileRow.createEl('input', {
				type: 'text',
				value: this.defaultFilename,
			});
		}

		const typeRow = container.createDiv({ cls: 'option-row' });
		typeRow.createEl('label', { text: 'Analysis Type' });
		const typeSelect = typeRow.createEl('select');
		this.analysisTypes.forEach(type => {
			const option = typeSelect.createEl('option', { text: type });
			option.value = type;
		});
		typeSelect.value = this.analysisType;

		const buttonContainer = container.createDiv({ cls: 'button-container' });

		const confirmButton = new ButtonComponent(buttonContainer).setButtonText('Confirm').onClick(() => {
			const filename = this.alwaysUseDefaultFilename
				? this.defaultFilename
				: input?.value.trim() || this.defaultFilename;
			this.onSubmit(folderInput.value, filename, typeSelect.value);
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			this.onSubmit(null, this.defaultFilename, typeSelect.value);
			this.close();
		});

		// Focus the first button when the modal opens
		confirmButton.buttonEl.focus();
	}

	/** Called automatically when the modal is opened. */
	onOpen() {
		this.display();
	}

	/** Clean up DOM elements when the modal is closed. */
	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
