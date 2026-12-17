import type { Dirent } from 'node:fs';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DEFAULT_MAX_FILE_BYTES } from '../constants.js';
import { looksBinary } from './binary.js';
import { createLayer, isIgnored, type IgnoreLayer } from './ignore-rules.js';

export { looksBinary } from './binary.js';

/** Why a file that git would list was not read as text. */
export type SkipReason = 'binary' | 'too-large' | 'symlink' | 'unreadable';

export type ScannedFile =
  | {
      readonly kind: 'text';
      /** Path relative to the scan root, `/`-separated on every OS. */
      readonly path: string;
      readonly bytes: number;
      readonly content: string;
    }
  | {
      readonly kind: 'skipped';
      readonly path: string;
      readonly bytes: number;
      readonly reason: SkipReason;
    };

export interface ScanOptions {
  /** Files larger than this are reported as `too-large` and not read. */
  readonly maxFileBytes?: number;
  /**
   * Extra patterns to leave out, in .gitignore syntax, anchored at the
   * scan root. They win over any `.gitignore` re-include.
   */
  readonly exclude?: readonly string[];
}

/**
 * Walks `root` and yields every file that git would list for it
 * (`git ls-files --cached --others --exclude-standard` on a repo with no
 * tracked-but-ignored files): `.gitignore` files are honoured at every
 * level, ignored directories are never entered, and `.git` is skipped.
 *
 * Files come one at a time, so a caller can count and drop each one
 * instead of holding the whole tree in memory. Order is deterministic:
 * depth-first, entries of a directory sorted by name.
 *
 * Global excludes (`core.excludesFile`) and `.git/info/exclude` are not
 * read: only `.gitignore` files inside the scanned tree count.
 */
export async function* scan(root: string, options: ScanOptions = {}): AsyncGenerator<ScannedFile> {
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const exclude = options.exclude?.length ? [createLayer('', options.exclude.join('\n'))] : [];
  yield* walkDirectory(root, '', [], { maxFileBytes, exclude });
}

interface WalkContext {
  readonly maxFileBytes: number;
  /** Empty, or the single layer built from `ScanOptions.exclude`. */
  readonly exclude: readonly IgnoreLayer[];
}

async function* walkDirectory(
  absDir: string,
  relDir: string,
  parentLayers: readonly IgnoreLayer[],
  context: WalkContext,
): AsyncGenerator<ScannedFile> {
  let entries: Dirent[];
  try {
    entries = await readdir(absDir, { withFileTypes: true });
  } catch {
    return; // An unreadable directory has nothing we can report on.
  }

  const layers = await withOwnGitignore(absDir, relDir, entries, parentLayers);
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const entry of entries) {
    if (entry.name === '.git') continue; // Directory in a repo, file in a worktree.
    const relPath = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
    const absPath = join(absDir, entry.name);

    if (entry.isDirectory()) {
      if (!isIgnored(context.exclude, relPath, true) && !isIgnored(layers, relPath, true)) {
        yield* walkDirectory(absPath, relPath, layers, context);
      }
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      if (!isIgnored(context.exclude, relPath, false) && !isIgnored(layers, relPath, false)) {
        yield await inspectFile(absPath, relPath, entry.isSymbolicLink(), context.maxFileBytes);
      }
    }
    // Sockets, FIFOs and devices are not something git tracks.
  }
}

async function withOwnGitignore(
  absDir: string,
  relDir: string,
  entries: readonly Dirent[],
  parentLayers: readonly IgnoreLayer[],
): Promise<readonly IgnoreLayer[]> {
  const hasGitignore = entries.some((e) => e.name === '.gitignore' && e.isFile());
  if (!hasGitignore) return parentLayers;
  try {
    const text = await readFile(join(absDir, '.gitignore'), 'utf8');
    return [...parentLayers, createLayer(relDir, text)];
  } catch {
    return parentLayers;
  }
}

async function inspectFile(
  absPath: string,
  path: string,
  isSymlink: boolean,
  maxFileBytes: number,
): Promise<ScannedFile> {
  let bytes = 0;
  try {
    // lstat: a symlink's own size, without following it.
    bytes = (await lstat(absPath)).size;
    // Symlinks are not followed: the target may sit outside the repo, or
    // be counted twice. Git stores them as links, not as file contents.
    if (isSymlink) return { kind: 'skipped', path, bytes, reason: 'symlink' };
    if (bytes > maxFileBytes) return { kind: 'skipped', path, bytes, reason: 'too-large' };

    const buffer = await readFile(absPath);
    bytes = buffer.length;
    if (looksBinary(buffer)) return { kind: 'skipped', path, bytes, reason: 'binary' };
    return { kind: 'text', path, bytes, content: buffer.toString('utf8') };
  } catch {
    return { kind: 'skipped', path, bytes, reason: 'unreadable' };
  }
}
