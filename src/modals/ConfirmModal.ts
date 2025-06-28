import { App, Modal, ButtonComponent } from 'obsidian';

/** Simple yes/no confirmation dialog. */
export class ConfirmModal extends Modal {
	message: string;
	onYes: () => void;
	yesClass?: string;

	/** Create a new confirmation modal with the provided message. */
	constructor(app: App, message: string, onYes: () => void, yesClass?: string) {
		super(app);
		this.message = message;
		this.onYes = onYes;
		this.yesClass = yesClass;
	}

	/** Render buttons and message when the modal is shown. */
	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		this.setTitle('Confirm');
		this.setContent(this.message);
		const buttons = contentEl.createDiv({ cls: 'button-container' });
		const yesBtn = new ButtonComponent(buttons).setButtonText('Yes');
		if (!this.yesClass) {
			yesBtn.setCta();
		}
		yesBtn.onClick(() => {
			this.onYes();
			this.close();
		});
		if (this.yesClass) {
			yesBtn.buttonEl.addClass(this.yesClass);
		}
		new ButtonComponent(buttons).setButtonText('No').onClick(() => this.close());
	}

	/** Remove modal contents when closing. */
	onClose() {
		this.contentEl.empty();
	}
}
