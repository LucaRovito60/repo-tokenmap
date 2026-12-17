# repo-tokenmap

> See where your repo's tokens go. One command, 100% local, an interactive treemap in your browser.

<!-- TODO: demo GIF here (docs/demo.gif) -->

```bash
npx repo-tokenmap .
```


## Why

AI coding agents work inside a limited context window. A few oversized files (lockfiles, fixtures, generated code, data dumps) can quietly eat a large share of it. TokenMap shows you where the weight is before your agent finds out the hard way.

## What you get

- **Terminal summary** - estimated total tokens, share of common context-window sizes, top 10 heaviest files.
- **Interactive treemap** - a single self-contained HTML file. Click to zoom into folders, hover for details. Works offline.
- **Private by design** - nothing leaves your machine. No telemetry, no network calls.

## Usage

<!-- TODO: flags and examples -->

## How tokens are counted

Counts are **estimates**, and the tool always shows them with a `~`.

- **Tokenizer:** [`gpt-tokenizer`](https://github.com/niieani/gpt-tokenizer) with the `o200k_base` encoding, the one used by OpenAI's GPT-4o and later models. It is pure JavaScript and runs fully offline.
- **Other models count differently.** Claude, Gemini and most other models use their own tokenizers, and Claude's is not public. For those models the real number will differ from ours, by an amount that depends on the model, the language and the kind of file (code, prose, minified JSON).
- **What the numbers are good for:** finding which files and folders are heavy *compared with each other*. Proportions are more reliable than absolute totals; treat totals and context-window percentages as a ballpark, not a budget.
- **What is counted:** text files only. Binary files and files over the size limit are skipped and listed separately.

## What it does not do

TokenMap measures what is on disk. An agent does not load a whole repository at once, so these numbers describe the potential weight of files, not the live content of a session.

## Similar tools

<!-- TODO: honest comparison with Repomix (--token-count-tree), tokenu, cxpak, Mindwalk -->

## Contributing

<!-- TODO -->

## License

[MIT](./LICENSE)
