import { App, Editor, MarkdownRenderer, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';

// Remember to rename these classes and interfaces!

interface MyPluginSettings {
	// mySetting: string;
	apiUrl: string;
}

const DEFAULT_SETTINGS: MyPluginSettings = {
	// mySetting: 'default'
	apiUrl: 'http://127.0.0.1:1234/v1/chat/completions',
}

export default class MyPlugin extends Plugin {
	settings: MyPluginSettings;
	requestInProgress = false; // Flag to track request status

	addSummarizeButton() {
		const button = this.addRibbonIcon('dice', 'Summarize content', async () => {
			if (this.requestInProgress) return; // Prevent multiple clicks

			this.requestInProgress = true;
			button.classList.add("request-in-progress"); // Add a CSS class to indicate disabled state
			button.setAttribute("aria-disabled", "true"); // Accessibility enhancement

			// Add spinner element
			const spinner = document.createElement("div");
			spinner.className = "spinner";
			button.appendChild(spinner);

			const activeFile = this.app.workspace.getActiveFile();
			if (activeFile) {
				const filePath = activeFile.path; // This gives you the path of the current note
				let content = '';
				const file = this.app.vault.getFileByPath(filePath);
				if (file) {
					content = await this.app.vault.read(file);
				}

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
										"Please analyze the following work logs and generate a summary of key achievements.",
										"The summary should be written as if the user is writing it himself, as a self-assessment for a scrum retrospective.",
										"- **Key Achievements** should include tasks that were fully completed.",
										"Logs to Analyze: ",
										content,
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
						const summarizeFilePath = activeFile.basename + "-summary.md";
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

			} else {
				console.log("No active file open");
			}
		});
	}

	async onload() {
		this.addSummarizeButton();

		// await this.loadSettings();

		// // This creates an icon in the left ribbon.
		// const ribbonIconEl = this.addRibbonIcon('dice', 'Sample Plugin', (evt: MouseEvent) => {
		// 	// Called when the user clicks the icon.
		// 	new Notice('This is a notice!');
		// });
		// // Perform additional things with the ribbon
		// ribbonIconEl.addClass('my-plugin-ribbon-class');

		// // This adds a status bar item to the bottom of the app. Does not work on mobile apps.
		// const statusBarItemEl = this.addStatusBarItem();
		// statusBarItemEl.setText('Status Bar Text');

		// // This adds a simple command that can be triggered anywhere
		// this.addCommand({
		// 	id: 'open-sample-modal-simple',
		// 	name: 'Open sample modal (simple)',
		// 	callback: () => {
		// 		new SampleModal(this.app).open();
		// 	}
		// });

		this.addCommand({
			id: 'llm-text-proof-reading',
			name: 'Proof read text',
			callback: async () => {

				let content = '';
				const activeFile = this.app.workspace.getActiveFile();
				if (activeFile) {
					const filePath = activeFile.path; // This gives you the path of the current note
					// console.log("Current note path:", filePath);
					// new Notice("Current note path: " + filePath);

					const file = this.app.vault.getFileByPath(filePath);
					if (file) {
						content = await this.app.vault.read(file);
					}
				} else {
					return;
				}

				let response = null;
				try {
					response = await fetch('http://127.0.0.1:1234/v1/chat/completions', {
						method: "POST",
						headers: {
							"Content-Type": "application/json"
						},
						body: JSON.stringify({
							"model": "meta-llama-3.1-8b-instruct",
							"messages": [ 
								{ "role": "user", "content": 
									[
										"Proofread the following document for grammar, spelling, punctuation, and syntax errors.",
										"Make minor adjustments to improve clarity and readability, but do not add or remove any content. ",
										"Return the revised version of the text without any extra comments or suggestions.",
										"The text:",
										content,
									].join("\n")
								}
							],
							"stream": false
						}),
					});
				}
				catch (error) {
					console.error(error);
					return;
				}
				
				if (response && response.body && response.ok) {
					const reader = response.body.getReader();
					const decoder = new TextDecoder();
					let resultText = '';
				
					// eslint-disable-next-line no-constant-condition
					while (true) {
						const { done, value } = await reader.read();
						if (done) break;
						resultText += decoder.decode(value, { stream: true });
					}
				
					// Process the final chunk
					resultText += decoder.decode();
				
					// Assuming the final result is in resultText
					const activeFile = this.app.workspace.getActiveFile();
					if (activeFile) {
						await this.app.vault.modify(activeFile, resultText);
						new Notice('Current file updated with summarized content.');
					} else {
						new Notice('No active file to update.');
					}
				} else {
					new Notice('Failed to fetch the response.');
				}
			}
		});

		// // This adds an editor command that can perform some operation on the current editor instance
		// this.addCommand({
		// 	id: 'sample-editor-command',
		// 	name: 'Sample editor command',
		// 	editorCallback: (editor: Editor, view: MarkdownView) => {
		// 		console.log(editor.getSelection());
		// 		editor.replaceSelection('Sample Editor Command');
		// 	}
		// });
		// // This adds a complex command that can check whether the current state of the app allows execution of the command
		// this.addCommand({
		// 	id: 'open-sample-modal-complex',
		// 	name: 'Open sample modal (complex)',
		// 	checkCallback: (checking: boolean) => {
		// 		// Conditions to check
		// 		const markdownView = this.app.workspace.getActiveViewOfType(MarkdownView);
		// 		if (markdownView) {
		// 			// If checking is true, we're simply "checking" if the command can be run.
		// 			// If checking is false, then we want to actually perform the operation.
		// 			if (!checking) {
		// 				new SampleModal(this.app).open();
		// 			}

		// 			// This command will only show up in Command Palette when the check function returns true
		// 			return true;
		// 		}
		// 	}
		// });

		// // This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new SampleSettingTab(this.app, this));

		// // If the plugin hooks up any global DOM events (on parts of the app that doesn't belong to this plugin)
		// // Using this function will automatically remove the event listener when this plugin is disabled.
		// this.registerDomEvent(document, 'click', (evt: MouseEvent) => {
		// 	console.log('click', evt);
		// });

		// // When registering intervals, this function will automatically clear the interval when the plugin is disabled.
		// this.registerInterval(window.setInterval(() => console.log('setInterval'), 5 * 60 * 1000));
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
	plugin: MyPlugin;

	constructor(app: App, plugin: MyPlugin) {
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
