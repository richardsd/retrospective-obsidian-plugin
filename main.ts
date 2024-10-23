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

export default class RetrospectivePlugin extends Plugin {
	settings: RetrospectivePluginSettings;
	requestInProgress = false;

	getNotesInActiveFolder(): TFile[] {
		let notesInFolder: TFile[] = [];
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			new Notice('No active file open');
			return notesInFolder;
		}

		const activeFolder = this.getActiveFolder();
		if (activeFolder) {
			const allFiles = this.app.vault.getFiles();
			notesInFolder = allFiles.filter(file => file.path.startsWith(activeFolder));
		}
		return notesInFolder;
	}

	getActiveFolder(): string {
		const activeFile = this.app.workspace.getActiveFile();
		return activeFile?.parent?.path ?? '';
	}

	async onload() {
		this.loadSettings();

		const button = this.addRibbonIcon('dice', 'Summarize content', async () => {
			if (this.requestInProgress) {
				return
			};

			this.requestInProgress = true;
			button.classList.add("request-in-progress"); // Add a CSS class to indicate disabled state
			button.setAttribute("aria-disabled", "true"); // Accessibility enhancement

			// Add spinner element
			const spinner = document.createElement("div");
			spinner.className = "spinner";
			button.appendChild(spinner);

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
						"Content-Type": "application/json"
					},
					body: JSON.stringify({
						"model": this.settings.selectedModel,
						"messages": [
							{
								"role": "user", "content":
									[
										"Please analyze the following work logs and generate a summary of key achievements and comments.",
										"The summary should be written as if the user is writing it himself, as a self-assessment for a scrum retrospective.",
										"Add links to the original notes for reference, to track the source of each key achievement. The links should be in the format [<note name>](<note name>).",
										"- **Key Achievements** should include tasks that were fully completed.",
										"- **Comments** if necessary, should include a reflection about relevant comments written during the sprint.",
										"Logs to Analyze: ",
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
				button.classList.remove("request-in-progress"); // Remove the CSS class
				button.setAttribute("aria-disabled", "false"); // Reset accessibility state
				button.removeChild(spinner); // Remove spinner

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
			}

			this.requestInProgress = false;
			button.classList.remove("request-in-progress"); // Remove the CSS class
			button.setAttribute("aria-disabled", "false"); // Reset accessibility state

			// Remove spinner
			button.removeChild(spinner);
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
