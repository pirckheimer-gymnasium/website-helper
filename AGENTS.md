# Repository instructions

## Project

This repository contains a TypeScript Visual Studio Code extension with helper
commands for managing the Pirckheimer-Gymnasium Zola website. The website itself
is a separate repository at `/data/school/repos/pgn-website`; treat it as
reference data, not as part of this repository or the default scope of a change.
Only modify that repository when the user explicitly asks for it.

## Structure

- `src/extension.ts` registers VS Code commands, configuration, and editor
  decorations.
- `src/antisearch.ts`, `src/article.ts`, `src/frontmatter.ts`, and
  `src/gallery.ts` contain feature logic. Keep logic that does not need the VS
  Code API in these modules.
- `src/<module>.test.ts` contains Vitest tests for its adjacent feature module;
  the antisearch suite also checks markup in the website repository's
  `content/` directory.
- `package.json` defines extension commands, settings, and development scripts;
  `tsconfig.json` enables strict TypeScript checking.

## Development and validation

- `npm test` compiles the extension and runs the Vitest suites. The content
  check expects the website repository at the sibling path
  `/data/school/repos/pgn-website`.
- `npm run compile` compiles TypeScript.
- `npm run format` formats files under `src/`.
- For interactive extension development, run `npm run watch` and launch the
  Extension Development Host with F5 in VS Code.

Run the narrowest applicable validation after a change. Do not edit generated
files in `dist/` directly. Treat publishing and system installation commands as
external side effects; do not run them unless requested.

## Change conventions

- Keep changes focused and follow the existing TypeScript style and strict types.
- When changing extension behavior, keep command registrations and contributed
  commands/settings in `package.json` consistent.
- Add or update focused Vitest tests beside the TypeScript module under test,
  grouping related cases with `describe` and using `expect`.
- Surface failures using the existing VS Code error-message pattern; avoid
  swallowing errors or returning success-shaped fallbacks.
