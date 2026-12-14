// Cross-browser golden test: the world must hash identically in Chromium,
// Firefox and WebKit (Safari's engine) and in Node. Run after
// `node scripts/build.mjs --golden` (npm run golden:browsers does both).
// Needs Playwright browsers: npx playwright install --with-deps chromium firefox webkit
import { chromium, firefox, webkit } from 'playwright';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const bundle = readFileSync(join(ROOT, 'dist/golden/golden.js'), 'utf8');
const files = readdirSync(join(ROOT, 'tests/golden')).filter((f) => /^v\d+\.json$/.test(f));
const only = (process.env.ALLQUERY_BROWSERS ?? 'chromium,firefox,webkit').split(',');
let failed = false;

for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  if (!only.includes(name)) continue;
  const browser = await type.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><title>golden</title>');
    await page.addScriptTag({ content: bundle });
    for (const f of files) {
      const want = JSON.parse(readFileSync(join(ROOT, 'tests/golden', f), 'utf8'));
      const got = await page.evaluate((v) => globalThis.AllqueryGolden.run(v), want.v);
      if (got.all === want.all) { console.log(`${name} ${f}: ${got.all} ok`); continue; }
      failed = true;
      const diff = Object.keys(want.entries).filter((k) => want.entries[k] !== got.entries[k]);
      console.error(`${name} ${f}: ${got.all}, expected ${want.all}. Differs at: ${diff.slice(0, 10).join('; ')}`);
    }
  } finally { await browser.close(); }
}
process.exit(failed ? 1 : 0);
