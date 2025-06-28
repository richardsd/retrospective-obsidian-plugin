import { App, Modal, ButtonComponent } from 'obsidian';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';

/** Modal containing a rich Markdown editor for editing prompt text. */
export class PromptEditorModal extends Modal {
	prompt: string;
	defaultPrompt: string;
	onSave: (value: string) => void;
	editor: EditorView | null = null;
	title: string;

	/** Initialise the editor modal with the prompt text to edit. */
	constructor(app: App, title: string, prompt: string, defaultPrompt: string, onSave: (value: string) => void) {
		super(app);
		this.prompt = prompt;
		this.defaultPrompt = defaultPrompt;
		this.onSave = onSave;
		this.title = title;
	}

	/** Set up the CodeMirror instance and action buttons. */
	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		this.modalEl.addClass('prompt-editor-modal');

		const header = contentEl.createDiv({ cls: 'prompt-editor-title' });
		header.createEl('h2', { text: `Edit ${this.title} Prompt` });

		const editorContainer = contentEl.createDiv({ cls: 'prompt-editor-text' });
		const state = EditorState.create({
			doc: this.prompt,
			extensions: [
				EditorView.lineWrapping,
				markdown(),
				history(),
				keymap.of([...defaultKeymap, ...historyKeymap]),
			],
		});
		this.editor = new EditorView({ state, parent: editorContainer });

		const toolbar = contentEl.createDiv({ cls: 'prompt-editor-toolbar button-container' });
		new ButtonComponent(toolbar)
			.setButtonText('Save')
			.setCta()
			.onClick(() => {
				const value = this.editor?.state.doc.toString() || '';
				this.onSave(value);
				this.close();
			});
		new ButtonComponent(toolbar).setButtonText('Reset').onClick(() => {
			if (this.editor) {
				this.editor.dispatch({
					changes: { from: 0, to: this.editor.state.doc.length, insert: this.defaultPrompt },
				});
			}
		});
		new ButtonComponent(toolbar).setButtonText('Cancel').onClick(() => this.close());
	}

	/** Tear down CodeMirror and clean up DOM elements. */
	onClose() {
		this.contentEl.empty();
		if (this.editor) {
			this.editor.destroy();
			this.editor = null;
		}
		this.modalEl.removeClass('prompt-editor-modal');
	}
}
