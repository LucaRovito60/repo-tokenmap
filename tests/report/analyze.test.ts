import { rm } from 'node:fs/promises';
import { afterAll, describe, expect, it } from 'vitest';
import { analyze } from '../../src/report/analyze.js';
import { estimateTokens } from '../../src/tokenizer/index.js';
import { basicRepo, basicRepoExpected, materialize } from '../fixtures/repos.js';

const tempDirs: string[] = [];
afterAll(async () => {
  await Promise.all(tempDirs.map((d) => rm(d, { recursive: true, force: true })));
});

describe('analyze', () => {
  it('counts every text file and lists skipped ones apart', async () => {
    const dir = await materialize(basicRepo);
    tempDirs.push(dir);
    const result = await analyze(dir);

    const textPaths = basicRepoExpected.filter((p) => p !== 'assets/logo.png');
    expect(result.files.map((f) => f.path).sort()).toEqual([...textPaths].sort());
    expect(result.skipped).toEqual([{ path: 'assets/logo.png', bytes: 12, reason: 'binary' }]);

    const expectedTotal = textPaths.reduce((sum, p) => sum + estimateTokens(basicRepo[p] as string), 0);
    expect(result.totalTokens).toBe(expectedTotal);
    expect(result.tree.tokens).toBe(expectedTotal);
    expect(result.tree.files).toBe(textPaths.length);
  });

  it('returns zeros for an empty directory', async () => {
    const dir = await materialize({});
    tempDirs.push(dir);
    const result = await analyze(dir);
    expect(result).toMatchObject({ totalTokens: 0, totalBytes: 0, files: [], skipped: [] });
  });
});
