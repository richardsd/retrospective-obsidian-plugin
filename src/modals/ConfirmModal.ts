import { App, Modal, ButtonComponent } from 'obsidian';

/** Simple yes/no confirmation dialog. */
export class ConfirmModal extends Modal {
	message: string;
	onYes: () => void;

	/** Create a new confirmation modal with the provided message. */
	constructor(app: App, message: string, onYes: () => void) {
		super(app);
		this.message = message;
		this.onYes = onYes;
	}

	/** Render buttons and message when the modal is shown. */
	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('p', { text: this.message });
		const buttons = contentEl.createDiv({ cls: 'button-container' });
		const yesButton = new ButtonComponent(buttons).setButtonText('Yes').onClick(() => {
			this.onYes();
			this.close();
		});
		new ButtonComponent(buttons).setButtonText('No').onClick(() => this.close());

		// Focus the first button when the modal opens
		yesButton.buttonEl.focus();
	}

	/** Remove modal contents when closing. */
	onClose() {
		this.contentEl.empty();
	}
}
