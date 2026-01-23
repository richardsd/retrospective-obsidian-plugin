# Retrospective Plugin for Obsidian

A plugin that generates insightful retrospective summaries from your work logs, helping streamline Scrum meetings and track progress.

![Animated plugin demo showing summary generation](docs/videos/retrospective_plugin_demo.gif)

## Features

- Automatically generates sprint retrospective summaries from daily notes.

- Supports appending or overwriting existing retrospective files.

- Allows users to abort ongoing summary requests.

- Fetches available summarization models dynamically from the API.

- Provides a refresh icon next to the model dropdown to update the available models.

- Clears the model selection if no models are returned when refreshing.

- Prompts can be edited from the settings panel and reset to defaults.
- Displays a notification when an analysis completes.

## Installation

### Requirements

- **Obsidian Version**: Requires Obsidian **0.15.0 or higher**.
- **Node.js**: Recommended Node **22.x** or newer for build and dev scripts.
- **Python**: Python **3.8+** for generating mock data.
- **API Endpoint**: Ensure you have an API endpoint that provides summarization capabilities.

### Installation Steps

#### Manual Installation:

- Download the latest release of the Retrospective Plugin from the GitHub releases page.

- Extract the files and place them into your Obsidian plugins folder (`.obsidian/plugins/retrospective-plugin`).

- Enable the plugin from the Obsidian settings under Community Plugins.

#### From the Obsidian Plugin Browser (if available):

- Search for **"Retrospective Plugin"** in the Community Plugins section.
- Install and enable the plugin directly from Obsidian.

## Configuration

Access the plugin settings via `Settings > Community Plugins > Retrospective Plugin`.

For details on data handling and API usage, see [PRIVACY.md](PRIVACY.md).

> **Note**: This project is an independent community plugin and is not affiliated with or endorsed by Obsidian.

### Data Handling

The plugin sends your selected note content, the configured analysis prompt, and the chosen model name to the summarization API. API keys are stored in Obsidian's plugin settings. See [PRIVACY.md](PRIVACY.md) for full details.

If you point the plugin to a third-party API, review that provider's privacy policy and data retention practices. You are responsible for choosing an endpoint that meets your security and compliance requirements.

### Settings

- **Base API URL**: Configure the base URL for the summarization API.

- **API Key**: Set the API key required to authenticate with the summarization service.

- **Available Models**: Select an LLM model from the dropdown to use for generating retrospectives.
- **Refresh Models**: Use the icon next to the model list to fetch the latest models from the API.
- If no models are returned, the dropdown will be cleared.
- **Analysis Type**: Choose which analysis prompt to use when generating summaries. Available types include **`detailed`** for a detailed breakdown and **`concise`** for a shorter summary.
- **Default Retrospective File Name**: File name used when saving summaries if no name is provided.
- **Always Use Default Filename**: When enabled, skip the filename prompt and use the default name for every run.
- **Manage Analysis Prompts**: Opens a dialog listing all prompts. Prompts can be added, renamed inline, deleted (with confirmation), and edited in a wide CodeMirror 6 editor with a sticky title and toolbar. Reset icons are only shown when a prompt differs from its default, and resetting requires confirmation.

![Settings panel with API configuration options](docs/screenshots/plugin_settings.png)

## Usage

### Generating Retrospectives

- Use the book icon in the ribbon to start generating a retrospective summary.

![Ribbon icon used to trigger the plugin](docs/screenshots/plugin_ribbon.png)

- Alternatively, right-click a folder in the file explorer and select `Generate Retrospective for this Folder`.

![Context menu item to generate a retrospective for a folder](docs/screenshots/file_selection.png)

### File Selection

- Upon clicking the icon, a modal prompts you to choose the analysis folder, analysis type, and summary file name. The field is pre-filled with the default value so you can accept or modify it. When **Always Use Default Filename** is enabled, only the folder and analysis type selections are shown.

![Modal for choosing folder, analysis type, and filename](docs/screenshots/folder_selection.png)

- If a retrospective insights file already exists, choose whether to append, overwrite, or cancel.

### Abort Request

- If a request is in progress, click **Cancel** to stop the summary generation.

### Commands

- Generate Retrospective Summary: Initiates a retrospective summary generation.

The generated summary is saved as **`Retrospective Insights.md`** inside the selected folder.

![Command palette entry to start the summary](docs/screenshots/summary_command.png)

## Development

### Development Setup

To set up the development environment for this plugin:

1. Clone the Repository: Clone the plugin repository to your local machine.

