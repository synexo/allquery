/**
 * Version 49 (round 28, #319, step 1): a pacing director. After a stretch with no step toward the destiny aimed at, the
 * destiny's offer is the turn's one tap, said with the aim, unless there is something to do here; it presses only so
 * often in one drift, and never on someone hurt or ill.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { DIRECT_V, aimHooks, direct, type Offer } from '../engine/next.js';
import { DRIFT_V, DRIFT_TURNS, PRESS_MAX, driftOffer, offerFor, type DestinyState } from '../systems/destiny.js';
import { limits } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type Me = { destiny?: DestinyState & { pressed?: { from: number; n: number } } };

/** A game at v49 with a destiny chosen long ago and nothing done toward it since, standing where it offers something. */
function drifting() {
  for (const d of ['skill', 'wealth', 'artistry', 'power', 'renown', 'lineage']) {
    const { game } = newGame('direct49-' + d, { startInTown: true });
    play(game, ['look', 'destiny ' + d]);
    const c = ctx(game), s = (c.player as Me).destiny!;
    c.player.turn = 400; s.chose = 2; s.marks = {}; delete s.pressed;
    if (offerFor(c, s.id!)) return { game, c, s };
  }
  throw new Error('no destiny with an offer here');
}

describe('version 49: a pacing director', () => {
  it('gates at 49', () => { expect(DIRECT_V).toBe(49); expect(DRIFT_V).toBe(49); });

  it('says nothing until the run has drifted, then offers the destiny with the aim, the lead said once', () => {
    const { c, s } = drifting();
    s.chose = 200;
    c.player.turn = 200 + DRIFT_TURNS - 1;
    expect(driftOffer(c)).toBeNull();
    c.player.turn = 200 + DRIFT_TURNS + 10;
    const o = driftOffer(c);
    expect(o).not.toBeNull();
    expect(o!.say).toMatch(/^It has been a while since anything brought you nearer to your aim, to /);
    expect(driftOffer(c)!.say).not.toMatch(/^It has been a while/);
    // a step toward it starts a fresh count
    s.marks[s.id!] = { first: c.player.turn };
    expect(driftOffer(c)).toBeNull();
  });

  it('presses at most PRESS_MAX times in one drift, then keeps quiet', () => {
    const { c } = drifting();
    let n = 0;
    for (let i = 0; i < PRESS_MAX + 5; i++) if (driftOffer(c)) n++;
    expect(n).toBe(PRESS_MAX);
    c.player.turn = (c.player.turn ?? 0) + 1;
    expect(driftOffer(c)).toBeNull();
  });

  it('never presses on someone hurt, or in a game before 49', () => {
    const { c } = drifting();
    c.player.body!.hp = Math.floor(limits(c).hp / 2);
    expect(driftOffer(c)).toBeNull();
    const { c: c2 } = drifting();
    (c2 as { version: number }).version = 48;
    expect(driftOffer(c2)).toBeNull();
  });

  it('takes the turn over walks elsewhere, but not over something to do here', () => {
    const { game } = newGame('direct49-turn', { startInTown: true });
    play(game, ['look']);
    const c = ctx(game);
    const hook = (): Offer => ({ cmd: 'inventory', say: 'Your aim: see what you carry.' });
    aimHooks.push(hook);
    try {
      const walks: Line[] = [{ t: 'suggest', s: 'You could try: go north, toward a sight.', opts: ['go north'] }];
      expect(direct(c, walks)).toBe(true);
      expect(walks[0]!.opts).toBeUndefined();
      expect(walks[walks.length - 1]).toMatchObject({ t: 'suggest', opts: ['inventory'] });
      const here: Line[] = [{ t: 'suggest', s: 'You spot a lantern.', opts: ['take lantern', 'travel to somewhere'] }];
      expect(direct(c, here)).toBe(false);
      expect(here).toHaveLength(1);
      expect(here[0]!.opts).toEqual(['take lantern', 'travel to somewhere']);
    } finally { aimHooks.splice(aimHooks.indexOf(hook), 1); }
  });
});
