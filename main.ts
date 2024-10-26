// src/main.ts

import { App, Plugin, TFile, Notice } from 'obsidian';
import pLimit from 'p-limit';
import { RetrospectivePluginSettings, DEFAULT_SETTINGS } from './src/settings/settings.data';
import { RetrospectiveSettingTab } from './src/settings/settings-tab.component';
import { RibbonButton } from './src/ui/ribbon-button.component';
import { RetrospectiveFileExistsModal } from './src/ui/modals';
import { ApiClient } from './src/api/llm.api';
import { getActiveFolder, getNotesInFolder, updateSummaryFile } from './src/utils/helpers';
import { SUMMARY_FILE_NAME, AI_ASSISTED_NOTE } from './src/utils/constants';
import { Logger } from './src/utils/logger';

export default class RetrospectivePlugin extends Plugin {
    settings: RetrospectivePluginSettings;
    private requestInProgress = false;
    private controller: AbortController | null = null;
    private ribbonButton: RibbonButton | null = null;
    availableModels: string[] = [];
    private apiClient: ApiClient | null = null;

    async onload() {
        Logger.log('Loading Retrospective Plugin...');
        await this.loadSettings();

        this.apiClient = new ApiClient(this.settings);
        await this.fetchAvailableModels();

        this.createRibbonButton();
        this.addSettingTab(new RetrospectiveSettingTab(this.app, this));

        Logger.log('Retrospective Plugin loaded successfully.');
    }

    /**
     * Fetches available models from the API and updates settings if necessary.
     */
    private async fetchAvailableModels() {
        if (!this.apiClient) {
            Logger.error('API Client is not initialized.');
            return;
        }

        try {
            this.availableModels = await this.apiClient.fetchModels();
            Logger.log('Available models fetched:', this.availableModels);

            if (this.availableModels.length > 0 && !this.settings.selectedModel) {
                this.settings.selectedModel = this.availableModels[0];
                await this.saveSettings();
                Logger.log(`Selected default model: ${this.settings.selectedModel}`);
            }
        } catch (error) {
            new Notice('Unable to load available models. Please check your API settings.');
        }
    }

    /**
     * Creates the ribbon button and sets up its click behavior.
     */
    private createRibbonButton() {
        this.ribbonButton = new RibbonButton(this, 'book', 'Generate Sprint Retrospective Summary', async () => {
            if (this.requestInProgress) {
                this.abortRequest();
                return;
            }

            this.startRequest();
        });
    }

    /**
     * Initiates the summarization request.
     */
    private async startRequest() {
        if (this.requestInProgress) return;
        if (!this.ribbonButton) return;

        this.requestInProgress = true;
        this.controller = new AbortController();

        this.ribbonButton.toggleButtonState(true);

        const activeFolder = getActiveFolder(this.app);
        const notesInFolder = getNotesInFolder(this.app, activeFolder, SUMMARY_FILE_NAME);

        if (notesInFolder.length === 0) {
            new Notice('No notes found in the active folder to summarize.');
            this.endRequest();
            return;
        }

        const limit = pLimit(5); // Limit the number of concurrent file reads to 5
        const contentByNote = await Promise.all(
            notesInFolder.map(note =>
                limit(async () => ({
                    file: note,
                    content: await this.app.vault.read(note),
                }))
            )
        );

        if (contentByNote.length === 0) {
            new Notice('No content to summarize.');
            this.endRequest();
            return;
        }

        const summarizeFilePath = `${activeFolder}/${SUMMARY_FILE_NAME}`;
        const existingFile = this.app.vault.getAbstractFileByPath(summarizeFilePath);

        if (existingFile) {
            // Prompt user for action if the file exists
            new RetrospectiveFileExistsModal(this.app, async (action) => {
                if (action === 'append') {
                    await this.appendToFile(summarizeFilePath, "*Loading summary...*\n\n---\n" + AI_ASSISTED_NOTE);
                    await this.app.workspace.getLeaf(true).openFile(existingFile as TFile, { state: { mode: "preview" } });
                } else if (action === 'overwrite') {
                    await this.app.vault.modify(existingFile as TFile, "*Loading summary...*\n\n---\n" + AI_ASSISTED_NOTE);
                    await this.generateSummary(summarizeFilePath, contentByNote);
                } else {
                    this.endRequest();
                }
            }).open();
        } else {
            // Create and open summary file in view mode if it does not exist
            const summaryFile = await this.app.vault.create(summarizeFilePath, "*Loading summary...*\n\n---\n" + AI_ASSISTED_NOTE);
            await this.app.workspace.getLeaf(true).openFile(summaryFile, { state: { mode: "preview" } });
            await this.generateSummary(summarizeFilePath, contentByNote);
        }
    }

