import { App, TFile, Notice } from 'obsidian';
import { SUMMARY_FILE_NAME, AI_ASSISTED_NOTE } from './constants';
import { Logger } from './logger';

/**
 * Retrieves the active folder path.
 */
export function getActiveFolder(app: App): string {
    const activeFile = app.workspace.getActiveFile();
    return activeFile?.parent?.path ?? '';
}

/**
 * Retrieves notes in the active folder excluding the summary file.
 */
export function getNotesInFolder(app: App, folder: string, exclude: string): TFile[] {
    return app.vault.getFiles().filter(
        file => file.path.startsWith(folder) && !file.name.includes(exclude)
    );
}

/**
 * Updates the summary file with new content.
 */
export async function updateSummaryFile(app: App, filePath: string, content: string) {
    const file = app.vault.getAbstractFileByPath(filePath);
    if (file instanceof TFile) {
        await app.vault.modify(file, `${content}\n\n---\n${AI_ASSISTED_NOTE}`);
    } else {
        Logger.error(`File not found: ${filePath}`);
    }
}

/**
 * Validates if a string is a valid URL.
 */
export function isValidUrl(url: string): boolean {
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}
