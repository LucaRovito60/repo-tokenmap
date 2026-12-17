import { describe, expect, it } from 'vitest';
import { openCommand, shouldAutoOpen } from '../../src/cli/open.js';

describe('openCommand', () => {
  it('uses the built-in opener of each OS', () => {
    expect(openCommand('/r.html', 'darwin')).toEqual({ command: 'open', args: ['/r.html'] });
    expect(openCommand('C:\\r.html', 'win32')).toEqual({ command: 'cmd', args: ['/c', 'start', '""', 'C:\\r.html'] });
    expect(openCommand('/r.html', 'linux')).toEqual({ command: 'xdg-open', args: ['/r.html'] });
  });
});

describe('shouldAutoOpen', () => {
  it('opens only for a person at a terminal', () => {
    expect(shouldAutoOpen({}, true)).toBe(true);
    expect(shouldAutoOpen({}, false)).toBe(false);
    expect(shouldAutoOpen({ CI: 'true' }, true)).toBe(false);
    expect(shouldAutoOpen({ CI: 'false' }, true)).toBe(true);
  });
});
