import { build } from 'esbuild';
import { defineConfig, type Options } from 'tsup';

type Plugin = NonNullable<Options['esbuildPlugins']>[number];

/**
 * Resolves `virtual:report-client` to the browser code of the report,
 * bundled (d3-hierarchy included) and minified into one string. The CLI
 * inlines it into the HTML, so the report needs no network at all.
 */
const reportClient: Plugin = {
  name: 'report-client',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^virtual:report-client$/ }, () => ({
      path: 'report-client',
      namespace: 'report-client',
    }));
    pluginBuild.onLoad({ filter: /.*/, namespace: 'report-client' }, async () => {
      const result = await build({
        entryPoints: ['src/report/client/main.ts'],
        bundle: true,
        format: 'iife',
        platform: 'browser',
        target: 'es2022',
        minify: true,
        write: false,
        legalComments: 'none',
      });
      const code = result.outputFiles[0]?.text ?? '';
      return {
        contents: `export default ${JSON.stringify(code)};`,
        loader: 'js',
        watchFiles: [
          'src/report/client/main.ts',
          'src/report/data.ts',
          'src/report/view.ts',
          'src/report/noise-kinds.ts',
          'src/cli/format.ts',
        ],
      };
    });
  },
};

export default defineConfig({
  entry: { cli: 'src/cli/index.ts' },
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  clean: true,
  sourcemap: true,
  // Keep runtime dependencies (gpt-tokenizer, ignore) external: npm installs
  // them, and bundling the BPE ranks would bloat dist/cli.js.
  banner: { js: '#!/usr/bin/env node' },
  esbuildPlugins: [reportClient],
  // The Claude skill is inlined as text, so --install-skill needs no extra file in the package.
  loader: { '.md': 'text' },
});
