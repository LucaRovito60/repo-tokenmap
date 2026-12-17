import { describe, expect, it } from 'vitest';
import { renderSummary, shouldUseColor } from '../../src/cli/summary.js';
import { buildTree, type FileStat } from '../../src/report/aggregate.js';
import type { Analysis } from '../../src/report/analyze.js';

function analysisOf(files: FileStat[], skipped: Analysis['skipped'] = []): Analysis {
  return {
    root: '/repo',
    totalTokens: files.reduce((s, f) => s + f.tokens, 0),
    totalBytes: files.reduce((s, f) => s + f.bytes, 0),
    files,
    skipped,
    tree: buildTree(files, 'repo'),
    excluded: [],
  };
}

const sample = analysisOf(
  [
    { path: 'package-lock.json', bytes: 300_000, tokens: 150_000, noise: 'lockfile' },
    { path: 'src/index.ts', bytes: 4_000, tokens: 1_200 },
    { path: 'src/lib/util.ts', bytes: 2_000, tokens: 600 },
    { path: 'README.md', bytes: 1_000, tokens: 300 },
  ],
  [
    { path: 'logo.png', bytes: 2_000, reason: 'binary' },
    { path: 'data.csv', bytes: 9_000_000, reason: 'too-large' },
  ],
);

describe('renderSummary', () => {
  it('renders the full summary without colour', () => {
    expect(renderSummary(sample, { color: false, version: '1.0.0', pathWidth: 24 })).toMatchInlineSnapshot(`
      "repo-tokenmap 1.0.0 · /repo

        ~152.1K tokens (estimated) in 4 files · 299.8 KiB

        Share of a context window
        128K  ████████████████████████   119%  does not fit
        200K  ██████████████████░░░░░░    76%
        1M    ████░░░░░░░░░░░░░░░░░░░░    15%

        Top 4 files                 Tokens  Share
        package-lock.json            ~150K    99%  lockfile
        src/index.ts                 ~1.2K     1%
        src/lib/util.ts               ~600    <1%
        README.md                     ~300    <1%

        By folder                   Tokens  Share   Files
        (root files)               ~150.3K    99%       2
        src                          ~1.8K     1%       2

        Worth a look
        ! 1 file over ~20K tokens (10% of a 200K window): ~150K, 99% of the total
        ! ~150K tokens (99%) in lockfiles: ~2.1K without them

        Skipped 2 files: 1 binary, 1 too large.
        Estimates from the o200k_base (via gpt-tokenizer) tokenizer. Other models count differently.
      "
    `);
  });

  it('lists --exclude patterns under the title', () => {
    const out = renderSummary({ ...sample, excluded: ['tests/', '*.md'] }, { color: false });
    expect(out.split('\n')[1]).toBe('Excluded: tests/, *.md');
  });

  it('has no "Worth a look" section when nothing stands out', () => {
    const out = renderSummary(analysisOf([{ path: 'a.ts', bytes: 10, tokens: 5 }]), { color: false });
    expect(out).not.toContain('Worth a look');
  });

  it('contains no escape codes when colour is off', () => {
    expect(renderSummary(sample, { color: false })).not.toContain('\u001b[');
  });

  it('uses escape codes when colour is on', () => {
    expect(renderSummary(sample, { color: true })).toContain('\u001b[1m');
  });

  it('says so when there is nothing to count', () => {
    const out = renderSummary(analysisOf([]), { color: false });
    expect(out).toContain('~0 tokens (estimated) in 0 files');
    expect(out).toContain('No text files found.');
  });
});

describe('shouldUseColor', () => {
  it('follows NO_COLOR, FORCE_COLOR, TERM=dumb and the TTY', () => {
    expect(shouldUseColor({}, true)).toBe(true);
    expect(shouldUseColor({}, false)).toBe(false);
    expect(shouldUseColor({ NO_COLOR: '1' }, true)).toBe(false);
    expect(shouldUseColor({ TERM: 'dumb' }, true)).toBe(false);
    expect(shouldUseColor({ FORCE_COLOR: '1' }, false)).toBe(true);
    expect(shouldUseColor({ NO_COLOR: '1', FORCE_COLOR: '1' }, true)).toBe(false);
  });
});
