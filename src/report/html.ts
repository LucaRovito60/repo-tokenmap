import type { ReportData } from './data.js';

/**
 * Serialises data for a `<script type="application/json">` block. File
 * names come from the scanned repo and are untrusted: escaping `<`, `>` and
 * `&` means no name can close the script tag or inject markup.
 */
export function embedJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * The whole report as one self-contained HTML file: styles, data and
 * script inline, no external requests, so it opens offline.
 */
export function renderHtml(data: ReportData, clientScript: string): string {
  // A script body must not contain "</script" either.
  const script = clientScript.replace(/<\/script/gi, '<\\/script');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
<title>${escapeHtml(data.rootName)} · ${escapeHtml(data.tool)}</title>
<style>${STYLES}</style>
</head>
<body>
<header>
  <div class="title"><span id="root-name"></span><span class="tool"></span></div>
  <div id="stats"></div>
  <nav id="crumbs" aria-label="Folder path"></nav>
</header>
<main id="map" aria-label="Treemap of estimated tokens"></main>
<aside id="tip" role="tooltip" hidden></aside>
<footer>
  <div id="legend"></div>
  <div id="note"></div>
</footer>
<noscript>This report needs JavaScript to draw the treemap.</noscript>
<script type="application/json" id="report-data">${embedJson(data)}</script>
<script>${script}</script>
</body>
</html>
`;
}

const STYLES = `
:root {
  color-scheme: dark;
  --bg: #0d1117; --panel: #161b22; --line: #30363d;
  --text: #e6edf3; --muted: #8b949e; --accent: #58a6ff;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--bg); color: var(--text); }
body { display: grid; grid-template-rows: auto 1fr auto; }
header { padding: 14px 18px 8px; display: grid; gap: 6px; }
.title { font-size: 18px; font-weight: 600; display: flex; gap: 10px; align-items: baseline; }
.tool { color: var(--muted); font-size: 13px; font-weight: 400; }
#stats { display: flex; flex-wrap: wrap; gap: 6px 18px; color: var(--muted); font-size: 13px; }
#stats b { color: var(--text); font-weight: 600; }
.over { color: #ff7b72; }
#crumbs { font-size: 13px; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; min-height: 22px; }
#crumbs button { background: none; border: 0; color: var(--accent); cursor: pointer; padding: 2px 4px; font: inherit; border-radius: 4px; }
#crumbs button:hover { background: var(--panel); }
#crumbs button[aria-current] { color: var(--text); cursor: default; }
#crumbs .sep { color: var(--muted); }
main { position: relative; margin: 0 18px; min-height: 240px; }
svg { display: block; width: 100%; height: 100%; }
svg text { pointer-events: none; font-size: 11px; fill: #0d1117; }
svg .folder > rect.box { fill: var(--panel); stroke: var(--line); }
svg .folder > text { fill: var(--text); font-weight: 600; white-space: pre; }
svg .folder > rect.block { fill: #21262d; }
svg .folder, svg .file { cursor: zoom-in; }
svg .file > rect { stroke: var(--bg); stroke-width: 1; }
svg .file:hover > rect, svg .folder > rect.box:hover { filter: brightness(1.25); }
#tip { position: fixed; z-index: 2; pointer-events: none; background: var(--panel); border: 1px solid var(--line);
  border-radius: 6px; padding: 8px 10px; font-size: 12px; line-height: 1.5; max-width: 420px; box-shadow: 0 6px 24px #0008; }
#tip .path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; color: var(--text); }
#tip .row { color: var(--muted); }
#tip .row b { color: var(--text); }
footer { padding: 8px 18px 12px; font-size: 12px; color: var(--muted); display: grid; gap: 6px; }
#legend { display: flex; flex-wrap: wrap; gap: 4px 14px; }
#legend span { display: inline-flex; align-items: center; gap: 6px; }
#legend i { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }
`;
