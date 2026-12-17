import { describe, expect, it } from 'vitest';
import {
  buildTree,
  ROOT_FILES_LABEL,
  topFiles,
  topLevelBreakdown,
  windowShare,
  type FileStat,
  type TreeNode,
} from '../../src/report/aggregate.js';

const files: FileStat[] = [
  { path: 'README.md', bytes: 10, tokens: 5 },
  { path: 'src/a.ts', bytes: 100, tokens: 40 },
  { path: 'src/lib/b.ts', bytes: 200, tokens: 60 },
  { path: 'docs/guide.md', bytes: 50, tokens: 20 },
  { path: 'package-lock.json', bytes: 400, tokens: 75 },
];

const find = (node: TreeNode, path: string): TreeNode | undefined =>
  node.path === path ? node : (node.children ?? []).map((c) => find(c, path)).find((n) => n !== undefined);

describe('buildTree', () => {
  it('sums tokens, bytes and file counts up the folders', () => {
    const tree = buildTree(files, 'repo');
    expect(tree).toMatchObject({ name: 'repo', path: '', tokens: 200, bytes: 760, files: 5 });
    expect(find(tree, 'src')).toMatchObject({ name: 'src', tokens: 100, bytes: 300, files: 2 });
    expect(find(tree, 'src/lib')).toMatchObject({ tokens: 60, files: 1 });
  });

  it('makes files leaves, without children', () => {
    const leaf = find(buildTree(files), 'src/lib/b.ts');
    expect(leaf).toEqual({ name: 'b.ts', path: 'src/lib/b.ts', tokens: 60, bytes: 200, files: 1 });
  });

  it('sorts siblings heaviest first', () => {
    const names = (buildTree(files).children ?? []).map((c) => c.name);
    expect(names).toEqual(['src', 'package-lock.json', 'docs', 'README.md']);
  });

  it('handles an empty repository', () => {
    expect(buildTree([])).toEqual({ name: '.', path: '', tokens: 0, bytes: 0, files: 0, children: [] });
  });

  it('keeps a file and a folder with similar names apart', () => {
    const tree = buildTree([
      { path: 'a', bytes: 1, tokens: 1 },
      { path: 'a.b/c', bytes: 1, tokens: 2 },
    ]);
    expect((tree.children ?? []).map((c) => c.path)).toEqual(['a.b', 'a']);
  });
});

describe('topFiles', () => {
  it('returns the heaviest files first, at most n', () => {
    expect(topFiles(files, 2).map((f) => f.path)).toEqual(['package-lock.json', 'src/lib/b.ts']);
  });

  it('breaks ties by path so the order is stable', () => {
    const tied = [
      { path: 'b', bytes: 1, tokens: 1 },
      { path: 'a', bytes: 1, tokens: 1 },
    ];
    expect(topFiles(tied).map((f) => f.path)).toEqual(['a', 'b']);
  });
});

describe('topLevelBreakdown', () => {
  it('lists top-level folders and groups root files', () => {
    expect(topLevelBreakdown(buildTree(files))).toEqual([
      { name: 'src', tokens: 100, files: 2, share: 0.5 },
      { name: ROOT_FILES_LABEL, tokens: 80, files: 2, share: 0.4 },
      { name: 'docs', tokens: 20, files: 1, share: 0.1 },
    ]);
  });

  it('gives zero shares for an empty repository', () => {
    expect(topLevelBreakdown(buildTree([]))).toEqual([]);
  });
});

describe('windowShare', () => {
  it('returns the fraction of the window, above 1 when it overflows', () => {
    expect(windowShare(50_000, 200_000)).toBe(0.25);
    expect(windowShare(400_000, 200_000)).toBe(2);
    expect(windowShare(1, 0)).toBe(0);
  });
});
