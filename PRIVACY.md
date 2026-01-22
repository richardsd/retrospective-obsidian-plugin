# Privacy

The Retrospective plugin sends data to your configured summarization API to generate insights. This document explains what data is transmitted, how credentials are stored, and your responsibilities when using custom endpoints.

## What data is sent

When you generate a retrospective, the plugin sends the following data to your configured API endpoint:

- **Note content**: The text of the notes included in the selected folder/date range.
- **Prompts**: The selected analysis prompt used to guide the summary generation.
- **Model selection**: The model identifier chosen in settings to run the summary.

## API key storage and transmission

- **Storage**: The API key is stored in Obsidian’s plugin settings for this plugin.
- **Transmission**: The API key is sent to the configured API endpoint with each request to authenticate.

## Endpoint trust and data retention

You are responsible for:

- **Trusting the endpoint**: Only configure API endpoints you trust with your note content and prompts.
- **Data retention**: Review the endpoint’s data handling and retention policies to understand how your data is stored or logged.

If you are unsure, run the plugin against a local or self-hosted endpoint you control.

## Telemetry/Analytics

No telemetry or analytics are collected.
