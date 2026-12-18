# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.1.0] - 2026-12-18

### Added

- `--install-skill` copies the Claude Code skill to `~/.claude/skills/repo-tokenmap/`, so installing it is one command: `npx repo-tokenmap --install-skill`.

## [1.0.0] - 2026-12-18

First stable release. Options, exit codes and the JSON format (`schemaVersion: 1`) are now covered by the stability policy in the README.

### Added

- Large files are flagged: every file over ~20K estimated tokens (10% of a 200K window), in a new "Worth a look" section of the summary, in the treemap and in the JSON (`insights.largeFiles`).
- Likely noise is tagged and measured: lockfiles, test snapshots, minified files, generated files and SVG images (`files[].noise` and `insights.noise` in the JSON). The summary says what is left without them.
- Treemap: a button to highlight large files, a button to hide noise (totals, context-window cards and panels follow), search for files and folders (`/`), and click a file to copy its path.
- `-x, --exclude <pattern>`: leave files out on top of `.gitignore`, with the same syntax. Repeatable.
- README: a plain-language introduction to tokens and context windows, the noise rules, and a stability policy.

### Changed

- Clicking a file in the treemap copies its path instead of zooming into its folder. Folders still zoom.
- The summary says `×17 does not fit` instead of `1664%` when a repo is larger than a window, and groups thousands in file counts.
- The Claude skill in `skills/repo-tokenmap/` is no longer a draft and uses the new `insights` fields.

### Fixed

- `repo-tokenmap | head` no longer ends with an EPIPE error.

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

[Unreleased]: https://github.com/LucaRovito60/repo-tokenmap/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/LucaRovito60/repo-tokenmap/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/LucaRovito60/repo-tokenmap/compare/v0.10.0...v1.0.0
[0.10.0]: https://github.com/LucaRovito60/repo-tokenmap/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/LucaRovito60/repo-tokenmap/releases/tag/v0.9.0
