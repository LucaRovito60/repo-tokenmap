// Browser code of the HTML report. Bundled with d3-hierarchy into one
// inline script at build time (see tsup.config.ts): no network, no CDN.
//
// File names come from the scanned repo: they are only ever written with
// textContent / setAttribute, never as HTML.
import { hierarchy, treemap, treemapSquarify, type HierarchyNode, type HierarchyRectangularNode } from 'd3-hierarchy';
import { formatBytes, formatShare as pct, formatTokens } from '../../cli/format.js';
import type { ReportData, ReportNode } from '../data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HEADER = 18;
/** A folder smaller than this is drawn as one block instead of being opened. */
const MIN_OPEN_WIDTH = 56;
const MIN_OPEN_HEIGHT = 46;
// Ten soft hues that stay apart on a dark background; dark text reads on all of them.
const PALETTE = ['#7dd3fc', '#fbbf24', '#c4b5fd', '#86efac', '#f9a8d4', '#fdba74', '#5eead4', '#fca5a5', '#d9f99d', '#cbd5e1'];
const OTHER_COLOR = '#64748b';
const TOP_FILES = 8;

type Node = HierarchyRectangularNode<ReportNode>;

const data = JSON.parse(document.getElementById('report-data')?.textContent ?? '{}') as ReportData;
const root = hierarchy<ReportNode>(data.tree, (d) => d.c as ReportNode[] | undefined)
  .sum((d) => (d.c === undefined ? d.t : 0))
  .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

const extensionWeights = weighExtensions(root);
const colors = new Map(extensionWeights.slice(0, PALETTE.length).map(([ext], i) => [ext, PALETTE[i] ?? OTHER_COLOR]));
const colorOf = (name: string) => colors.get(extensionOf(name)) ?? OTHER_COLOR;
const map = must('map');
const tip = must('tip');
let current = root as Node;

const isOpenable = (n: { x0: number; x1: number; y0: number; y1: number }) =>
  n.x1 - n.x0 >= MIN_OPEN_WIDTH && n.y1 - n.y0 >= MIN_OPEN_HEIGHT;

/** The laid-out node behind each drawn <g>, for one delegated listener. */
let drawn = new WeakMap<Element, Node>();

function draw(): void {
  const width = map.clientWidth;
  const height = map.clientHeight;
  if (width === 0 || height === 0) return;

  // Lay out a copy of the current subtree so zooming never mutates the root.
  const sub = current.copy() as unknown as Node;
  sub.sum((d) => (d.c === undefined ? d.t : 0)).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  treemap<ReportNode>()
    .tile(treemapSquarify.ratio(1.2))
    .size([width, height])
    .paddingOuter(3)
    // Room for a header only on folders big enough to be opened.
    .paddingTop((n) => (n.depth === 0 ? 0 : isOpenable(n) ? HEADER + 2 : 3))
    .paddingInner(2)
    .round(true)(sub);

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.append(gradients());
  drawn = new WeakMap();

  // Pre-order walk: a folder too small to open is drawn as a block, and
  // nothing inside it is drawn. Bigger folders open as deep as space allows.
  const closed = new Set<Node>();
  sub.eachBefore((node) => {
    if (node.depth === 0) return;
    if (node.parent && closed.has(node.parent)) {
      closed.add(node);
      return;
    }
    const w = node.x1 - node.x0;
    const h = node.y1 - node.y0;
    if (w < 1 || h < 1) {
      closed.add(node);
      return;
    }
    const isFolder = node.data.c !== undefined;
    const asBlock = isFolder && !isOpenable(node);
    if (asBlock) closed.add(node);

    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', isFolder ? 'folder' : 'file');
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', String(node.x0));
    rect.setAttribute('y', String(node.y0));
    rect.setAttribute('width', String(w));
    rect.setAttribute('height', String(h));
    rect.setAttribute('rx', String(Math.min(6, w / 4, h / 4)));
    if (isFolder) {
      rect.setAttribute('class', asBlock ? 'box block' : 'box');
    } else {
      rect.setAttribute('fill', `url(#${gradientId(colorOf(node.data.n))})`);
    }
    g.append(rect);

    if (isFolder && !asBlock) {
      if (w > 36) g.append(text(`${node.data.n}/`, node.x0 + 7, node.y0 + 14, w - 70));
      if (w > 90) g.append(text(formatTokens(node.data.t), node.x1 - 7, node.y0 + 14, 60, 'num', 'end'));
    } else {
      const label = isFolder ? `${node.data.n}/` : node.data.n;
      if (w > 34 && h > 18) g.append(text(label, node.x0 + 6, node.y0 + 15, w - 12));
      if (w > 44 && h > 34) g.append(text(formatTokens(node.data.t), node.x0 + 6, node.y0 + 29, w - 12, 'num'));
    }
    drawn.set(g, node);
    svg.append(g);
  });

  map.replaceChildren(svg);
  renderCrumbs();
}

