# repo-tokenmap

Local CLI that shows where the tokens of a repository are: a terminal summary plus a self-contained interactive treemap in the browser. Built for people who work with AI coding agents.

> Package and binary name: `repo-tokenmap` (decided in M0). Keep it in `src/constants.ts` and `package.json` only.

## Scope of v1.0

In:

1. Scan a directory, respecting `.gitignore` (nested ones included) and skipping binary files.
2. Terminal summary: total tokens, share of common context-window sizes, top 10 heaviest files, breakdown by top-level folder, large files and likely noise ("Worth a look").
3. One self-contained HTML report with a zoomable, searchable treemap, opened in the default browser.
4. `--json` with the same numbers, and `--exclude <pattern>` (a flag, not a config file).

Out (do not build, do not propose): writing or suggesting ignore files (tagging noise is in, acting on it is out), repo-map export for CLAUDE.md, session-log analysis, MCP server, config files, watch mode, cost estimates.

## Stack

- TypeScript (strict), Node.js >= 22, ESM (Node 20 is end-of-life; Vitest 5 and tsup 9 need >= 22)
- Build: tsup, single bundled CLI entry
- Tests: Vitest
- Treemap: d3-hierarchy + hand-written SVG, inlined into the HTML at build time. `src/report/client/main.ts` is bundled by an esbuild plugin in `tsup.config.ts` and imported as `virtual:report-client`; d3-hierarchy and esbuild are devDependencies only

## Hard rules

- **100% local.** No network calls at runtime, ever: no telemetry, no update checks, no CDN links in the HTML report. The report must open offline.
- **Works with `npx <name> .` and zero config.** Sensible defaults; flags are optional.
- **Few dependencies.** Each new runtime dependency needs a stated reason. Prefer Node built-ins.
- **Honest numbers.** Token counts are estimates from a tokenizer that is not the exact one of every model. Say "~" and "estimated" in output and docs. Never claim exactness.
- **Fast on real repos.** Stream files, cap per-file size, never load the whole tree in memory twice.
- Never read, edit or commit anything inside `_claude/`. It is private and gitignored.

## Conventions

- Language: English for code, identifiers, comments, CLI output, commits and README.
- Commits: Conventional Commits, small and focused.
- Pure functions for scanning, counting and aggregation; side effects (fs, stdout, opening the browser) only at the edges, so the core is testable.
- Every module in `src/` has tests in `tests/`. Fixture repos live in `tests/fixtures/`.
- CLI output must stay readable without colour (`NO_COLOR`, piped output).
- Exit codes: 0 success, 1 runtime error, 2 bad usage.

## Structure

```
src/
  cli/         # argument parsing, terminal output
  scanner/     # directory walk, ignore rules, binary detection
  tokenizer/   # token counting
  report/      # aggregation + HTML treemap template
tests/
  fixtures/    # small fake repos used by tests
docs/          # demo GIF and screenshots for the README
```

## Commands

- `npm install` - install dependencies
- `npm run build` - bundle `src/cli/index.ts` into `dist/cli.js` (tsup)
- `npm test` - run Vitest once; `npm run test:watch` for watch mode
- `npm run typecheck` - `tsc --noEmit` for Node code and for the browser code in `src/report/client/` (tsup does not type-check)
- `node dist/cli.js <path>` - run the built CLI

Tokenizer: `gpt-tokenizer`, encoding `o200k_base`, wrapped in `src/tokenizer/index.ts` (special-token strings are counted as text, never thrown on). Ignore rules: `ignore` (zero dependencies, the gitignore matcher used by ESLint and Prettier; writing a correct matcher by hand is error-prone), wrapped in `src/scanner/ignore-rules.ts`. The scanner is checked against `git ls-files` in `tests/scanner/scan.test.ts`. Large files (`LARGE_FILE_TOKENS` in `src/constants.ts`) and noise (`src/report/insights.ts`, kinds in `src/report/noise-kinds.ts`) are heuristics documented in the README: keep the rules conservative and update the README table when they change. `src/report/view.ts` and `noise-kinds.ts` are shared with the browser code, so they must not import Node modules. `--install-skill` writes `skills/repo-tokenmap/SKILL.md` (inlined at build time by the `.md` text loader) to `~/.claude/skills/`: the only thing the tool ever writes outside the report paths. `scripts/record-demo.mjs` regenerates `docs/demo.gif` (maintainer tool: needs Chrome and ffmpeg). The JSON format is stable within `schemaVersion: 1`: add fields, never remove or rename. The public name lives only in `src/constants.ts` and `package.json`. `package.json` is publishable since 0.9.0: never run `npm publish` without the owner's go.

## Working style

- The owner is learning through this project: explain non-obvious choices briefly when you make them.
- Run the tests and the build before declaring a task done.
- When a task touches CLI output or the report, show the actual output.
