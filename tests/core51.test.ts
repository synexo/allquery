/**
 * The core loop, items 2 to 4 (generator v51): people with storylines (a want's turning point, its crisis, and an ending
 * that can fail and changes the town), a holding of the player's own (it costs, brings in and has problems to answer), and
 * expeditions, not trips (one tap between towns of the home country, and now and then a reason to go further).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { circuitOf } from '../systems/circuit.js';
import { ARC_V, ARC_CHEAPER, TRADE_KINDS, arcChance, arcMod, arcResult, castTown, wantKind, wantStage, STAGES } from '../systems/cast.js';
import { HOLD_COST, holdingBase, holdingOf } from '../systems/holding.js';
import { EXP_STOPS, expeditionOf } from '../systems/expedition.js';
import { homeRoadHooks, tripStopHooks } from '../systems/transport.js';
import { dayHooks } from '../systems/day.js';
import { DAY_START } from '../systems/day.js';
import { priceHooks, localCurrency, pay, playerAccount, worthIn } from '../engine/economy.js';
import { readyHooks } from '../engine/next.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join('\n');
const today = (c: Ctx) => Math.floor(worldDay(c.clock.now()));
const DAY = realMsFor(24 * 60);

function started(seed: string) {
  const r = newGame(seed);
  const c = ctxOf(r.game);
  r.game.command('look'); r.game.command('hints off'); r.game.command('wait');
  const C = circuitOf(c)!;
  const go = (at: string) => { const [x, y] = at.split(',').map(Number) as [number, number]; r.game.player.pos = [x, y, 0]; r.game.player.seen[x + ',' + y + ',0'] = 1; };
  return { ...r, c, C, go };
}
const castSt = (c: Ctx) => (c.player as unknown as { cast: { start?: number; arcs?: Record<string, Record<number, { o?: string }>> } }).cast;

describe('people with storylines (version 51)', () => {
  it('a want\'s ending is drawn once, likelier for the player\'s part in it, and can fail', () => {
    const { c, C } = started('arc-1');
    expect(c.version).toBeGreaterThanOrEqual(ARC_V);
    const folk = C.cast.filter((id) => id !== C.rival && castTown(c, C, id));
    expect(folk.length).toBeGreaterThan(1);
    const [a] = folk;
    const before = arcChance(c, a!);
    arcMod(c, a!, 0.2);
    expect(arcChance(c, a!)).toBeCloseTo(Math.min(0.92, before + 0.2));
    // (no ending before the last stage)
    expect(arcResult(c, a!, 0)).toBeUndefined();
    // many wants played out over many days: some are seen through and some come to nothing
    castSt(c).start = today(c) - 80;
    const ends: string[] = [];
    for (const id of folk) for (let r = 0; r < 6; r++) { const o = arcResult(c, id, r); if (o) ends.push(o); }
    expect(ends).toContain('won');
    expect(ends).toContain('lost');
    // kept once known
    const o0 = arcResult(c, folk[0]!, 0);
    castSt(c).arcs![folk[0]!]![0]!.o = o0;
    expect(arcResult(c, folk[0]!, 0)).toBe(o0);
  });

  it('a trade\'s want seen through makes its town\'s wares cheaper there', () => {
    for (const seed of ['arc-2', 'arc-3', 'arc-4', 'arc-5']) {
      const { c, C, go } = started(seed);
      const id = C.cast.find((x) => x !== C.rival && castTown(c, C, x) && TRADE_KINDS.includes(wantKind(c, x, 0)));
      if (!id) continue;
      castSt(c).start = today(c) - 20;
      const S = castSt(c);
      ((S.arcs ??= {})[id] ??= {})[0] = { o: 'won' };
      const t = castTown(c, C, id)!;
      go(t.x + ',' + t.y + ',0');
      c.player.turn = (c.player.turn ?? 0) + 1;
      const m = priceHooks.reduce((v, h) => v * h(c, { id: 'bread', tags: ['food'] } as never), 1);
      expect(m).toBeLessThanOrEqual(1 - ARC_CHEAPER + 1e-9);
      return;
    }
    throw new Error('no seed with a trade\'s want');
  });

  it('the middle of a want is a turning point and its last stage a crisis, each with its own choices', () => {
    for (const seed of ['arc-6', 'arc-7', 'arc-8', 'arc-9', 'arc-10']) {
      const { game, c, C, go } = started(seed);
      const id = C.cast.find((x) => x !== C.rival && castTown(c, C, x) && wantStage(c, x) === 0);
      if (!id) continue;
      // a day on, the want is at its middle stage: at their door, its turning point
      castSt(c).start = today(c) - 1;
      if (wantStage(c, id) !== 1) continue;
      go(id.slice('actor@'.length));
      const ls = game.command('look').lines;
      const t = text(ls);
      if (!/choose properly/.test(ls.flatMap((l) => l.opts ?? []).join(' ') + t)) continue;
      expect(t).toMatch(/properly/);
      const out = text(game.command('choose fetch').lines);
      expect(out).toMatch(/bring them round|comes back with you/);
      expect(STAGES).toBe(3);
      return;
    }
    throw new Error('no turning point shown');
  });
});

describe('a holding of your own (version 51)', () => {
  it('starts at home once married, brings in coin each day and has problems to answer', () => {
    for (const seed of ['hold-1', 'hold-2', 'hold-3', 'hold-4']) {
      const { game, c, C, go, clock } = started(seed);
      const sp = C.cast.find((x) => x !== C.rival && castTown(c, C, x));
      if (!sp) continue;
      const at = sp.slice('actor@'.length);
      (c.player as unknown as { household: unknown }).household = { spouse: { actor: sp, at, name: 'Spouse Name' }, children: [] };
      expect(holdingBase(c)?.at).toBe(at);
      pay(c, 'faucet:test', playerAccount(c.player.id), HOLD_COST[1]! * 3, localCurrency(c), 'test');
      go(at);
      const offer = readyHooks.map((h) => h(c)).find((o) => o?.cmd === 'start a holding');
      expect(offer).toBeTruthy();
      const w0 = worthIn(c, playerAccount(c.player.id), localCurrency(c));
      const built = text(game.command('start a holding').lines);
      expect(built).toMatch(/garden/);
      expect(holdingOf(c)?.level).toBe(1);
      expect(worthIn(c, playerAccount(c.player.id), localCurrency(c))).toBe(w0 - HOLD_COST[1]!);
      // away a few days, then back: what it brought in
      go(C.towns.find((t) => t.x + ',' + t.y + ',0' !== at)!.x + ',' + C.towns[0]!.y + ',0');
      clock.advance(DAY * 3);
      game.command('wait');
      go(at);
      const back = text(game.command('look').lines);
      expect(back).toMatch(/holding brought in|take what the holding made/);
      // a problem is a scene at the holding, answered with choices
      const H = holdingOf(c) as { problem?: { kind: string; day: number } };
      (H as { problem?: unknown }).problem = { kind: 'leak', day: today(c) };
      const seen = game.command('look').lines;
      expect(seen.flatMap((l) => l.opts ?? [])).toContain('choose mend');
      game.command('choose pay');
      expect(holdingOf(c)?.problem).toBeUndefined();
      return;
    }
    throw new Error('no seed with a cast member to marry');
  });
});

describe('expeditions, not trips (version 51)', () => {
  it('between towns of the home country a journey is one tap; now and then one goes further, with two stops on the way', () => {
    let posted = false;
    for (const seed of ['exp-1', 'exp-2', 'exp-3', 'exp-4', 'exp-5', 'exp-6']) {
      const { game, c, C, go } = started(seed);
      if (C.towns.length < 2) continue;
      const [a, b] = C.towns;
      expect(homeRoadHooks.some((h) => h(c, a!.x, a!.y, b!.x, b!.y))).toBe(true);
      c.player.turn = DAY_START;
      go(a!.x + ',' + a!.y + ',0');
      game.command('wait');
      const E = expeditionOf(c);
      if (!E) continue;
      posted = true;
      expect(tripStopHooks.map((h) => h(c, E.to.at))).toContain(EXP_STOPS);
      expect(dayHooks.map((h) => h(c)).some((p) => p?.kind === 'expedition')).toBe(true);
      // in its town, the expedition's end is a scene
      go(E.to.at);
      const ls = game.command('look').lines;
      const opts = ls.flatMap((l) => l.opts ?? []);
      expect(opts.some((o) => /^choose (search|word|home|buy|trade|learn)$/.test(o))).toBe(true);
      game.command(opts.find((o) => o.startsWith('choose '))!);
      expect(expeditionOf(c)).toBeNull();
      break;
    }
    expect(posted).toBe(true);
  });
});
