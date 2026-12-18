import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../tsup.config.js';
import { basicRepo, materialize } from '../fixtures/repos.js';

// Builds the real CLI bundle into a temp folder and runs it as a user would.
let work: string;
let cli: string;
let repo: string;

beforeAll(async () => {
  // Inside node_modules so the bundle finds its runtime dependencies,
  // exactly as an installed package would.
  await mkdir(join('node_modules', '.cache'), { recursive: true });
  work = await mkdtemp(join('node_modules', '.cache', 'repo-tokenmap-e2e-'));
  work = resolve(work);
  const options = Array.isArray(config) ? config[0] : config;
  if (typeof options === 'function') throw new Error('unexpected tsup config shape');
  await build({ ...options, outDir: join(work, 'dist'), silent: true, sourcemap: false });
  cli = join(work, 'dist', 'cli.js');
  repo = await materialize(basicRepo);
}, 60_000);

afterAll(async () => {
  await rm(work, { recursive: true, force: true });
  await rm(repo, { recursive: true, force: true });
});

function run(args: string[], env: NodeJS.ProcessEnv = {}) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1', CI: 'true', ...env },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe('repo-tokenmap CLI', () => {
  it('prints the summary and writes the report', async () => {
    const out = join(work, 'report.html');
    const { code, stdout, stderr } = run([repo, '--out', out]);
    expect(stderr).toBe('');
    expect(code).toBe(0);
    expect(stdout).toMatch(/~\d[\d.]*K? tokens \(estimated\) in 19 files/);
    expect(stdout).toContain('Share of a context window');
    expect(stdout).toContain('Top 10 files');
    expect(stdout).toContain('By folder');
    expect(stdout).toContain('Skipped 1 file: 1 binary.');
    expect(stdout).toContain(`Treemap: ${out}`);
    expect(stdout).not.toContain('\u001b['); // NO_COLOR is respected

    const html = await readFile(out, 'utf8');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('Treemap of estimated tokens');
    expect(html).not.toMatch(/<script[^>]+src=/);
  });

  it('prints only JSON with --json -', () => {
    const { code, stdout, stderr } = run([repo, '--json', '-']);
    expect(stderr).toBe('');
    expect(code).toBe(0);
    const report = JSON.parse(stdout) as { schemaVersion: number; estimated: boolean; totals: { files: number }; files: { path: string }[] };
    expect(report).toMatchObject({ schemaVersion: 1, estimated: true, totals: { files: 19 } });
    expect(report.files.map((f) => f.path)).toContain('src/index.ts');
  });

  it('leaves out files matching --exclude', () => {
    const { code, stdout } = run([repo, '--json', '-', '--exclude', 'src/', '-x', '*.md']);
    expect(code).toBe(0);
    const report = JSON.parse(stdout) as { excluded: string[]; files: { path: string }[] };
    expect(report.excluded).toEqual(['src/', '*.md']);
    expect(report.files.length).toBeGreaterThan(0);
    expect(report.files.filter((f) => f.path.startsWith('src/') || f.path.endsWith('.md'))).toEqual([]);
  });

  it.skipIf(process.platform === 'win32')('stops quietly when the reader closes the pipe', async () => {
    // Enough files for the JSON to overflow a pipe buffer, so the write really fails.
    const many: Record<string, string> = {};
    for (let i = 0; i < 2000; i++) many[`src/module-${i}/some-long-file-name-${i}.ts`] = `export const v${i} = ${i};\n`;
    const big = await materialize(many);
    try {
      const quote = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`;
      const command = `${quote(process.execPath)} ${quote(cli)} ${quote(big)} --json - | head -n 1`;
      const result = spawnSync('sh', ['-c', command], { encoding: 'utf8' });
      expect(result.stderr).toBe('');
      expect(result.stdout).toBe('{\n');
    } finally {
      await rm(big, { recursive: true, force: true });
    }
  });

  it('writes JSON next to the summary with --json <file>', async () => {
    const json = join(work, 'report.json');
    const { code, stdout } = run([repo, '--json', json, '--out', join(work, 'r2.html')]);
    expect(code).toBe(0);
    expect(stdout).toContain('Top 10 files');
    expect(stdout).toContain(`JSON:    ${json}`);
    expect(JSON.parse(await readFile(json, 'utf8'))).toMatchObject({ totals: { files: 19 } });
  });

  it('prints the version and help', async () => {
    const pkg = JSON.parse(await readFile('package.json', 'utf8')) as { version: string };
    expect(run(['--version'])).toMatchObject({ code: 0, stdout: `${pkg.version}\n` });
    expect(run(['--help']).stdout).toContain('Usage: repo-tokenmap [path] [options]');
  });

  it('installs the Claude skill with --install-skill', async () => {
    const configDir = join(work, 'claude-config');
    const { code, stdout, stderr } = run(['--install-skill'], { CLAUDE_CONFIG_DIR: configDir });
    expect(stderr).toBe('');
    expect(code).toBe(0);
    const target = join(configDir, 'skills', 'repo-tokenmap', 'SKILL.md');
    expect(stdout).toContain(`Installed the Claude Code skill: ${target}`);
    const installed = await readFile(target, 'utf8');
    expect(installed).toBe(await readFile(join('skills', 'repo-tokenmap', 'SKILL.md'), 'utf8'));
    expect(installed).toMatch(/^---\r?\nname: repo-tokenmap\r?\n/);
  });

  it('exits with 2 on bad usage', () => {
    const unknown = run(['--nope']);
    expect(unknown.code).toBe(2);
    expect(unknown.stderr).toContain('--help');
    expect(run(['a', 'b']).code).toBe(2);
    expect(run([join(repo, 'does-not-exist')]).code).toBe(2);
  });

  it('exits with 1 when the report cannot be written', () => {
    const { code, stderr } = run([repo, '--out', join(repo, 'README.md', 'x.html')]);
    expect(code).toBe(1);
    expect(stderr).toContain('could not write the treemap');
  });
});
