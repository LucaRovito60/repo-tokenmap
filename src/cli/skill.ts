import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/**
 * Where Claude Code looks for a personal skill: `~/.claude/skills/<name>/SKILL.md`,
 * or under `CLAUDE_CONFIG_DIR` when that is set. Pure: env and home come in.
 */
export function skillTarget(env: NodeJS.ProcessEnv, home: string, name: string): string {
  const configDir = env.CLAUDE_CONFIG_DIR !== undefined && env.CLAUDE_CONFIG_DIR !== '' ? env.CLAUDE_CONFIG_DIR : join(home, '.claude');
  return join(configDir, 'skills', name, 'SKILL.md');
}

/** Writes the skill file, creating its folders. An older copy is replaced. */
export async function installSkill(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, 'utf8');
}
