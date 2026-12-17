import { readFile, rm, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultReportPath, writeReport } from '../../src/report/output.js';

describe('defaultReportPath', () => {
  it('lives in the temp folder, never in the scanned repo', () => {
    expect(defaultReportPath('my-app', '/tmp')).toBe(join('/tmp', 'repo-tokenmap', 'my-app.tokenmap.html'));
  });

  it('turns unusual folder names into safe file names', () => {
    expect(defaultReportPath('My App (v2)', '/tmp')).toBe(join('/tmp', 'repo-tokenmap', 'My-App-v2.tokenmap.html'));
    expect(defaultReportPath('///', '/tmp')).toBe(join('/tmp', 'repo-tokenmap', 'repo.tokenmap.html'));
  });
});

describe('writeReport', () => {
  it('creates missing folders and writes the file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'repo-tokenmap-out-'));
    const path = join(dir, 'a', 'b', 'r.html');
    await writeReport(path, '<!DOCTYPE html>');
    expect(await readFile(path, 'utf8')).toBe('<!DOCTYPE html>');
    await rm(dir, { recursive: true, force: true });
  });
});
