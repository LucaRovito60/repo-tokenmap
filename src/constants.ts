/** Single source of truth for the tool's public name. Change it here only. */
export const TOOL_NAME = 'repo-tokenmap';

/** Tokenizer used for estimates. Shown in output and docs. */
export const TOKENIZER_LABEL = 'o200k_base (via gpt-tokenizer)';

/**
 * Files above this size are listed as skipped instead of being read.
 * 5 MiB keeps big lockfiles and fixtures in the count (they are exactly what
 * users want to see) while protecting against multi-hundred-MB data dumps.
 */
export const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024;
