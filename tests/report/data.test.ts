import { describe, expect, it } from 'vitest';
import { buildTree } from '../../src/report/aggregate.js';
import { toReportData } from '../../src/report/data.js';

describe('toReportData', () => {
  it('compacts the tree and counts skipped files by reason', () => {
    const files = [
      { path: 'yarn.lock', bytes: 10, tokens: 4, noise: 'lockfile' as const },
      { path: 'src/b.ts', bytes: 20, tokens: 6 },
    ];
    const data = toReportData(
      {
        root: '/x/repo',
        totalTokens: 10,
        totalBytes: 30,
        files,
        skipped: [
          { path: 'p.png', bytes: 1, reason: 'binary' },
          { path: 'q.png', bytes: 1, reason: 'binary' },
          { path: 'big.csv', bytes: 9, reason: 'too-large' },
        ],
        tree: buildTree(files, 'repo'),
        excluded: [],
      },
      { tool: 't', version: '1', tokenizer: 'tok', windows: [{ label: '200K', tokens: 200_000 }], generatedAt: '2026-12-17T00:00:00.000Z', largeFileTokens: 20_000 },
    );
    expect(data).toMatchObject({ rootName: 'repo', totalTokens: 10, fileCount: 2, skipped: { binary: 2, 'too-large': 1 }, largeFileTokens: 20_000, excluded: [] });
    expect(data.tree).toEqual({
      n: 'repo',
      t: 10,
      b: 30,
      c: [
        { n: 'src', t: 6, b: 20, c: [{ n: 'b.ts', t: 6, b: 20 }] },
        { n: 'yarn.lock', t: 4, b: 10, k: 0 },
      ],
    });
  });
});
