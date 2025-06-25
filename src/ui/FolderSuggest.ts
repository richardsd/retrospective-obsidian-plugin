import { App, TFolder, AbstractInputSuggest } from 'obsidian';

/** Provides folder suggestions while typing inside an input field. */
export class FolderSuggest extends AbstractInputSuggest<TFolder> {
	inputEl: HTMLInputElement;

	/** Attach folder suggestions to the provided input element. */
	constructor(app: App, inputEl: HTMLInputElement) {
		super(app, inputEl);
		this.inputEl = inputEl;
	}

	/** Return folders matching the typed query. */
	getSuggestions(query: string): TFolder[] {
		return this.app.vault.getAllFolders().filter(f => f.path.toLowerCase().includes(query.toLowerCase()));
	}

	/** Render a single suggestion item. */
	renderSuggestion(item: TFolder, el: HTMLElement) {
		el.setText(item.path);
	}

	/** Place the chosen folder path into the input. */
	selectSuggestion(item: TFolder) {
		this.inputEl.value = item.path;
		this.inputEl.dispatchEvent(new Event('input'));
		this.close();
	}
}
