import { App, TFile } from 'obsidian';

export class FileManager {
	constructor(private app: App) {}

	async appendToFile(path: string, content: string): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(path);
		if (file instanceof TFile) {
			const existingContent = await this.app.vault.read(file);
			await this.app.vault.modify(file, `${existingContent}\n${content}`);
		}
	}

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
