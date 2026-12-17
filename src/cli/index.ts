import { TOOL_NAME } from '../constants.js';

// Placeholder entry point (M0). Real argument parsing arrives in M3.
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`Usage: ${TOOL_NAME} [path]\n\nNot implemented yet.`);
  process.exit(0);
}

console.log(`${TOOL_NAME}: scaffold OK. Scanning arrives in M1.`);
