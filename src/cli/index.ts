import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import reportClient from 'virtual:report-client';
import { CONTEXT_WINDOWS, TOKENIZER_LABEL, TOOL_NAME, VERSION } from '../constants.js';
import { analyze } from '../report/analyze.js';
import { toReportData } from '../report/data.js';
import { renderHtml } from '../report/html.js';
import { defaultReportPath, writeReport } from '../report/output.js';
import { parseCommand } from './args.js';
import { openInBrowser, shouldAutoOpen } from './open.js';
import { renderSummary, shouldUseColor } from './summary.js';

const HELP = `Usage: ${TOOL_NAME} [path] [options]

See where a repository's tokens go. Scans path (default: the current
directory), respecting .gitignore, prints an estimated token summary and
opens an interactive treemap in your browser. Nothing leaves your machine.

Options:
  -o, --out <file>  Write the HTML treemap here
                    (default: <temp folder>/repo-tokenmap/<folder>.tokenmap.html)
      --no-open     Do not open the treemap in the browser
      --open        Open it even when output is piped or in CI
  -h, --help        Show this help
  -v, --version     Show the version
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

  const data = toReportData(analysis, {
    tool: TOOL_NAME,
    version: VERSION,
    tokenizer: TOKENIZER_LABEL,
    windows: CONTEXT_WINDOWS,
    generatedAt: new Date().toISOString(),
  });
  const reportPath = command.out === undefined ? defaultReportPath(analysis.tree.name) : resolve(command.out);
  try {
    await writeReport(reportPath, renderHtml(data, reportClient));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${TOOL_NAME}: could not write the treemap to ${reportPath}: ${reason}\n`);
    return 1;
  }
  process.stdout.write(`\n  Treemap: ${reportPath}\n`);

  const open = command.open ?? shouldAutoOpen(process.env, process.stdout.isTTY === true);
  if (open && !(await openInBrowser(reportPath))) {
    process.stdout.write('  Could not open a browser: open the file above by hand.\n');
  }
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
