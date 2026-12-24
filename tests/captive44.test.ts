/**
 * Version 44 (round 17 playtests, issue 90): a captive is held only while a guard is in the room. With the guards all
 * out, the captive comes away at once; with one in, the guards must be dealt with first.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, CAPTIVE_V, EMPTY_V, type Need } from '../systems/quests.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { CreatureDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };

function find(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 20; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.N.type === 'rescue' && n.lair && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no rescue near the start of ' + seed);
}

/** Moves the clock on an hour at a time (keeping the job open) until the guards are, or aren't, at the lair. */
function until(c: Ctx, clock: { advance(ms: number): void }, q: { until: number; target?: string; creature?: string }, present: boolean): boolean {
  for (let h = 0; h < 24 * 6; h++) {
    const here = c.creatures.creaturesAt(...xyz(q.target!), c.clock.now()).some((k) => k.def.id === q.creature);
    if (here === present) return true;
    clock.advance(realMsFor(60)); q.until = c.clock.now() + realMsFor(24 * 60 * 3);
  }
  return false;
}

describe('version 44: captives held only while their guards are there', () => {
  it('the version gate', () => expect(CAPTIVE_V).toBe(44));

  for (const seed of ['lantern', 'moss', 'allquery-1']) it('with the guards out, the captive comes away at once (' + seed + ')', () => {
    // (from version 50 an empty camp is a choice instead: tests/empty50.test.ts)
    const { game, c, a, clock } = find(seed, EMPTY_V - 1);
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'rescue');
    if (!q) return;
    const L = ensureLife(c); L.hp = 9999;
    const C = c.registry.get<CreatureDef>('creatures', q.creature!)!;
    expect(C).toBeTruthy();
    if (!until(c, clock, q, false)) return;
    goTo(game, q.target!);
    const out = play(game, ['look', 'sing']).join(' ');
    expect(q.following).toBe(true);
    expect(out).toMatch(/before they come back/);
  });

  it('with a guard in the room, the captive is still held', () => {
    for (const seed of ['lantern', 'moss', 'allquery-1']) {
      const { game, c, a, clock } = find(seed);
      goTo(game, keyOf(a));
      play(game, ['talk', 'accept']);
      const q = game.player.quests!.find((x) => x.type === 'rescue');
      if (!q) continue;
      ensureLife(c).hp = 9999;
      if (!until(c, clock, q, true)) continue;
      goTo(game, q.target!);
      play(game, ['sing']);
      expect(q.following ?? false).toBe(false);
      return;
    }
  });
});
