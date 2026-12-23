/**
 * Version 47 (#183): at the house of a watch not yet kept, the watch is offered (`wait`), not another job's way.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, WATCHED_V } from '../systems/quests.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import { shopOf } from '../systems/town.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
type Line = { t: string; s?: string; opts?: string[] };
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { g.player.pos = xyz(k); g.player.seen[k] = 1; };

/** A watch and one other job with a place to go, both taken on, the player back at the watch's house. */
function two(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 21; d++) {
    let watch: Actor | null = null, other: Actor | null = null;
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (!a || !n || n.met || n.failed || c.clock.now() >= n.ends) continue;
      // (a keeper's house offers provisions first, which is fine: this is about other jobs)
      if (n.N.type === 'guard' && !watch && !shopOf(c, a)) watch = a;
      else if (['recover', 'rescue', 'cull', 'investigate'].includes(n.N.type) && n.target && !other) other = a;
    }
    if (watch && other) {
      goTo(r.game, keyOf(other)); play(r.game, ['talk', 'accept']);
      goTo(r.game, keyOf(watch)); play(r.game, ['talk', 'accept']);
      const qs = r.game.player.quests ?? [];
      if (qs.some((q) => q.type === 'guard' && q.state === 'open') && qs.filter((q) => q.state === 'open').length >= 2) return { ...r, c, watch };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  return null;
}

describe('version 47: at a watch\'s house the watch comes first', () => {
  it('the version gate', () => expect(WATCHED_V).toBe(47));

  it('with another job open, the tap at the house is to wait, and no other job\'s way is offered', () => {
    for (const seed of ['lantern', 'moss', 'allquery-1', 'copper', 'ember']) {
      const f = two(seed);
      if (!f) continue;
      ensureLife(f.c).hunger = 10; ensureLife(f.c).thirst = 10; ensureLife(f.c).hp = 9999;
      const ls = f.game.command('look').lines as Line[];
      const taps = ls.flatMap((l) => l.opts ?? []);
      expect(taps, ls.map((l) => l.s).join('\n')).toContain('wait');
      expect(ls.some((l) => /trouble/.test(l.s ?? '') && (l.opts ?? []).some((o) => /^(go|travel to) /.test(o)))).toBe(false);
      return;
    }
    throw new Error('no watch beside another job');
  });
});
