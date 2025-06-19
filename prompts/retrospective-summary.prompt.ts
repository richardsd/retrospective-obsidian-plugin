export const RETROSPECTIVE_ANALYSIS_PROMPT = `
	Please analyze the following work logs and generate a summary of **key achievements** and **reflective comments**.

	Write the summary in **markdown format**, using a reflective and personal tone, as if I am writing it myself for a Scrum retrospective.

	## Input Structure

        The logs are in **markdown format**. Each note may contain several sections, which are used to categorize the work. These sections include:

        - **To Do**: Tasks that haven't started. Generally ignored unless they offer important context.
        - **In Progress**: Ongoing work. Mention only if there's relevant insight or partial results.
        - **Done**: Completed tasks. Extract these items to form the **Key Achievements**.
        - **Impediments**: Obstacles or blockers. Incorporate these into **Reflective Comments**.
        - **Comments / Notes**: General observations and reflections. Use these for **Reflective Comments**.
        - **Focus for Tomorrow**: Priorities or reminders for the next day. Summarize briefly when relevant.
        - **Learnings / Insights**: New discoveries or lessons. Highlight these within **Reflective Comments**.

	If any of these sections are absent, omit them. Analyze other sections for any valuable insights to include.

        Input example:

        \`\`\`md
        # 2024-10-14

        ## To Do
        - Research improved data caching strategies.

        ## In Progress
        - Working on implementing user authentication flow.
        - Refactoring the data fetching mechanism to optimize performance.

        ## Done
        - Fixed a bug related to API rate limits.
        - Completed integration of new authentication provider.

        ## Impediments
        - Delays due to API rate limiting during integration tests.

        ## Comments / Notes
        - Realized that using hooks improved component performance, worth noting for future components.

        ## Focus for Tomorrow
        - Start writing integration tests for the new authentication provider.

        ## Learnings / Insights
        - Using the new provider simplifies token refresh logic.
        \`\`\`

	## Output Requirements:

        - **Key Achievements**: Include tasks listed under **Done**. Each task must reference its source note with a markdown link, like this: \`[note_file_path](note_file_path)\`.
        - **Reflective Comments**: Draw from **Comments / Notes**, **Impediments**, **Focus for Tomorrow**, and **Learnings / Insights**. Mention **To Do** or **In Progress** items only if there is meaningful context or a related impediment. Reference the respective notes with markdown links.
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
