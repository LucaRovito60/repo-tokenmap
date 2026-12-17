import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { cli: 'src/cli/index.ts' },
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  clean: true,
  sourcemap: true,
  // Keep runtime dependencies (gpt-tokenizer) external: npm installs them,
  // and bundling the BPE ranks would bloat dist/cli.js.
  banner: { js: '#!/usr/bin/env node' },
});
