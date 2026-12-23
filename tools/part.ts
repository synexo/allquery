/**
 * CI runs the tests and the bot players in parts, side by side, one part a job (`ALLQUERY_PART=<i>/<n>`, counting
 * from 1). With no part set, everything runs, as `npm test` and `npm run check` do on a desktop.
 *
 * Every test file runs in exactly one part (vitest.config.ts places them, slowest first, by `SLOW`), except the
 * files in `SPLIT`, which run in every part and keep only their own share of what they check (`mine`). So the parts
 * together run every test that one whole run does.
 */

import { readdirSync } from 'node:fs';

/** Every test file under a folder, as a path from it with forward slashes, sorted. */
export function testFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[]).map((f) => f.split('\\').join('/')).filter((f) => f.endsWith('.test.ts')).sort();
}

/** This run's part, or undefined for a whole run. */
export function partOf(env: string | undefined = typeof process === 'undefined' ? undefined : process.env.ALLQUERY_PART): { i: number; n: number } | undefined {
  if (!env) return undefined;
  const m = /^(\d+)\/(\d+)$/.exec(env.trim());
  const i = m ? Number(m[1]) : NaN, n = m ? Number(m[2]) : NaN;
  if (!(n >= 1 && i >= 1 && i <= n)) throw new Error('ALLQUERY_PART must be <i>/<n> with 1 <= i <= n, not ' + JSON.stringify(env));
  return { i, n };
}

/**
 * A counter for one file's (or one script's) items, in this run's part (null: a whole run): each call is the next item, true when it belongs to this part.
 * Items are dealt round, so every part gets a share and the parts together get all of them.
 */
export function mine(part: { i: number; n: number } | null = partOf() ?? null): () => boolean {
  let k = 0;
  return () => { const at = k++; return !part || at % part.n === part.i - 1; };
}

/** Test files that check many things in turn: they run in every part, each keeping its share (`mine`). */
export const SPLIT = ['snapshots.test.ts', 'sim.test.ts'];

/**
 * Seconds a test file took in CI (Dec 23), for placing files so the parts take about as long. A file not named is
 * counted as a few seconds. When a file grows slow, add it here.
 */
export const SLOW: Record<string, number> = {
  'below44.test.ts': 139, 'gate-stage6.test.ts': 138, 'quiet44.test.ts': 105, 'economy.test.ts': 61,
  'balance.test.ts': 50, 'journey47.test.ts': 49, 'gate-stage2.test.ts': 48, 'genre44.test.ts': 44,
  'middle44.test.ts': 40, 'why44.test.ts': 36, 'gate-stage8.test.ts': 32, 'cluster.test.ts': 30,
  'oneline44.test.ts': 28, 'round34.test.ts': 28, 'destiny.test.ts': 24, 'choice44.test.ts': 20,
  'sweep.test.ts': 19, 'gate-stage7.test.ts': 17, 'needs8.test.ts': 17, 'situation47.test.ts': 17,
  'art.test.ts': 14, 'round30.test.ts': 12, 'round33.test.ts': 12, 'woke46.test.ts': 11, 'society.test.ts': 11,
  'gate-stage4.test.ts': 10, 'looks.test.ts': 9, 'paces.test.ts': 9,
};

/** The files (names in tests/) a part runs: every file in SPLIT, and the others placed slowest first on the lightest part. */
export function filesFor(names: string[], part: { i: number; n: number }): string[] {
  const load = Array.from({ length: part.n }, () => 0);
  const placed = new Map<string, number>();
  const rest = names.filter((f) => !SPLIT.includes(f)).sort((a, b) => (SLOW[b] ?? 3) - (SLOW[a] ?? 3) || a.localeCompare(b));
  for (const f of rest) {
    let best = 0;
    for (let p = 1; p < part.n; p++) if (load[p]! < load[best]!) best = p;
    load[best]! += SLOW[f] ?? 3;
    placed.set(f, best);
  }
  return names.filter((f) => SPLIT.includes(f) || placed.get(f) === part.i - 1);
}
