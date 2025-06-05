import { App, ButtonComponent, Modal, TFolder } from 'obsidian';

export class RetrospectiveFileExistsModal extends Modal {
	onChoose: (action: 'append' | 'overwrite' | 'cancel') => void;

	constructor(app: App, onChoose: (action: 'append' | 'overwrite' | 'cancel') => void) {
		super(app);
		this.onChoose = onChoose;
	}

	display() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', {
			text: 'Retrospective Insights file already exists.',
		});
		contentEl.createEl('p', {
			text: 'Would you like to append to the existing file, overwrite it, or cancel the operation?',
		});

		const buttonContainer = contentEl.createDiv({ cls: 'button-container' });

		new ButtonComponent(buttonContainer).setButtonText('Append').onClick(() => {
			this.onChoose('append');
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Overwrite').onClick(() => {
			this.onChoose('overwrite');
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			this.onChoose('cancel');
			this.close();
		});
	}

	onOpen() {
		this.display();
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}

export class FolderPickerModal extends Modal {
	onChoose: (folderPath: string | null) => void;
	defaultFolder?: string;

	constructor(app: App, onChoose: (folderPath: string | null) => void, defaultFolder?: string) {
		super(app);
		this.onChoose = onChoose;
		this.defaultFolder = defaultFolder;
	}

	display() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', {
			text: 'Select a Folder for Retrospective Analysis',
		});

		const folderList = this.getAllFolders();
		const folderSelect = contentEl.createEl('select');

		folderList.forEach(folder => {
			const option = folderSelect.createEl('option', {
				text: folder.path,
			});
			option.value = folder.path;
		});

		if (this.defaultFolder) {
			folderSelect.value = this.defaultFolder;
		}

		contentEl.appendChild(folderSelect);

		const buttonContainer = contentEl.createDiv({ cls: 'button-container' });

		new ButtonComponent(buttonContainer).setButtonText('Select').onClick(() => {
			const selectedFolderPath = folderSelect.value;
			this.onChoose(selectedFolderPath);
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			this.onChoose(null);
			this.close();
		});
	}

	getAllFolders(): TFolder[] {
		const allFiles = this.app.vault.getAllLoadedFiles();
		return allFiles.filter(file => file instanceof TFolder) as TFolder[];
	}

	onOpen() {
		this.display();
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
