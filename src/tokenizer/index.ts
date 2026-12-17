import { countTokens } from 'gpt-tokenizer/encoding/o200k_base';

/**
 * Estimated token count of a text, using the o200k_base BPE encoding.
 *
 * This is an estimate: no public tokenizer matches every model exactly
 * (Claude's tokenizer is not published). Use it to compare files with each
 * other, not as an exact per-model number.
 *
 * Special-token strings such as "<|endoftext|>" can appear in real files;
 * they are counted as plain text instead of throwing.
 */
export function estimateTokens(text: string): number {
  if (text.length === 0) return 0;
  return countTokens(text, { disallowedSpecial: new Set() });
}
