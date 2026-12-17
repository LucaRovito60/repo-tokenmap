import pkg from '../package.json' with { type: 'json' };

/** Single source of truth for the tool's public name. Change it here only. */
export const TOOL_NAME = 'repo-tokenmap';

/** Read from package.json and inlined at build time. */
export const VERSION: string = pkg.version;

/** Tokenizer used for estimates. Shown in output and docs. */
export const TOKENIZER_LABEL = 'o200k_base (via gpt-tokenizer)';

/**
 * Files above this size are listed as skipped instead of being read.
 * 5 MiB keeps big lockfiles and fixtures in the count (they are exactly what
 * users want to see) while protecting against multi-hundred-MB data dumps.
 */
export const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024;

/**
 * Context-window sizes the summary compares the total against. Plain sizes,
 * not model names: models change faster than these round numbers.
 */
export const CONTEXT_WINDOWS: readonly { readonly label: string; readonly tokens: number }[] = [
  { label: '128K', tokens: 128_000 },
  { label: '200K', tokens: 200_000 },
  { label: '1M', tokens: 1_000_000 },
];

/**
 * A file is flagged as large when it alone takes this many estimated
 * tokens: 10% of a 200K window. An agent that opens it spends a tenth of
 * its context on one file.
 */
export const LARGE_FILE_TOKENS = 20_000;
export const LARGE_FILE_NOTE = '10% of a 200K window';
