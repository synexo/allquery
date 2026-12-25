/**
 * What tap play spends its turns on (the tap curator's targets, docs/tap-curator.md): short tap-only runs, one per destiny,
 * measured for the share of turns spent moving, journeys with a stop on the way, scenes played and whether any came round
 * with the same result, and what the home country's people did while the player was away.
 *
 *   npm run tapstats -- --turns 300 --only lineage,power      # default: every destiny, 300 turns
 */
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { playDestiny } from '../tools/destiny.js';
import { PLAYTEST_SEED, playtestPlan } from '../tools/playtest.js';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const turns = Number(opt('turns', '300')), only = opt('only', ''), seed = opt('seed', PLAYTEST_SEED), shift = Number(opt('bot', '0'));
const MOVE = /^(?:go|travel|walk|press on|push on|onward|walk on|climb|enter|leave|n|s|e|w|u|d|north|south|east|west|up|down|ride)\b/;
const reg = loadRegistry();
for (const job of playtestPlan().filter((j) => !only || only.split(',').includes(j.destiny))) {
  let moving = 0, game: any;
  const lines: { cmd: string; out: string[] }[] = [];
  await playDestiny({ registry: reg, systems, seed, destiny: job.destiny, botSeed: job.botSeed + shift, turns,
    record: (_t, input, r, g) => { game = g; if (MOVE.test(input)) moving++; lines.push({ cmd: input, out: r.messages.flatMap((m: any) => (m.kind === 'text' ? [m.text] : [])) }); } });
  const p = game?.player ?? {}, tl = p.tally ?? {};
  // scenes: a choose tap, its setup (the turn before's line before the ask) and its outcome (the first line)
  const pairs = new Map<string, number>();
  let chosen = 0, repeats = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!/^choose /.test(lines[i]!.cmd) || /^choose hunt\b/.test(lines[i]!.cmd) || /^You leave the /.test(lines[i]!.out[0] ?? '')) continue;
    chosen++;
    const prev = lines[i - 1]!.out, ask = prev.findIndex((l) => /\(choose /.test(l));
    const setup = ask > 0 ? prev[ask - 1] : prev[0];
    const k = (setup ?? '') + ' => ' + (lines[i]!.out[0] ?? '');
    pairs.set(k, (pairs.get(k) ?? 0) + 1);
    if (pairs.get(k)! > 1) repeats++;
  }
  const log: [string, string, number][] = p.scenes?.log ?? [];
  const rival = log.filter(([id]) => /^rival|^rivaljob/.test(id)).length + Object.keys(p.scenes?.taken ?? {}).length;
  const kinds = [...new Set(log.map(([id]) => id.split(':')[0]))];
  const out = {
    destiny: job.destiny, turns,
    movement: Math.round((moving / turns) * 1000) / 10 + '%',
    trips: tl['trip'] ?? 0, tripStops: tl['trip-stop'] ?? 0,
    scenes: tl['scene'] ?? 0, turnsPerScene: tl['scene'] ? Math.round((turns / tl['scene']) * 10) / 10 : null,
    choose: chosen, sameResultRepeats: repeats,
    sceneKinds: kinds.length, aftermaths: tl['aftermath'] ?? 0,
    arrivals: tl['arrival'] ?? 0, arrivalsWaiting: tl['arrival-waiting'] ?? 0, castNews: tl['cast-news'] ?? 0, rivalActs: rival,
  };
  process.stdout.write(JSON.stringify(out) + '\n');
  const dump = opt('dump', '');
  if (dump) (await import('node:fs')).writeFileSync(dump + '-' + job.destiny + '.txt', lines.map((l, i) => '[' + (i + 1) + '] > ' + l.cmd + '\n' + l.out.join('\n')).join('\n\n'));
  if (args.includes('--kinds')) process.stdout.write('  ' + kinds.join(', ') + '\n');
  if (args.includes('--cmds')) { const m = new Map<string, number>(); for (const l of lines) { const k = l.cmd.split(' ').slice(0, 2).join(' '); m.set(k, (m.get(k) ?? 0) + 1); } process.stdout.write('  ' + [...m].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => n + ' ' + k).join(', ') + '\n'); }
}
