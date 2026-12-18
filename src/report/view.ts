// Pure helpers for the report page. No imports besides types: this file is
// bundled into the browser code and tested from Node.
import type { ReportNode } from './data.js';

/**
 * The tree without files tagged as noise. Folder totals are recomputed and
 * folders left empty disappear. Returns undefined when nothing is left.
 */
export function withoutNoise(node: ReportNode): ReportNode | undefined {
  if (node.c === undefined) return node.k === undefined ? node : undefined;
  const children: ReportNode[] = [];
  let tokens = 0;
  let bytes = 0;
  for (const child of node.c) {
    const kept = withoutNoise(child);
    if (kept === undefined) continue;
    children.push(kept);
    tokens += kept.t;
    bytes += kept.b;
  }
  if (children.length === 0) return undefined;
  if (children.length === node.c.length && tokens === node.t) return node;
  children.sort((a, b) => b.t - a.t);
  return { n: node.n, t: tokens, b: bytes, c: children };
}

export interface SearchHit {
  /** Path from the root, `/`-separated; folders end with `/`. */
  readonly path: string;
  readonly node: ReportNode;
  readonly isFolder: boolean;
}

/**
 * Files and folders whose path contains `query` (case-insensitive),
 * heaviest first. An empty query matches nothing.
 */
export function searchTree(root: ReportNode, query: string): SearchHit[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [];
  const hits: SearchHit[] = [];
  const walk = (node: ReportNode, prefix: string): void => {
    for (const child of node.c ?? []) {
      const isFolder = child.c !== undefined;
      const path = `${prefix}${child.n}${isFolder ? '/' : ''}`;
      // A folder matches on its own name only: its children match by themselves.
      const haystack = isFolder ? child.n.toLowerCase() : path.toLowerCase();
      if (haystack.includes(needle)) hits.push({ path, node: child, isFolder });
      if (isFolder) walk(child, path);
    }
  };
  walk(root, '');
  return hits.sort((a, b) => b.node.t - a.node.t || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

export interface TreeStats {
  readonly tokens: number;
  readonly bytes: number;
  readonly files: number;
  /** Files with `largeFileTokens` or more. */
  readonly largeFiles: number;
  readonly largeTokens: number;
  /** Tokens and files per noise kind index. */
  readonly noise: ReadonlyMap<number, { tokens: number; files: number }>;
  readonly noiseTokens: number;
}

export function treeStats(root: ReportNode, largeFileTokens: number): TreeStats {
  const noise = new Map<number, { tokens: number; files: number }>();
  let files = 0;
  let largeFiles = 0;
  let largeTokens = 0;
  let noiseTokens = 0;
  const walk = (node: ReportNode): void => {
    if (node.c !== undefined) {
      node.c.forEach(walk);
      return;
    }
    files += 1;
    if (node.t >= largeFileTokens) {
      largeFiles += 1;
      largeTokens += node.t;
    }
    if (node.k !== undefined) {
      const entry = noise.get(node.k) ?? { tokens: 0, files: 0 };
      entry.tokens += node.t;
      entry.files += 1;
      noise.set(node.k, entry);
      noiseTokens += node.t;
    }
  };
  walk(root);
  return { tokens: root.t, bytes: root.b, files, largeFiles, largeTokens, noise, noiseTokens };
}
