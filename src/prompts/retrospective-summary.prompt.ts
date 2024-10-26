export const RETROSPECTIVE_ANALYSIS_PROMPT = `
	Please analyze the following work logs and generate a summary of key achievements and comments.
	Write the summary in **markdown format**, using a reflective and personal tone, as if I am writing it myself for a Scrum retrospective.

	### Output Requirements:
	- **Key Achievements**: Include tasks that were fully completed during the sprint. Each task must reference its source note by including a link in markdown format, like this: \`[note_file_path](note_file_path)\`. Every key achievement must be linked to the specific note where it was logged.
	- **Comments**: If applicable, reflect on any issues, blockers, or relevant thoughts that were logged during the sprint. Comments should also include links to the original notes in markdown format.

	### Example Summary (in Markdown):
	---
	**Key Achievements:**
	- Completed integration of user authentication flow [2024-10-14.md](2024-10-14.md).
	- Refactored the data fetching mechanism for better performance [2024-10-24.md](2024-10-24.md).

	**Comments:**
	- Realized that using hooks improved component performance, which will be helpful in future components [2024-10-14.md](2024-10-14.md).
	- Encountered blockers with API rate limits, which delayed data syncing by a day [2024-10-14.md](2024-10-14.md).
	---

	### Input Structure:
	The logs to analyze are in **markdown format**. Each note contains one or multiple sections, and these sections are used to categorize the work. Notes may have the following sections:

	- **To Do / Doing**: These sections list ongoing tasks and planned activities. You do not need to summarize tasks that were still in progress.
	- **Done**: This section contains tasks that were completed during the sprint. Focus on extracting these tasks for **Key Achievements**.
	- **Comments**: This section may include reflections, observations, or additional details. Use these for **Comments** in the summary.
	- **Blockers**: This section lists obstacles or blockers encountered. Use this information in the **Comments** to reflect on issues faced during the sprint.

	If a section is not present, omit it. If a note contains other sections, analyze their relevance and include any valuable information.

	Please ensure that both the input and output are in **markdown format**, and use links in the format \`[note_file_path](note_file_path)\`.

	### Logs to Analyze:
`;
