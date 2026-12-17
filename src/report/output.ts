import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Default report location: the OS temp folder, not the scanned repo, so a
 * run never leaves an untracked file behind in the user's project.
 */
export function defaultReportPath(rootName: string, tempDir = tmpdir()): string {
  const safe = rootName.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'repo';
  return join(tempDir, 'repo-tokenmap', `${safe}.tokenmap.html`);
}

export async function writeReport(path: string, html: string): Promise<void> {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path, html, 'utf8');
}
