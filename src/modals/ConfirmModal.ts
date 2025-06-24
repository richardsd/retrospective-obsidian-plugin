import { App, Modal, ButtonComponent } from 'obsidian';

export class ConfirmModal extends Modal {
	message: string;
	onYes: () => void;

	constructor(app: App, message: string, onYes: () => void) {
		super(app);
		this.message = message;
		this.onYes = onYes;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('p', { text: this.message });
		const buttons = contentEl.createDiv({ cls: 'button-container' });
		new ButtonComponent(buttons).setButtonText('Yes').onClick(() => {
			this.onYes();
			this.close();
		});
		new ButtonComponent(buttons).setButtonText('No').onClick(() => this.close());
	}

	onClose() {
		this.contentEl.empty();
	}
}
