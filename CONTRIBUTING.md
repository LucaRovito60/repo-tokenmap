# Contributing

Thanks for taking the time. repo-tokenmap is small on purpose, so a short read first.

## Scope

repo-tokenmap measures and shows where the tokens of a repository are: a terminal summary, a treemap and JSON. It tags large files and likely noise, but it is not going to grow ignore-file generation, CLAUDE.md editing, session-log analysis, an MCP server, config files, watch mode or cost estimates. Ideas in those areas are better served by the tools listed in the README.

Bug reports, wrong counts compared with `git ls-files`, platform problems and treemap readability issues are very welcome.

## Ground rules

- **100% local.** No network calls at runtime, no telemetry, no CDN links in the report.
- **Honest numbers.** Token counts are estimates: always `~`, never "exact".
- **Few dependencies.** A new runtime dependency needs a stated reason in the PR.

## Development

Requires Node.js 22 or later.

```bash
npm install
npm test          # unit tests, git ls-files comparison, end-to-end CLI
npm run typecheck # Node code and the browser code of the report
npm run build
node dist/cli.js .
```

- Every module in `src/` has tests in `tests/`.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Keep pull requests small and focused, and include the CLI output or a screenshot when you change what users see.
