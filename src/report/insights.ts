import { LARGE_FILE_TOKENS } from '../constants.js';
import type { FileStat } from './aggregate.js';

/**
 * Files that weigh a lot but that a coding agent rarely needs to read.
 * The list is deliberately conservative: a file is tagged only when its
 * name or its first lines make the case clear.
 */
export const NOISE_KINDS = ['lockfile', 'snapshot', 'minified', 'generated', 'svg'] as const;
export type NoiseKind = (typeof NOISE_KINDS)[number];

/** Plural labels for sentences: "lockfiles, snapshots and generated files". */
export const NOISE_LABELS: Readonly<Record<NoiseKind, string>> = {
  lockfile: 'lockfiles',
  snapshot: 'test snapshots',
  minified: 'minified files',
  generated: 'generated files',
  svg: 'SVG images',
};

const LOCKFILES = new Set([
  'package-lock.json',
  'npm-shrinkwrap.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lock',
  'deno.lock',
  'Cargo.lock',
  'poetry.lock',
  'uv.lock',
  'Pipfile.lock',
  'pdm.lock',
  'pixi.lock',
  'conda-lock.yml',
  'Gemfile.lock',
  'composer.lock',
  'go.sum',
  'flake.lock',
  'Podfile.lock',
  'Package.resolved',
  'pubspec.lock',
  'mix.lock',
  'packages.lock.json',
  'gradle.lockfile',
]);

const MINIFIED_NAME = /[.-]min\.(js|mjs|cjs|css)$/i;
const GENERATED_NAME = /(\.map|\.pb\.go|_pb2(_grpc)?\.pyi?|\.pb\.(h|cc)|\.g\.dart|\.freezed\.dart|\.generated\.[a-z]+|\.designer\.cs)$/i;
const SCRIPT_OR_STYLE = /\.(js|mjs|cjs|css)$/i;
/** `@generated`, or "generated ... do not edit" (the Go convention and its cousins). */
const GENERATED_HEADER = /@generated\b|\bgenerated\b.*\bdo not (edit|modify)\b/i;
/** Code this dense is not written by hand. */
const MINIFIED_AVERAGE_LINE = 500;
const MINIFIED_MIN_CHARS = 2000;
const HEADER_LINES = 10;

/**
 * The noise kind of a file, or undefined for ordinary files. `content` is
 * only looked at for the two cases a name cannot tell: a "generated, do
 * not edit" header and minified scripts or styles.
 */
export function classifyNoise(path: string, content = ''): NoiseKind | undefined {
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (LOCKFILES.has(name)) return 'lockfile';
  if (name.endsWith('.snap') || `/${path}`.includes('/__snapshots__/')) return 'snapshot';
  if (MINIFIED_NAME.test(name)) return 'minified';
  if (GENERATED_NAME.test(name)) return 'generated';
  if (/\.svg$/i.test(name)) return 'svg';
  if (content === '') return undefined;
  if (GENERATED_HEADER.test(firstLines(content, HEADER_LINES))) return 'generated';
  if (SCRIPT_OR_STYLE.test(name) && content.length >= MINIFIED_MIN_CHARS && averageLineLength(content) > MINIFIED_AVERAGE_LINE) {
    return 'minified';
  }
  return undefined;
}

function firstLines(content: string, n: number): string {
  let end = -1;
  for (let i = 0; i < n; i++) {
    end = content.indexOf('\n', end + 1);
    if (end === -1) return content.slice(0, 4000);
  }
  return content.slice(0, Math.min(end, 4000));
}

function averageLineLength(content: string): number {
  let lines = 1;
  for (let i = content.indexOf('\n'); i !== -1; i = content.indexOf('\n', i + 1)) lines++;
  return content.length / lines;
}

export interface NoiseShare {
  readonly kind: NoiseKind;
  readonly tokens: number;
  readonly files: number;
}

export interface Insights {
  /** Files that alone take a big slice of a context window, heaviest first. */
  readonly large: { readonly thresholdTokens: number; readonly files: readonly FileStat[]; readonly tokens: number };
  /** Lockfiles, snapshots, generated and minified files, SVG images. */
  readonly noise: { readonly tokens: number; readonly files: number; readonly kinds: readonly NoiseShare[] };
}

/** What stands out in a scan: oversized files and likely noise. Pure. */
export function findInsights(files: readonly FileStat[], thresholdTokens = LARGE_FILE_TOKENS): Insights {
  const large = files
    .filter((f) => f.tokens >= thresholdTokens)
    .sort((a, b) => b.tokens - a.tokens || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const byKind = new Map<NoiseKind, { tokens: number; files: number }>();
  let noiseTokens = 0;
  let noiseFiles = 0;
  for (const f of files) {
    if (f.noise === undefined) continue;
    const entry = byKind.get(f.noise) ?? { tokens: 0, files: 0 };
    entry.tokens += f.tokens;
    entry.files += 1;
    byKind.set(f.noise, entry);
    noiseTokens += f.tokens;
    noiseFiles += 1;
  }
  const kinds = [...byKind]
    .map(([kind, v]) => ({ kind, ...v }))
    .sort((a, b) => b.tokens - a.tokens || NOISE_KINDS.indexOf(a.kind) - NOISE_KINDS.indexOf(b.kind));
  return {
    large: { thresholdTokens, files: large, tokens: large.reduce((s, f) => s + f.tokens, 0) },
    noise: { tokens: noiseTokens, files: noiseFiles, kinds },
  };
}

/** "lockfiles", "lockfiles and snapshots", "lockfiles, snapshots and generated files". */
export function joinLabels(labels: readonly string[]): string {
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}
