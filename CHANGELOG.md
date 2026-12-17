# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.10.0] - 2026-12-18

### Changed

- The treemap opens folders as deep as space allows instead of stopping at three levels, and clicking a file zooms into its folder.
- Extension colours are easier to tell apart.
- Redesigned report: large token total, context-window cards, side panels for the heaviest files and file types, smoother gradients and transitions. Still one offline file.

### Added

- A draft Claude skill in `skills/repo-tokenmap/` that reads the `--json` output.

## [0.9.0] - 2026-12-17

First public preview.

### Added

- Scan a folder respecting `.gitignore` files at every level; skip binary files, files over 5 MiB and symlinks.
- Terminal summary: estimated tokens, share of 128K / 200K / 1M context windows, top 10 files, breakdown by top-level folder.
- Self-contained dark-mode HTML treemap, zoomable, offline, opened in the default browser.
- `--out`, `--open`, `--no-open` and `--json <file|->`.

[Unreleased]: https://github.com/LucaRovito60/repo-tokenmap/compare/v0.10.0...HEAD
[0.10.0]: https://github.com/LucaRovito60/repo-tokenmap/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/LucaRovito60/repo-tokenmap/releases/tag/v0.9.0
