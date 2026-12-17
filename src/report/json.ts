import type { SkipReason } from '../scanner/index.js';
import { topLevelBreakdown, windowShare } from './aggregate.js';
import type { Analysis } from './analyze.js';
import { findInsights, type NoiseKind } from './insights.js';

/**
 * Version of the JSON format. It changes only when a field is removed,
 * renamed or changes meaning: new fields may appear without a bump, so
 * readers must ignore fields they do not know.
 */
export const JSON_SCHEMA_VERSION = 1;

/**
 * Machine-readable report: the same numbers as the treemap, with readable
 * keys, for scripts and agent skills.
 */
export interface JsonReport {
  readonly schemaVersion: typeof JSON_SCHEMA_VERSION;
  readonly tool: string;
  readonly version: string;
  /** Always true: counts come from one public tokenizer, not each model's. */
  readonly estimated: true;
  readonly tokenizer: string;
  readonly generatedAt: string;
  /** Absolute path that was scanned. */
  readonly root: string;
  /** Patterns given with --exclude; empty when none. */
  readonly excluded: readonly string[];
  readonly totals: { readonly tokens: number; readonly bytes: number; readonly files: number; readonly skippedFiles: number };
  readonly contextWindows: readonly { readonly label: string; readonly tokens: number; readonly share: number }[];
  /** Top-level folders (and root files grouped), heaviest first. */
  readonly folders: readonly { readonly name: string; readonly tokens: number; readonly files: number; readonly share: number }[];
  /** Every counted file, heaviest first. Paths are relative and `/`-separated. */
  readonly files: readonly {
    readonly path: string;
    readonly tokens: number;
    readonly bytes: number;
    readonly share: number;
    /** Present on lockfiles, test snapshots, minified and generated files, SVG images. */
    readonly noise?: NoiseKind;
  }[];
  readonly insights: {
    /** Files that alone take `thresholdTokens` or more. */
    readonly largeFiles: { readonly thresholdTokens: number; readonly count: number; readonly tokens: number; readonly share: number };
    /** Files tagged with `noise`, in total and per kind (heaviest first). */
    readonly noise: {
      readonly tokens: number;
      readonly files: number;
      readonly share: number;
      readonly kinds: readonly { readonly kind: NoiseKind; readonly tokens: number; readonly files: number; readonly share: number }[];
    };
  };
  readonly skipped: readonly { readonly path: string; readonly bytes: number; readonly reason: SkipReason }[];
}

export interface JsonMeta {
  readonly tool: string;
  readonly version: string;
  readonly tokenizer: string;
  readonly windows: readonly { readonly label: string; readonly tokens: number }[];
  readonly generatedAt: string;
}

export function toJsonReport(analysis: Analysis, meta: JsonMeta): JsonReport {
  const total = analysis.totalTokens;
  const share = (tokens: number) => (total === 0 ? 0 : round(tokens / total));
  const files = [...analysis.files]
    .sort((a, b) => b.tokens - a.tokens || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map((f) => ({
      path: f.path,
      tokens: f.tokens,
      bytes: f.bytes,
      share: share(f.tokens),
      ...(f.noise === undefined ? {} : { noise: f.noise }),
    }));
  const insights = findInsights(analysis.files);
  return {
    schemaVersion: JSON_SCHEMA_VERSION,
    tool: meta.tool,
    version: meta.version,
    estimated: true,
    tokenizer: meta.tokenizer,
    generatedAt: meta.generatedAt,
    root: analysis.root,
    excluded: [...analysis.excluded],
    totals: {
      tokens: total,
      bytes: analysis.totalBytes,
      files: analysis.files.length,
      skippedFiles: analysis.skipped.length,
    },
    contextWindows: meta.windows.map((w) => ({ label: w.label, tokens: w.tokens, share: round(windowShare(total, w.tokens)) })),
    folders: topLevelBreakdown(analysis.tree).map((f) => ({ ...f, share: round(f.share) })),
    files,
    insights: {
      largeFiles: {
        thresholdTokens: insights.large.thresholdTokens,
        count: insights.large.files.length,
        tokens: insights.large.tokens,
        share: share(insights.large.tokens),
      },
      noise: {
        tokens: insights.noise.tokens,
        files: insights.noise.files,
        share: share(insights.noise.tokens),
        kinds: insights.noise.kinds.map((k) => ({ ...k, share: share(k.tokens) })),
      },
    },
    skipped: [...analysis.skipped].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
  };
}

/** Four decimals are plenty for a share and keep the file readable. */
function round(x: number): number {
  return Math.round(x * 10_000) / 10_000;
}
