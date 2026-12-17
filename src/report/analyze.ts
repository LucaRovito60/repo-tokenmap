import { basename, resolve } from 'node:path';
import { scan, type ScanOptions } from '../scanner/index.js';
import { estimateTokens } from '../tokenizer/index.js';
import { classifyNoise } from './insights.js';
import { buildTree, type FileStat, type SkippedFile, type TreeNode } from './aggregate.js';

export interface Analysis {
  /** Absolute path that was scanned. */
  readonly root: string;
  /** Total estimated tokens of all counted files. */
  readonly totalTokens: number;
  readonly totalBytes: number;
  /** Counted text files, in scan order. */
  readonly files: readonly FileStat[];
  readonly skipped: readonly SkippedFile[];
  readonly tree: TreeNode;
  /** Patterns given with --exclude, as typed. */
  readonly excluded: readonly string[];
}

/**
 * Scans `root` and counts the estimated tokens of every text file.
 * Each file's content is dropped as soon as it is counted, so memory
 * holds numbers, never the whole repository.
 */
export async function analyze(root: string, options: ScanOptions = {}): Promise<Analysis> {
  const absRoot = resolve(root);
  const files: FileStat[] = [];
  const skipped: SkippedFile[] = [];
  let totalTokens = 0;
  let totalBytes = 0;

  for await (const entry of scan(absRoot, options)) {
    if (entry.kind === 'text') {
      const tokens = estimateTokens(entry.content);
      const noise = classifyNoise(entry.path, entry.content);
      files.push({ path: entry.path, bytes: entry.bytes, tokens, ...(noise === undefined ? {} : { noise }) });
      totalTokens += tokens;
      totalBytes += entry.bytes;
    } else {
      skipped.push({ path: entry.path, bytes: entry.bytes, reason: entry.reason });
    }
  }

  const tree = buildTree(files, basename(absRoot) || absRoot);
  return { root: absRoot, totalTokens, totalBytes, files, skipped, tree, excluded: [...(options.exclude ?? [])] };
}
