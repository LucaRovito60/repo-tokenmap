import { describe, expect, it } from 'vitest';
import { createLayer, isIgnored } from '../../src/scanner/ignore-rules.js';

describe('isIgnored', () => {
  it('ignores nothing without layers', () => {
    expect(isIgnored([], 'a/b.txt', false)).toBe(false);
  });

  it('applies directory-only patterns to directories only', () => {
    const layers = [createLayer('', 'out/\n')];
    expect(isIgnored(layers, 'out', true)).toBe(true);
    expect(isIgnored(layers, 'out', false)).toBe(false);
  });

  it('anchors patterns to the directory of their .gitignore', () => {
    const layers = [createLayer('', ''), createLayer('pkg', '/local.txt\n')];
    expect(isIgnored(layers, 'pkg/local.txt', false)).toBe(true);
    expect(isIgnored(layers, 'pkg/sub/local.txt', false)).toBe(false);
  });

  it('lets a deeper .gitignore override a shallower one', () => {
    const layers = [createLayer('', '*.log\n'), createLayer('pkg', '!keep.log\n')];
    expect(isIgnored(layers, 'pkg/keep.log', false)).toBe(false);
    expect(isIgnored(layers, 'pkg/other.log', false)).toBe(true);
    expect(isIgnored(layers, 'keep.log', false)).toBe(true);
  });

  it('lets a deeper .gitignore ignore what a shallower one re-included', () => {
    const layers = [createLayer('', '*.log\n!a.log\n'), createLayer('pkg', 'a.log\n')];
    expect(isIgnored(layers, 'a.log', false)).toBe(false);
    expect(isIgnored(layers, 'pkg/a.log', false)).toBe(true);
  });

  it('does not inherit a parent exclusion that a deeper .gitignore undid', () => {
    const layers = [createLayer('', 'lib/gen/\n*.tmp\n'), createLayer('lib', '!gen/\n')];
    expect(isIgnored(layers, 'lib/gen', true)).toBe(false);
    expect(isIgnored(layers, 'lib/gen/out.ts', false)).toBe(false);
    expect(isIgnored(layers, 'lib/gen/x.tmp', false)).toBe(true);
  });

  it('is case-sensitive, like git by default', () => {
    const layers = [createLayer('', '*.log\n')];
    expect(isIgnored(layers, 'A.LOG', false)).toBe(false);
  });
});
