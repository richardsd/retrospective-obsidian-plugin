import { App, Plugin, PluginSettingTab, Setting, TFile, Notice } from 'obsidian';

interface RetrospectivePluginSettings {
	apiUrl: string;
	apiKey: string;
	selectedModel: string;
}

const models = [
	'meta-llama-3.1-8b-instruct',
	'llama-3.2-3b-instruct',
	'gemma-2-9b-instruct',
];

const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	apiUrl: 'http://127.0.0.1:1234/v1/chat/completions',
	apiKey: '',
	selectedModel: models[0],
};

const retrospectiveAnalysisPrompt = `
	Please analyze the following work logs and generate a summary of key achievements and comments.
	Write the summary in **markdown format**, using a reflective and personal tone, as if I am writing it myself for a Scrum retrospective.

	### Output Requirements:
	- **Key Achievements**: Include tasks that were fully completed during the sprint. Each task must reference its source note by including a link in markdown format, like this: \`[<note name>](<note name>)\`. Every key achievement must be linked to the specific note where it was logged.
	- **Comments**: If applicable, reflect on any issues, blockers, or relevant thoughts that were logged during the sprint. Comments should also include links to the original notes in markdown format.

	### Example Summary (in Markdown):
	---
	**Key Achievements:**
	- Completed integration of user authentication flow [AuthenticationModule.md](AuthenticationModule.md).
	- Refactored the data fetching mechanism for better performance [DataRefactoring.md](DataRefactoring.md).

	**Comments:**
	- Realized that using hooks improved component performance, which will be helpful in future components [HooksPerformance.md](HooksPerformance.md).
	- Encountered blockers with API rate limits, which delayed data syncing by a day [APIBlockers.md](APIBlockers.md).
	---

	### Input Structure:
	The logs to analyze are in **markdown format**. Each note contains one or multiple sections, and these sections are used to categorize the work. Notes may have the following sections:

	- **To Do / Doing**: These sections list ongoing tasks and planned activities. You do not need to summarize tasks that were still in progress.
	- **Done**: This section contains tasks that were completed during the sprint. Focus on extracting these tasks for **Key Achievements**.
	- **Comments**: This section may include reflections, observations, or additional details. Use these for **Comments** in the summary.
	- **Blockers**: This section lists obstacles or blockers encountered. Use this information in the **Comments** to reflect on issues faced during the sprint.

	If a section is not present, omit it. If a note contains other sections, analyze their relevance and include any valuable information.

	Please ensure that both the input and output are in **markdown format**, and use links in the format \`[<note name>](<note name>)\`.

	### Logs to Analyze:
`;

export default class RetrospectivePlugin extends Plugin {
	settings: RetrospectivePluginSettings;
	requestInProgress = false;

	async onload() {
		await this.loadSettings();

		const button = this.addRibbonIcon('book', 'Generate Sprint Retrospective Summary', async () => {
			if (this.requestInProgress) {
				return;
			}

			this.requestInProgress = true;
			this.toggleButtonState(button, true);

			const activeFolder = this.getActiveFolder();
			const notesInFolder = this.getNotesInActiveFolder();

			const contentByNote = await Promise.all(
				notesInFolder.map(async (note) => {
					return {
						file: note,
						content: await this.app.vault.read(note),
					};
				})
			);

			if (contentByNote.length === 0) {
				this.toggleButtonState(button, false);
				return;
			}

			try {
				const response = await this.fetchSummary(contentByNote);
				if (response.ok) {
					const result = await response.json();
					if (result.choices[0].message.content) {
						await this.createSummaryFile(activeFolder, result.choices[0].message.content);
					}
				} else {
					new Notice(`Error: ${response.status} ${response.statusText}`);
					throw new Error(`Request failed with status ${response.status}`);
				}
			} catch (error) {
				console.error(error);
				new Notice('Cannot summarize content. Please try again later.');
			} finally {
				this.requestInProgress = false;
				this.toggleButtonState(button, false);
			}
		});

		this.addSettingTab(new RetrospectiveSettingTab(this.app, this));
	}

	onunload() {
		// nothing to do here for now
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private getNotesInActiveFolder(): TFile[] {
		const activeFolder = this.getActiveFolder();
		if (!activeFolder) {
			new Notice('No active folder open');
			return [];
		}
		return this.app.vault.getFiles().filter(file => file.path.startsWith(activeFolder));
	}

	private getActiveFolder(): string {
		const activeFile = this.app.workspace.getActiveFile();
		return activeFile?.parent?.path ?? '';
	}

	private toggleButtonState(button: HTMLElement, isDisabled: boolean) {
		if (isDisabled) {
			button.classList.add("request-in-progress");
			button.setAttribute("aria-disabled", "true");
			const spinner = document.createElement("div");
			spinner.className = "spinner";
			button.appendChild(spinner);
		} else {
			button.classList.remove("request-in-progress");
			button.setAttribute("aria-disabled", "false");
			const spinner = button.querySelector(".spinner");
			if (spinner) button.removeChild(spinner);
		}
	}

	private async fetchSummary(contentByNote: { file: TFile; content: string; }[]): Promise<Response> {
		return await fetch(this.settings.apiUrl, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"Authorization": `Bearer ${this.settings.apiKey}`
			},
			body: JSON.stringify({
				"model": this.settings.selectedModel,
				"messages": [
					{
						"role": "user",
						"content": [
							retrospectiveAnalysisPrompt,
							contentByNote.map((note) => `Note: ${note.file.name}\n${note.content}`).join("\n\n"),
						].join("\n")
					}
				],
				"stream": false
			}),
		});
	}

	private async createSummaryFile(folderPath: string, content: string) {
		const summarizeFilePath = `${folderPath}/Retrospective Insights.md`;
		const footer = "\n\n---\n*This summary was AI-assisted.*";
		await this.app.vault.create(summarizeFilePath, content + footer);
		new Notice('New note created with summarized content.');
		await this.app.workspace.openLinkText(summarizeFilePath, '', true);
	}
}

class RetrospectiveSettingTab extends PluginSettingTab {
	plugin: RetrospectivePlugin;

	constructor(app: App, plugin: RetrospectivePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('API Url')
			.setDesc('The Url of the API endpoint to use for text summarization.')
			.addText(text => text
				.setPlaceholder(`${DEFAULT_SETTINGS.apiUrl}`)
				.setValue(this.plugin?.settings?.apiUrl || DEFAULT_SETTINGS.apiUrl)
				.onChange(async (value) => {
					this.plugin.settings.apiUrl = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('API Key')
			.setDesc('The api key to access the summarization services.')
			.addText(text => text
				.setPlaceholder(`${DEFAULT_SETTINGS.apiKey}`)
				.setValue(this.plugin?.settings?.apiKey || DEFAULT_SETTINGS.apiKey)
				.onChange(async (value) => {
					this.plugin.settings.apiKey = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Summarization Model')
			.setDesc('The model used for text summarization.')
			.addDropdown(dropdown => {
				models.forEach((model) => {
					dropdown.addOption(model, model);
				});

				dropdown
					.setValue(this.plugin?.settings?.selectedModel || DEFAULT_SETTINGS.selectedModel)
					.onChange(async (value) => {
						this.plugin.settings.selectedModel = value;
						await this.plugin.saveSettings();
					});
			});
	}
}
