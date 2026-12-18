import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { installSkill, skillTarget } from '../../src/cli/skill.js';

describe('skillTarget', () => {
  it('points at the personal skills folder of Claude Code', () => {
    expect(skillTarget({}, join('/home', 'me'), 'repo-tokenmap')).toBe(join('/home', 'me', '.claude', 'skills', 'repo-tokenmap', 'SKILL.md'));
  });

  it('follows CLAUDE_CONFIG_DIR when it is set', () => {
    expect(skillTarget({ CLAUDE_CONFIG_DIR: join('/cfg') }, '/home/me', 'x')).toBe(join('/cfg', 'skills', 'x', 'SKILL.md'));
    expect(skillTarget({ CLAUDE_CONFIG_DIR: '' }, join('/home', 'me'), 'x')).toBe(join('/home', 'me', '.claude', 'skills', 'x', 'SKILL.md'));
  });
});

describe('installSkill', () => {
  it('creates the folders and replaces an older copy', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'repo-tokenmap-skill-'));
    try {
      const target = join(dir, 'skills', 'repo-tokenmap', 'SKILL.md');
      await installSkill(target, 'old');
      await installSkill(target, 'new');
      expect(await readFile(target, 'utf8')).toBe('new');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
