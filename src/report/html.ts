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
<div class="page">
  <header class="top">
    <div class="brand"><span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="tool-name"></span></div>
    <div class="meta" id="meta"></div>
  </header>
  <section class="hero">
    <div class="hero-main">
      <div class="repo" id="root-name"></div>
      <div class="total"><span id="total"></span><span class="unit">tokens</span></div>
      <div class="sub" id="sub"></div>
    </div>
    <div class="windows" id="windows" aria-label="Share of common context windows"></div>
  </section>
  <section class="insights" id="insights" aria-label="Worth a look"></section>
  <section class="content">
    <div class="map-card">
      <div class="map-head">
        <nav id="crumbs" aria-label="Folder path"></nav>
        <div class="search">
          <input id="search" type="search" placeholder="Search files and folders" aria-label="Search files and folders" autocomplete="off" spellcheck="false">
          <kbd aria-hidden="true">/</kbd>
          <ul id="results" role="listbox" aria-label="Search results" hidden></ul>
        </div>
      </div>
      <main id="map" aria-label="Treemap of estimated tokens"></main>
    </div>
    <aside class="side">
      <div class="panel">
        <h2>Heaviest files</h2>
        <ol id="top-files" class="files"></ol>
      </div>
      <div class="panel">
        <h2>By file type</h2>
        <ul id="types" class="types"></ul>
      </div>
    </aside>
  </section>
  <footer id="note"></footer>
</div>
<div id="tip" role="tooltip" hidden></div>
<div id="toast" role="status" aria-live="polite" hidden></div>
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
  --bg: #07090e;
  --bg-2: #0c1018;
  --card: rgba(255, 255, 255, 0.035);
  --card-line: rgba(255, 255, 255, 0.08);
  --text: #eef2f8;
  --muted: #8a94a7;
  --faint: #566074;
  --accent: #8ab4ff;
  --over: #ff8a9a;
  --warn: #fbbf24;
  --grad: linear-gradient(100deg, #7dd3fc 0%, #a5b4fc 45%, #f0abfc 100%);
  font-family: "SF Pro Display", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-feature-settings: "tnum" 1, "cv11" 1;
}
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--bg); color: var(--text); }
body {
  background:
    radial-gradient(1200px 600px at 10% -10%, rgba(125, 211, 252, 0.10), transparent 60%),
    radial-gradient(900px 500px at 100% 0%, rgba(240, 171, 252, 0.08), transparent 60%),
    var(--bg);
  -webkit-font-smoothing: antialiased;
}
.page { max-width: 1600px; margin: 0 auto; padding: 28px 32px 20px; display: flex; flex-direction: column; gap: 22px; min-height: 100vh; }

