import { App, TFolder, FuzzySuggestModal } from 'obsidian';

export class FolderSuggest extends FuzzySuggestModal<TFolder> {
	inputEl: HTMLInputElement;

	constructor(app: App, inputEl: HTMLInputElement) {
		super(app);
		this.inputEl = inputEl;
		this.inputEl.addEventListener('focus', () => this.open());
	}

	getItems(): TFolder[] {
		const allFiles = this.app.vault.getAllLoadedFiles();
		return allFiles.filter(f => f instanceof TFolder) as TFolder[];
	}

	getItemText(item: TFolder): string {
		return item.path;
	}

	onChooseItem(item: TFolder): void {
		this.inputEl.value = item.path;
	}
}
