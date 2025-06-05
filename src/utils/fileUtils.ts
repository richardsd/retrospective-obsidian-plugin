import { App, Notice, TFile, TFolder } from 'obsidian';

export function getNotesInFolder(app: App, folderPath: string): TFile[] {
	const folder = app.vault.getAbstractFileByPath(folderPath);
	if (!(folder instanceof TFolder)) {
		new Notice('Invalid folder path');
		return [];
	}
	return folder.children.filter(file => file instanceof TFile && !file.name.includes('Retrospective')) as TFile[];
}

export async function appendToFile(app: App, filePath: string, content: string) {
	const file = app.vault.getAbstractFileByPath(filePath);
	if (file instanceof TFile) {
		const existingContent = await app.vault.read(file);
		await app.vault.modify(file, `${existingContent}\n${content}`);
	}
}
