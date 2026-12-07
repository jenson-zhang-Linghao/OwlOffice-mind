import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const licenses = {
  'Simple Mind Map': 'engine/LICENSE',
  '@svgdotjs/svg.js': 'node_modules/@svgdotjs/svg.js/LICENSE.txt',
  deepmerge: 'node_modules/deepmerge/license.txt',
  eventemitter3: 'node_modules/eventemitter3/LICENSE',
  uuid: 'node_modules/uuid/LICENSE.md',
  KaTeX: 'node_modules/katex/LICENSE'
};
const notices = await Promise.all(Object.entries(licenses).map(async ([name, filename]) => {
  const license = await readFile(new URL(filename, root), 'utf8');
  return `${name}\n\n${license.trim()}`;
}));

await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ['engine/browser.mjs'],
  outfile: 'dist/engine/mind-map.mjs',
  bundle: true,
  platform: 'browser',
  format: 'esm',
  minify: true,
  sourcemap: 'linked',
  legalComments: 'eof',
  banner: { js: `/*!\n${notices.join('\n\n').replaceAll('*/', '* /')}\n*/` }
});
