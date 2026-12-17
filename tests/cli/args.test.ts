import { describe, expect, it } from 'vitest';
import { parseCommand } from '../../src/cli/args.js';

describe('parseCommand', () => {
  it('defaults to the current directory', () => {
    expect(parseCommand([])).toEqual({ kind: 'run', path: '.' });
  });

  it('takes one path', () => {
    expect(parseCommand(['../repo'])).toEqual({ kind: 'run', path: '../repo' });
  });

  it('handles --help and --version, long and short', () => {
    expect(parseCommand(['--help'])).toEqual({ kind: 'help' });
    expect(parseCommand(['-h'])).toEqual({ kind: 'help' });
    expect(parseCommand(['--version'])).toEqual({ kind: 'version' });
    expect(parseCommand(['-v'])).toEqual({ kind: 'version' });
  });

  it('reports unknown options and extra paths as usage errors', () => {
    expect(parseCommand(['--nope']).kind).toBe('usage-error');
    expect(parseCommand(['a', 'b'])).toEqual({ kind: 'usage-error', message: 'expected at most one path, got 2' });
  });
});
