// Maintainer tool: records the frames of docs/demo.gif by driving headless
// Chrome over the DevTools protocol. Not part of the published package.
//
//   npm run build
//   node scripts/record-demo.mjs dist/cli.js <path to a clone of vitejs/vite> <out dir>
//   cd <out dir> && ffmpeg -f concat -safe 0 -i frames.txt -vf "scale=1100:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" -loop 0 demo.gif
//
// Needs Node 22+, Chrome (set CHROME_PATH if it is not the macOS default)
// and ffmpeg. The click on a file really copies its path to the clipboard.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [cli, repo, outDir] = process.argv.slice(2).map((p) => resolve(p));
const W = 1200, H = 760;
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// 1. Real CLI output, with colours, as a terminal-looking page.
const run = spawnSync(process.execPath, [cli, repo, '--no-open', '-o', join(outDir, 'report.html')], {
  encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '1' }, cwd: resolve(repo, '..'),
});
const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const ansi = (t) => esc(t)
  .replace(/\u001b\[1m/g, '<b>').replace(/\u001b\[2m/g, '<span class="d">').replace(/\u001b\[22m/g, '</b></span>')
  .replace(/\u001b\[31m/g, '<span class="r">').replace(/\u001b\[33m/g, '<span class="y">').replace(/\u001b\[36m/g, '<span class="c">')
  .replace(/\u001b\[39m/g, '</span>');
// 22 closes either bold or dim: close whichever is open.
const fix = (html) => {
  let out = '', stack = [];
  for (const part of html.split(/(<b>|<span class="[drcy]">|<\/b><\/span>|<\/span>)/)) {
    if (part === '<b>') { stack.push('b'); out += part; }
    else if (part.startsWith('<span')) { stack.push('span'); out += part; }
    else if (part === '</b></span>' || part === '</span>') { const t = stack.pop(); if (t) out += `</${t}>`; }
    else out += part;
  }
  return out;
};
const lines = run.stdout.replace(new RegExp(outDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '/tmp/repo-tokenmap')
  .replace(new RegExp(resolve(repo, '..').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '~/code')
  .replace('/tmp/repo-tokenmap/report.html', '/tmp/repo-tokenmap/vite.tokenmap.html');
const term = (body) => `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#07090e}
.win{position:absolute;inset:16px 40px;background:#0d1117;border:1px solid #232a36;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:hidden}
.bar{height:38px;background:#161b22;display:flex;align-items:center;gap:8px;padding:0 16px;color:#7d8590;font:13px -apple-system,sans-serif}
.bar i{width:12px;height:12px;border-radius:50%;background:#ff5f57}.bar i:nth-child(2){background:#febc2e}.bar i:nth-child(3){background:#28c840}
.bar span{margin-left:12px}
pre{margin:0;padding:12px 22px;color:#e6edf3;font:12.5px/1.33 "SF Mono",Menlo,monospace;white-space:pre}
b{color:#fff}.d{color:#7d8590}.r{color:#ff7b72}.y{color:#e3b341}.c{color:#79c0ff}.p{color:#7ee787}
</style><div class="win"><div class="bar"><i></i><i></i><i></i><span>vite — zsh</span></div><pre>${body}</pre></div>`;
const prompt = '<span class="p">~/code/vite</span> <span class="d">❯</span> ';
writeFileSync(join(outDir, 'term1.html'), term(`${prompt}npx repo-tokenmap .<span class="d">▋</span>`));
writeFileSync(join(outDir, 'term2.html'), term(`${prompt}npx repo-tokenmap .\n${fix(ansi(lines))}`));

// 2. Chrome.
const chromePath = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chrome = spawn(chromePath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(outDir, 'profile')}`, '--hide-scrollbars',
  '--force-prefers-reduced-motion', `--window-size=${W},${H}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
const browserWs = await new Promise((ok) => {
  let buf = '';
  chrome.stderr.on('data', (d) => { buf += d; const m = buf.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
});
const port = new URL(browserWs).port;
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0; const waiting = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
const send = (method, params = {}) => new Promise((ok, bad) => {
  const n = ++id; waiting.set(n, (m) => (m.error ? bad(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
const frames = [];
const shot = async (name, seconds) => {
  await sleep(250);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
  frames.push([name, seconds]);
};
const go = async (file) => { await send('Page.navigate', { url: `file://${join(outDir, file)}` }); await sleep(900); };
const cursor = (x, y) => js(`(() => { let c = document.getElementById('demo-cursor'); if (!c) { c = document.createElement('div'); c.id = 'demo-cursor';
  c.style.cssText = 'position:fixed;z-index:99;width:0;height:0;pointer-events:none';
  const s = document.createElementNS('http://www.w3.org/2000/svg','svg'); s.setAttribute('width','22'); s.setAttribute('height','22'); s.style.cssText='width:22px;height:22px;animation:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))'; s.setAttribute('viewBox','0 0 24 24');
  const p = document.createElementNS('http://www.w3.org/2000/svg','path'); p.setAttribute('d','M4 2l15 9-7 1.5L8.5 20z'); p.setAttribute('fill','#fff'); p.setAttribute('stroke','#000'); p.setAttribute('stroke-width','1.5'); s.append(p); c.append(s); document.body.append(c); }
  c.style.left='${x}px'; c.style.top='${y}px'; })()`);
const move = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await cursor(x, y); };
const click = async (x, y) => {
  await move(x, y);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};
const center = (selectorJs) => js(`(() => { const r = (${selectorJs}).getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
const fileCell = (name) => `[...document.querySelectorAll('svg g.file')].find((g) => g.textContent.startsWith(${JSON.stringify(name)}))`;

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});

await go('term1.html'); await shot('01-term', 1.0);
await go('term2.html'); await shot('02-term', 3.6);
await go('report.html'); await shot('03-report', 2.4);

let [x, y] = await center(fileCell('vite-environments.svg'));
await move(x - 40, y + 30); await shot('04-hover', 2.2);

[x, y] = await center(`document.querySelectorAll('.pill')[1].querySelector('.act')`);
await click(x, y); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: y + 1 }); await shot('05-hide-noise', 2.8);

[x, y] = await center(`document.querySelectorAll('.pill')[0].querySelector('.act')`);
await click(x, y); await shot('06-large', 2.4);
await click(x, y); // back to normal

[x, y] = await center(`document.getElementById('search')`);
await click(x, y);
await send('Input.insertText', { text: 'plugins' }); await cursor(x + 60, y + 8); await shot('07-search', 2.6);

[x, y] = await center(`document.querySelector('#results li')`);
await move(x, y); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
await sleep(400); await shot('08-zoom', 2.2);

[x, y] = await center(`document.querySelector('svg g.file')`);
await click(x, y); await sleep(200);
console.log('toast:', await js(`document.getElementById('toast').textContent`));
await shot('09-copied', 2.8);

writeFileSync(join(outDir, 'frames.txt'), frames.map(([n, s]) => `file '${n}.png'\nduration ${s}`).join('\n') + `\nfile '${frames.at(-1)[0]}.png'\n`);
ws.close(); chrome.kill();
console.log('frames:', frames.length);
