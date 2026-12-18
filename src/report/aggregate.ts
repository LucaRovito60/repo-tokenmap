import type { SkipReason } from '../scanner/index.js';
import type { NoiseKind } from './noise-kinds.js';

/** A counted text file. Content is not kept: only the numbers. */
export interface FileStat {
  /** Path relative to the scan root, `/`-separated. */
  readonly path: string;
  readonly bytes: number;
  /** Estimated tokens (see src/tokenizer). */
  readonly tokens: number;
  /** Set on lockfiles, snapshots, generated and minified files, SVG images. */
  readonly noise?: NoiseKind;
}

export interface SkippedFile {
  readonly path: string;
  readonly bytes: number;
  readonly reason: SkipReason;
}

/** A folder or a file in the token tree. Folders have `children`. */
export interface TreeNode {
  readonly name: string;
  /** `''` for the root. */
  readonly path: string;
  readonly tokens: number;
  readonly bytes: number;
  /** Number of counted files at or below this node (1 for a file). */
  readonly files: number;
  /** Files only: see `FileStat.noise`. */
  readonly noise?: NoiseKind;
  readonly children?: readonly TreeNode[];
}

/** One row of the per-folder breakdown. Root-level files are grouped. */
export interface FolderShare {
  /** Folder name, or `ROOT_FILES_LABEL` for files directly in the root. */
  readonly name: string;
  readonly tokens: number;
  readonly files: number;
  /** Fraction of the total, 0..1. */
  readonly share: number;
}

export const ROOT_FILES_LABEL = '(root files)';

interface MutableDir {
  name: string;
  path: string;
  tokens: number;
  bytes: number;
  files: number;
  dirs: Map<string, MutableDir>;
  leaves: TreeNode[];
}

/**
 * Builds the folder tree of counted files. Siblings are sorted by tokens,
 * heaviest first (ties by name), which is the order a treemap lays out.
 */
export function buildTree(files: readonly FileStat[], rootName = '.'): TreeNode {
  const root = newDir(rootName, '');
  for (const file of files) {
    const segments = file.path.split('/');
    const fileName = segments.pop() ?? file.path;
    let dir = root;
    addTo(dir, file);
    for (const segment of segments) {
      let child = dir.dirs.get(segment);
      if (child === undefined) {
        child = newDir(segment, dir.path === '' ? segment : `${dir.path}/${segment}`);
        dir.dirs.set(segment, child);
      }
      dir = child;
      addTo(dir, file);
    }
    dir.leaves.push({
      name: fileName,
      path: file.path,
      tokens: file.tokens,
      bytes: file.bytes,
      files: 1,
      ...(file.noise === undefined ? {} : { noise: file.noise }),
    });
  }
  return freeze(root);
}

/** The `n` heaviest files, ties broken by path so the output is stable. */
export function topFiles(files: readonly FileStat[], n = 10): FileStat[] {
  return [...files].sort(byWeight).slice(0, n);
}

/** Tokens per top-level folder of the tree, heaviest first. */
export function topLevelBreakdown(tree: TreeNode): FolderShare[] {
  const total = tree.tokens;
  const share = (tokens: number) => (total === 0 ? 0 : tokens / total);
  const rows: FolderShare[] = [];
  let rootTokens = 0;
  let rootFiles = 0;
  for (const child of tree.children ?? []) {
    if (child.children === undefined) {
      rootTokens += child.tokens;
      rootFiles += 1;
    } else {
      rows.push({ name: child.name, tokens: child.tokens, files: child.files, share: share(child.tokens) });
    }
  }
  if (rootFiles > 0) {
    rows.push({ name: ROOT_FILES_LABEL, tokens: rootTokens, files: rootFiles, share: share(rootTokens) });
  }
  return rows.sort((a, b) => b.tokens - a.tokens || compareText(a.name, b.name));
}

/** Fraction (0..n) of a context window that `tokens` would fill. */
export function windowShare(tokens: number, windowTokens: number): number {
  return windowTokens <= 0 ? 0 : tokens / windowTokens;
}

function newDir(name: string, path: string): MutableDir {
  return { name, path, tokens: 0, bytes: 0, files: 0, dirs: new Map(), leaves: [] };
}

function addTo(dir: MutableDir, file: FileStat): void {
  dir.tokens += file.tokens;
  dir.bytes += file.bytes;
  dir.files += 1;
}

function freeze(dir: MutableDir): TreeNode {
  const children = [...[...dir.dirs.values()].map(freeze), ...dir.leaves].sort(byWeight);
  return { name: dir.name, path: dir.path, tokens: dir.tokens, bytes: dir.bytes, files: dir.files, children };
}

function byWeight(a: { tokens: number; path: string }, b: { tokens: number; path: string }): number {
  return b.tokens - a.tokens || compareText(a.path, b.path);
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
