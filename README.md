[![version](https://vsmarketplacebadges.dev/version-short/JosefFriedrich.pgn-website-helper.svg)](https://marketplace.visualstudio.com/items?itemName=JosefFriedrich.pgn-website-helper)

# PGN Website Helper (VS Code)

PGN Website Helper is a TypeScript-based Visual Studio Code extension with
commands for maintaining the Pirckheimer-Gymnasium website, which is built with
Zola. Its editing commands work with Markdown files and TOML front matter used
by the website.

## Features

### Antisearch markup

The website's `antisearch` Tera component can hide selected text from search
engines while still displaying it to readers.

- **Wrap selection** (`PGN > Antisearch: Auswahl umgeben`, or
  <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>A</kbd>) wraps each non-empty selection in
  `{{ <antisearch text="…" /> }}`.
- **Remove markup** (`PGN > Antisearch: Markup entfernen`) replaces antisearch
  calls intersecting the current selection or cursor with their original text.
- **Plain-text display** hides the component markup in the editor and displays
  its text with a dotted underline. Moving the cursor into a call or selecting
  any part of it reveals the source markup for editing. Hovering over a
  displayed call shows the text captured by the call.
- **Toggle plain-text display** with
  `pgnWebsiteHelper.showPlainText` or the command
  `PGN > Antisearch: Klartext-Anzeige umschalten`.

The display decoration applies only to languages listed in
`pgnWebsiteHelper.languages`. The default languages are Markdown and HTML.
Antisearch calls in TOML front matter are supported, including escaped quotes
in the `authors` value.

### Create an article

`PGN > Artikel: Neuen Artikel erstellen` prompts for a title and creates and
opens an `index.md` below `content/artikel/`. In a multi-root workspace, the
extension uses the active editor's website workspace when possible, otherwise
it asks which website workspace to use. A candidate workspace must contain
`content/artikel/`.

The article folder is named with the current Berlin calendar date and a
normalized title slug (for example, `2026-09-01_schulanfang`). German umlauts
and accents are normalized and punctuation becomes hyphens. The school year
changes on September 1 in the `Europe/Berlin` time zone. The generated article
includes the website's TOML front matter, taxonomy and extra fields, and
production and development URLs. Its front matter is serialized with
`@decimalturn/toml-patch`, including a TOML offset date-time for the
Berlin-local publication date.

All TOML front-matter values are parsed, patched, or serialized with
`@decimalturn/toml-patch`. The extension retains Markdown's `+++` delimiters
and uses the library to preserve TOML comments, formatting, and unrelated
metadata when updating fields.

If the school-year section's `_index.md` is missing, it is created. Existing
article folders are never overwritten, and an existing section file is kept
unchanged. Safe creation is limited to local workspace folders.

The same feature is available on the command line:

```sh
pgn-website-helper article create "Neuer Artikel"
pgn-website-helper article create "Neuer Artikel" --website /path/to/website
```

By default, the current directory must be the website root. `--website`
selects a different root; in either case, `content/artikel/` must already
exist. The command prints the created file's absolute path and does not open an
editor. Errors are printed to standard error with a nonzero exit status.

### Update the front-matter path

`PGN > Front Matter: path aus Dateipfad setzen` updates the top-level TOML
`path` field in a Markdown `index.md` under `content/artikel/`. The value is
the path below `artikel/`, excluding `index.md`; a missing `path` field is
inserted before the first TOML table. The command preserves other front-matter
sections and the document's line-ending style.

### Synchronize the photo gallery

`PGN > Galerie: Fotos aus Ordner übernehmen` reads image files in the same
directory as the open Markdown document and replaces the `gallery` field in
the TOML `[extra]` section. Supported extensions are AVIF, GIF, JPEG, JPG, PNG,
and WebP, regardless of case. File names are sorted alphabetically.

Non-empty descriptions in existing gallery entries are retained for matching
file names. Legacy captions from `[extra.gallery_captions]` are carried over
when no description is already present in the gallery. Images without
descriptions are stored as strings; images with descriptions are stored as
objects:

```toml
[extra]
gallery = [
  "photo-without-description.jpg",
  { filename = "photo-with-description.jpg", description = "Photo description" }
]
```

The description is shown below the image in the enlarged photo view.

### Add a photo description

`PGN > Galerie: Beschreibung zum Foto hinzufügen` converts the file name at
the cursor or in a single-line selection into a gallery object. It accepts a
quoted or unquoted file name, escapes the file name as a TOML string, and
places the cursor inside the empty `description` value. A file name that
already has a description is not converted again.

## Settings

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| `pgnWebsiteHelper.showPlainText` | `boolean` | `true` | Show antisearch calls as plain text in supported editor languages. The source markup is revealed when the cursor or a selection overlaps a call. |
| `pgnWebsiteHelper.languages` | `string[]` | `["markdown", "html"]` | VS Code language IDs in which the plain-text decoration is enabled. |

The toggle command writes the plain-text display setting to the global VS Code
user configuration. Any workspace-specific setting continues to take
precedence.

## Installation

Install **PGN Website Helper** from the
[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=JosefFriedrich.pgn-website-helper).

To build and install a local VSIX package from this repository:

```sh
npm install
npx vsce package
```

The package command creates a versioned `.vsix` file. Install it from VS Code
with **Extensions: Install from VSIX...**, or use the `code
--install-extension <package>.vsix` command if the VS Code command-line
launcher is available.

To make the CLI available locally, install the dependencies, compile, and link
the package (Node.js 22 or newer is required for the development dependencies;
the compiled CLI requires Node.js 18 or newer):

```sh
npm install
npm run compile
npm link
```

## Development

Open this repository in VS Code, install dependencies, and start the TypeScript
watch task:

```sh
npm install
npm run watch
```

Press <kbd>F5</kbd> to launch an Extension Development Host with the extension
loaded. The compiled extension entry point is `dist/extension.js`; generated
files in `dist/` should not be edited directly.

## Tests and build

```sh
npm run compile
npm test
```

`npm test` compiles the extension and runs the Vitest suites. The
antisearch-content test also checks Markdown files in the sibling website
repository at `../pgn-website/content`, so that repository must be present for
the full test suite.

The source is organized by feature:

- `src/extension.ts` registers commands, configuration, editor decorations,
  and VS Code event listeners.
- `src/antisearch.ts` recognizes, wraps, and unwraps antisearch component
  calls without depending on the VS Code API.
- `src/article.ts` creates article content and school-year sections.
- `src/cli.ts` provides the standalone article creation command.
- `src/frontmatter.ts` reads and updates top-level TOML front-matter strings.
- `src/gallery.ts` synchronizes gallery entries and creates description edits.
- `src/toml-front-matter.ts` parses the TOML front matter with
  `@decimalturn/toml-patch` and retains its Markdown boundaries for editing.
- Feature tests live alongside the corresponding modules as
  `src/<module>.test.ts`.

## Publishing

The [publishing workflow](.github/workflows/publish.yml) builds and publishes
the extension when a stable version tag is pushed. Before the first release,
configure a Trusted Publishing policy on the
[Marketplace publisher management page](https://marketplace.visualstudio.com/manage):

- Publisher: `JosefFriedrich`
- Repository owner: `pirckheimer-gymnasium`
- Repository: `website-helper`
- Workflow: `publish.yml`
- Environment: leave empty

For a private repository, run the workflow within 48 hours after creating the
policy to activate it. See Microsoft's
[Trusted Publishing documentation](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#secure-automated-publishing-to-visual-studio-marketplace).

For each release, update and commit the version in `package.json` and
`package-lock.json`, then create and push a matching tag, for example:

```sh
git tag v0.2.0
git push origin v0.2.0
```

Only stable tags of the form `vX.Y.Z` are accepted; the tag must match the
version in `package.json`. The workflow builds a VSIX and publishes it using
OIDC. It does not run the full test suite.

For local publishing, `npm run publish` invokes `vsce publish` for the version
in `package.json` and requires an appropriate authentication method.
Global Azure DevOps PATs were retired on December 1, 2026. The
`vscode:prepublish` hook compiles the extension.

## License

GNU General Public License, version 3. See [LICENSE](LICENSE).
