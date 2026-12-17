import { describe, expect, it } from 'vitest';
import { estimateTokens } from '../src/tokenizer/index.js';

describe('estimateTokens', () => {
  it('returns 0 for empty text', () => {
    expect(estimateTokens('')).toBe(0);
  });

  it('counts a short English sentence', () => {
    const n = estimateTokens('Hello, world!');
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(10);
  });

  it('does not throw on special-token strings found in real files', () => {
    expect(() => estimateTokens('docs mention <|endoftext|> here')).not.toThrow();
  });

  it('grows with input size', () => {
    const small = estimateTokens('const x = 1;\n');
    const big = estimateTokens('const x = 1;\n'.repeat(100));
    expect(big).toBeGreaterThan(small * 50);
  });
});
