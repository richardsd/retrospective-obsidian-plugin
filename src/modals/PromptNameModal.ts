import { App, Modal, ButtonComponent } from 'obsidian';

export class PromptNameModal extends Modal {
	name: string;
	onSubmit: (name: string) => void;

	constructor(app: App, initialName: string, onSubmit: (name: string) => void) {
		super(app);
		this.name = initialName;
		this.onSubmit = onSubmit;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Prompt Name' });
		const input = contentEl.createEl('input', {
			type: 'text',
			value: this.name,
		});
		const toolbar = contentEl.createDiv({ cls: 'button-container' });
		new ButtonComponent(toolbar).setButtonText('Save').onClick(() => {
			const value = input.value.trim();
			if (value) {
				this.onSubmit(value);
				this.close();
			}
		});
		new ButtonComponent(toolbar).setButtonText('Cancel').onClick(() => this.close());
	}

	onClose() {
		this.contentEl.empty();
	}
}
