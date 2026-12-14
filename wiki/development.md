# Developing Pointer and Pings

## Setup

Run `npm install` in the repository root to install the dependencies.

## Build and watch

- `npm run dev` starts the development server with hot reload in the browser.
- `npm run build` builds the module in `dist` and creates a symbolic link to the configured Foundry data path.
- `npm run build-watch` rebuilds the module when source files change.

## Formatting and linting

- `npm run-script prettier-format` formats the project using the [Prettier configuration](../.prettierrc.json).
- `npm run-script lint` checks the source using the [ESLint configuration](../.eslintrc.json).
- `npm run-script lint:fix` applies automatic ESLint fixes.

## README guidelines

Write the [README](../README.md) for GMs and players. Keep installation, configuration, examples, compatibility, support and credits there. When updating the project or importing template changes, keep the source layout, internal implementation, build commands, checks and release instructions in this guide. Record release history in [CHANGELOG.md](../CHANGELOG.md).
