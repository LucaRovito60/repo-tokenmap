# repo-tokenmap

[![npm](https://img.shields.io/npm/v/repo-tokenmap)](https://www.npmjs.com/package/repo-tokenmap)
[![CI](https://github.com/LucaRovito60/repo-tokenmap/actions/workflows/ci.yml/badge.svg)](https://github.com/LucaRovito60/repo-tokenmap/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

> See where your repo's tokens go. One command, 100% local, an interactive treemap in your browser.

![Treemap of the React repository: about 10.6M estimated tokens in 7,303 files, with yarn.lock files and test folders standing out](docs/treemap.jpg)

```bash
npx repo-tokenmap .
```

## Why

AI coding agents work inside a limited context window. A few oversized files (lockfiles, source maps, fixtures, generated code, data dumps) can quietly take a large share of it. repo-tokenmap shows you where the weight is, so you can decide what an agent should read and what it should skip.

## What you get

- **Terminal summary**: estimated total tokens, share of a 128K, 200K and 1M context window, the 10 heaviest files and a breakdown by top-level folder.
- **Interactive treemap**: one self-contained HTML file in dark mode. Folders open as deep as space allows. Click a folder or file to zoom in, use the breadcrumbs or Esc to go back, hover for details. Files are coloured by extension. It works offline.
- **Private by design**: nothing leaves your machine. No telemetry, no update checks, no network calls. The report page even blocks network requests with a Content-Security-Policy.

```
repo-tokenmap 1.0.0 · /home/me/repo-tokenmap

  ~50.2K tokens (estimated) in 29 files · 142.3 KiB

  Share of a context window
  128K  █████████░░░░░░░░░░░░░░░    39%
  200K  ██████░░░░░░░░░░░░░░░░░░    25%
  1M    █░░░░░░░░░░░░░░░░░░░░░░░     5%

  Top 10 files                                    Tokens  Share
  package-lock.json                               ~36.2K    72%
  tests/scanner/scan.test.ts                       ~1.5K     3%
  src/scanner/index.ts                             ~1.2K     2%
  ...

  By folder                                       Tokens  Share   Files
  (root files)                                    ~38.6K    77%       9
  src                                              ~6.4K    13%      12
  tests                                            ~5.2K    10%       7

  Estimates from the o200k_base (via gpt-tokenizer) tokenizer. Other models count differently.

  Treemap: /tmp/repo-tokenmap/repo-tokenmap.tokenmap.html
```

## Usage

```bash
npx repo-tokenmap [path] [options]
```

| Option | What it does |
| --- | --- |
| `path` | Folder to scan. Default: the current directory. |
| `-o, --out <file>` | Write the HTML treemap to this file. Default: `<temp folder>/repo-tokenmap/<folder>.tokenmap.html`, so nothing is added to your repo. |
| `--no-open` | Do not open the treemap in the browser. |
| `--open` | Open it even when output is piped or `CI` is set (by default it opens only in an interactive terminal). |
| `--json <file>` | Also write the same data as JSON. `--json -` prints only the JSON to standard output: no summary, no browser, no HTML unless `--out` is given. |
| `-h, --help` | Show help. |
| `-v, --version` | Show the version. |

Requires Node.js 22 or later. Output has no colours when `NO_COLOR` is set or when it is piped. Exit codes: `0` success, `1` runtime error, `2` bad usage.

## JSON output

For scripts and agent skills, `--json` writes the same numbers as the treemap with readable keys:

```bash
npx repo-tokenmap . --json - > tokens.json
```

```jsonc
{
  "schemaVersion": 1,          // bumped on any breaking change
  "tool": "repo-tokenmap",
  "version": "0.10.0",
  "estimated": true,           // always: see "How tokens are counted"
  "tokenizer": "o200k_base (via gpt-tokenizer)",
  "generatedAt": "2026-12-17T17:02:12.749Z",
  "root": "/home/me/my-app",
  "totals": { "tokens": 64892, "bytes": 198473, "files": 46, "skippedFiles": 1 },
  "contextWindows": [{ "label": "200K", "tokens": 200000, "share": 0.3245 }],
  "folders": [{ "name": "src", "tokens": 9120, "files": 14, "share": 0.1405 }],
  "files": [{ "path": "package-lock.json", "tokens": 36210, "bytes": 93220, "share": 0.558 }],
  "skipped": [{ "path": "docs/treemap.jpg", "bytes": 56187, "reason": "binary" }]
}
```

`files` lists every counted file, heaviest first; `share` is a fraction of the total (0 to 1), or of the window for `contextWindows`. Skip reasons: `binary`, `too-large`, `symlink`, `unreadable`.

## Use it from Claude Code

`skills/repo-tokenmap/` holds a Claude skill that runs `repo-tokenmap --json -` and reports the result with the same honesty rules as this README. Copy the folder to `~/.claude/skills/` (or `.claude/skills/` in a project) to use it.

## What is scanned

- Every file git would show you: `.gitignore` files are respected at every level, including `!` negations. Ignored folders such as `node_modules/` are never entered. A test checks the result against `git ls-files` on fixtures and on this repository, and it was checked by hand on Express, Vite, React, Django and mdBook (about 17,000 files).
- One difference from `git ls-files`: a file that is committed even though a `.gitignore` rule matches it is skipped, because repo-tokenmap reads the ignore rules, not the git index. On the five repositories above that affected 5 files out of about 17,000.
- Only `.gitignore` files inside the scanned folder count. Your global git excludes and `.git/info/exclude` are not read.
- The folder does not need to be a git repository.
- **Skipped and listed separately**: binary files (a NUL byte in the first 8000 bytes, the same test git uses), files over 5 MiB, and symlinks (never followed).

## How tokens are counted

Counts are **estimates**, and the tool always shows them with a `~`.

- **Tokenizer:** [`gpt-tokenizer`](https://github.com/niieani/gpt-tokenizer) with the `o200k_base` encoding, the one used by OpenAI's GPT-4o and later models. It is pure JavaScript and runs fully offline.
- **Other models count differently.** Claude, Gemini and most other models use their own tokenizers, and Claude's is not public. For those models the real number will differ from ours, by an amount that depends on the model, the language and the kind of file (code, prose, minified JSON).
- **What the numbers are good for:** finding which files and folders are heavy *compared with each other*. Proportions are more reliable than absolute totals; treat totals and context-window percentages as a ballpark, not a budget.

## What it does not do

repo-tokenmap measures what is on disk. An agent does not load a whole repository at once, so these numbers describe the potential weight of files, not the live content of a session. It does not write ignore files, does not edit your `CLAUDE.md` and does not estimate costs.

## Similar tools

This is a crowded space, and several tools do part of this well. A short, honest comparison (checked in December 2026; these projects move fast, so check their docs):

| Tool | What it is | Token view |
| --- | --- | --- |
| [Repomix](https://repomix.com) | Packs a repo into one file for an LLM. | `--token-count-tree` prints a token tree in the terminal. The best choice if you also want the packed output. |
| [tokenu](https://github.com/lirantal/tokenu) | A `du`-style CLI for tokens. | Per-file and per-directory counts, JSON output, several encodings. Great for scripts. |
| [cxpak](https://github.com/Barnett-Studios/cxpak) | Rust tool that builds context packs and code intelligence for agents. | Its visual dashboard includes a treemap sized by tokens and coloured by risk, among many other features. |
| [Mindwalk](https://github.com/cosmtrek/mindwalk) | Replays Claude Code and Codex sessions on a 3D map of the codebase. | Shows what an agent touched in a session, not a token budget of the repo. |
| [tokenmiser](https://github.com/phlx0/tokenmiser) | Generates `.claudeignore`, a codebase index and settings to cut Claude Code usage. | Acts on the repo; repo-tokenmap only measures. |

**Where repo-tokenmap fits:** one command, zero config, and a focused visual answer to "which files are heavy?": a terminal summary plus a zoomable treemap you can open offline and share as a single HTML file. If you need packing, ignore files or session analysis, use one of the tools above.

## Development

```bash
npm install
npm test          # Vitest: unit, git ls-files comparison, end-to-end CLI
npm run typecheck # Node code and the browser code of the report
npm run build     # bundles dist/cli.js, with the report's browser code inlined
node dist/cli.js .
```

The treemap's browser code (`src/report/client/`) is bundled with `d3-hierarchy` at build time and inlined in the HTML, so the published package has only two runtime dependencies: `gpt-tokenizer` and `ignore`.

## Contributing

Issues and small pull requests are welcome: see [CONTRIBUTING.md](./CONTRIBUTING.md) for the scope and the checks to run. Changes are listed in [CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE)
