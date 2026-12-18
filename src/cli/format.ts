/** "~950", "~48.3K", "~1.23M": always with `~`, these are estimates. */
export function formatTokens(n: number): string {
  if (n < 1000) return `~${n}`;
  if (n < 999_950) return `~${trim((n / 1000).toFixed(1))}K`;
  return `~${trim((n / 1_000_000).toFixed(2))}M`;
}

/** "512 B", "123.5 KiB", "4.1 MiB". */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MiB`;
}

/** 0.384 -> "38%", 0.004 -> "<1%", 0 -> "0%". */
export function formatShare(fraction: number): string {
  if (fraction === 0) return '0%';
  if (fraction < 0.005) return '<1%';
  return `${Math.round(fraction * 100)}%`;
}

/** How many times over a window: 1.19 -> "×1.2", 16.64 -> "×17". */
export function formatTimes(ratio: number): string {
  return `×${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}`;
}

/** 2963 -> "2,963", the same on every machine. */
export function formatCount(n: number): string {
  return n.toLocaleString('en-US');
}

/** Shortens a path in the middle so it fits `width`: "src/…/deep/file.ts". */
export function truncateMiddle(text: string, width: number): string {
  if (text.length <= width) return text;
  if (width <= 1) return '…'.slice(0, width);
  const keepEnd = Math.ceil((width - 1) * 0.6);
  const keepStart = width - 1 - keepEnd;
  return `${text.slice(0, keepStart)}…${text.slice(text.length - keepEnd)}`;
}

/** A bar of `width` cells for a 0..1 fraction (clamped). */
export function bar(fraction: number, width: number): string {
  const cells = Math.round(Math.min(Math.max(fraction, 0), 1) * width);
  return '█'.repeat(cells) + '░'.repeat(width - cells);
}

function trim(fixed: string): string {
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}
