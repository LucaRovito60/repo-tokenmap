import { describe, expect, it } from 'vitest';
import { parseCommand } from '../../src/cli/args.js';

describe('parseCommand', () => {
  it('defaults to the current directory', () => {
    expect(parseCommand([])).toEqual({ kind: 'run', path: '.', out: undefined, open: undefined, json: undefined, exclude: [] });
  });

  it('takes one path', () => {
    expect(parseCommand(['../repo'])).toMatchObject({ kind: 'run', path: '../repo' });
  });

  it('handles --help and --version, long and short', () => {
    expect(parseCommand(['--help'])).toEqual({ kind: 'help' });
    expect(parseCommand(['-h'])).toEqual({ kind: 'help' });
    expect(parseCommand(['--version'])).toEqual({ kind: 'version' });
    expect(parseCommand(['-v'])).toEqual({ kind: 'version' });
    expect(parseCommand(['--install-skill'])).toEqual({ kind: 'install-skill' });
  });

  it('reads --out and --open / --no-open', () => {
    expect(parseCommand(['.', '--out', 'r.html', '--no-open'])).toEqual({ kind: 'run', path: '.', out: 'r.html', open: false, json: undefined, exclude: [] });
    expect(parseCommand(['-o', 'r.html', '--open'])).toMatchObject({ out: 'r.html', open: true });
  });

  it('reads --json with a file or - for standard output', () => {
    expect(parseCommand(['--json', 'r.json'])).toMatchObject({ kind: 'run', json: 'r.json' });
    expect(parseCommand(['.', '--json', '-'])).toMatchObject({ kind: 'run', path: '.', json: '-' });
    expect(parseCommand(['--json', '']).kind).toBe('usage-error');
  });

  it('collects --exclude patterns, repeatable, long and short', () => {
    expect(parseCommand(['--exclude', 'tests/', '-x', '*.md'])).toMatchObject({ kind: 'run', exclude: ['tests/', '*.md'] });
    expect(parseCommand(['--exclude', ' '])).toMatchObject({ kind: 'usage-error' });
  });

  it('rejects an empty --out', () => {
    expect(parseCommand(['--out', ''])).toEqual({ kind: 'usage-error', message: '--out needs a file path' });
    expect(parseCommand(['--out']).kind).toBe('usage-error');
  });

  it('reports unknown options and extra paths as usage errors', () => {
    expect(parseCommand(['--nope']).kind).toBe('usage-error');
    expect(parseCommand(['a', 'b'])).toEqual({ kind: 'usage-error', message: 'expected at most one path, got 2' });
  });
});
