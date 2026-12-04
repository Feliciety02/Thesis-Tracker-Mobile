import { build } from 'esbuild';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function buildVueIslands(outfile) {
  return build({
    entryPoints: [join(process.cwd(), 'src/vue-islands.js')],
    outfile,
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'TrackerVue',
    platform: 'browser',
    target: 'es2020',
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildVueIslands(join(process.cwd(), 'vue-islands.js'));
}
