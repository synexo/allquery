/**
 * Version 51 (docs/tap-curator.md): the tap curator. Every turn a tapper can act on offers at least two taps of different
 * kinds on one line, with what has stakes before filler; a home circuit of towns, a cast and a rival is drawn once and
 * kept; destinies run as acts, with a choice of the next road once one is fulfilled; power's campaign canvasses towns.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry, coreSystems } from './lib/helpers.js';
import { CURATE_V, stake } from '../engine/curator.js';
import { NEAR_STEP_V, STEP_NEAR, roamHooks } from '../engine/next.js';
import { CIRCUIT_REACH, CIRCUIT_TOWNS, CAST_SIZE, CIRCUIT_V, circuitOf, inCircuit, workInCircuit, WORK_HOLD } from '../systems/circuit.js';
import { ACTS, ACTS_V, actNow, CANVASS_MAX, nightsHome } from '../systems/acts.js';
import { soonerHooks } from '../systems/household.js';
import { scenesPlayed } from '../systems/scenes.js';
import { playDestiny } from '../tools/destiny.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';
import { worldDay } from '../engine/calendar.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const MOVE = /^(?:go|travel to) /;

describe('version 51: the tap curator', () => {
  it('gates at 51', () => {
    expect([CURATE_V, CIRCUIT_V, ACTS_V]).toEqual([51, 51, 51]);
  });

  it('a tapper is offered two taps of different kinds nearly every turn, on one line, and older games keep one', async () => {
    const reg = coreRegistry();
    for (const destiny of ['power', 'lineage']) {
      let turns = 0, two = 0, lines2 = 0, real = 0, taps2 = 0;
      await playDestiny({ registry: reg, systems: coreSystems, seed: 'playtest', destiny, botSeed: 15000, turns: 200,
        record: (_t, _input, r) => {
          const sug = r.messages.filter((m) => m.kind === 'text' && m.style === 'suggest' && m.options?.length) as { options: string[] }[];
          const taps = new Set(r.messages.flatMap((m) => (m.kind === 'text' && m.options?.length ? m.options : [])));
          turns++;
          if (sug.length > 1) lines2++;
          const kinds = new Set([...taps].map((t) => (MOVE.test(t) ? 'walk' : t.split(' ')[0])));
          if (kinds.size >= 2) two++;
          if (taps.size >= 2) taps2++;
          if ([...taps].filter((t) => !MOVE.test(t)).length >= 2) real++;
        } });
      expect(taps2 / turns, destiny).toBeGreaterThan(0.95);
      expect(two / turns, destiny).toBeGreaterThan(0.7);
      expect(lines2, destiny).toBe(0);
      expect(real / turns, destiny).toBeGreaterThan(0.2);
    }
    // an older game still offers one tap at a time, most turns
    const { game } = newGame('playtest', { startInTown: true, fixedVersion: 50 });
    let cmd = 'look', one = 0;
    for (let i = 0; i < 100; i++) {
      const w = (game.command(cmd).lines as Line[]).filter((l) => l.opts?.length);
      if (new Set(w.flatMap((l) => l.opts!)).size === 1) one++;
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
    expect(one).toBeGreaterThan(30);
  }, 120000);

  it('ranks danger and doing above journeys, and journeys above filler', () => {
    const { game } = newGame('curator-rank', { startInTown: true });
    play(game, ['look']);
    const c = ctx(game);
    expect(stake(c, { cmd: 'accept' })).toBeGreaterThan(stake(c, { cmd: 'travel to somewhere', about: 'set:1,1' }));
    expect(stake(c, { cmd: 'travel to somewhere', about: 'set:1,1' })).toBeGreaterThan(stake(c, { cmd: 'examine stone' }));
    expect(stake(c, { cmd: 'go north' })).toBeLessThan(20);
    expect(stake(c, { cmd: 'drink', soon: 3 })).toBe(100);
  });
});

describe('version 51: the home circuit', () => {
  it('is the start town and nearby towns joined by road, a cast that lives in them and a rival, drawn once', () => {
    for (const seed of ['playtest', 'circuit-a', 'circuit-b']) {
      const { game } = newGame(seed, { startInTown: true });
      play(game, ['look', 'wait']);
      const c = ctx(game), C = circuitOf(c);
      expect(C, seed).toBeDefined();
      const [x, y] = c.pos();
      expect(C!.towns[0]!.id, seed).toBe(c.world.places.settlementAt(x, y)?.s.id);
      expect(C!.towns.length).toBeLessThanOrEqual(CIRCUIT_TOWNS);
      for (const t of C!.towns) expect(Math.max(Math.abs(t.x - C!.towns[0]!.x), Math.abs(t.y - C!.towns[0]!.y))).toBeLessThanOrEqual(CIRCUIT_REACH);
      expect(C!.cast.length).toBeLessThanOrEqual(CAST_SIZE);
      const homes = new Set(C!.towns.map((t) => t.id));
      for (const id of C!.cast) {
        const [ax, ay] = id.slice('actor@'.length).split(',').map(Number) as [number, number];
        expect(homes.has(c.world.places.settlementAt(ax, ay)?.s.id ?? ''), seed + ' ' + id).toBe(true);
      }
      if (C!.cast.length > 1) expect(C!.cast).toContain(C!.rival);
      const before = JSON.stringify(C);
      play(game, ['wait', 'wait', 'look']);
      expect(JSON.stringify({ ...circuitOf(c), visits: C!.visits })).toBe(JSON.stringify({ ...JSON.parse(before), visits: C!.visits }));
      expect(inCircuit(c, x + 500, y)).toBe(false);
    }
  });

  it('is told once, and its towns become known', () => {
    const { game } = newGame('playtest', { startInTown: true });
    const out = play(game, ['look', 'wait', 'wait']).join('\n');
    expect(out.match(/speak of the towns round about/g)?.length).toBe(1);
    const c = ctx(game);
    for (const t of circuitOf(c)!.towns.slice(1)) expect(c.player.known?.[t.id], t.name).toBeDefined();
  });

  it('typed play still reaches places outside it', () => {
    const { game } = newGame('playtest', { startInTown: true });
    play(game, ['look', 'wait']);
    const c = ctx(game), [x, y] = c.pos();
    const far = c.world.places.near(x, y, 2).find((e) => e.type === 'settlement' && !inCircuit(c, e.x, e.y, 16));
    if (!far) return;
    c.learn([far.id]);
    const r = game.command('where is ' + far.name.toLowerCase()).lines.map((l) => l.s).join(' ');
    expect(r).toContain(far.name);
  });
});

describe('version 51: destinies as acts', () => {
  it('every destiny has three or four acts with titles and set pieces', () => {
    const reg = coreRegistry();
    for (const [d, acts] of Object.entries(ACTS)) {
      expect(acts.length, d).toBeGreaterThanOrEqual(3);
      expect(acts.length, d).toBeLessThanOrEqual(4);
      for (const a of acts) {
        expect(reg.get('phrases', 'act.' + d + '.' + a.id), d + ' ' + a.id).toBeDefined();
        expect(reg.get('phrases', 'act.' + d + '.' + a.id + '.piece'), d + ' ' + a.id + ' piece').toBeDefined();
      }
    }
  });

  it('a destiny chosen opens its first act, and the next opens as soon as one ends', () => {
    const { game } = newGame('playtest', { startInTown: true });
    const out = play(game, ['look', 'destiny wealth']).join('\n');
    expect(out).toMatch(/Act I of your story: A roof of your own\./);
    const c = ctx(game);
    expect(actNow(c)?.act.id).toBe('roof');
    (c.player as unknown as { destiny: { marks: Record<string, Record<string, number>> } }).destiny.marks.wealth = { home: 2 };
    const next = play(game, ['wait']).join('\n');
    expect(next).toMatch(/Act II of your story: The road\./);
    expect(actNow(c)?.act.id).toBe('road');
  });

  it('a fulfilled destiny ends on a choice of the next road, two destiny taps', () => {
    const { game } = newGame('playtest', { startInTown: true });
    play(game, ['look', 'destiny renown', 'wait']);
    const c = ctx(game), s = (c.player as unknown as { destiny: { id: string; marks: Record<string, Record<string, number>>; reached?: Record<string, number> } }).destiny;
    s.marks.renown = { song: 3, two: 3, three: 3, four: 3, five: 3, six: 3 };
    s.reached = { renown: 3 };
    const r = game.command('wait').lines as Line[];
    const road = r.find((l) => l.opts?.some((o) => /^destiny /.test(o)));
    expect(road, r.map((l) => l.s).join('\n')).toBeDefined();
    expect(road!.opts!.filter((o) => /^destiny /.test(o)).length).toBe(2);
    // once
    expect((game.command('wait').lines as Line[]).some((l) => l.opts?.some((o) => /^destiny /.test(o)))).toBe(false);
  });

  it('canvassing a town of the realm adds to the stand, once a town', () => {
    for (const seed of ['playtest', 'canvass-a', 'canvass-b', 'canvass-c']) {
      const { game } = newGame(seed, { startInTown: true });
      play(game, ['look', 'wait']);
      const c = ctx(game), C = circuitOf(c)!;
      const town = C.towns.find((t) => { const [rx, ry] = c.world.regionCoords(t.x, t.y), R = c.world.society.realmOf(rx, ry); return R.v >= 5 && !(R.seat[0] === rx && R.seat[1] === ry); });
      if (!town) continue;
      const [rx, ry] = c.world.regionCoords(town.x, town.y), R = c.world.society.realmOf(rx, ry);
      const nx = c.chronicle.nextElection(R, Math.floor(worldDay(c.clock.now())) + 1);
      if (!nx) continue;
      const key = 'stand:' + nx.k + ':' + c.player.id;
      c.record({ op: 'set', id: 'throne:' + R.id, prop: key, value: { day: 0, score: 3, title: 'x' } });
      (c.player as { stood?: unknown }).stood = { realm: R.id, k: nx.k };
      c.player.pos = [town.x, town.y, 0];
      const first = play(game, ['canvass']).join(' ');
      if (/no name before a choosing/.test(first)) continue;
      expect(first).toMatch(/You speak in the square of/);
      expect((c.store.prop('throne:' + R.id, key) as { score: number }).score).toBe(4);
      expect(play(game, ['canvass']).join(' ')).toMatch(/already/);
      expect(CANVASS_MAX).toBeGreaterThan(1);
      return;
    }
  });
  it('nights slept at home bring the child sooner, three at most', () => {
    const { game } = newGame('copper');
    const c = (game as unknown as { ctx: GameContext }).ctx;
    (c.player as { household?: unknown }).household = { nights: [1, 2, 3, 4, 5] };
    expect(nightsHome(c)).toBe(3);
    expect(Math.max(...soonerHooks.map((h) => h(c)))).toBe(3);
  });
  it('the way to work holds to one of the cast until they are reached, not the nearest each turn', () => {
    const { game } = newGame('playtest');
    play(game, ['look', 'hints off', 'wait']);
    const c = (game as unknown as { ctx: GameContext }).ctx, C = circuitOf(c)!;
    const near = workInCircuit(c, true)!;
    const far = C.cast.find((id) => id !== near.a.id && (C.work = [id, 0], workInCircuit(c)?.a.id === id));
    expect(far).toBeDefined();
    C.work = [far!, c.player.turn ?? 0];
    play(game, ['wait']);
    expect(C.work?.[0]).toBe(far);
    expect(workInCircuit(c)?.a.id).toBe(far);
    // after a long while it lets go, and the nearest is taken up again
    C.work = [far!, (c.player.turn ?? 0) - WORK_HOLD];
    play(game, ['wait']);
    expect(C.work?.[0]).not.toBe(far);
  });
  it('filler steps go only toward places near; beyond, a journey to a home town', () => {
    expect(NEAR_STEP_V).toBe(51);
    expect(STEP_NEAR).toBeLessThanOrEqual(8);
    const { game } = newGame('playtest');
    play(game, ['look', 'hints off', 'wait']);
    const c = (game as unknown as { ctx: GameContext }).ctx;
    const o = roamHooks.map((h) => h(c)).find(Boolean);
    expect(o?.cmd).toMatch(/^travel to /);
  });
  it('with no other second option the second tap is a lesson, unused commands first; a trip home names who waits', () => {
    const { game } = newGame('playtest');
    let cmd = 'look', single = 0, turns = 0;
    const lessons: string[] = [];
    for (let i = 0; i < 200; i++) {
      const r = game.command(cmd);
      const w = (r.lines as Line[]).filter((l) => l.opts?.length);
      const opts = w.at(-1)?.opts ?? [];
      turns++;
      if (opts.length < 2) single++;
      for (const o of opts.slice(1)) if (/^(?:journal|recipes|time|news|map|status|quests|inventory|standing|laws|help)$/.test(o) && !lessons.includes(o)) lessons.push(o);
      cmd = opts[0] ?? 'look';
    }
    // (a tip or a danger may stand alone; nearly every other turn has two)
    expect(single / turns).toBeLessThan(0.1);
    expect(lessons.length).toBeGreaterThanOrEqual(3);
    const c = (game as unknown as { ctx: GameContext }).ctx;
    const o = roamHooks.map((h) => h(c)).find(Boolean);
    if (o) expect(o.say).toMatch(/hasn't seen you today|has work that wants doing|There is news of/);
  });
  it('a lone step is pressing on, which walks on in one tap until there is something to do', () => {
    const { game } = newGame('playtest');
    const c = (game as unknown as { ctx: GameContext }).ctx;
    let cmd = 'look', pressed = 0, far = 0;
    for (let i = 0; i < 300 && far <= 1; i++) {
      const before = c.pos();
      const r = game.command(cmd);
      if (cmd === 'press on') { pressed++; expect(String((r.lines as Line[])[0]?.s)).toMatch(/^You press on|^There is nowhere/); far = Math.max(far, Math.abs(c.pos()[0] - before[0]) + Math.abs(c.pos()[1] - before[1])); }
      const w = (r.lines as Line[]).filter((l) => l.opts?.length);
      cmd = w.at(-1)?.opts?.[0] ?? 'look';
    }
    expect(pressed).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(1);
  }, 300_000);
  it('scenes play in tap play: setups with answers, and each answer changes something', () => {
    const { game } = newGame('playtest');
    const c = (game as unknown as { ctx: GameContext }).ctx;
    let cmd = 'look', offered = 0;
    for (let i = 0; i < 300; i++) {
      const r = game.command(cmd);
      const w = (r.lines as Line[]).filter((l) => l.opts?.length);
      const opts = w.at(-1)?.opts ?? [];
      if (opts.every((o) => /^choose /.test(o)) && opts.length >= 2) offered++;
      cmd = opts[0] ?? 'look';
    }
    expect(offered).toBeGreaterThan(2);
    expect(scenesPlayed(c)).toBeGreaterThan(2);
  }, 300_000);
});
