// Build the web client into dist/web and the server into dist/server.
// --serve: rebuild the client on change and serve it (engine runs in the page).
// --golden: build the browser bundle for the cross-browser golden test.
import * as esbuild from 'esbuild';
import { readFileSync, readdirSync, statSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = new Set(process.argv.slice(2));

// Bundles every JSON file under packs/ into the bundle as `virtual:allquery-packs`.
const packsPlugin = {
  name: 'allquery-packs',
  setup(build) {
    build.onResolve({ filter: /^virtual:allquery-packs$/ }, () => ({ path: 'packs', namespace: 'allquery-packs' }));
    build.onLoad({ filter: /.*/, namespace: 'allquery-packs' }, () => {
      const dir = join(ROOT, 'packs'), files = [];
      const walk = (d) => {
        for (const n of readdirSync(d).sort()) {
          const p = join(d, n);
          if (statSync(p).isDirectory()) walk(p);
          else if (n.endsWith('.json')) files.push({ source: 'packs/' + relative(dir, p).split(sep).join('/'), file: JSON.parse(readFileSync(p, 'utf8')) });
        }
      };
      walk(dir);
      return { contents: 'export default ' + JSON.stringify(files), loader: 'js', watchDirs: [dir] };
    });
  },
};

const out = join(ROOT, 'dist', 'web');
mkdirSync(out, { recursive: true });
copyFileSync(join(ROOT, 'clients/web/index.html'), join(out, 'index.html'));
copyFileSync(join(ROOT, 'clients/web/app.css'), join(out, 'app.css'));
// stage 8: the page installs as an app (manifest, icon, service worker) and an app wrapper (clients/app) can point
// it at a server: ALLQUERY_SERVER=https://your.server npm run build
// stage 15: the live operator console page (server/console.ts)
copyFileSync(join(ROOT, 'clients/web/operator.html'), join(out, 'operator.html'));
for (const f of ['manifest.webmanifest', 'icon.svg']) copyFileSync(join(ROOT, 'clients/web', f), join(out, f));
const config = (offline) => 'window.ALLQUERY = ' + JSON.stringify({ server: process.env.ALLQUERY_SERVER ?? '', offline }) + ';\n';
writeFileSync(join(out, 'config.js'), config(!args.has('--serve')));
const common = { bundle: true, format: 'iife', target: 'es2020', plugins: [packsPlugin], logLevel: 'info' };

if (args.has('--golden')) {
  await esbuild.build({ ...common, entryPoints: [join(ROOT, 'tests/golden/browser-entry.ts')], outfile: join(ROOT, 'dist/golden/golden.js'), globalName: 'AllqueryGolden' });
} else if (args.has('--serve')) {
  const c = await esbuild.context({ ...common, entryPoints: [join(ROOT, 'clients/web/main.ts')], outfile: join(out, 'app.js'), sourcemap: true });
  await c.watch();
  const { port } = await c.serve({ servedir: out, port: 8000 });
  console.log(`Allquery at http://localhost:${port}/`);
} else {
  await esbuild.build({ ...common, entryPoints: [join(ROOT, 'clients/web/main.ts')], outfile: join(out, 'app.js'), minify: true, sourcemap: true });
  await esbuild.build({ ...common, entryPoints: [join(ROOT, 'clients/web/operator.ts')], outfile: join(out, 'operator.js'), minify: true, sourcemap: true });
  // the service worker's cache is named for this build, so a new build replaces the old shell
  const build = createHash('sha256').update(readFileSync(join(out, 'app.js'))).update(readFileSync(join(out, 'app.css'))).update(readFileSync(join(out, 'index.html'))).digest('hex').slice(0, 12);
  writeFileSync(join(out, 'sw.js'), readFileSync(join(ROOT, 'clients/web/sw.js'), 'utf8').replace('__BUILD__', build));
  await esbuild.build({ ...common, format: 'esm', platform: 'node', target: 'node20', entryPoints: [join(ROOT, 'server/main.ts')], outfile: join(ROOT, 'dist/server/main.mjs'), sourcemap: true });
  // the content wiki (tools/wiki.ts) as a static site beside the game: the server shows it at /wiki/
  execFileSync(process.execPath, ['--import', 'tsx', join(ROOT, 'scripts/wiki.ts'), '--html', join(out, 'wiki')], { stdio: 'inherit', cwd: ROOT });
  // stage 8: a region shard runs in a worker thread beside the server (server/shard-worker.ts)
  await esbuild.build({ ...common, format: 'esm', platform: 'node', target: 'node20', entryPoints: [join(ROOT, 'server/shard-worker.ts')], outfile: join(ROOT, 'dist/server/shard-worker.mjs'), sourcemap: true });
}
