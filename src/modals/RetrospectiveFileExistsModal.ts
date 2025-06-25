import { App, Modal, ButtonComponent } from 'obsidian';

/** Asks the user how to proceed when the summary file already exists. */
export class RetrospectiveFileExistsModal extends Modal {
	onChoose: (action: 'append' | 'overwrite' | 'cancel') => void;

	/** Create a modal asking how to handle an existing summary file. */
	constructor(app: App, onChoose: (action: 'append' | 'overwrite' | 'cancel') => void) {
		super(app);
		this.onChoose = onChoose;
	}

	/** Populate modal contents with options for the user. */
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

		const appendButton = new ButtonComponent(buttonContainer).setButtonText('Append').onClick(() => {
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

		// Focus the first button when the modal opens
		appendButton.buttonEl.focus();
	}

	/** When opened simply render the display contents. */
	onOpen() {
		this.display();
	}

	/** Clear all created elements when closing. */
	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
