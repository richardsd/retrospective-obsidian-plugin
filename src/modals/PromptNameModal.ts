import { App, Modal, ButtonComponent } from 'obsidian';

/** Simple modal for capturing a name for a new or existing prompt. */
export class PromptNameModal extends Modal {
	name: string;
	onSubmit: (name: string) => void;

	/** Create a modal that prompts for a name. */
	constructor(app: App, initialName: string, onSubmit: (name: string) => void) {
		super(app);
		this.name = initialName;
		this.onSubmit = onSubmit;
	}

	/** Render the name input and action buttons. */
	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Prompt Name' });
		const input = contentEl.createEl('input', {
			type: 'text',
			value: this.name,
		});
		const toolbar = contentEl.createDiv({ cls: 'button-container' });
		const saveButton = new ButtonComponent(toolbar).setButtonText('Save').onClick(() => {
			const value = input.value.trim();
			if (value) {
				this.onSubmit(value);
				this.close();
			}
		});
		new ButtonComponent(toolbar).setButtonText('Cancel').onClick(() => this.close());

		// Focus the first button when the modal opens
		saveButton.buttonEl.focus();
	}

	/** Clear modal contents when closed. */
	onClose() {
		this.contentEl.empty();
	}
}
