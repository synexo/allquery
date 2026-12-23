/** Simulated play from the command line. See tools/sim.ts for options. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRegistry, ROOT } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { BOTS, runScenario, simulate, simulateCrowd, TURN_MINUTES, type Scenario } from '../tools/sim.js';
import { realMsFor } from '../engine/clock.js';
import { mine } from '../tools/part.js';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1]! : d; };
const turns = Number(opt('turns', '1500'));
const seeds = opt('seeds', 'allquery-1,lantern,moss').split(',');
const bots = opt('bots', Object.keys(BOTS).join(',')).split(',');
const http = opt('http', '');
const out = opt('report', '');
/** World minutes a turn takes (default TURN_MINUTES, ten). */
const step = realMsFor(Number(opt('minutes', String(TURN_MINUTES))));

const registry = loadRegistry();
// in CI each part (ALLQUERY_PART=<i>/<n>, tools/part.ts) plays its share of the scenarios, bots and crowds
const take = mine();
let failed = 0;
const reports = [];
if (!http) {
  const dir = join(ROOT, 'tests', 'sim', 'scenarios');
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    if (!take()) continue;
    const sc = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Scenario;
    const fails = runScenario(sc, registry, systems);
    console.log((fails.length ? 'FAIL ' : 'ok   ') + 'scenario ' + sc.name);
    for (const m of fails) console.log('     ' + m);
    failed += fails.length ? 1 : 0;
  }
}
for (const seed of seeds) for (const bot of bots) {
  if (!take()) continue;
  const t = Date.now();
  const r = await simulate({ registry, systems, seed, bot, turns, clockStep: step, ...(http ? { http } : {}) });
  reports.push(r);
  console.log((r.failures.length ? 'FAIL ' : 'ok   ') + bot.padEnd(9) + ' ' + seed.padEnd(12) + ` ${r.turns} turns, ${r.rooms} rooms${r.deepest < 0 ? ' (down to level ' + -r.deepest + ')' : ''}, ${r.deltas} deltas, carrying ${r.carried}, made ${JSON.stringify(r.created)}, ${Date.now() - t} ms`);
  if (r.progress) {
    const P = r.progress, top = Object.entries(P.skills).sort((a, b) => b[1] - a[1])[0];
    const causes = Object.entries(P.causes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => n + ' ' + k).join(', ');
    console.log('     ' + `${P.deaths} deaths${causes ? ' (' + causes + ')' : ''}, role ${P.role}, best skill ${top ? top[0] + ' ' + top[1] : 'none'}, ${P.milestones} milestones, ${P.coin} coin, ${P.quests} quests, ${P.kills} kills${P.goals.length ? '; reached: ' + P.goals.join(', ') : ''}`);
  }
  for (const m of r.failures) console.log('     ' + m);
  failed += r.failures.length ? 1 : 0;
}
// stage 7: a crowd of bots in one shared world per seed (in-process only); --crowd 0 skips it
const crowd = Number(opt('crowd', '8'));
if (!http && crowd > 0) for (const seed of seeds) {
  if (!take()) continue;
  const t = Date.now();
  const kinds = ['social', 'duellist', 'trader', 'fighter', 'explorer', 'hoarder', 'thief', 'settler'];
  const r = simulateCrowd({ registry, systems, seed, bots: Array.from({ length: crowd }, (_, i) => kinds[i % kinds.length]!), turns: Math.ceil(turns / 2), clockStep: step });
  console.log((r.failures.length ? 'FAIL ' : 'ok   ') + 'crowd of ' + crowd + ' ' + seed.padEnd(12) + ` ${r.turns} rounds, ${r.rooms} rooms, ${r.deltas} deltas, ${r.waits} waits, ${Date.now() - t} ms`);
  for (const m of r.failures) console.log('     ' + m);
  failed += r.failures.length ? 1 : 0;
}
if (out) writeFileSync(out, JSON.stringify(reports, null, 2));
process.exit(failed ? 1 : 0);
