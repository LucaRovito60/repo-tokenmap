import { CONTEXT_WINDOWS, TOKENIZER_LABEL, TOOL_NAME } from '../constants.js';
import { topFiles, topLevelBreakdown, windowShare } from '../report/aggregate.js';
import type { Analysis } from '../report/analyze.js';
import type { SkipReason } from '../scanner/index.js';
import { bar, formatBytes, formatShare, formatTokens, truncateMiddle } from './format.js';

export interface RenderOptions {
  /** ANSI colours on or off. Off must read just as well. */
  readonly color: boolean;
  /** Width of the path column. */
  readonly pathWidth?: number;
  readonly version?: string;
}

const SKIP_LABELS: Record<SkipReason, string> = {
  binary: 'binary',
  'too-large': 'too large',
  symlink: 'symlink',
  unreadable: 'unreadable',
};

/** The terminal summary as a string. Pure: no I/O, no clock. */
export function renderSummary(analysis: Analysis, options: RenderOptions): string {
  const s = styles(options.color);
  const pathWidth = options.pathWidth ?? 44;
  const lines: string[] = [];
  const total = analysis.totalTokens;
  const fileCount = analysis.files.length;

  const title = options.version === undefined ? TOOL_NAME : `${TOOL_NAME} ${options.version}`;
  lines.push(`${s.bold(title)} ${s.dim('·')} ${analysis.root}`, '');
  lines.push(
    `  ${s.bold(formatTokens(total))} tokens ${s.dim('(estimated)')} in ${fileCount} ${plural(fileCount, 'file')} ${s.dim('·')} ${formatBytes(analysis.totalBytes)}`,
    '',
  );

  if (fileCount === 0) {
    lines.push('  No text files found.');
  } else {
    lines.push(`  ${s.bold('Share of a context window')}`);
    for (const window of CONTEXT_WINDOWS) {
      const share = windowShare(total, window.tokens);
      const label = share > 1 ? s.red(formatShare(share).padStart(6)) : formatShare(share).padStart(6);
      lines.push(`  ${window.label.padEnd(5)} ${s.cyan(bar(share, 24))} ${label}${share > 1 ? s.dim('  does not fit') : ''}`);
    }
    lines.push('');

    const top = topFiles(analysis.files, 10);
    lines.push(`  ${s.bold(`Top ${top.length} ${plural(top.length, 'file')}`.padEnd(pathWidth))}  ${'Tokens'.padStart(8)}  ${'Share'.padStart(5)}`);
    for (const f of top) {
      lines.push(
        `  ${truncateMiddle(f.path, pathWidth).padEnd(pathWidth)}  ${formatTokens(f.tokens).padStart(8)}  ${formatShare(share(f.tokens, total)).padStart(5)}`,
      );
    }
    lines.push('');

    const folders = topLevelBreakdown(analysis.tree);
    lines.push(`  ${s.bold('By folder'.padEnd(pathWidth))}  ${'Tokens'.padStart(8)}  ${'Share'.padStart(5)}  ${'Files'.padStart(6)}`);
    for (const row of folders) {
      lines.push(
        `  ${truncateMiddle(row.name, pathWidth).padEnd(pathWidth)}  ${formatTokens(row.tokens).padStart(8)}  ${formatShare(row.share).padStart(5)}  ${String(row.files).padStart(6)}`,
      );
    }
    lines.push('');
  }

  if (analysis.skipped.length > 0) {
    const counts = new Map<SkipReason, number>();
    for (const f of analysis.skipped) counts.set(f.reason, (counts.get(f.reason) ?? 0) + 1);
    const parts = [...counts].map(([reason, n]) => `${n} ${SKIP_LABELS[reason]}`);
    lines.push(`  ${s.dim(`Skipped ${analysis.skipped.length} ${plural(analysis.skipped.length, 'file')}: ${parts.join(', ')}.`)}`);
  }
  lines.push(`  ${s.dim(`Estimates from the ${TOKENIZER_LABEL} tokenizer. Other models count differently.`)}`);
  return lines.join('\n') + '\n';
}

function share(part: number, total: number): number {
  return total === 0 ? 0 : part / total;
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

function styles(color: boolean) {
  const wrap = (open: number, close: number) => (text: string) =>
    color ? `\u001b[${open}m${text}\u001b[${close}m` : text;
  return { bold: wrap(1, 22), dim: wrap(2, 22), cyan: wrap(36, 39), red: wrap(31, 39) };
}

/**
 * Colour only for a real terminal, and never when NO_COLOR is set
 * (https://no-color.org) or TERM is "dumb". FORCE_COLOR turns it on.
 */
export function shouldUseColor(env: NodeJS.ProcessEnv, isTTY: boolean): boolean {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return false;
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== '0') return true;
  return isTTY && env.TERM !== 'dumb';
}