/** A gentle top-to-bottom gradient per palette colour: depth without noise. */
function gradients(): SVGDefsElement {
  const defs = document.createElementNS(SVG_NS, 'defs');
  for (const color of [...PALETTE, OTHER_COLOR]) {
    const lg = document.createElementNS(SVG_NS, 'linearGradient');
    lg.setAttribute('id', gradientId(color));
    lg.setAttribute('x1', '0');
    lg.setAttribute('y1', '0');
    lg.setAttribute('x2', '0');
    lg.setAttribute('y2', '1');
    for (const [offset, opacity] of [
      ['0', '1'],
      ['1', '0.82'],
    ] as const) {
      const stop = document.createElementNS(SVG_NS, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      stop.setAttribute('stop-opacity', opacity);
      lg.append(stop);
    }
    defs.append(lg);
  }
  return defs;
}

function gradientId(color: string): string {
  return `g${color.slice(1)}`;
}

/** The innermost drawn <g> under an event, and its node. */
function nodeAt(e: Event): Node | undefined {
  const g = e.target instanceof Element ? e.target.closest('g') : null;
  return g ? drawn.get(g) : undefined;
}

function zoomTo(node: Node): void {
  current = node;
  tip.hidden = true;
  draw();
}

/** The node of the full tree at `path` (relative to the current node). */
function findOriginal(path: string[]): Node | undefined {
  let node: Node | undefined = current;
  for (const name of path) node = node?.children?.find((c) => c.data.n === name);
  return node;
}

/** Names from the root of `node`'s tree down to `node`. */
function ancestorNames(node: HierarchyNode<ReportNode>): string[] {
  const names: string[] = [];
  for (let n: HierarchyNode<ReportNode> | null = node; n && n.depth > 0; n = n.parent) names.unshift(n.data.n);
  return names;
}

function text(
  content: string,
  x: number,
  y: number,
  maxWidth: number,
  className?: string,
  anchor?: 'end',
): SVGTextElement {
  const t = document.createElementNS(SVG_NS, 'text');
  t.setAttribute('x', String(x));
  t.setAttribute('y', String(y));
  if (className) t.setAttribute('class', className);
  if (anchor) t.setAttribute('text-anchor', anchor);
  // About 6.6px per character at 11.5px: cut instead of overflowing the box.
  const max = Math.max(0, Math.floor(maxWidth / 6.6));
  t.textContent = content.length > max ? `${content.slice(0, Math.max(0, max - 1))}…` : content;
  return t;
}

function showTip(e: MouseEvent, node: Node): void {
  const full = [...ancestorNames(current), ...ancestorNames(node)].join('/') || data.rootName;
  const isFolder = node.data.c !== undefined;
  tip.replaceChildren();
  const p = document.createElement('div');
  p.className = 'path';
  p.textContent = isFolder ? `${full}/` : full;
  tip.append(p);
  tip.append(row('Tokens', `${formatTokens(node.data.t)} (${pct(node.data.t / Math.max(data.totalTokens, 1))} of the repo)`));
  const window200 = data.windows.find((w) => w.label === '200K') ?? data.windows[0];
  if (window200) tip.append(row(`${window200.label} window`, pct(node.data.t / window200.tokens)));
  tip.append(row('Size', formatBytes(node.data.b)));
  if (isFolder) tip.append(row('Files', String(node.leaves().length)));
  tip.append(row('', isFolder ? 'Click to zoom in' : 'Click to open its folder'));
  tip.hidden = false;
  const pad = 14;
  const x = Math.min(e.clientX + pad, window.innerWidth - tip.offsetWidth - 4);
  const y = e.clientY + pad + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - pad : e.clientY + pad;
  tip.style.left = `${Math.max(4, x)}px`;
  tip.style.top = `${Math.max(4, y)}px`;
}

function row(label: string, value: string): HTMLElement {
  const div = document.createElement('div');
  div.className = 'row';
  if (label) {
    div.append(`${label}: `);
    div.append(el('b', value));
  } else {
    div.textContent = value;
  }
  return div;
}

function renderHeader(): void {
  must('tool-name').textContent = data.tool;
  must('meta').textContent = `v${data.version} · ${data.generatedAt.slice(0, 10)} · runs 100% locally`;
  must('root-name').textContent = `${data.rootName}/`;
  must('total').textContent = formatTokens(data.totalTokens);

  const sub = must('sub');
  sub.replaceChildren(
    'estimated · ',
    el('b', data.fileCount.toLocaleString('en-US')),
    data.fileCount === 1 ? ' file · ' : ' files · ',
    el('b', formatBytes(data.totalBytes)),
    ' of text',
  );

  const windows = must('windows');
  windows.replaceChildren();
  for (const w of data.windows) {
    const share = data.totalTokens / w.tokens;
    const card = el('div', '', share > 1 ? 'win over' : 'win');
    card.append(el('div', `${w.label} context window`, 'label'));
    const value = el('div', share > 1 ? `×${share >= 10 ? Math.round(share) : share.toFixed(1)}` : pct(share), 'value');
    if (share > 1) value.append(el('small', 'does not fit'));
    card.append(value);
    const bar = el('div', '', 'bar');
    const fill = el('span', '');
    fill.style.width = `${Math.min(100, Math.max(share * 100, share > 0 ? 2 : 0))}%`;
    bar.append(fill);
    card.append(bar);
    windows.append(card);
  }
}

function renderTopFiles(): void {
  const list = must('top-files');
  list.replaceChildren();
  const leaves = root
    .leaves()
    .filter((l) => l.data.c === undefined)
    .sort((a, b) => b.data.t - a.data.t)
    .slice(0, TOP_FILES);
  for (const leaf of leaves) {
    const li = document.createElement('li');
    const dot = el('span', '', 'dot');
    dot.style.background = colorOf(leaf.data.n);
    const dir = ancestorNames(leaf).slice(0, -1).join('/');
    li.append(
      dot,
      el('span', leaf.data.n, 'name'),
      el('span', formatTokens(leaf.data.t), 'tok'),
      el('span', dir === '' ? './' : `${dir}/`, 'dir'),
      el('span', pct(leaf.data.t / Math.max(data.totalTokens, 1)), 'pct'),
    );
    li.title = dir === '' ? leaf.data.n : `${dir}/${leaf.data.n}`;
    list.append(li);
  }
}

function renderTypes(): void {
  const list = must('types');
  list.replaceChildren();
  const total = Math.max(data.totalTokens, 1);
  const shown = extensionWeights.slice(0, PALETTE.length);
  const rest = extensionWeights.slice(PALETTE.length).reduce((s, [, t]) => s + t, 0);
  const rows: [string, number, string][] = shown.map(([ext, t]) => [ext, t, colors.get(ext) ?? OTHER_COLOR]);
  if (rest > 0) rows.push(['other', rest, OTHER_COLOR]);
  const max = Math.max(...rows.map(([, t]) => t), 1);
  for (const [ext, tokens, color] of rows) {
    const li = document.createElement('li');
    const track = el('span', '', 'track');
    const fill = el('span', '');
    fill.style.width = `${Math.max(2, (tokens / max) * 100)}%`;
    fill.style.background = color;
    track.append(fill);
    li.append(el('span', ext, 'ext'), track, el('span', pct(tokens / total), 'pct'));
    list.append(li);
  }
}

function renderCrumbs(): void {
  const nav = must('crumbs');
  nav.replaceChildren();
  const chain: Node[] = [];
  for (let n: Node | null = current; n; n = n.parent) chain.unshift(n);
  chain.forEach((node, i) => {
    if (i > 0) nav.append(el('span', '/', 'sep'));
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = i === 0 ? data.rootName : node.data.n;
    if (node === current) b.setAttribute('aria-current', 'page');
    else b.addEventListener('click', () => zoomTo(node));
    nav.append(b);
  });
  nav.append(el('span', current.parent ? 'Esc to go up' : 'Click any box to zoom in', 'hint'));
}

function renderNote(): void {
  const skippedTotal = Object.values(data.skipped).reduce((s, n) => s + (n ?? 0), 0);
  const notes = [`Token counts are estimates from the ${data.tokenizer} tokenizer; other models count differently.`];
  if (skippedTotal > 0) {
    const parts = Object.entries(data.skipped).map(([reason, n]) => `${n} ${reason.replace('-', ' ')}`);
    notes.push(`Skipped ${skippedTotal} ${skippedTotal === 1 ? 'file' : 'files'} (${parts.join(', ')}).`);
  }
  notes.push('Generated offline by repo-tokenmap.');
  must('note').textContent = notes.join(' ');
}

/** Tokens per extension, heaviest first. */
function weighExtensions(tree: HierarchyNode<ReportNode>): [string, number][] {
  const weight = new Map<string, number>();
  for (const leaf of tree.leaves()) {
    if (leaf.data.c !== undefined) continue;
    const ext = extensionOf(leaf.data.n);
    weight.set(ext, (weight.get(ext) ?? 0) + leaf.data.t);
  }
  return [...weight].sort((a, b) => b[1] - a[1]);
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : name;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, content: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function must(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing #${id}`);
  return node;
}

// Start only after every module-level constant above is initialised.
map.addEventListener('mousemove', (e) => {
  const node = nodeAt(e);
  if (node) showTip(e, node);
  else tip.hidden = true;
});
map.addEventListener('mouseleave', () => (tip.hidden = true));
map.addEventListener('click', (e) => {
  const node = nodeAt(e);
  if (!node) return;
  // Clicking a file zooms into the folder that holds it.
  const folder = node.data.c !== undefined ? node : node.parent;
  if (!folder || folder.depth === 0) return;
  const target = findOriginal(ancestorNames(folder));
  if (target) zoomTo(target);
});
renderHeader();
renderTopFiles();
renderTypes();
renderNote();
draw();
new ResizeObserver(() => draw()).observe(map);
window.addEventListener('keydown', (e) => {
  if ((e.key === 'Escape' || e.key === 'Backspace') && current.parent) zoomTo(current.parent);
});
