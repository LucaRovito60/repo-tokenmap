import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { TOOL_NAME, VERSION } from '../constants.js';
import { analyze } from '../report/analyze.js';
import { parseCommand } from './args.js';
import { renderSummary, shouldUseColor } from './summary.js';

const HELP = `Usage: ${TOOL_NAME} [path] [options]

See where a repository's tokens go. Scans path (default: the current
directory), respecting .gitignore, and prints an estimated token summary.
Nothing leaves your machine.

Options:
  -h, --help     Show this help
  -v, --version  Show the version
`;

// Exit codes: 0 success, 1 runtime error, 2 bad usage.
async function main(): Promise<number> {
  const command = parseCommand(process.argv.slice(2));
  switch (command.kind) {
    case 'help':
      process.stdout.write(HELP);
      return 0;
    case 'version':
      process.stdout.write(`${VERSION}\n`);
      return 0;
    case 'usage-error':
      process.stderr.write(`${TOOL_NAME}: ${command.message}\nRun "${TOOL_NAME} --help" for usage.\n`);
      return 2;
    case 'run':
      break;
  }

  const root = resolve(command.path);
  try {
    if (!(await stat(root)).isDirectory()) throw new Error();
  } catch {
    process.stderr.write(`${TOOL_NAME}: ${root} is not a readable directory\n`);
    return 2;
  }

  const analysis = await analyze(root);
  const color = shouldUseColor(process.env, process.stdout.isTTY === true);
  process.stdout.write(renderSummary(analysis, { color, version: VERSION }));
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`${TOOL_NAME}: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