.top { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 600; letter-spacing: 0.01em; font-size: 15px; }
.mark { display: grid; grid-template-columns: 9px 5px; grid-template-rows: 9px 5px; gap: 2px; }
.mark i { border-radius: 2px; background: #7dd3fc; }
.mark i:nth-child(2) { background: #a5b4fc; }
.mark i:nth-child(3) { background: #f0abfc; }
.mark i:nth-child(4) { background: #fbbf24; }
.meta { color: var(--faint); font-size: 12px; text-align: right; }

.hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 28px; align-items: end; }
.repo { color: var(--muted); font-size: 15px; font-weight: 500; margin-bottom: 6px; font-family: ui-monospace, "SF Mono", Menlo, monospace; }
.total { display: flex; align-items: baseline; gap: 12px; line-height: 1; }
#total { font-size: clamp(48px, 7vw, 84px); font-weight: 800; letter-spacing: -0.035em;
  background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
.unit { font-size: 22px; font-weight: 600; color: var(--muted); letter-spacing: -0.01em; }
.sub { margin-top: 10px; color: var(--muted); font-size: 14px; }
.sub b { color: var(--text); font-weight: 600; }
.sub b.warn { color: var(--warn); }

.insights { display: flex; flex-wrap: wrap; gap: 10px; margin-top: -4px; }
.insights:empty { display: none; }
.pill { font: inherit; font-size: 13px; color: var(--muted); background: var(--card); border: 1px solid var(--card-line); border-radius: 99px;
  padding: 8px 8px 8px 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-align: left; transition: border-color 0.15s, background 0.15s; }
.pill::before { content: ""; width: 7px; height: 7px; border-radius: 99px; background: var(--warn); flex: none; margin-right: 2px; }
.pill b { color: var(--text); font-weight: 600; }
.pill .act { margin-left: 6px; padding: 3px 10px; border-radius: 99px; background: rgba(255, 255, 255, 0.07); color: var(--text); font-size: 12px; font-weight: 600; white-space: nowrap; }
.pill:hover { border-color: rgba(255, 255, 255, 0.22); }
.pill[aria-pressed="true"] { border-color: rgba(251, 191, 36, 0.55); background: rgba(251, 191, 36, 0.08); }
.pill[aria-pressed="true"] .act { background: var(--warn); color: #1a1204; }
.pill:focus-visible, #search:focus-visible, .files li:focus-visible, #crumbs button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.windows { display: grid; grid-template-columns: repeat(3, minmax(150px, 1fr)); gap: 12px; }
.win { background: var(--card); border: 1px solid var(--card-line); border-radius: 14px; padding: 14px 16px; min-width: 150px; }
.win .label { color: var(--muted); font-size: 12px; font-weight: 500; }
.win .value { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; margin: 4px 0 10px; }
.win .value small { font-size: 12px; font-weight: 500; color: var(--muted); margin-left: 6px; letter-spacing: 0; }
.win.over .value { color: var(--over); }
.bar { height: 6px; border-radius: 99px; background: rgba(255, 255, 255, 0.07); overflow: hidden; }
.bar > span { display: block; height: 100%; border-radius: inherit; background: var(--grad); transform-origin: left; animation: grow 0.9s cubic-bezier(.2,.8,.2,1) both; }
.win.over .bar > span { background: linear-gradient(90deg, #fda4af, #ff6b81); }
@keyframes grow { from { transform: scaleX(0); } }

.content { display: grid; grid-template-columns: minmax(0, 1fr) 330px; gap: 18px; min-height: 0; flex: 1; }
.map-card { background: var(--card); border: 1px solid var(--card-line); border-radius: 18px; padding: 12px; display: grid; grid-template-rows: auto 1fr; min-height: 460px; }
.map-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 0 0 8px 4px; }
#crumbs { font-size: 13px; display: flex; flex-wrap: wrap; gap: 2px; align-items: center; min-height: 30px; min-width: 0; }
.search { position: relative; flex: none; width: min(280px, 40%); }
#search { width: 100%; font: inherit; font-size: 13px; color: var(--text); background: rgba(255, 255, 255, 0.05); border: 1px solid var(--card-line);
  border-radius: 9px; padding: 6px 30px 6px 10px; outline: none; -webkit-appearance: none; appearance: none; }
#search::placeholder { color: var(--faint); }
#search::-webkit-search-cancel-button { display: none; }
#search:focus { border-color: rgba(138, 180, 255, 0.6); background: rgba(255, 255, 255, 0.07); }
.search kbd { position: absolute; right: 8px; top: 6px; font: 11px ui-monospace, "SF Mono", Menlo, monospace; color: var(--faint); border: 1px solid var(--card-line); border-radius: 5px; padding: 1px 5px; pointer-events: none; }
#search:focus + kbd { display: none; }
#results { position: absolute; z-index: 3; right: 0; top: calc(100% + 6px); width: min(460px, 80vw); margin: 0; padding: 6px; list-style: none;
  background: rgba(14, 18, 27, 0.96); backdrop-filter: blur(8px); border: 1px solid var(--card-line); border-radius: 12px; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5); }
#results li { display: flex; justify-content: space-between; gap: 14px; padding: 7px 9px; border-radius: 8px; font-size: 12.5px; cursor: pointer; }
#results li[aria-selected], #results li:hover { background: rgba(138, 180, 255, 0.12); }
#results .path { font-family: ui-monospace, "SF Mono", Menlo, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#results .tok { color: var(--muted); flex: none; }
#results li.empty { color: var(--faint); cursor: default; background: none; }
#crumbs button { background: none; border: 0; color: var(--accent); cursor: pointer; padding: 3px 7px; font: inherit; border-radius: 7px; }
#crumbs button:hover { background: rgba(138, 180, 255, 0.12); }
#crumbs button[aria-current] { color: var(--text); font-weight: 600; cursor: default; background: none; }
#crumbs .sep { color: var(--faint); }
#crumbs .hint { color: var(--faint); margin-left: 8px; font-size: 12px; }
main { position: relative; min-height: 380px; }
svg { display: block; width: 100%; height: 100%; animation: fade 0.35s ease-out both; }
@keyframes fade { from { opacity: 0; transform: scale(0.992); } }
svg text { pointer-events: none; font-size: 11.5px; fill: #0a0d14; font-weight: 600; }
svg text.num { font-weight: 500; opacity: 0.7; }
svg .folder > rect.box { fill: rgba(255, 255, 255, 0.025); stroke: rgba(255, 255, 255, 0.07); }
svg .folder > rect.block { fill: rgba(255, 255, 255, 0.06); }
svg .folder > text { fill: #c9d2e3; font-weight: 600; white-space: pre; }
svg .folder > text.num { fill: var(--muted); }
svg .folder { cursor: zoom-in; }
svg .file { cursor: copy; }
svg .dim { opacity: 0.16; }
svg .focus > rect { stroke: #fff; stroke-width: 2; }
svg .file > rect { transition: filter 0.15s; }
svg .file:hover > rect { filter: brightness(1.15) saturate(1.1); stroke: #fff; stroke-width: 1.5; }
svg .folder:hover > rect.box { stroke: rgba(255, 255, 255, 0.35); }

.side { display: grid; gap: 18px; align-content: start; min-width: 0; }
.panel { background: var(--card); border: 1px solid var(--card-line); border-radius: 18px; padding: 16px 18px; }
.panel h2 { margin: 0 0 12px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
.files { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.files li { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; column-gap: 10px; align-items: center; cursor: pointer; border-radius: 8px; margin: -4px -6px; padding: 4px 6px; }
.files li:hover { background: rgba(255, 255, 255, 0.05); }
.files .dot { width: 10px; height: 10px; border-radius: 3px; }
.files .name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.files .dir { grid-column: 2; font-size: 11.5px; color: var(--faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: ui-monospace, "SF Mono", Menlo, monospace; }
.files .tok { grid-row: 1; grid-column: 3; font-size: 13px; font-weight: 600; }
.files .pct { grid-column: 3; font-size: 11.5px; color: var(--muted); text-align: right; }
.types { list-style: none; margin: 0; padding: 0; display: grid; gap: 9px; }
.types li { display: grid; grid-template-columns: 64px minmax(0, 1fr) 44px; gap: 10px; align-items: center; font-size: 12.5px; }
.types .ext { font-family: ui-monospace, "SF Mono", Menlo, monospace; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.types .track { height: 8px; border-radius: 99px; background: rgba(255, 255, 255, 0.06); overflow: hidden; }
.types .track > span { display: block; height: 100%; border-radius: inherit; transform-origin: left; animation: grow 0.9s cubic-bezier(.2,.8,.2,1) both; }
.types .pct { color: var(--muted); text-align: right; }

footer { color: var(--faint); font-size: 12px; line-height: 1.5; }
#tip { position: fixed; z-index: 2; pointer-events: none; background: rgba(14, 18, 27, 0.92); backdrop-filter: blur(8px);
  border: 1px solid var(--card-line); border-radius: 12px; padding: 10px 12px; font-size: 12px; line-height: 1.55; max-width: 420px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5); }
#toast { position: fixed; z-index: 4; left: 50%; bottom: 28px; transform: translateX(-50%); max-width: min(560px, 90vw); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  background: #eef2f8; color: #0a0d14; font-size: 13px; font-weight: 600; padding: 9px 16px; border-radius: 99px; user-select: all; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5); animation: pop 0.2s ease-out both; }
@keyframes pop { from { opacity: 0; transform: translate(-50%, 6px); } }
#tip .path { font-family: ui-monospace, "SF Mono", Menlo, monospace; word-break: break-all; color: var(--text); margin-bottom: 4px; }
#tip .row { color: var(--muted); }
#tip .row b { color: var(--text); }

@media (max-width: 1100px) {
  .hero { grid-template-columns: 1fr; align-items: start; }
  .content { grid-template-columns: 1fr; }
  .map-card { min-height: 520px; }
  .side { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 700px) {
  .page { padding: 18px 16px; }
  .windows { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .win { min-width: 0; padding: 12px; }
  .map-head { flex-direction: column; }
  .search { width: 100%; }
  .side { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
`;
