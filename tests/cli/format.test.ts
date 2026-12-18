import { describe, expect, it } from 'vitest';
import { bar, formatBytes, formatCount, formatShare, formatTimes, formatTokens, truncateMiddle } from '../../src/cli/format.js';

describe('formatTokens', () => {
  it('always marks numbers as estimates', () => {
    expect(formatTokens(0)).toBe('~0');
    expect(formatTokens(950)).toBe('~950');
    expect(formatTokens(48_300)).toBe('~48.3K');
    expect(formatTokens(12_000)).toBe('~12K');
    expect(formatTokens(999_999)).toBe('~1M');
    expect(formatTokens(1_234_567)).toBe('~1.23M');
    expect(formatTokens(18_650_000)).toBe('~18.65M');
  });
});

describe('formatBytes', () => {
  it('uses binary units', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(126_464)).toBe('123.5 KiB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MiB');
  });
});

describe('formatShare', () => {
  it('rounds to whole percents and never shows a tiny share as 0%', () => {
    expect(formatShare(0)).toBe('0%');
    expect(formatShare(0.001)).toBe('<1%');
    expect(formatShare(0.384)).toBe('38%');
    expect(formatShare(7.45)).toBe('745%');
  });
});

describe('truncateMiddle', () => {
  it('keeps short text and shortens long text to the exact width', () => {
    expect(truncateMiddle('src/a.ts', 20)).toBe('src/a.ts');
    const out = truncateMiddle('packages/very/deep/folder/structure/file.ts', 20);
    expect(out).toHaveLength(20);
    expect(out).toContain('…');
    expect(out.endsWith('file.ts')).toBe(true);
  });
});

describe('bar', () => {
  it('fills proportionally and clamps', () => {
    expect(bar(0.5, 4)).toBe('██░░');
    expect(bar(3, 4)).toBe('████');
    expect(bar(-1, 4)).toBe('░░░░');
  });
});

describe('formatTimes and formatCount', () => {
  it('says how many times over, rounding from 10 up', () => {
    expect(formatTimes(1.19)).toBe('×1.2');
    expect(formatTimes(9.94)).toBe('×9.9');
    expect(formatTimes(16.64)).toBe('×17');
  });

  it('groups thousands the same way everywhere', () => {
    expect(formatCount(58)).toBe('58');
    expect(formatCount(7303)).toBe('7,303');
  });
});
