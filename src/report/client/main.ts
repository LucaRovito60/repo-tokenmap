// Browser code of the HTML report. Bundled with d3-hierarchy into one
// inline script at build time (see tsup.config.ts): no network, no CDN.
//
// File names come from the scanned repo: they are only ever written with
// textContent / setAttribute, never as HTML.
import { hierarchy, treemap, treemapSquarify, type HierarchyRectangularNode } from 'd3-hierarchy';
import { formatBytes, formatShare as pct, formatTokens } from '../../cli/format.js';
import type { ReportData, ReportNode } from '../data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HEADER = 16;
// Ten hues far enough apart to tell the heaviest extensions apart on a dark background.
const PALETTE = ['#4cc2ff', '#f2b84b', '#a78bfa', '#4ade80', '#f472b6', '#fb923c', '#2dd4bf', '#f87171', '#d9f99d', '#e2e8f0'];
const OTHER_COLOR = '#6e7681';

type Node = HierarchyRectangularNode<ReportNode>;

const data = JSON.parse(document.getElementById('report-data')?.textContent ?? '{}') as ReportData;
const root = hierarchy<ReportNode>(data.tree, (d) => d.c as ReportNode[] | undefined)
  .sum((d) => (d.c === undefined ? d.t : 0))
  .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

const colors = extensionColors(root);
const map = must('map');
const tip = must('tip');
let current = root as Node;


/** A folder smaller than this is drawn as one block instead of being opened. */
const MIN_OPEN_WIDTH = 56;
const MIN_OPEN_HEIGHT = 44;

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
    .tile(treemapSquarify)
    .size([width, height])
    .paddingOuter(2)
    // Room for a header only on folders big enough to be opened.
    .paddingTop((n) => (n.depth === 0 ? 2 : isOpenable(n) ? HEADER : 2))
    .paddingInner(1)
    .round(true)(sub);

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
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
    rect.setAttribute('rx', '2');
    if (isFolder) {
      rect.setAttribute('class', asBlock ? 'box block' : 'box');
    } else {
      rect.setAttribute('fill', colors.get(extensionOf(node.data.n)) ?? OTHER_COLOR);
    }
    g.append(rect);

    const label = isFolder && !asBlock ? `${node.data.n}/  ${formatTokens(node.data.t)}` : isFolder ? `${node.data.n}/` : node.data.n;
    if (w > 36 && h > 14) g.append(text(label, node.x0 + 4, node.y0 + 12, w - 8));
    if ((!isFolder || asBlock) && w > 44 && h > 30) {
      g.append(text(formatTokens(node.data.t), node.x0 + 4, node.y0 + 25, w - 8, 0.75));
    }
    drawn.set(g, node);
    svg.append(g);
  });

  map.replaceChildren(svg);
  renderCrumbs();
}

/** The innermost drawn <g> under an event, and its node. */
function nodeAt(e: Event): Node | undefined {
  const g = e.target instanceof Element ? e.target.closest('g') : null;
  return g ? drawn.get(g) : undefined;
}

map.addEventListener('mousemove', (e) => {
  const node = nodeAt(e);
  if (node) showTip(e, node, pathOf(node));
  else tip.hidden = true;
});
map.addEventListener('mouseleave', () => (tip.hidden = true));
map.addEventListener('click', (e) => {
  const node = nodeAt(e);
  if (!node) return;
  // Clicking a file zooms into the folder that holds it.
  const folder = node.data.c !== undefined ? node : node.parent;
  if (!folder || folder.depth === 0) return;
  const target = findOriginal(pathOf(folder));
  if (target) zoomTo(target);
});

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

/** Names from the current node down to `node` (a node of the laid-out copy). */
function pathOf(node: Node): string[] {
  return ancestorNames(node);
}

function text(content: string, x: number, y: number, maxWidth: number, opacity = 1): SVGTextElement {
  const t = document.createElementNS(SVG_NS, 'text');
  t.setAttribute('x', String(x));
  t.setAttribute('y', String(y));
  if (opacity !== 1) t.setAttribute('opacity', String(opacity));
  // About 6.2px per character at 11px: cut instead of overflowing the box.
  const max = Math.floor(maxWidth / 6.2);
  t.textContent = content.length > max ? `${content.slice(0, Math.max(0, max - 1))}…` : content;
  return t;
}

