import { App, TFolder, AbstractInputSuggest } from 'obsidian';

export class FolderSuggest extends AbstractInputSuggest<TFolder> {
	inputEl: HTMLInputElement;

	constructor(app: App, inputEl: HTMLInputElement) {
		super(app, inputEl);
		this.inputEl = inputEl;
	}

	getSuggestions(query: string): TFolder[] {
		return this.app.vault.getAllFolders().filter(f => f.path.toLowerCase().includes(query.toLowerCase()));
	}

	renderSuggestion(item: TFolder, el: HTMLElement) {
		el.setText(item.path);
	}

	selectSuggestion(item: TFolder) {
		this.inputEl.value = item.path;
		this.inputEl.dispatchEvent(new Event('input'));
		this.close();
	}
}
