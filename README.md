# repo-tokenmap

[![npm](https://img.shields.io/npm/v/repo-tokenmap)](https://www.npmjs.com/package/repo-tokenmap)
[![CI](https://github.com/LucaRovito60/repo-tokenmap/actions/workflows/ci.yml/badge.svg)](https://github.com/LucaRovito60/repo-tokenmap/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

> See where your repo's tokens go. One command, 100% local, an interactive treemap in your browser.

![repo-tokenmap on the Vite repository: the terminal summary, then the treemap, hiding lockfiles, searching and copying a path](docs/demo.gif)

```bash
npx repo-tokenmap .
```

No install, no account, no config. It needs [Node.js](https://nodejs.org) 22 or later.

**See it on popular repos:** the [TokenMap Index](https://lucarovito60.github.io/tokenmap-index/) runs repo-tokenmap every week on 20 well-known open-source repositories (React, Next.js, Node.js, VS Code and more), with a treemap and a README badge for each.

## Why

AI coding agents (Claude Code, Cursor, Codex, Copilot and the like) work inside a limited **context window**. A few oversized files (lockfiles, source maps, fixtures, generated code, data dumps) can quietly take a large share of it. repo-tokenmap shows you where the weight is, so you can decide what an agent should read and what it should skip.

## New to tokens? Start here

- **A token** is the unit a language model reads: roughly three or four characters of English or code. Models do not see files, they see tokens.
- **A context window** is how many tokens a model can hold at once: its working memory for the task. Common sizes are 128K, 200K and 1M tokens. Your prompt, the files the agent opens and its own answers all share that space.
- **"×12 does not fit" is normal.** Almost no real repository fits in a context window, and it does not have to: an agent opens files as it needs them. What matters is *which* files it opens.
- **The files to watch are the big ones.** One 40K-token file takes a fifth of a 200K window by itself. If the agent opens three of those, most of its memory is gone before it starts working, and answers get worse.

What to do with the report:

1. Look at **Worth a look** in the terminal, or at the two buttons above the treemap. They tell you how many files are large and how much of the repo is lockfiles and generated files.
2. In the treemap, the big boxes are the expensive files. **Click a file to copy its path**, then tell your agent what to do with it: "do not read `package-lock.json`", or "only read the first 100 lines of `src/big-file.ts`".
3. If a large file is your own code, consider splitting it. Smaller files are cheaper for an agent to read and easier for it to edit.
4. Using Claude Code? [Install the skill](#use-it-from-claude) and just ask Claude.
5. Most agents have a way to leave paths out for good. Check your tool's documentation; repo-tokenmap measures and never changes your files.

## What you get

- **Terminal summary**: estimated total tokens, share of a 128K, 200K and 1M context window, the 10 heaviest files, a breakdown by top-level folder, and a short **Worth a look** section.
- **Large files, flagged**: every file over ~20K estimated tokens, which is 10% of a 200K window for a single file.
- **Noise, measured**: lockfiles, test snapshots, minified files, generated files and SVG images are tagged, so you can see how much of the total they are and what is left without them.
- **Interactive treemap**: one self-contained HTML file in dark mode. Folders open as deep as space allows. Click a folder to zoom in, click a file to copy its path, search with `/`, highlight the large files or hide the noise with one click. It works offline.
- **JSON** for scripts and agent skills, with the same numbers.
- **Private by design**: nothing leaves your machine. No telemetry, no update checks, no network calls. The report page even blocks network requests with a Content-Security-Policy.

```
repo-tokenmap 1.0.0 · /home/me/repo-tokenmap

  ~82K tokens (estimated) in 58 files · 252.1 KiB

  Share of a context window
  128K  ███████████████░░░░░░░░░    64%
  200K  ██████████░░░░░░░░░░░░░░    41%
  1M    ██░░░░░░░░░░░░░░░░░░░░░░     8%

  Top 10 files                                    Tokens  Share
  package-lock.json                               ~36.5K    45%  lockfile
  src/report/client/main.ts                        ~6.6K     8%
  src/report/html.ts                               ~4.9K     6%
  ...

  By folder                                       Tokens  Share   Files
  (root files)                                    ~42.1K    51%      11
  src                                             ~24.5K    30%      23
  tests                                           ~13.7K    17%      18
  ...

  Worth a look
  ! 1 file over ~20K tokens (10% of a 200K window): ~36.5K, 45% of the total
  ! ~36.5K tokens (45%) in lockfiles: ~45.5K without them

  Skipped 1 file: 1 binary.
  Estimates from the o200k_base (via gpt-tokenizer) tokenizer. Other models count differently.

  Treemap: /tmp/repo-tokenmap/repo-tokenmap.tokenmap.html
```

![Treemap of the React repository: about 10.6M estimated tokens in 7,303 files, with yarn.lock files and test folders standing out](docs/treemap.jpg)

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
| `-x, --exclude <pattern>` | Leave out matching files, on top of `.gitignore`. Same syntax as a `.gitignore` line, relative to the scanned folder. Repeat it for more patterns. |
| `--install-skill` | Install the Claude Code skill in `~/.claude/skills/` and exit. See [Use it from Claude](#use-it-from-claude). |
| `-h, --help` | Show help. |
| `-v, --version` | Show the version. |

```bash
npx repo-tokenmap . -x "tests/" -x "*.md"   # what is left without tests and docs?
npx repo-tokenmap packages/api              # one folder of a monorepo
npx repo-tokenmap . --json - | jq '.insights'
```

Output has no colours when `NO_COLOR` is set or when it is piped. Exit codes: `0` success, `1` runtime error (for example the report could not be written), `2` bad usage (unknown option, path that is not a folder).

## JSON output

For scripts and agent skills, `--json` writes the same numbers as the treemap with readable keys:

```bash
npx repo-tokenmap . --json - > tokens.json
```

```jsonc
{
  "schemaVersion": 1,
  "tool": "repo-tokenmap",
  "version": "1.0.0",
  "estimated": true,           // always: see "How tokens are counted"
  "tokenizer": "o200k_base (via gpt-tokenizer)",
  "generatedAt": "2026-12-18T09:02:12.749Z",
  "root": "/home/me/my-app",
  "excluded": [],              // patterns given with --exclude
  "totals": { "tokens": 82013, "bytes": 258150, "files": 58, "skippedFiles": 1 },
  "contextWindows": [{ "label": "200K", "tokens": 200000, "share": 0.4101 }],
  "folders": [{ "name": "src", "tokens": 24512, "files": 23, "share": 0.2989 }],
  "files": [
    { "path": "package-lock.json", "tokens": 36514, "bytes": 94007, "share": 0.4452, "noise": "lockfile" },
    { "path": "src/report/client/main.ts", "tokens": 6630, "bytes": 23406, "share": 0.0808 }
  ],
  "insights": {
    "largeFiles": { "thresholdTokens": 20000, "count": 1, "tokens": 36514, "share": 0.4452 },
    "noise": {
      "tokens": 36514, "files": 1, "share": 0.4452,
      "kinds": [{ "kind": "lockfile", "tokens": 36514, "files": 1, "share": 0.4452 }]
    }
  },
  "skipped": [{ "path": "docs/treemap.jpg", "bytes": 516592, "reason": "binary" }]
}
```

`files` lists every counted file, heaviest first; `share` is a fraction of the total (0 to 1), or of the window for `contextWindows`. `noise` is present only on tagged files: `lockfile`, `snapshot`, `minified`, `generated` or `svg`. Skip reasons: `binary`, `too-large`, `symlink`, `unreadable`.

## Large files and noise

Two simple rules, applied the same way in the terminal, the treemap and the JSON.

**Large file:** ~20,000 estimated tokens or more. That is 10% of a 200K context window for one file.

**Noise:** files that weigh a lot and that an agent rarely needs to read. The rules are deliberately conservative: a file is tagged only when its name or its first lines make the case clear.

| Kind | Tagged when |
| --- | --- |
| `lockfile` | The file name is a known lockfile: `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `bun.lock`, `Cargo.lock`, `poetry.lock`, `uv.lock`, `Gemfile.lock`, `composer.lock`, `go.sum` and similar. |
| `snapshot` | `*.snap`, or anything inside a `__snapshots__/` folder. |
| `minified` | `*.min.js`, `*.min.css` and similar names, or a script or stylesheet whose lines average more than 500 characters. |
| `generated` | Source maps (`*.map`), protobuf and similar outputs (`*.pb.go`, `*_pb2.py`, `*.g.dart`, `*.generated.*`), or a "generated, do not edit" or `@generated` marker in the first 10 lines. |
| `svg` | `*.svg`. SVG is text, so it counts, but it is an image. |

Noise is a hint, not a verdict: sometimes the lockfile is exactly what you are debugging. Nothing is removed from the totals unless you hide it in the treemap or exclude it yourself with `--exclude`.

## Use it from Claude

Not comfortable reading a treemap? Let Claude read it for you. One command installs a skill for [Claude Code](https://claude.com/claude-code) (terminal, desktop app or IDE):

```bash
npx repo-tokenmap --install-skill
```

Then open Claude Code in your project and ask, in your own words:

> How heavy is this repo for an AI agent? What should you avoid reading?

Claude runs repo-tokenmap, tells you the estimated total, which files are large, how much is lockfiles and generated files, and what it will skip while working. The same honesty rules as this README apply: numbers are estimates, and it will not create ignore files unless you ask.

The command copies one file to `~/.claude/skills/repo-tokenmap/SKILL.md` and does nothing else; delete that folder to remove the skill. To share the skill with a team, copy [`skills/repo-tokenmap/`](./skills/repo-tokenmap) to `.claude/skills/` in the project. The skill needs a tool that can run commands on your machine, so it works in Claude Code and not in the claude.ai chat.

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

repo-tokenmap measures what is on disk. An agent does not load a whole repository at once, so these numbers describe the potential weight of files, not the live content of a session. It tags likely noise but never writes ignore files for you, does not edit your `CLAUDE.md` and does not estimate costs.

## Stability

From 1.0.0 the project follows [Semantic Versioning](https://semver.org/):

- **Options and exit codes** listed above do not change meaning within 1.x.
- **JSON:** within `schemaVersion: 1` fields are never removed or renamed and never change meaning. New fields may be added, so ignore the ones you do not know.
- **What may move in a minor release:** the list of noise rules and the wording and layout of the terminal summary and the treemap. Parse the JSON, not the terminal text.
- **Token counts** can shift slightly when the tokenizer library is updated. They are estimates either way.

## Similar tools

This is a crowded space, and several tools do part of this well. A short, honest comparison (checked in December 2026; these projects move fast, so check their docs):

| Tool | What it is | Token view |
| --- | --- | --- |
| [Repomix](https://repomix.com) | Packs a repo into one file for an LLM. | `--token-count-tree` prints a token tree in the terminal. The best choice if you also want the packed output. |
| [tokenu](https://github.com/lirantal/tokenu) | A `du`-style CLI for tokens. | Per-file and per-directory counts, JSON output, several encodings. Great for scripts. |
| [cxpak](https://github.com/Barnett-Studios/cxpak) | Rust tool that builds context packs and code intelligence for agents. | Its visual dashboard includes a treemap sized by tokens and coloured by risk, among many other features. |
| [Mindwalk](https://github.com/cosmtrek/mindwalk) | Replays Claude Code and Codex sessions on a 3D map of the codebase. | Shows what an agent touched in a session, not a token budget of the repo. |
| [tokenmiser](https://github.com/phlx0/tokenmiser) | Generates `.claudeignore`, a codebase index and settings to cut Claude Code usage. | Acts on the repo; repo-tokenmap only measures. |

**Where repo-tokenmap fits:** one command, zero config, and a focused visual answer to "which files are heavy?": a terminal summary plus a zoomable, searchable treemap you can open offline and share as a single HTML file, with large files and lockfile-style noise called out. If you need packing, ignore files or session analysis, use one of the tools above.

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
