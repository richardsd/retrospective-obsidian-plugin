import { App, Modal, ButtonComponent } from 'obsidian';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

export class PromptEditorModal extends Modal {
	prompt: string;
	defaultPrompt: string;
	onSave: (value: string) => void;
	editor: EditorView | null = null;
	title: string;

	constructor(app: App, title: string, prompt: string, defaultPrompt: string, onSave: (value: string) => void) {
		super(app);
		this.prompt = prompt;
		this.defaultPrompt = defaultPrompt;
		this.onSave = onSave;
		this.title = title;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: `Edit ${this.title} Prompt` });
		const editorContainer = contentEl.createDiv({ cls: 'prompt-editor-container' });
		const state = EditorState.create({ doc: this.prompt });
		this.editor = new EditorView({ state, parent: editorContainer });
		const buttonContainer = contentEl.createDiv({ cls: 'button-container' });
		new ButtonComponent(buttonContainer).setButtonText('Save').onClick(() => {
			const value = this.editor?.state.doc.toString() || '';
			this.onSave(value);
			this.close();
		});
		new ButtonComponent(buttonContainer).setButtonText('Reset').onClick(() => {
			if (this.editor) {
				this.editor.dispatch({
					changes: { from: 0, to: this.editor.state.doc.length, insert: this.defaultPrompt },
				});
			}
		});
		new ButtonComponent(buttonContainer).setButtonText('Cancel').onClick(() => this.close());
	}

	onClose() {
		this.contentEl.empty();
		if (this.editor) {
			this.editor.destroy();
			this.editor = null;
		}
	}
}
