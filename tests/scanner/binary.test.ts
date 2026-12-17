import { describe, expect, it } from 'vitest';
import { BINARY_SNIFF_BYTES, looksBinary } from '../../src/scanner/binary.js';

const utf8 = (s: string) => new TextEncoder().encode(s);

describe('looksBinary', () => {
  it('treats empty files as text', () => {
    expect(looksBinary(new Uint8Array())).toBe(false);
  });

  it('treats UTF-8 text, accents and emoji included, as text', () => {
    expect(looksBinary(utf8('const città = "🚀";\n'))).toBe(false);
  });

  it('treats a NUL byte as binary', () => {
    expect(looksBinary(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1]))).toBe(true);
  });

  it('only looks at the first 8000 bytes, like git', () => {
    const late = new Uint8Array(BINARY_SNIFF_BYTES + 10).fill(0x61);
    late[BINARY_SNIFF_BYTES + 5] = 0;
    expect(looksBinary(late)).toBe(false);

    const early = new Uint8Array(BINARY_SNIFF_BYTES + 10).fill(0x61);
    early[BINARY_SNIFF_BYTES - 1] = 0;
    expect(looksBinary(early)).toBe(true);
  });
});
