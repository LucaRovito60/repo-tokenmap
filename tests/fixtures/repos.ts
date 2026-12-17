import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * A fake repository: relative path -> file content.
 *
 * Fixtures are described in code and written to a temp directory at test
 * time instead of being committed as real folders: their `.gitignore` files
 * would otherwise apply to this repo and hide fixture files from git.
 */
export type FixtureTree = Readonly<Record<string, string | Uint8Array>>;

/** Writes `tree` into a fresh temp directory and returns its path. */
export async function materialize(tree: FixtureTree): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'repo-tokenmap-fixture-'));
  for (const [relPath, content] of Object.entries(tree)) {
    const absPath = join(root, ...relPath.split('/'));
    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content);
  }
  return root;
}

/** PNG signature plus a few bytes, including NULs: binary for git and for us. */
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);

/** Covers the ignore rules that matter in real repos, nested files included. */
export const basicRepo: FixtureTree = {
  '.gitignore': [
    '# dependencies and build output',
    'node_modules/',
    'dist/',
    '*.log',
    '!keep.log',
    '/root-only.txt',
    'build',
    '**/tmp/',
    'logs/',
    '!logs/important.log', // cannot re-include: its parent directory is excluded
    'trailing-space.txt   ',
    '\\#hash.txt',
    'vendor/*',
    '!vendor/keep/',
    'lib/gen/',
    '*.bak',
    '',
  ].join('\n'),
  'README.md': '# Fixture repo\n',
  'keep.log': 'kept by a negation\n',
  'debug.log': 'ignored by *.log\n',
  'root-only.txt': 'ignored: anchored pattern at the root\n',
  'trailing-space.txt': 'ignored: trailing spaces in the pattern are trimmed\n',
  '#hash.txt': 'ignored: escaped # is a pattern, not a comment\n',
  'notes with spaces.md': 'kept\n',
  'node_modules/pkg/index.js': 'module.exports = 1;\n',
  'dist/cli.js': 'console.log(1);\n',
  'logs/important.log': 'still ignored\n',
  'logs/other.txt': 'ignored with its directory\n',
  'vendor/lib.js': 'ignored by vendor/*\n',
  'vendor/keep/lib.js': 'kept: directory re-included\n',
  'assets/logo.png': PNG_BYTES,
  'src/index.ts': 'export const answer = 42;\n',
  'src/root-only.txt': 'kept: the anchored pattern only matches at the root\n',
  'src/build': 'ignored: `build` matches files too\n',
  'src/build.ts': 'kept: `build` does not match build.ts\n',
  'src/tmp/cache.json': '{}\n',
  'src/.gitignore': ['generated/', '*.tmp', '!important.tmp', ''].join('\n'),
  'src/generated/out.ts': 'ignored by src/.gitignore\n',
  'src/cache.tmp': 'ignored by src/.gitignore\n',
  'src/important.tmp': 'kept by a negation in src/.gitignore\n',
  'src/deep/nested/file.ts': 'export {};\n',
  'src/deep/nested/data.tmp': 'ignored: nested rules apply to subdirectories\n',
  'docs/.gitignore': ['*', '!.gitignore', '!keep.md', ''].join('\n'),
  'docs/keep.md': 'kept\n',
  'docs/drop.md': 'ignored by docs/.gitignore\n',
  'packages/app/build/out.js': 'ignored: `build` matches directories at any depth\n',
  'packages/app/package.json': '{"name":"app"}\n',
  'packages/app/.gitignore': '!*.log\n',
  'packages/app/server.log': 'kept: deeper .gitignore re-includes it\n',
  'lib/.gitignore': '!gen/\n',
  'lib/gen/out.ts': 'kept: lib/.gitignore re-includes the directory\n',
  'lib/gen/old.bak': 'ignored: *.bak still applies inside the re-included directory\n',
  'CaseSensitive.LOG': 'kept: patterns are case-sensitive, like git on Linux\n',
};

/** Paths of `basicRepo` that a scan must report, whatever their kind. */
export const basicRepoExpected: readonly string[] = [
  '.gitignore',
  'CaseSensitive.LOG',
  'README.md',
  'assets/logo.png',
  'docs/.gitignore',
  'docs/keep.md',
  'keep.log',
  'lib/.gitignore',
  'lib/gen/out.ts',
  'notes with spaces.md',
  'packages/app/.gitignore',
  'packages/app/package.json',
  'packages/app/server.log',
  'src/.gitignore',
  'src/build.ts',
  'src/deep/nested/file.ts',
  'src/important.tmp',
  'src/index.ts',
  'src/root-only.txt',
  'vendor/keep/lib.js',
];
