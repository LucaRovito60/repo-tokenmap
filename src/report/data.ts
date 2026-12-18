import type { SkipReason } from '../scanner/index.js';
import type { Analysis } from './analyze.js';
import type { TreeNode } from './aggregate.js';
import { NOISE_KINDS } from './noise-kinds.js';

/**
 * Compact tree node embedded in the HTML report. Short keys keep the file
 * small on repos with tens of thousands of files.
 */
export interface ReportNode {
  /** name */
  readonly n: string;
  /** estimated tokens */
  readonly t: number;
  /** bytes */
  readonly b: number;
  /** noise kind, as an index into NOISE_KINDS: on lockfiles, snapshots and the like */
  readonly k?: number;
  /** children: present on folders only */
  readonly c?: readonly ReportNode[];
}

/** Everything the report page needs. Shared by the CLI and the browser code. */
export interface ReportData {
  readonly tool: string;
  readonly version: string;
  readonly tokenizer: string;
  /** Display name of the scanned folder. */
  readonly rootName: string;
  readonly totalTokens: number;
  readonly totalBytes: number;
  readonly fileCount: number;
  readonly skipped: Readonly<Partial<Record<SkipReason, number>>>;
  readonly windows: readonly { readonly label: string; readonly tokens: number }[];
  /** ISO date of the scan. */
  readonly generatedAt: string;
  /** A file with this many tokens or more is flagged as large. */
  readonly largeFileTokens: number;
  /** Patterns given with --exclude. */
  readonly excluded: readonly string[];
  readonly tree: ReportNode;
}

export interface ReportMeta {
  readonly tool: string;
  readonly version: string;
  readonly tokenizer: string;
  readonly windows: ReportData['windows'];
  readonly generatedAt: string;
  readonly largeFileTokens: number;
}

export function toReportData(analysis: Analysis, meta: ReportMeta): ReportData {
  const skipped: Partial<Record<SkipReason, number>> = {};
  for (const f of analysis.skipped) skipped[f.reason] = (skipped[f.reason] ?? 0) + 1;
  return {
    ...meta,
    rootName: analysis.tree.name,
    totalTokens: analysis.totalTokens,
    totalBytes: analysis.totalBytes,
    fileCount: analysis.files.length,
    skipped,
    excluded: [...analysis.excluded],
    tree: compact(analysis.tree),
  };
}

function compact(node: TreeNode): ReportNode {
  if (node.children === undefined) {
    const leaf = { n: node.name, t: node.tokens, b: node.bytes };
    return node.noise === undefined ? leaf : { ...leaf, k: NOISE_KINDS.indexOf(node.noise) };
  }
  return { n: node.name, t: node.tokens, b: node.bytes, c: node.children.map(compact) };
}
