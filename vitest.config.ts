import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    // the browser and server bundles get packs from an esbuild plugin; tests read them from disk
    alias: { 'virtual:allquery-packs': fileURLToPath(new URL('./tests/lib/virtual-packs.ts', import.meta.url)) },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
