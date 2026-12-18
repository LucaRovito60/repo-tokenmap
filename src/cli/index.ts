import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import reportClient from 'virtual:report-client';
import skillText from '../../skills/repo-tokenmap/SKILL.md';
import { CONTEXT_WINDOWS, LARGE_FILE_TOKENS, TOKENIZER_LABEL, TOOL_NAME, VERSION } from '../constants.js';
import { analyze } from '../report/analyze.js';
import { toReportData } from '../report/data.js';
import { toJsonReport } from '../report/json.js';
import { renderHtml } from '../report/html.js';
import { defaultReportPath, writeReport } from '../report/output.js';
import { parseCommand } from './args.js';
import { openInBrowser, shouldAutoOpen } from './open.js';
import { installSkill, skillTarget } from './skill.js';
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
      --json <file> Also write the data as JSON. With --json -, print only
                    the JSON to standard output (no summary, no browser,
                    no HTML unless --out is given)
  -x, --exclude <pattern>
                    Leave out matching files, in .gitignore syntax, on top
                    of .gitignore. Repeatable: -x "tests/" -x "*.md"
      --install-skill
                    Install the Claude Code skill in ~/.claude/skills, so
                    you can ask Claude "how heavy is this repo?", then exit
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
    case 'install-skill': {
      const target = skillTarget(process.env, homedir(), TOOL_NAME);
      try {
        await installSkill(target, skillText);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        process.stderr.write(`${TOOL_NAME}: could not install the skill to ${target}: ${reason}\n`);
        return 1;
      }
      process.stdout.write(
        `Installed the Claude Code skill: ${target}\n\nOpen Claude Code in a project (restart it if it is already open) and ask:\n  "How heavy is this repo for an AI agent? What should you avoid reading?"\n`,
      );
      return 0;
    }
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

  const analysis = await analyze(root, { exclude: command.exclude });
  const meta = {
    tool: TOOL_NAME,
    version: VERSION,
    tokenizer: TOKENIZER_LABEL,
    windows: CONTEXT_WINDOWS,
    generatedAt: new Date().toISOString(),
  };
  const jsonToStdout = command.json === '-';

  if (command.json !== undefined) {
    const json = `${JSON.stringify(toJsonReport(analysis, meta), null, 2)}\n`;
    if (jsonToStdout) {
      process.stdout.write(json);
    } else if (!(await tryWrite(resolve(command.json), json, 'JSON report'))) {
      return 1;
    }
  }

  if (!jsonToStdout) {
    const color = shouldUseColor(process.env, process.stdout.isTTY === true);
    process.stdout.write(renderSummary(analysis, { color, version: VERSION }));
  }
  // With --json -, stdout is reserved for JSON: HTML only if asked with --out.
  if (jsonToStdout && command.out === undefined) return 0;

  const reportPath = command.out === undefined ? defaultReportPath(analysis.tree.name) : resolve(command.out);
  if (!(await tryWrite(reportPath, renderHtml(toReportData(analysis, { ...meta, largeFileTokens: LARGE_FILE_TOKENS }), reportClient), 'treemap'))) {
    return 1;
  }
  if (jsonToStdout) return 0;
  process.stdout.write(`\n  Treemap: ${reportPath}\n`);
  if (command.json !== undefined) process.stdout.write(`  JSON:    ${resolve(command.json)}\n`);

  const open = command.open ?? shouldAutoOpen(process.env, process.stdout.isTTY === true);
  if (open && !(await openInBrowser(reportPath))) {
    process.stdout.write('  Could not open a browser: open the file above by hand.\n');
  }
  return 0;
}

async function tryWrite(path: string, content: string, what: string): Promise<boolean> {
  try {
    await writeReport(path, content);
    return true;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${TOOL_NAME}: could not write the ${what} to ${path}: ${reason}\n`);
    return false;
  }
}

// `repo-tokenmap | head` closes the pipe early: stop quietly, as cat does.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0);
  throw error;
});

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`${TOOL_NAME}: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
