import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { embedJson, renderHtml } from '../../src/report/html.js';
import type { ReportData } from '../../src/report/data.js';

const data: ReportData = {
  tool: 'repo-tokenmap',
  version: '1.0.0',
  tokenizer: 'o200k_base',
  rootName: 'my <repo>',
  totalTokens: 3,
  totalBytes: 9,
  fileCount: 1,
  skipped: {},
  windows: [{ label: '200K', tokens: 200_000 }],
  generatedAt: '2026-12-17T00:00:00.000Z',
  largeFileTokens: 20_000,
  excluded: [],
  tree: { n: 'my <repo>', t: 3, b: 9, c: [{ n: '</script><img src=x onerror=alert(1)>.ts', t: 3, b: 9 }] },
};

/** Every URL in the text except the SVG/XHTML namespaces, which are identifiers, not requests. */
function externalUrls(text: string): string[] {
  return (text.match(/https?:\/\/[^\s"'`)]+/g) ?? []).filter((u) => !u.startsWith('http://www.w3.org/'));
}

describe('embedJson', () => {
  it('cannot close a script tag and still parses back', () => {
    const out = embedJson({ name: '</script><b>&' });
    expect(out).not.toMatch(/[<>&]/);
    expect(JSON.parse(out)).toEqual({ name: '</script><b>&' });
  });
});

describe('renderHtml', () => {
  const html = renderHtml(data, 'console.log("</script>")');

  it('is one self-contained document', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).not.toMatch(/<link[^>]+href=/);
    expect(externalUrls(html)).toEqual([]);
  });

  it('blocks network requests with a Content-Security-Policy', () => {
    expect(html).toContain("default-src 'none'");
  });

  it('escapes untrusted names in markup, data and script', () => {
    expect(html).toContain('<title>my &#60;repo&#62; · repo-tokenmap</title>');
    expect(html.match(/<\/script>/g)).toHaveLength(2); // only the two real closing tags
    expect(html).not.toContain('<img');
  });
});

describe('report client bundle', () => {
  it('contains no network calls and no external URLs', async () => {
    const result = await build({
      entryPoints: ['src/report/client/main.ts'],
      bundle: true,
      format: 'iife',
      platform: 'browser',
      minify: true,
      write: false,
    });
    const code = result.outputFiles[0]?.text ?? '';
    expect(code.length).toBeGreaterThan(1000);
    expect(code).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/);
    expect(externalUrls(code)).toEqual([]);
  });
});