function showTip(e: MouseEvent, node: Node, relPath: string[]): void {
  const full = [...ancestorNames(current), ...relPath].join('/') || data.rootName;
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
  if (isFolder) tip.append(row('', 'Click to zoom in'));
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
    const b = document.createElement('b');
    b.textContent = value;
    div.append(b);
  } else {
    div.textContent = value;
  }
  return div;
}

function ancestorNames(node: Node): string[] {
  const names: string[] = [];
  for (let n: Node | null = node; n && n.depth > 0; n = n.parent) names.unshift(n.data.n);
  return names;
}

function renderHeader(): void {
  must('root-name').textContent = data.rootName;
  const tool = document.querySelector('.tool');
  if (tool) tool.textContent = `${data.tool} ${data.version}`;
  const stats = must('stats');
  stats.replaceChildren();
  const add = (strong: string, rest: string, over = false) => {
    const span = document.createElement('span');
    const b = document.createElement('b');
    b.textContent = strong;
    if (over) b.className = 'over';
    span.append(b, ` ${rest}`);
    stats.append(span);
  };
  add(formatTokens(data.totalTokens), 'tokens (estimated)');
  add(String(data.fileCount), data.fileCount === 1 ? 'file' : 'files');
  add(formatBytes(data.totalBytes), 'of text');
  for (const w of data.windows) {
    const share = data.totalTokens / w.tokens;
    add(pct(share), `of a ${w.label} window`, share > 1);
  }
}

function renderCrumbs(): void {
  const nav = must('crumbs');
  nav.replaceChildren();
  const chain: Node[] = [];
  for (let n: Node | null = current; n; n = n.parent) chain.unshift(n);
  chain.forEach((node, i) => {
    if (i > 0) {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '/';
      nav.append(sep);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = i === 0 ? data.rootName : node.data.n;
    if (node === current) b.setAttribute('aria-current', 'page');
    else b.addEventListener('click', () => zoomTo(node));
    nav.append(b);
  });
  if (current.parent) {
    const hint = document.createElement('span');
    hint.className = 'sep';
    hint.textContent = '  (Esc to go up)';
    nav.append(hint);
  }
}

function renderLegend(): void {
  const legend = must('legend');
  legend.replaceChildren();
  for (const [ext, color] of colors) {
    const span = document.createElement('span');
    const swatch = document.createElement('i');
    swatch.style.background = color;
    span.append(swatch, ext);
    legend.append(span);
  }
  const other = document.createElement('span');
  const swatch = document.createElement('i');
  swatch.style.background = OTHER_COLOR;
  other.append(swatch, 'other');
  legend.append(other);

  const skippedTotal = Object.values(data.skipped).reduce((s, n) => s + (n ?? 0), 0);
  const notes = [`Token counts are estimates from the ${data.tokenizer} tokenizer; other models count differently.`];
  if (skippedTotal > 0) {
    const parts = Object.entries(data.skipped).map(([reason, n]) => `${n} ${reason.replace('-', ' ')}`);
    notes.push(`Skipped ${skippedTotal} ${skippedTotal === 1 ? 'file' : 'files'} (${parts.join(', ')}).`);
  }
  notes.push(`Generated ${data.generatedAt.slice(0, 10)}, fully offline.`);
  must('note').textContent = notes.join(' ');
}

/** The heaviest extensions (by tokens) get a palette colour each. */
function extensionColors(tree: ReturnType<typeof hierarchy<ReportNode>>): Map<string, string> {
  const weight = new Map<string, number>();
  for (const leaf of tree.leaves()) {
    if (leaf.data.c !== undefined) continue;
    const ext = extensionOf(leaf.data.n);
    weight.set(ext, (weight.get(ext) ?? 0) + leaf.data.t);
  }
  const top = [...weight].sort((a, b) => b[1] - a[1]).slice(0, PALETTE.length);
  return new Map(top.map(([ext], i) => [ext, PALETTE[i] ?? OTHER_COLOR]));
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : name;
}





function must(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

// Start only after every module-level constant above is initialised.
renderHeader();
renderLegend();
draw();
new ResizeObserver(() => draw()).observe(map);
window.addEventListener('keydown', (e) => {
  if ((e.key === 'Escape' || e.key === 'Backspace') && current.parent) zoomTo(current.parent);
});
