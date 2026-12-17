import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { scan, type ScannedFile } from '../../src/scanner/index.js';
import { basicRepo, basicRepoExpected, materialize } from '../fixtures/repos.js';

const tempDirs: string[] = [];
afterAll(async () => {
  await Promise.all(tempDirs.map((d) => rm(d, { recursive: true, force: true })));
});

async function fixture(tree = basicRepo): Promise<string> {
  const dir = await materialize(tree);
  tempDirs.push(dir);
  return dir;
}

async function collect(root: string, maxFileBytes?: number): Promise<ScannedFile[]> {
  const files: ScannedFile[] = [];
  for await (const f of scan(root, maxFileBytes === undefined ? {} : { maxFileBytes })) files.push(f);
  return files;
}

const sorted = (paths: Iterable<string>) => [...paths].sort();
const byPath = (files: ScannedFile[], path: string) => files.find((f) => f.path === path);

const gitAvailable = (() => {
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

/**
 * What git lists for `dir`: tracked files plus untracked, non-ignored ones.
 * User-level config is switched off so the result only depends on the
 * `.gitignore` files in the tree, as the scanner's does.
 */
function gitLsFiles(dir: string): string[] {
  const out = execFileSync(
    'git',
    ['-c', 'core.quotePath=false', '-c', 'core.ignoreCase=false', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(dir, '.git', 'no-global-config') },
    },
  );
  return out.split('\0').filter((p) => p !== '');
}

describe('scan', () => {
  it('reports exactly the files .gitignore rules keep', async () => {
    const files = await collect(await fixture());
    expect(sorted(files.map((f) => f.path))).toEqual(sorted(basicRepoExpected));
  });

  it('returns text content and byte size for text files', async () => {
    const files = await collect(await fixture());
    expect(byPath(files, 'src/index.ts')).toEqual({
      kind: 'text',
      path: 'src/index.ts',
      bytes: 26,
      content: 'export const answer = 42;\n',
    });
  });

  it('skips binary files without returning their content', async () => {
    const files = await collect(await fixture());
    expect(byPath(files, 'assets/logo.png')).toEqual({
      kind: 'skipped',
      path: 'assets/logo.png',
      bytes: 12,
      reason: 'binary',
    });
  });

  it('skips files above the size limit', async () => {
    const files = await collect(await fixture(), 20);
    expect(byPath(files, 'src/index.ts')).toMatchObject({ kind: 'skipped', reason: 'too-large', bytes: 26 });
    expect(byPath(files, 'README.md')).toMatchObject({ kind: 'text' }); // 15 bytes
  });

  it('leaves out --exclude patterns, even ones a .gitignore re-includes', async () => {
    const dir = await materialize({
      '.gitignore': '*.log\n!keep.log\n',
      'keep.log': 'kept\n',
      'src/a.ts': 'a\n',
      'src/a.test.ts': 'test\n',
      'tests/b.ts': 'b\n',
      'docs/tests/c.md': 'c\n',
    });
    tempDirs.push(dir);
    const paths = async (exclude: string[]) => {
      const out: string[] = [];
      for await (const f of scan(dir, { exclude })) out.push(f.path);
      return out;
    };
    expect(await paths(['/tests/', '*.test.ts'])).toEqual(['.gitignore', 'docs/tests/c.md', 'keep.log', 'src/a.ts']);
    expect(await paths(['tests/', 'keep.log'])).toEqual(['.gitignore', 'src/a.test.ts', 'src/a.ts']);
  });

  it('never enters .git', async () => {
    const dir = await fixture({ 'a.txt': 'a\n', '.git/HEAD': 'ref: refs/heads/main\n', '.git/objects/x': 'x' });
    const files = await collect(dir);
    expect(files.map((f) => f.path)).toEqual(['a.txt']);
  });

  it('yields files in a stable order', async () => {
    const dir = await fixture();
    const first = (await collect(dir)).map((f) => f.path);
    const second = (await collect(dir)).map((f) => f.path);
    expect(second).toEqual(first);
  });

  it.skipIf(process.platform === 'win32')('lists symlinks as skipped without following them', async () => {
    const dir = await fixture({ 'real/a.txt': 'a\n' });
    await symlink('real', join(dir, 'link-to-dir'));
    await symlink('real/a.txt', join(dir, 'link-to-file.txt'));
    const files = await collect(dir);
    expect(sorted(files.map((f) => f.path))).toEqual(['link-to-dir', 'link-to-file.txt', 'real/a.txt']);
    expect(byPath(files, 'link-to-dir')).toMatchObject({ kind: 'skipped', reason: 'symlink' });
  });
});

describe.skipIf(!gitAvailable)('scan agrees with git ls-files', () => {
  async function initRepo(dir: string): Promise<void> {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    await writeFile(join(dir, '.git', 'no-global-config'), '');
  }

  it('on the basic fixture', async () => {
    const dir = await fixture();
    await initRepo(dir);
    const scanned = (await collect(dir)).map((f) => f.path);
    expect(sorted(scanned)).toEqual(sorted(gitLsFiles(dir)));
  });

  it.skipIf(process.platform === 'win32')('with symlinks and unicode names', async () => {
    const dir = await fixture({
      'città.md': 'unicode name\n',
      'src/main.ts': 'export {};\n',
      '.gitignore': 'ignored-link\n',
    });
    await symlink('src', join(dir, 'link'));
    await symlink('src', join(dir, 'ignored-link'));
    await mkdir(join(dir, 'empty-dir'));
    await initRepo(dir);
    const scanned = (await collect(dir)).map((f) => f.path);
    expect(sorted(scanned.map((p) => p.normalize('NFC')))).toEqual(
      sorted(gitLsFiles(dir).map((p) => p.normalize('NFC'))),
    );
  });

  // The real-world check: this very repository.
  const repoRoot = resolve(fileURLToPath(import.meta.url), '../../..');
  it('on this repository', async () => {
    let gitFiles: string[];
    try {
      gitFiles = gitLsFiles(repoRoot);
    } catch {
      return; // Not a git checkout (e.g. an unpacked npm tarball).
    }
    // --cached still lists tracked files deleted in the working tree.
    const onDisk = gitFiles.filter((p) => existsSync(join(repoRoot, p)));
    const scanned = (await collect(repoRoot)).map((f) => f.path);
    expect(sorted(scanned)).toEqual(sorted(onDisk));
  });
});
