# Contributing

Thanks for taking the time to contribute! This guide aligns with the project’s existing guidance in the README “Development” section and the repository’s AGENTS.md instructions. Please review both before starting work.

## Prerequisites

- Node.js and npm installed locally.
- An Obsidian vault available for linking the plugin during development (see README “Development”).

## Setup

1. Install dependencies:

```sh
npm install
```

2. (Optional) Build a production bundle to validate TypeScript and packaging:

```sh
npm run build
```

## Quality Checks

Run these checks before submitting a pull request (as outlined in README “Development” and AGENTS.md):

```sh
npm run lint
npm test
npm run build
```

## Formatting Expectations

Format the code before committing:

```sh
npm run format
```

Husky hooks also run formatting and tests on commit/push; make sure the commands above succeed locally.

## Pull Request Checklist

- [ ] Changes align with the README “Development” guidance and AGENTS.md workflow.
- [ ] `npm run lint` passes.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.
- [ ] `npm run format` has been run.
- [ ] Include screenshots or recordings for UI changes when applicable.
- [ ] Keep the PR focused on a single concern with a clear description.
