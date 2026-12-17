import { spawn } from 'node:child_process';

export interface OpenCommand {
  readonly command: string;
  readonly args: readonly string[];
}

/**
 * The OS command that opens a file in the default browser. Built-in tools
 * only (no `open` npm package): `open` on macOS, `start` on Windows,
 * `xdg-open` elsewhere.
 */
export function openCommand(file: string, platform: NodeJS.Platform): OpenCommand {
  if (platform === 'darwin') return { command: 'open', args: [file] };
  // `start` is a cmd built-in; the empty string is the window title.
  if (platform === 'win32') return { command: 'cmd', args: ['/c', 'start', '""', file] };
  return { command: 'xdg-open', args: [file] };
}

/**
 * Whether to open the browser by default: only for a person at a
 * terminal, never in CI or when output is piped.
 */
export function shouldAutoOpen(env: NodeJS.ProcessEnv, isTTY: boolean): boolean {
  return isTTY && (env.CI === undefined || env.CI === '' || env.CI === 'false');
}

/** Opens `file` without waiting. Resolves false if it could not start. */
export function openInBrowser(file: string): Promise<boolean> {
  const { command, args } = openCommand(file, process.platform);
  return new Promise((resolve) => {
    try {
      const child = spawn(command, [...args], { stdio: 'ignore', detached: true, windowsVerbatimArguments: process.platform === 'win32' });
      child.once('error', () => resolve(false));
      child.once('spawn', () => {
        child.unref();
        resolve(true);
      });
    } catch {
      resolve(false);
    }
  });
}
