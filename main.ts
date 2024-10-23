import { App, Editor, MarkdownRenderer, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';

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
}

const retrospectiveAnalysisPrompt = `
	Please analyze the following work logs and generate a summary of key achievements and comments.\n
	Write the summary in the first person, as if I am writing it myself for a Scrum retrospective, in a reflective and personal tone.\n\n

	### Output Format:\n
	- **Key Achievements**: Include tasks that were fully completed during the sprint. Each task should be presented as a bullet point.\n
	- **Comments**: If applicable, reflect on any issues or relevant thoughts that were logged during the sprint. Provide these as bullet points too.\n\n

	### Important Notes:\n
	- Add links to the original notes for reference, in the format: [<note name>](<note name>).
	- Ensure each key achievement or comment is concise but informative.

	### Example Summary:
	---
	**Key Achievements:**
	- Completed integration of user authentication flow.
	- Refactored the data fetching mechanism for better performance.

	**Comments:**
	- Realized that using hooks improved component performance, which will be helpful in future components.
	---

	Logs to Analyze:\n\n
`;

export default class RetrospectivePlugin extends Plugin {
	settings: RetrospectivePluginSettings;
	requestInProgress = false;

	private getNotesInActiveFolder(): TFile[] {
		const activeFolder = this.getActiveFolder();
		if (!activeFolder) {
			new Notice('No active folder open');
			return [];
		}

		let notesInFolder: TFile[] = [];
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			new Notice('No active file open');
			return notesInFolder;
		}

		const allFiles = this.app.vault.getFiles();
		notesInFolder = allFiles.filter(file => file.path.startsWith(activeFolder));

		return notesInFolder;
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

	async onload() {
		await this.loadSettings();

		const button = this.addRibbonIcon('dice', 'Summarize content', async () => {
			if (this.requestInProgress) {
				return
			};

			this.requestInProgress = true;
			this.toggleButtonState(button, true);

			const activeFolder = this.getActiveFolder();
			const notesInFolder = this.getNotesInActiveFolder();

			const contentByNote = await Promise.all(
				notesInFolder.map(async (note) => {
					return {
						file: note,
						content: await this.app.vault.read(note)
					};
				})
			);

			if (contentByNote.length === 0) {
				return;
			}

			let response = null;
			try {
				response = await fetch(this.settings.apiUrl, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"Authorization": `Bearer ${this.settings.apiKey}`
					},
					body: JSON.stringify({
						"model": this.settings.selectedModel,
						"messages": [
							{
								"role": "user", "content":
									[
										retrospectiveAnalysisPrompt,
										contentByNote.map((note) => `Note: ${note.file.name}\n${note.content}`).join("\n\n"),
									].join("\n")
							}
						],
						"stream": false
					}),
				});
			} catch (error) {
				console.error(error);
				new Notice('Cannot summarize content. Please try again later.');

				this.requestInProgress = false;
				this.toggleButtonState(button, false);

				return;
			}

			if (response.ok) {
				const result = await response.json(); // assuming JSON response

				if (result.choices[0].message.content) {
					const summarizeFilePath = `${activeFolder}/Retrospective Insights.md`;
					await this.app.vault.create(summarizeFilePath, result.choices[0].message.content);
					new Notice('New note created with summarized content.');
					await this.app.workspace.openLinkText(summarizeFilePath, '', true);
				}
			} else {
				new Notice(`Error: ${response.status} ${response.statusText}`);
				throw new Error(`Request failed with status ${response.status}`);
			}

			this.requestInProgress = false;
			this.toggleButtonState(button, false);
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
			})
	}
}
