This repository contains an Obsidian plugin written in TypeScript.  
Use this guide when contributing code, especially when working with OpenAI Codex or similar AI tools.

## Development Workflow

1. Install dependencies with `npm install`.
2. Build in watch mode with `npm run dev` or create a production build with `npm run build`.
3. Format code using `npm run format`.
4. Run the lint checks with `npm run lint` and the test suite with `npm test`.
5. Husky hooks run automatically on commit (`prettier`, `jest`) and on push (`lint`, `format`, and tests). Ensure these checks succeed locally before creating a pull request.

## Repository Layout

- `main.ts` – The plugin’s entry point. Used by `esbuild.config.mjs` during bundling.
- `src/` – Core source code, structured into subfolders: `api`, `core`, `modals`, `prompts`, `ui`, and `utils`.
- `tests/` – Jest unit tests using the jsdom environment. Additional mocks live under `tests/__mocks__`.
- `scripts/convert_to_markdown.py` – Helper script that converts JSON logs into markdown files. Covered by Jest tests.
- `styles.css` – CSS styles for modals and UI components.

Run `npm test` and `npm run lint` for any code changes in these directories.

## Key Commands

- `npm run dev` – Start the plugin in watch mode.
- `npm run build` – Create a production-ready bundle.
- `npm test` – Run Jest tests in the jsdom environment.
- `npm run lint` – Run ESLint with the configuration from `eslint.config.mjs`.
- `npm run format` – Format the project using Prettier.
- `npm run generate-mocks` – Convert `mocks/daily_logs.json` into markdown notes.

> 💡 When adding or modifying prompts, update the files under `src/prompts`, and ensure any new prompts are exported via `src/prompts/index.ts`.

## Code Style

- Write all new code in **TypeScript** and follow the existing file structure.
- Run `npm run format` before committing to maintain consistent formatting.
- Use descriptive variable and function names. Add comments for complex logic.
- Keep functions small and prefer `async/await` over nested callbacks.

## Styling Guidelines

- UI styles live in `styles.css`; keep class names short and hyphenated.
- Avoid inline styles. Follow existing CSS patterns in the project.
- Use flexbox utilities and CSS variables when possible for consistency.

## Pull Request Guidelines

1. Provide a clear description of your change and reference any related issues.
2. Include screenshots or screen recordings for UI updates.
3. Keep each pull request focused on a single concern.
4. Ensure all checks pass before requesting a review.

## Required Checks Before PR

Run the following commands before submitting changes:

```bash
npm run lint       # ESLint validation
npm test           # Jest unit tests
npm run build      # Type checking and production build
```

All commands must succeed before your pull request can be merged.
