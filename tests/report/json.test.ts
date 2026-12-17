import { describe, expect, it } from 'vitest';
import { buildTree } from '../../src/report/aggregate.js';
import type { Analysis } from '../../src/report/analyze.js';
import { JSON_SCHEMA_VERSION, toJsonReport } from '../../src/report/json.js';

const files = [
  { path: 'src/a.ts', bytes: 100, tokens: 30 },
  { path: 'package-lock.json', bytes: 900, tokens: 60, noise: 'lockfile' as const },
  { path: 'README.md', bytes: 40, tokens: 10 },
];
const analysis: Analysis = {
  root: '/home/me/repo',
  totalTokens: 100,
  totalBytes: 1040,
  files,
  skipped: [
    { path: 'z.png', bytes: 5, reason: 'binary' },
    { path: 'a.bin', bytes: 7, reason: 'binary' },
  ],
  tree: buildTree(files, 'repo'),
  excluded: [],
};
const meta = {
  tool: 'repo-tokenmap',
  version: '0.9.0',
  tokenizer: 'o200k_base',
  windows: [{ label: '200K', tokens: 200_000 }],
  generatedAt: '2026-12-17T00:00:00.000Z',
};

describe('toJsonReport', () => {
  const report = toJsonReport(analysis, meta);

  it('says what it is and that counts are estimates', () => {
    expect(report).toMatchObject({
      schemaVersion: JSON_SCHEMA_VERSION,
      tool: 'repo-tokenmap',
      version: '0.9.0',
      estimated: true,
      tokenizer: 'o200k_base',
      root: '/home/me/repo',
      totals: { tokens: 100, bytes: 1040, files: 3, skippedFiles: 2 },
    });
  });

  it('lists every file heaviest first with its share', () => {
    expect(report.files).toEqual([
      { path: 'package-lock.json', tokens: 60, bytes: 900, share: 0.6, noise: 'lockfile' },
      { path: 'src/a.ts', tokens: 30, bytes: 100, share: 0.3 },
      { path: 'README.md', tokens: 10, bytes: 40, share: 0.1 },
    ]);
  });

  it('includes folders, context windows and skipped files', () => {
    expect(report.folders).toEqual([
      { name: '(root files)', tokens: 70, files: 2, share: 0.7 },
      { name: 'src', tokens: 30, files: 1, share: 0.3 },
    ]);
    expect(report.contextWindows).toEqual([{ label: '200K', tokens: 200_000, share: 0.0005 }]);
    expect(report.skipped.map((s) => s.path)).toEqual(['a.bin', 'z.png']);
  });

  it('reports large files, noise and --exclude patterns', () => {
    expect(report.excluded).toEqual([]);
    expect(report.insights).toEqual({
      largeFiles: { thresholdTokens: 20_000, count: 0, tokens: 0, share: 0 },
      noise: { tokens: 60, files: 1, share: 0.6, kinds: [{ kind: 'lockfile', tokens: 60, files: 1, share: 0.6 }] },
    });
    expect(toJsonReport({ ...analysis, excluded: ['docs/'] }, meta).excluded).toEqual(['docs/']);
  });

  it('survives a JSON round trip unchanged', () => {
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });
});