```sh
git clone https://github.com/richardsd/retrospective-obsidian-plugin
```

2. Install Dependencies: Navigate to the plugin directory and install the required dependencies.

```sh
cd retrospective-obsidian-plugin
npm install
```

3. Build the Plugin: Compile the TypeScript code.

```sh
npm run build
```

4. Link the Plugin to Obsidian: Create a symlink in your Obsidian plugins folder to the development version of the plugin.

```sh
ln -s <path-to-cloned-repository> ~/.obsidian/plugins/retrospective-plugin
```

5. Reload the Plugin: Enable and reload the plugin from Obsidian's settings.

6. Start the Development Server: Run the plugin in watch mode.

```sh
npm run dev
```

7. Run Tests: Execute the Jest test suite.

```sh
npm test
```

### Running UI tests

`npm test` runs the Jest test runner using the `jsdom` environment defined in `jest.config.js`. UI component tests live in the `tests` directory and utilize `@testing-library/dom` and `@testing-library/user-event` for DOM interactions.

Example commands:

```sh
npm test        # run the suite once
npm test:watch  # re-run tests on changes
```

### Git Hooks

This repository uses [Husky](https://typicode.github.io/husky/#/) to enforce code quality.

- **pre-commit**: Formats staged files with Prettier and runs the test suite.
- **pre-push**: Runs linting, formats the whole project, and executes the tests. A push is blocked if any of these steps fail.

### LMStudio Usage

During development, [LMStudio](https://lmstudio.ai/) was used for testing the summarization features. LMStudio provides an easy way to manage and interact with local language models.

If you're using LMStudio, ensure it is set up correctly and running to handle the summarization requests.

## Security

Please report security vulnerabilities privately by following the guidance in [SECURITY.md](SECURITY.md).

## Generating Mock Data

### Generate Mock Data for Daily Logs

To generate mock data for daily logs:

1. Ensure you have Python installed and accessible via the command line.
2. Use the following npm command to run the script that converts the mock data to markdown files:

```sh
npm run generate-mocks
```

This command runs the Python script (`convert_to_markdown.py`) located in the `scripts` folder, using the JSON file (`daily_logs.json`) inside the `mocks` folder. The generated markdown files will be placed in the `obsidian_import` folder.

![Example of a generated daily note in Obsidian](docs/screenshots/note_example.png)

### Import Mock Data to Obsidian

1. **Locate Your Vault Folder**: Identify the folder where your Obsidian vault is located. This is where all your notes are stored.
2. **Move Markdown Files to the Vault**: Copy the generated markdown files (e.g., `2024-10-14.md`, `2024-10-15.md`) from the `obsidian_import` folder into the folder of your choice in your Obsidian vault.
3. **Open Obsidian**: Launch Obsidian and navigate to the folder where you copied the markdown files. You should see each of the daily logs listed as individual notes.

## FAQ / Troubleshooting

### Common Issues

- Network Errors: Ensure your API URL is correct and the service is accessible.

- Missing API Key: Make sure to enter a valid API key in the settings.

- Unsupported Models: Verify that the selected model is available through your API.

### Troubleshooting Tips

- Check API Endpoint: Ensure the endpoint is running and reachable.

- Debugging: Use Obsidian's developer console to check for any plugin-related errors.
- Check the console logs for detailed error messages if summarization fails.

## Contributing

Contributions are welcome! If you'd like to contribute:

- Submit Issues: Report bugs or suggest new features by creating issues on the GitHub repository.

- Pull Requests: Fork the repository and submit a pull request with your changes.

Please review the [Code of Conduct](CODE_OF_CONDUCT.md) before participating.

## Support

If you need help:

- Check the [FAQ / Troubleshooting](#faq--troubleshooting) section for common fixes.
- Open an issue with details about your Obsidian version, plugin version, and reproduction steps.

### Development Guidelines

1. Install dependencies with `npm install`.
2. Format code before committing:

```sh
npm run format
```

3. Lint and run the test suite:

```sh
npm run lint
npm test
```

## Releasing

1. Bump the version using `npm version [patch|minor|major]`. This updates `manifest.json` and `versions.json`.
2. Push the commit and tags:

```sh
git push && git push --tags
```

The GitHub Actions workflow builds the plugin, packages the files into a zip archive, and creates a GitHub release containing the packaged plugin.
When a pull request merges into `main`, an additional workflow generates a prerelease tagged `rc-<PR number>` so new changes can be tested early.

## License

This plugin is licensed under the [Apache-2.0 License](https://www.apache.org/licenses/LICENSE-2.0).
