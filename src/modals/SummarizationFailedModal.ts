import { App, Modal, ButtonComponent } from 'obsidian';

/** Modal shown when a summarisation request fails. */
export class SummarizationFailedModal extends Modal {
	message: string;
	onRetry: () => void;
	onEditApiKey: () => void;
	onCancel: () => void;

	/**
	 * @param onRetry - Callback when user wants to try again
	 * @param onEditApiKey - Callback for editing API credentials
	 */
	constructor(app: App, message: string, onRetry: () => void, onEditApiKey: () => void, onCancel: () => void) {
		super(app);
		this.message = message;
		this.onRetry = onRetry;
		this.onEditApiKey = onEditApiKey;
		this.onCancel = onCancel;
	}

	/** Build modal content with error and action buttons. */
	display() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', { text: 'Summarization Error' });
		contentEl.createEl('p', { text: this.message });

		const buttonContainer = contentEl.createDiv({ cls: 'button-container' });

		const retryButton = new ButtonComponent(buttonContainer).setButtonText('Retry').onClick(() => {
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

		// Focus the first button when the modal opens
		retryButton.buttonEl.focus();
	}

	/** Lazily create the UI when the modal opens. */
	onOpen() {
		this.display();
	}

	/** Remove DOM elements when the modal is closed. */
	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
