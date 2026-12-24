/**
 * Version 50 (issue #346): what meets a fetch or a repair must have every tag it wants and never be coin, a tool kept for
 * use, or (for a repair) something to eat; and `accept` takes the need just stated, not one a new week put first since.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { MATCH_V, meets, needOf } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { NeedDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
let k = 0;
function thing(c: Ctx, kind: string) {
  const id = 'test:' + kind + ':' + k++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  return c.world.object(id)!;
}

describe('version 50: the right thing for a need, and the need just stated', () => {
  it('gates at 50', () => expect(MATCH_V).toBe(50));

  it('a repair kit is no medicine, a merit token no part, a ration pack no part; before 50 they were', () => {
    for (const [v, want] of [[MATCH_V, false], [MATCH_V - 1, true]] as const) {
      const { game } = newGame('moss', { fixedVersion: v });
      const c = ctxOf(game);
      const N = (id: string) => c.registry.require<NeedDef>('needs', id);
      expect(meets(c, thing(c, 'repair kit'), N('need-medicine'))).toBe(want);
      expect(meets(c, thing(c, 'merit token'), N('repair-circuit'))).toBe(want);
      expect(meets(c, thing(c, 'ration pack'), N('repair-circuit'))).toBe(want);
    }
  });

  it('something with the tags and nothing kept for use still does', () => {
    const { game } = newGame('moss');
    const c = ctxOf(game);
    const N = c.registry.require<NeedDef>('needs', 'repair-circuit');
    const K = c.registry.all<{ id: string; tags?: string[]; nourish?: unknown }>('kinds')
      .find((x) => (x.tags ?? []).includes('tech') && !x.nourish && !(x.tags ?? []).some((t) => ['tool', 'currency', 'food', 'drink'].includes(t)));
    expect(K).toBeTruthy();
    expect(meets(c, thing(c, K!.id), N)).toBe(true);
  });

  it('accept never takes on a need other than the one just stated', () => {
    let tried = 0;
    for (const seed of ['moss', 'lantern', 'copper', 'allquery-1']) {
      const r = newGame(seed);
      play(r.game, ['look', 'hints off']);
      const c = ctxOf(r.game), [sx, sy] = c.world.start();
      let found: Actor | null = null;
      for (let x = sx - 20; x <= sx + 20 && !found; x++) for (let y = sy - 20; y <= sy + 20 && !found; y++) {
        const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
        if (a && n && !n.met && !n.failed) found = a;
      }
      if (!found) continue;
      const [x, y, z] = keyOf(found).split(',').map(Number) as [number, number, number];
      r.game.player.pos = [x, y, z];
      play(r.game, ['talk']);
      const t0 = c.clock.now(), stated = needOf(c, found, t0)!;
      // on to a time when the need first in line is another
      let moved = false;
      for (let h = 0; h < 24 * 14 && !moved; h++) {
        r.clock.advance(realMsFor(60));
        const n = needOf(c, found);
        moved = !!n && (n.N.id !== stated.N.id || n.epoch !== stated.epoch);
      }
      if (!moved) continue;
      r.game.player.pos = [x, y, z];
      const said = play(r.game, ['accept']).join(' ');
      if (!(r.game.player.quests ?? []).some((q) => q.actor === found!.id)) expect(said).toMatch(/moved on|nothing for you|nobody/);
      for (const q of r.game.player.quests ?? []) if (q.actor === found.id) expect([q.need, q.epoch]).toEqual([stated.N.id, stated.epoch]);
      tried++;
    }
    expect(tried).toBeGreaterThan(0);
  });
});
