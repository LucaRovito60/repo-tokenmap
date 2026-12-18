---
name: repo-tokenmap
description: Measure where the tokens of a repository are, with estimated counts per file and folder, large files and lockfile-style noise called out, and use them to decide what to read. Use when the user asks how big a repo is for an AI agent, what fills the context window, which files or folders are heaviest, or before reading a large unfamiliar codebase.
---

# repo-tokenmap

Runs the `repo-tokenmap` CLI (1.0.0 or later) and turns its JSON into a short, honest answer about where the tokens are.

## When to use

- "How many tokens is this repo?", "Does it fit in the context window?"
- "What are the heaviest files / folders?", "Why does the agent run out of context?"
- Before exploring a large repository you have not seen, to know which files are expensive to read.

Do not use it to count the tokens of a single message or prompt, or of a folder outside the project the user is working on.

## How to run it

From the folder to measure (or pass a path):

```bash
npx -y repo-tokenmap@latest . --json -
```

- `--json -` prints only JSON to standard output: no summary, no browser, no HTML.
- The scan itself is 100% local. `npx` only downloads the package from npm the first time. If the user has it installed, `repo-tokenmap . --json -` avoids that.
- It respects `.gitignore` (nested ones included) and skips binary files, files over 5 MiB and symlinks.
- If `npx` fails with "No matching version found … with a date before", the project's `.npmrc` sets `min-release-age` and the latest release is newer than that. Run the command from another folder and pass the repo path: `npx -y repo-tokenmap@latest /path/to/repo --json -`.
- `-x <pattern>` (repeatable, `.gitignore` syntax) leaves files out on top of `.gitignore`: `-x "tests/" -x "*.md"`. Use it to answer "how big is it without X?".
- On a large repository the output lists every file. Read it with a JSON tool (for example `jq`) or parse it instead of printing it whole into the conversation.

Useful one-liners:

```bash
# totals, context-window shares, large files and noise
npx -y repo-tokenmap@latest . --json - | jq '{totals, contextWindows, insights}'
# the 15 heaviest files
npx -y repo-tokenmap@latest . --json - | jq '.files[:15]'
# top-level folders
npx -y repo-tokenmap@latest . --json - | jq '.folders'
# large files that are not lockfiles or generated: the ones worth a decision
npx -y repo-tokenmap@latest . --json - | jq '.insights.largeFiles.thresholdTokens as $t | [.files[] | select(.tokens >= $t and (.noise | not))]'
```

## The JSON (schemaVersion 1)

Check `schemaVersion` first; if it is not `1`, say the format changed and read the fields carefully. Within version 1 fields are only ever added, so ignore any you do not know.

| Field | Meaning |
| --- | --- |
| `estimated` | Always `true`. Counts come from the `o200k_base` tokenizer, not from the tokenizer of each model. |
| `totals` | `tokens`, `bytes`, `files` (counted), `skippedFiles`. |
| `contextWindows[]` | `label` (`128K`, `200K`, `1M`), `tokens`, `share` = total / window (above 1 means it does not fit). |
| `folders[]` | Top-level folders, heaviest first; root files grouped as `(root files)`. `share` is a fraction of the total. |
| `files[]` | Every counted file, heaviest first: `path`, `tokens`, `bytes`, `share`, and `noise` on tagged files. |
| `files[].noise` | `lockfile`, `snapshot`, `minified`, `generated` or `svg`: heavy files an agent rarely needs to read. Absent on ordinary files. |
| `insights.largeFiles` | `thresholdTokens` (20000: 10% of a 200K window), `count`, `tokens`, `share` of the files at or over the threshold. |
| `insights.noise` | `tokens`, `files`, `share` of all tagged files, and the same per kind in `kinds[]`, heaviest first. |
| `excluded[]` | Patterns passed with `--exclude`; empty when none. |
| `skipped[]` | `path`, `bytes`, `reason`: `binary`, `too-large`, `symlink`, `unreadable`. |

## Install

```bash
npx -y repo-tokenmap@latest --install-skill
```

That copies this file to `~/.claude/skills/repo-tokenmap/SKILL.md`. To share it with a team instead, copy the folder to `.claude/skills/repo-tokenmap/` in the project.

## How to report

1. Lead with the total, always with `~` and the word "estimated": "~1.2M tokens (estimated) in 3,400 files".
2. Say how it compares with the context windows, using `contextWindows[].share`.
3. Name the few files and folders that dominate, with their share. Use `insights`: how many files are over the large-file threshold, and how much of the total is noise ("~45% is lockfiles; ~45K tokens without them"). Also point out what the tags do not cover: fixtures, data files, vendored code.
4. If the user is about to work on the repo, suggest which of those heavy paths to avoid reading unless needed, and treat files with a `noise` tag the same way yourself: do not open them unless the task is about them. Do not create or edit ignore files unless the user asks.
5. Mention skipped files only if there are many or if a large one matters (`too-large`).
6. Offer the visual treemap: `npx repo-tokenmap .` opens it in the browser.

## Honesty rules

- Never present the numbers as exact. Other models, Claude included, use different tokenizers; Claude's is not public. The numbers are best for comparing files with each other.
- These are tokens on disk, not what an agent actually loads in a session.
- A `noise` tag is a hint from the file name or its first lines, not a verdict: say "likely" and let the user decide.
- Do not estimate costs from these numbers.
