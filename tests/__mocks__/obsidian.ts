/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
export class Modal {
	app: any;
	contentEl: HTMLElement;
	modalEl: HTMLElement;
	titleEl: HTMLElement;
	constructor(app: any) {
		this.app = app;
		this.contentEl = document.createElement('div');
		this.modalEl = document.createElement('div');
		this.titleEl = document.createElement('div');
	}
	open() {
		this.onOpen();
	}
	close() {}
	setTitle(text: string) {
		this.titleEl.textContent = text;
		return this;
	}
	setContent(content: string | DocumentFragment) {
		this.contentEl.empty();
		if (typeof content === 'string') {
			this.contentEl.textContent = content;
		} else {
			this.contentEl.appendChild(content);
		}
		return this;
	}
}

(HTMLElement.prototype as any).createEl = function (tag: string, options: any = {}) {
	const el = document.createElement(tag);
	if (options.text) el.textContent = options.text;
	if (options.cls) el.className = options.cls;
	if (options.type) (el as any).type = options.type;
	if (options.value !== undefined) (el as any).value = options.value;
	this.appendChild(el);
	return el;
};

(HTMLElement.prototype as any).addClass = function (cls: string) {
	this.classList.add(cls);
};

(HTMLElement.prototype as any).removeClass = function (cls: string) {
	this.classList.remove(cls);
};

(HTMLElement.prototype as any).createDiv = function (options: any = {}) {
	return (this as any).createEl('div', options);
};

(HTMLElement.prototype as any).empty = function () {
	while (this.firstChild) {
		this.removeChild(this.firstChild);
	}
};

export class ButtonComponent {
	el: HTMLButtonElement;
	buttonEl: HTMLButtonElement;
	constructor(container: HTMLElement) {
		this.el = document.createElement('button');
		this.buttonEl = this.el;
		container.appendChild(this.el);
	}
	setButtonText(text: string) {
		this.el.textContent = text;
		return this;
	}
	setCta() {
		this.el.classList.add('mod-cta');
		return this;
	}
	onClick(callback: () => void) {
		this.el.addEventListener('click', callback);
		return this;
	}
}

export class Notice {
	static last: string | null = null;
	constructor(public message: string) {
		Notice.last = message;
	}
}

export class TAbstractFile {
	path: string;
	name: string;
	constructor(path: string) {
		this.path = path;
		this.name = path.split('/').pop() as string;
	}
}

export class TFile extends TAbstractFile {
	content: string;
	constructor(path: string, content = '') {
		super(path);
		this.content = content;
	}
}

export class TFolder extends TAbstractFile {
	children: TAbstractFile[] = [];
	constructor(path: string) {
		super(path);
	}
}

export class FuzzySuggestModal<T> extends Modal {
	inputEl: HTMLInputElement;
	items: T[] = [];
	getItems(): T[] {
		return this.items;
	}
	getItemText(item: T): string {
		return String(item);
	}
	onChooseItem(_item: T, _evt: MouseEvent | KeyboardEvent) {}
	constructor(app: App) {
		super(app);
		this.inputEl = document.createElement('input');
	}
	open() {
		this.onOpen();
	}
}

export class AbstractInputSuggest<T> extends Modal {
	inputEl: HTMLInputElement;
	constructor(app: App, inputEl: HTMLInputElement) {
		super(app);
		this.inputEl = inputEl;
	}
	setValue(value: string) {
		this.inputEl.value = value;
	}
	getValue(): string {
		return this.inputEl.value;
	}
	onSelect(_callback: (value: T, evt: MouseEvent | KeyboardEvent) => any) {
		return this;
	}
	open() {}
	close() {}
}

export class App {
	vault: any;
	workspace: any;
	constructor() {
		const files: Record<string, TAbstractFile> = {};
		this.vault = {
			files,
			getAllLoadedFiles: () => Object.values(files),
			getAllFolders: () => Object.values(files).filter(f => f instanceof TFolder),
			getAbstractFileByPath: (path: string) => files[path],
			read: (file: TFile) => file.content,
			modify: (file: TFile, content: string) => {
				file.content = content;
			},
			create: (path: string, content: string) => {
				const file = new TFile(path, content);
				files[path] = file;
				const folderPath = path.split('/').slice(0, -1).join('/');
				const folder = files[folderPath] as TFolder | undefined;
				if (folder && folder.children) folder.children.push(file);
				return file;
			},
			delete: (file: TFile) => {
				delete files[file.path];
				const folderPath = file.path.split('/').slice(0, -1).join('/');
				const folder = files[folderPath] as TFolder | undefined;
				if (folder && folder.children) {
					folder.children = folder.children.filter(f => f !== file);
				}
			},
		};
		this.workspace = {
			getLeaf: () => ({
				openFile: async () => {},
			}),
			on: () => {},
		};
	}
}

export class Plugin {
	app: App;
	constructor(app: App) {
		this.app = app;
	}
	registerEvent() {}
	addRibbonIcon() {
		return document.createElement('div');
	}
	addSettingTab() {}
	addCommand() {}
}
export class PluginSettingTab {}
export class Setting {
	constructor(public containerEl: HTMLElement) {}
	setName(_name: string) {
		return this;
	}
	setDesc(_desc: string) {
		return this;
	}
	addText(cb: (el: any) => void) {
		const input = document.createElement('input');
		const api = {
			inputEl: input,
			setPlaceholder(value: string) {
				input.setAttribute('placeholder', value);
				return api;
			},
			setValue(value: string) {
				input.value = value;
				return api;
			},
			onChange(fn: (value: string) => void) {
				input.addEventListener('input', e => fn((e.target as HTMLInputElement).value));
				return api;
			},
		};
		cb(api);
		this.containerEl.appendChild(input);
		return this;
	}
	addDropdown(cb: any) {
		const select = document.createElement('select');
		const api = {
			addOption(value: string, label: string) {
				const option = document.createElement('option');
				option.value = value;
				option.textContent = label;
				select.appendChild(option);
			},
			setValue(value: string) {
				select.value = value;
				return api;
			},
			onChange(fn: (value: string) => void) {
				select.addEventListener('change', e => fn((e.target as HTMLSelectElement).value));
				return api;
			},
		};
		cb(api);
		this.containerEl.appendChild(select);
		return this;
	}
	addToggle(cb: any) {
		cb({
			setValue() {
				return this;
			},
			onChange() {
				return this;
			},
		});
		return this;
	}

	addButton(cb: any) {
		const button = document.createElement('button');
		cb({
			setButtonText(text: string) {
				button.textContent = text;
				return this;
			},
			setCta() {
				button.classList.add('mod-cta');
				return this;
			},
			onClick(fn: () => void) {
				button.addEventListener('click', fn);
				return this;
			},
		});
		this.containerEl.appendChild(button);
		return this;
	}

	addExtraButton(cb: any) {
		const button = document.createElement('button');
		cb({
			setIcon(icon: string) {
				button.setAttribute('data-icon', icon);
				return this;
			},
			setTooltip(text: string) {
				button.setAttribute('aria-label', text);
				return this;
			},
			onClick(fn: () => void) {
				button.addEventListener('click', fn);
				return this;
			},
		});
		this.containerEl.appendChild(button);
		return this;
	}
}
