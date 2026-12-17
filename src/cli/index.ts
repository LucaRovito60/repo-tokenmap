import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { TOOL_NAME } from '../constants.js';
import { scan, type SkipReason } from '../scanner/index.js';

// Temporary entry point (M1): lists what the scanner found. The real
// argument parsing and summary arrive in M3.
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`Usage: ${TOOL_NAME} [path]\n\nScans path (default: current directory), respecting .gitignore.`);
  process.exit(0);
}

if (args.length > 1) {
  console.error(`${TOOL_NAME}: expected at most one path, got ${args.length}`);
  process.exit(2);
}

const root = resolve(args[0] ?? '.');

try {
  if (!(await stat(root)).isDirectory()) throw new Error('not a directory');
} catch {
  console.error(`${TOOL_NAME}: cannot scan ${root}: not a readable directory`);
  process.exit(2);
}

let textFiles = 0;
let textBytes = 0;
const skipped: Record<SkipReason, number> = { binary: 0, 'too-large': 0, symlink: 0, unreadable: 0 };

for await (const file of scan(root)) {
  if (file.kind === 'text') {
    textFiles++;
    textBytes += file.bytes;
  } else {
    skipped[file.reason]++;
  }
}

const skippedParts = Object.entries(skipped)
  .filter(([, n]) => n > 0)
  .map(([reason, n]) => `${n} ${reason}`);

console.log(`${TOOL_NAME}: scanned ${root}`);
console.log(`  text files: ${textFiles} (${(textBytes / 1024).toFixed(1)} KiB)`);
console.log(`  skipped:    ${skippedParts.length > 0 ? skippedParts.join(', ') : 'none'}`);
