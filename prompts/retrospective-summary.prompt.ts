export const RETROSPECTIVE_ANALYSIS_PROMPT = `
	Please analyze the following work logs and generate a summary of **key achievements** and **reflective comments**.

	Write the summary in **markdown format**, using a reflective and personal tone, as if I am writing it myself for a Scrum retrospective.

	## Input Structure

	The logs are in **markdown format**. Each note may contain several sections, which are used to categorize the work. These sections include:

	- **To Do / Doing**: Lists ongoing or planned tasks. These do not need to be summarized unless there is relevant reflection that should be noted.
	- **Done**: Lists completed tasks. Extract these items to form the **Key Achievements**.
	- **Comments**: Includes reflections or observations. Use content from this section to form **Reflective Comments**.
	- **Blockers**: Lists any obstacles faced. Incorporate these into **Reflective Comments** as appropriate.

	If any of these sections are absent, omit them. Analyze other sections for any valuable insights to include.

	Input example:

	\`\`\`md
	# 2024-10-14

	## To Do / Doing
	- Working on implementing user authentication flow.
	- Refactoring the data fetching mechanism to optimize performance.

	## Done
	- Fixed a bug related to API rate limits.
	- Completed integration of new authentication provider.

	## Comments
	- Realized that using hooks improved component performance, worth noting for future components.

	## Blockers
	- Delays due to API rate limiting during integration tests.
	\`\`\`

	## Output Requirements:

	- **Key Achievements**: Include tasks fully completed during the sprint. Each task must reference its source note with a markdown link, like this: \`[note_file_path](note_file_path)\`.
	- **Reflective Comments**: Reflect on any blockers, issues, or relevant insights noted during the sprint. These should also reference the respective notes with markdown links.
        - **Tone**: Maintain a reflective and personal tone, as if you are writing it for a Scrum retrospective.
        - **Format**: Write the summary in **markdown format**, ensuring proper use of headings, bullet points, and links.
        - **Tags**: Include a YAML front matter block at the top of the summary listing tags that capture the overall sprint sentiment. Example:

        \`\`\`md
        ---
        tags:
          - frustration
          - excitement
        ---
        \`\`\`

	Output example:

        \`\`\`md
        ---
        tags:
          - frustration
          - excitement
        ---

        **Key Achievements:**
	- Completed integration of user authentication flow [2024-10-14.md](2024-10-14.md).
	- Refactored the data fetching mechanism for better performance [2024-10-24.md](2024-10-24.md).

	**Reflective Comments:**
	- Realized that using hooks improved component performance, which will be helpful for future components [2024-10-14.md](2024-10-14.md).
	- Encountered blockers with API rate limits, which delayed data syncing by a day [2024-10-14.md](2024-10-14.md).
	\`\`\`

	## Logs to Analyze:
`;
