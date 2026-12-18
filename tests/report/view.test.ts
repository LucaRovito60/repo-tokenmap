import { describe, expect, it } from 'vitest';
import type { ReportNode } from '../../src/report/data.js';
import { searchTree, treeStats, withoutNoise } from '../../src/report/view.js';

const tree: ReportNode = {
  n: 'repo',
  t: 1000,
  b: 4000,
  c: [
    { n: 'yarn.lock', t: 600, b: 2400, k: 0 },
    {
      n: 'src',
      t: 300,
      b: 1200,
      c: [
        { n: 'App.tsx', t: 200, b: 800 },
        { n: 'logo.svg', t: 100, b: 400, k: 4 },
      ],
    },
    { n: 'snaps', t: 60, b: 240, c: [{ n: 'a.snap', t: 60, b: 240, k: 1 }] },
    { n: 'README.md', t: 40, b: 160 },
  ],
};

describe('withoutNoise', () => {
  it('drops tagged files, recomputes folders and removes empty ones', () => {
    expect(withoutNoise(tree)).toEqual({
      n: 'repo',
      t: 240,
      b: 960,
      c: [
        { n: 'src', t: 200, b: 800, c: [{ n: 'App.tsx', t: 200, b: 800 }] },
        { n: 'README.md', t: 40, b: 160 },
      ],
    });
  });

  it('returns the same object when there is no noise, and undefined when all is noise', () => {
    const plain: ReportNode = { n: 'r', t: 5, b: 9, c: [{ n: 'a.ts', t: 5, b: 9 }] };
    expect(withoutNoise(plain)).toBe(plain);
    expect(withoutNoise({ n: 'r', t: 5, b: 9, c: [{ n: 'go.sum', t: 5, b: 9, k: 0 }] })).toBeUndefined();
  });
});

describe('searchTree', () => {
  it('matches files on their path and folders on their name, heaviest first', () => {
    expect(searchTree(tree, 'S').map((h) => h.path)).toEqual(['src/', 'src/App.tsx', 'src/logo.svg', 'snaps/', 'snaps/a.snap']);
    expect(searchTree(tree, 'src/app')).toEqual([{ path: 'src/App.tsx', node: { n: 'App.tsx', t: 200, b: 800 }, isFolder: false }]);
  });

  it('matches nothing for an empty query or an unknown name', () => {
    expect(searchTree(tree, '  ')).toEqual([]);
    expect(searchTree(tree, 'nope')).toEqual([]);
  });
});

describe('treeStats', () => {
  it('counts files, large files and noise per kind', () => {
    const stats = treeStats(tree, 200);
    expect(stats).toMatchObject({ tokens: 1000, bytes: 4000, files: 5, largeFiles: 2, largeTokens: 800, noiseTokens: 760 });
    expect([...stats.noise]).toEqual([
      [0, { tokens: 600, files: 1 }],
      [4, { tokens: 100, files: 1 }],
      [1, { tokens: 60, files: 1 }],
    ]);
  });
});
