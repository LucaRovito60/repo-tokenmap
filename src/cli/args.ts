import { parseArgs } from 'node:util';

export interface RunOptions {
  readonly path: string;
  /** Where to write the HTML report; undefined = OS temp folder. */
  readonly out: string | undefined;
  /** true/false = forced by a flag; undefined = decide from the terminal. */
  readonly open: boolean | undefined;
  /** Where to write the JSON report; `-` = stdout; undefined = no JSON. */
  readonly json: string | undefined;
  /** Extra patterns to leave out, in .gitignore syntax. */
  readonly exclude: readonly string[];
}

export type Command =
  | { readonly kind: 'help' }
  | { readonly kind: 'version' }
  | { readonly kind: 'install-skill' }
  | ({ readonly kind: 'run' } & RunOptions)
  | { readonly kind: 'usage-error'; readonly message: string };

/** Parses argv (without `node` and the script). Never throws. */
export function parseCommand(argv: readonly string[]): Command {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      allowNegative: true,
      strict: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
        out: { type: 'string', short: 'o' },
        open: { type: 'boolean' },
        json: { type: 'string' },
        exclude: { type: 'string', short: 'x', multiple: true },
        'install-skill': { type: 'boolean' },
      },
    });
  } catch (error) {
    return { kind: 'usage-error', message: error instanceof Error ? error.message : String(error) };
  }
  const { values, positionals } = parsed;
  if (values.help) return { kind: 'help' };
  if (values.version) return { kind: 'version' };
  if (values['install-skill']) return { kind: 'install-skill' };
  if (positionals.length > 1) {
    return { kind: 'usage-error', message: `expected at most one path, got ${positionals.length}` };
  }
  if (values.out !== undefined && values.out.trim() === '') {
    return { kind: 'usage-error', message: '--out needs a file path' };
  }
  if (values.json !== undefined && values.json.trim() === '') {
    return { kind: 'usage-error', message: '--json needs a file path, or - for standard output' };
  }
  const exclude = values.exclude ?? [];
  if (exclude.some((pattern) => pattern.trim() === '')) {
    return { kind: 'usage-error', message: '--exclude needs a pattern, such as "tests/" or "*.md"' };
  }
  return { kind: 'run', path: positionals[0] ?? '.', out: values.out, open: values.open, json: values.json, exclude };
}
