import { App, Editor, MarkdownRenderer, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';

interface RetrospectivePluginSettings {
	apiUrl: string;
}

const DEFAULT_SETTINGS: RetrospectivePluginSettings = {
	apiUrl: 'http://127.0.0.1:1234/v1/chat/completions',
}

export default class RetrospectivePlugin extends Plugin {
	settings: RetrospectivePluginSettings;
	requestInProgress = false; // Flag to track request status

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
		if (activeFile && activeFile.parent) {
			return activeFile.parent.path;
		}
		return '';	
	}

	async onload() {
		const button = this.addRibbonIcon('dice', 'Summarize content', async () => {
			if (this.requestInProgress) return; // Prevent multiple clicks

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

			let response = null;
				try {
					response = await fetch('http://127.0.0.1:1234/v1/chat/completions', {
						method: "POST",
						headers: {
							"Content-Type": "application/json"
						},
						// body: JSON.stringify({ content })
						body: JSON.stringify({
							"model": "meta-llama-3.1-8b-instruct",
							"messages": [ 
								{ "role": "user", "content": 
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

		// // This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new SampleSettingTab(this.app, this));
	}

	onunload() {

	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}

class SampleModal extends Modal {
	constructor(app: App, private content?: string) {
		super(app);
	}

    onOpen() {
        const { contentEl } = this;
        contentEl.empty(); // Clear any existing content

        // Render the markdown content
        MarkdownRenderer.renderMarkdown(
            this.content || 'No content to display',
            contentEl,
            '',
            this.app.workspace.activeLeaf.view
        );
    }

    onClose() {
        const { contentEl } = this;
        contentEl.empty(); // Clear the content when the modal is closed
    }
}

class SampleSettingTab extends PluginSettingTab {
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
				.setValue(this.plugin.settings.apiUrl)
				.onChange(async (value) => {
					this.plugin.settings.apiUrl = value;
					await this.plugin.saveSettings();
				}));
	}
}
