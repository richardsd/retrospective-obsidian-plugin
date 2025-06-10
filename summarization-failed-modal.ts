import { App, Modal, ButtonComponent } from 'obsidian';

export class SummarizationFailedModal extends Modal {
	message: string;
	onRetry: () => void;
	onEditApiKey: () => void;
	onCancel: () => void;

	constructor(app: App, message: string, onRetry: () => void, onEditApiKey: () => void, onCancel: () => void) {
		super(app);
		this.message = message;
		this.onRetry = onRetry;
		this.onEditApiKey = onEditApiKey;
		this.onCancel = onCancel;
	}

	display() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', { text: 'Summarization Error' });
		contentEl.createEl('p', { text: this.message });

		const buttonContainer = contentEl.createDiv({ cls: 'button-container' });

		new ButtonComponent(buttonContainer).setButtonText('Retry').onClick(() => {
			this.onRetry();
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Edit API Key').onClick(() => {
			this.onEditApiKey();
			this.close();
		});

		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => {
			this.onCancel();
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
