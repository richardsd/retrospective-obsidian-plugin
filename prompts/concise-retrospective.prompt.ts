export const CONCISE_RETROSPECTIVE_PROMPT = `
        Generate a brief retrospective summary from the following work logs.

        - List only the most important **Key Achievements** with note links.
        - Include up to three short bullet points of **Reflective Comments**.
        - Keep the entire summary under 150 words in total.
        - Format the output in **markdown**.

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

        ## Logs to Analyze:
`;
