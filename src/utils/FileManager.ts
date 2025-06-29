import { App, TFile, TFolder, Notice } from 'obsidian';

/** Utility class used by the plugin for common file operations. */
export class FileManager {
	/** Store reference to the Obsidian app for vault operations. */
	constructor(private app: App) {}

	/**
	 * Returns all notes in the provided folder excluding the summary file.
	 * The list is sorted alphabetically by file name.
	 */
	getNotesInFolder(folderPath: string, summaryFilename: string): TFile[] {
		const folder = this.app.vault.getAbstractFileByPath(folderPath);
		if (!(folder instanceof TFolder)) {
			new Notice('Invalid folder path provided.');
			return [];
		}
		return folder.children
			.filter(file => file instanceof TFile && file.name !== summaryFilename)
			.sort((a, b) => a.name.localeCompare(b.name)) as TFile[];
	}

	/** Appends the provided content to an existing file. */
	async appendToFile(path: string, content: string): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(path);
		if (file instanceof TFile) {
			const existingContent = await this.app.vault.read(file);
			await this.app.vault.modify(file, `${existingContent}\n${content}`);
		}
	}

	/**
	 * Restores or removes the summary file when a generation request is
	 * cancelled. If no partial content was written the original content is
	 * put back into the file.
	 */
	async restoreSummaryFile(
		summaryFilePath: string | null,
		summaryFileWasCreated: boolean,
		originalSummaryContent: string | null,
		partialSummaryWritten: boolean
	): Promise<void> {
		if (!summaryFilePath) return;
		const file = this.app.vault.getAbstractFileByPath(summaryFilePath);

		if (!partialSummaryWritten) {
			if (!summaryFileWasCreated && file instanceof TFile && originalSummaryContent !== null) {
				await this.app.vault.modify(file, originalSummaryContent);
			}
		}
	}
}
