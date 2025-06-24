import { App, Modal, ButtonComponent } from 'obsidian';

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

		const buttonContainer = contentEl.createDiv({
			cls: 'button-container',
		});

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
