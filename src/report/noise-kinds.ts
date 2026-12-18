// No imports here: this file is shared with the browser code of the report.

/**
 * Files that weigh a lot but that a coding agent rarely needs to read.
 * The order is fixed: the HTML report stores a kind as its index.
 */
export const NOISE_KINDS = ['lockfile', 'snapshot', 'minified', 'generated', 'svg'] as const;
export type NoiseKind = (typeof NOISE_KINDS)[number];

/** Plural labels for sentences: "lockfiles, test snapshots and generated files". */
export const NOISE_LABELS: Readonly<Record<NoiseKind, string>> = {
  lockfile: 'lockfiles',
  snapshot: 'test snapshots',
  minified: 'minified files',
  generated: 'generated files',
  svg: 'SVG images',
};

/** "a", "a and b", "a, b and c". */
export function joinLabels(labels: readonly string[]): string {
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}
