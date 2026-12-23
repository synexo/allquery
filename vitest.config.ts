import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import { filesFor, partOf, testFiles } from './tools/part.js';

// CI runs the tests in parts side by side (ALLQUERY_PART=<i>/<n>, see tools/part.ts); with no part, all of them
const part = partOf();
const tests = fileURLToPath(new URL('./tests', import.meta.url));
const include = part
  ? filesFor(testFiles(tests), part).map((f) => 'tests/' + f)
  : ['tests/**/*.test.ts'];

export default defineConfig({
  resolve: {
    // the browser and server bundles get packs from an esbuild plugin; tests read them from disk
    alias: { 'virtual:allquery-packs': fileURLToPath(new URL('./tests/lib/virtual-packs.ts', import.meta.url)) },
  },
  test: {
    include,
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
