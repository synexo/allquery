/**
 * Version 48 (issue #255): when every way from here is one the game warned of (a trap's sign, a hazard, something that
 * would likely win), the stroll doesn't walk into it unsaid: hurt, it offers a rest; else a wait; else the step, saying so.
 * Round 27: at 8 of 22 health, below ground with signs on every side, a stroll tap led into a signed steam jet.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { SIGNED_V, wander } from '../engine/next.js';
import { limits } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

/** A game out in the open, with every way from here marked by a trap's sign. */
function ringed(fixedVersion?: number) {
  for (const seed of ['allquery-1', 'lantern', 'copper', 'moss']) {
    const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(game, ['look']);
    const c = ctx(game), [x0, y0] = c.pos();
    for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
      const [x, y] = [x0 + dx, y0 + dy];
      const r = c.world.room(x, y, 0);
      if (!r.exists || r.settlement || c.calendar.hazardAt(x, y, 0) || c.actorHere()) continue;
      const ex = c.world.exits(x, y, 0), ways = Object.keys(ex).filter((d) => ex[d]?.to && !ex[d]!.blocked && d !== 'd' && d !== 'u');
      if (ways.length < 2 || c.creatures.creaturesAt(x, y, 0, c.clock.now()).length) continue;
      c.player.pos = [x, y, 0];
      if (c.actorHere()) continue;
      c.player.signs = Object.fromEntries(ways.map((d) => [ex[d]!.to!.join(','), 1 as const]));
      (c.player.tally ??= {})['offered-status'] = 1;
      c.player.turn = 400;
      c.player.recent = ['look'];
      return c;
    }
  }
  throw new Error('no open room found');
}

describe('version 48: no stroll into a way the game warned of', () => {
  it('gates at 48 and has its words', () => {
    expect(SIGNED_V).toBe(48);
    const c = ringed();
    for (const id of ['next.warned.rest', 'next.warned.wait', 'next.warned.go']) expect(c.registry.get('phrases', id), id).toBeTruthy();
  });

  it('hurt, ringed by warnings, the stroll offers a rest, not a step (and did before 48)', () => {
    // (hurt as round 27 was, 8 of 22: below the point where the mend offer comes first)
    const hurt = (c: GameContext) => { c.player.body!.hp = Math.floor(limits(c).hp * 0.45); return c; };
    const c = hurt(ringed()), o = wander(c);
    expect(o?.cmd).toBe('rest');
    expect(o?.say).toMatch(/warned/);
    const old = wander(hurt(ringed(SIGNED_V - 1)));
    expect(old?.cmd, 'the stroll before 48').toMatch(/^go /);
  });

  it('whole, ringed by warnings, a wait comes first, then a step that says what it walks into', () => {
    const c = ringed(), o = wander(c);
    expect(o?.cmd).toBe('wait');
    c.player.recent = ['wait'];
    const o2 = wander(c);
    expect(o2?.cmd).toMatch(/^go /);
    expect(o2?.say).toMatch(/warned/);
  });

  it('with an unwarned way open, the stroll takes it as before', () => {
    const c = ringed(), ex = c.world.exits(...c.pos());
    const d = Object.keys(ex).find((k) => ex[k]?.to && !ex[k]!.blocked && k !== 'u' && k !== 'd')!;
    delete c.player.signs![ex[d]!.to!.join(',')];
    const o = wander(c);
    expect(o?.say ?? '').not.toMatch(/warned/);
  });
});
