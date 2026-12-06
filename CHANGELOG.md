# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2026-12-06

### Added

- Add an `article create` CLI command to create website articles, with an
  optional `--website` argument for selecting the website root.

### Fixed

- Handle multiline antisearch calls.

### Changed

- Rewrite the extension documentation in English.

## [0.2.0] - 2026-12-05

### Added

- Package the extension together with its recommended companion extensions as
  an extension pack.

## [0.1.0] - 2026-12-05

### Added

- Add commands to wrap selected text in antisearch markup, remove the markup,
  and display its text in the editor.
- Add a command to create dated website articles with generated front matter.
- Add a command to update the article path in TOML front matter.
- Add commands to synchronize gallery images from a directory and add photo
  descriptions.

[Unreleased]: https://github.com/pirckheimer-gymnasium/website-helper/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/pirckheimer-gymnasium/website-helper/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/pirckheimer-gymnasium/website-helper/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/pirckheimer-gymnasium/website-helper/releases/tag/v0.1.0
