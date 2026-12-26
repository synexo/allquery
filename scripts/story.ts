/**
 * The storyteller's A/B report (the storyteller design, Part 6): each destiny played tap-only on the same world seed and bot
 * seed, once with `storyteller off` typed after the destiny and once with `storyteller on`, measured side by side.
 *
 *   npm run story -- --turns 1000 --only artistry,power      # default: every destiny, 1,000 turns, both ways
 *   --story on|off (one way only), --bot <n> (shift the bot seeds), --dump <prefix> (write each transcript)
 */
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { playDestiny } from '../tools/destiny.js';
import { PLAYTEST_SEED, playtestPlan } from '../tools/playtest.js';
import { ACTS } from '../systems/acts.js';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const turns = Number(opt('turns', '1000')), only = opt('only', ''), seed = opt('seed', PLAYTEST_SEED), shift = Number(opt('bot', '0'));
const ways = opt('story', 'ab') === 'ab' ? (['off', 'on'] as const) : ([opt('story', 'on')] as ('on' | 'off')[]);
const MOVE = /^(?:go|travel|walk|press on|push on|onward|walk on|climb|enter|leave|n|s|e|w|u|d|north|south|east|west|up|down|ride|call on)\b/;
const reg = loadRegistry();
const pct = (n: number, d: number) => Math.round((n / Math.max(1, d)) * 1000) / 10;

for (const job of playtestPlan().filter((j) => !only || only.split(',').includes(j.destiny))) {
  for (const way of ways) {
    let moving = 0, game: any;
    const cmds: string[] = [];
    const dumped: string[] = [];
    const run = await playDestiny({ registry: reg, systems, seed, destiny: job.destiny, botSeed: job.botSeed + shift, turns, story: way,
      record: (_t, input, r, g) => { game = g; cmds.push(input); if (MOVE.test(input)) moving++; if (opt('dump', '')) dumped.push('[' + cmds.length + '] > ' + input + '\n' + r.messages.flatMap((m: any) => (m.kind === 'text' ? [m.text] : [])).join('\n')); } });
    const p = game?.player ?? {}, story = p.story ?? {};
    // the longest stretch with no step of the destiny chosen
    const steps = Object.values(run.marks[job.destiny] ?? {}).map(Number).sort((a, b) => a - b);
    let stall = 0, from = 0;
    for (const t of [...steps, turns]) { stall = Math.max(stall, t - from); from = t; }
    // the same, counting the road's steps once the destiny chosen is reached (steps of any other destiny then)
    const road = run.reached === null ? [] : Object.entries(run.marks).filter(([d]) => d !== job.destiny).flatMap(([, m]) => Object.values(m).map(Number)).filter((t) => t > run.reached!);
    let aimStall = 0, at = 0;
    for (const t of [...new Set([...steps, ...road])].sort((a, b) => a - b).concat(turns)) { aimStall = Math.max(aimStall, t - at); at = t; }
    const choose = cmds.filter((c) => /^choose /.test(c));
    const words = new Map<string, number>();
    for (const c of choose) { const w = c.split(' ')[1] ?? ''; if (w === 'hunt' || w === 'leave') continue; words.set(w, (words.get(w) ?? 0) + 1); }
    const answers = [...words.values()].reduce((a, b) => a + b, 0);
    const top = [...words].sort((a, b) => b[1] - a[1])[0];
    const log: [number, string, string, number, string?][] = story.log ?? [];
    const kinds = new Map<string, number>();
    for (const [, k] of log) kinds.set(k, (kinds.get(k) ?? 0) + 1);
    const topKind = [...kinds].sort((a, b) => b[1] - a[1])[0];
    // high-tension beats within 10 turns of each other
    const high = log.filter(([, , cls]) => cls === 'build' || cls === 'peak');
    let close = 0;
    for (let i = 1; i < high.length; i++) if (high[i]![0] - high[i - 1]![0] < 10) close++;
    // a peak followed by a lull within 40 turns
    const peaks: number[] = story.peaks ?? [], lulls: number[] = story.lulls ?? [];
    // (a peak in the last 40 turns has had no time to ease: it isn't counted either way)
    const end = p.turn ?? turns, counted = peaks.filter((t) => t <= end - 40);
    const eased = counted.filter((t) => lulls.some((l) => l > t && l - t <= 40)).length;
    // the climb: acts finished, and of them how many showed a rise (two build beats) and a climax, in order
    const acts = ACTS[job.destiny as keyof typeof ACTS] ?? [];
    const climbs = acts.map((a) => {
      const own = log.filter((e) => e[4] === a.id);
      const climax = own.findIndex((e) => e[1] === 'climax');
      const rise = own.filter((e, i) => e[2] === 'build' && (climax < 0 || i < climax)).length;
      return { act: a.id, beats: own.length, rise, climax: climax >= 0 };
    }).filter((x) => x.beats);
    const out = {
      destiny: job.destiny, story: way, turns,
      longestStall: stall, aimStall, steps: steps.length, reached: run.reached, marks: run.marks[job.destiny],
      moving: pct(moving, turns), choose: pct(choose.length, turns),
      topAnswer: top ? top[0] + ' ' + pct(top[1], answers) + '%' : null,
      hunts: cmds.filter((c) => /^choose hunt\b/.test(c)).length, fight: pct(run.fight ?? 0, turns), deaths: run.deaths,
      beats: log.length, topBeat: topKind ? topKind[0] + ' ' + pct(topKind[1], log.length) + '%' : null, closeHigh: close,
      peaks: peaks.length, eased, easable: counted.length,
      climbs: climbs.map((x) => x.act + ':' + x.rise + (x.climax ? '+climax' : '')).join(' '),
    };
    process.stdout.write(JSON.stringify(out) + '\n');
    const dump = opt('dump', '');
    if (dump) (await import('node:fs')).writeFileSync(dump + '-' + job.destiny + '-' + way + '.txt', dumped.join('\n\n'));
  }
}
