/**
 * Version 51: the last three slips of the 5,000-turn run. Sick, no way is offered into a town shut against the sickness
 * (#452); out of fuel, "type refuel" only when something carried would fill it (#451); a
 * way round one creature keeps clear of every one it went round, and says why it stops before the choice it leaves (#455).
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { acceptable, unsafe } from '../engine/next.js';
import { barredTest, BARRED_V } from '../engine/route.js';
import { quarantineAt } from '../systems/alchemy.js';
import { fuelFor, FUEL_TIP_V, riding, ROUND_ALL_V, type TransportDef } from '../systems/transport.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const day = () => realMsFor(24 * 60);

describe('#452: no way into a town shut against your sickness', () => {
  it('sick beside a quarantined town, no journey or step into it is offered; well, it is', () => {
    let hit: { seed: string; rx: number; ry: number; d: number } | null = null;
    for (let s = 0; s < 6 && !hit; s++) {
      const { game } = newGame('quarantine-' + s); play(game, ['look']);
      const c = ctxOf(game), W = game.world, [sx, sy] = W.start(), [srx, sry] = W.regionCoords(sx, sy);
      for (let d = 0; d < 400 && !hit; d += 3) for (let dx = -6; dx <= 6 && !hit; dx++) for (let dy = -6; dy <= 6 && !hit; dy++) {
        const rx = srx + dx, ry = sry + dy;
        if (W.places.settlement(rx, ry) && quarantineAt(c, rx, ry, d)) hit = { seed: 'quarantine-' + s, rx, ry, d };
      }
    }
    expect(hit).not.toBeNull();
    const { game, clock } = newGame(hit!.seed); play(game, ['look']);
    const c = ctxOf(game);
    expect(c.version).toBeGreaterThanOrEqual(BARRED_V);
    clock.advance(day() * (hit!.d - worldDay(c.clock.now())) + realMsFor(60));
    const q = quarantineAt(c, hit!.rx, hit!.ry, worldDay(c.clock.now()))!;
    const S = game.world.places.settlement(hit!.rx, hit!.ry)!;
    let edge: { at: [number, number]; dir: string; cell: [number, number] } | null = null;
    for (const cell of S.cells) {
      const [x, y] = cell.split(',').map(Number) as [number, number];
      for (const [ox, oy] of [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]] as [number, number][]) {
        if (S.cells.includes(ox + ',' + oy) || !game.world.room(ox, oy, 0).exists || game.world.room(ox, oy, 0).settlement) continue;
        const ex = game.world.exits(ox, oy, 0);
        const d = Object.keys(ex).find((k) => ex[k]!.to && ex[k]!.to![0] === x && ex[k]!.to![1] === y);
        if (d) { edge = { at: [ox, oy], dir: d, cell: [x, y] }; break; }
      }
      if (edge) break;
    }
    expect(edge).not.toBeNull();
    game.player.pos = [edge!.at[0], edge!.at[1], 0];
    for (const k of S.cells) game.player.seen[k + ',0'] = 1;
    const step = { cmd: 'go ' + ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[edge!.dir.charAt(0)]! };
    const trip = { cmd: 'travel to ' + S.name.toLowerCase() };
    c.player.sick = undefined;
    expect(barredTest(c)).toBeNull();
    expect(unsafe(c, [edge!.cell[0], edge!.cell[1], 0])).toBe(false);
    c.player.sick = { disease: q.outbreak.disease.id, since: c.clock.now(), until: c.clock.now() + day() * 5 };
    c.player.turn++;
    expect(barredTest(c)?.([edge!.cell[0], edge!.cell[1], 0])).toBe(true);
    expect(unsafe(c, [edge!.cell[0], edge!.cell[1], 0])).toBe(true);
    expect(acceptable(c, step)).toBe(false);
    expect(acceptable(c, trip)).toBe(false);
    // slipping past unseen, the town is the player's to try
    c.player.sneaking = true; c.player.turn++;
    expect(barredTest(c)).toBeNull();
  });
});

describe('#451: out of fuel, refuel is offered only with fuel to hand', () => {
  function dry(fixedVersion?: number) {
    const { game } = newGame('fuel-51', { startInTown: false, ...(fixedVersion ? { fixedVersion } : {}) });
    play(game, ['look', 'hints off']);
    const c = ctxOf(game), id = 'test:buggy';
    c.record({ op: 'spawn', id, kind: 'dune buggy', at: c.key(), v: c.version, source: 'faucet:test' });
    c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
    c.record({ op: 'set', id, prop: 'fuel', value: { n: 0, t: c.clock.now() } });
    play(game, ['ride dune buggy']);
    expect(riding(c)).not.toBeNull();
    const ex = c.world.exits(...c.pos());
    const d = ['n', 's', 'e', 'w'].find((k) => ex[k]?.to && !ex[k]!.blocked && ex[k]!.to![2] === 0)!;
    return { game, c, go: 'go ' + ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d] };
  }
  it('with nothing it runs on, the line says what it takes, any one of them, and names no command', () => {
    const { game, c, go } = dry();
    expect(c.version).toBeGreaterThanOrEqual(FUEL_TIP_V);
    const out = play(game, [go]).join('\n');
    expect(out).toMatch(/out of fuel, and you carry nothing it runs on/);
    expect(out).not.toMatch(/Type refuel/);
    const refused = play(game, ['refuel']).join('\n');
    expect(refused).toMatch(/It needs /);
    expect(refused).not.toMatch(/ and a /);
  });
  it('with fuel carried, it says to refuel, and refuel works', () => {
    const { game, c, go } = dry();
    const T = c.registry.get<TransportDef>('transports', 'dune buggy')!, K = fuelFor(c, T)!;
    c.record({ op: 'spawn', id: 'test:can', kind: K.id, at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer('test:can', c.key(), c.invKey);
    const out = play(game, [go]).join('\n');
    expect(out).toMatch(/Type refuel to fill it from your pack/);
    expect(play(game, ['refuel']).join('\n')).not.toMatch(/nothing the/);
  });
  it('older games keep the old line', () => {
    const { game, go } = dry(FUEL_TIP_V - 1);
    expect(play(game, [go]).join('\n')).toMatch(/Type refuel with fuel in your pack/);
  });
});

describe('#455: a way round keeps clear of every creature it went round', () => {
  type L = { s?: string; opts?: string[]; t?: string };
  function run(seed: string, fixedVersion?: number) {
    const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
    const c = ctxOf(game);
    let cmd = 'look', also = 0, late = 0, rounds = 0;
    for (let i = 0; i < 400; i++) {
      const r = game.command(cmd).lines as L[];
      if (/^travel to .* around /.test(cmd)) {
        rounds++;
        const j = c.player.journey;
        // a stop on a way round names the rooms it went round before, so the next way round keeps clear of them too
        if (j?.also?.length) { also++; expect(j.also).not.toContain(j.avoid); }
      }
      const si = r.findIndex((l) => l.t === 'suggest'), li = r.findIndex((l) => /not for now/.test(l.s ?? ''));
      if (/^travel /.test(cmd) && si >= 0 && li > si) late++;
      const w = r.filter((l) => l.opts?.length);
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
    return { also, late, rounds };
  }
  it('keeps what it went round, and closes before the choice', () => {
    expect(ROUND_ALL_V).toBe(51);
    const now = run('lantern');
    expect(now.rounds).toBeGreaterThan(0);
    expect(now.also).toBeGreaterThan(0);
    expect(now.late).toBe(0);
  }, 300_000);
  it('older games go round only the last one', () => {
    expect(run('lantern', ROUND_ALL_V - 1).also).toBe(0);
  }, 300_000);
});