    /**
     * Generates the summary by communicating with the API.
     * @param summarizeFilePath - The path to the summary file.
     * @param contentByNote - The content of the notes to summarize.
     */
    private async generateSummary(summarizeFilePath: string, contentByNote: { file: TFile; content: string; }[]) {
        if (!this.apiClient) {
            Logger.error('API Client is not initialized.');
            new Notice('API Client is not initialized.');
            this.endRequest();
            return;
        }

        try {
            const response = await this.apiClient.fetchSummary(contentByNote, true);
            if (response.body) {
                const reader = response.body.getReader();
                const decoder = new TextDecoder("utf-8");
                let partialContent = "";

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const chunk = decoder.decode(value, { stream: true });

                    // Extract and append only the content part from each chunk
                    const lines = chunk.split("\n");
                    for (const line of lines) {
                        if (line.trim() === "data: [DONE]") {
                            continue;
                        }
                        if (line.trim().startsWith("data: ")) {
                            try {
                                const json = JSON.parse(line.replace("data: ", ""));
                                if (json.choices && json.choices[0].delta && json.choices[0].delta.content) {
                                    partialContent += json.choices[0].delta.content;
                                }
                            } catch (e) {
                                Logger.warn('Failed to parse JSON:', e);
                            }
                        }
                    }

                    // Update the summary file with the latest content
                    await updateSummaryFile(this.app, summarizeFilePath, partialContent);
                }

                new Notice('Summary generated successfully.');
            } else {
                new Notice('Error: Unable to read response stream.');
            }
        } catch (error) {
            if ((error as any).name === 'AbortError') {
                new Notice('Summary generation aborted.');
            } else {
                Logger.error('Error generating summary:', error);
                new Notice(`Cannot summarize content: ${(error as Error).message}. Please try again later.`);
            }
        } finally {
            this.endRequest();
        }
    }

    /**
     * Appends content to an existing file.
     * @param filePath - The path to the file.
     * @param content - The content to append.
     */
    private async appendToFile(filePath: string, content: string) {
        const file = this.app.vault.getAbstractFileByPath(filePath);
        if (file instanceof TFile) {
            const existingContent = await this.app.vault.read(file);
            await this.app.vault.modify(file, `${existingContent}\n${content}`);
            Logger.log(`Appended content to ${filePath}`);
        } else {
            Logger.error(`File not found: ${filePath}`);
            new Notice('Failed to append to the summary file.');
        }
    }

    /**
     * Ends the current request, resetting UI elements and state.
     */
    private endRequest() {
        if (!this.ribbonButton) return;

        this.requestInProgress = false;
        this.controller = null;

        this.ribbonButton.toggleButtonState(false);
    }

    onunload() {
        Logger.log('Unloading Retrospective Plugin...');
        // Cleanup if necessary
    }

    /**
     * Loads the plugin settings.
     */
    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
        Logger.log('Settings loaded:', this.settings);
    }

    /**
     * Saves the current settings.
     */
    async saveSettings() {
        await this.saveData(this.settings);
        Logger.log('Settings saved:', this.settings);
    }

    /**
     * Aborts the current request.
     */
    private abortRequest() {
        if (this.controller) {
            this.controller.abort();
            this.controller = null;
            this.requestInProgress = false;
            new Notice('Request aborted successfully.');
            this.endRequest();
        }
    }
}
