/**
 * Version 50 (#340): the pacing director and a job's way no longer take turns. Two offers taken in turn between two rooms
 * are set aside after four steps; the director holds one place until it is reached, and stands down at night and while a
 * job is within a day of running out.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { TURNS_V, LOOP_STEPS_50, failed } from '../engine/next.js';
import { HOLD_AIM_V, DRIFT_TURNS, PRESS_MAX, driftOffer, offerFor, type DestinyState } from '../systems/destiny.js';
import { realMsFor } from '../engine/clock.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type Me = { destiny?: DestinyState & { pressed?: { from: number; n: number; to?: string } } };

/** A game at v50 with a destiny chosen long ago and nothing done toward it since, by day, where it offers a way to a place. */
function drifting() {
  for (const d of ['skill', 'wealth', 'artistry', 'power', 'renown', 'lineage']) for (let k = 0; k < 4; k++) {
    const { game, clock } = newGame('turns50-' + d + k, { startInTown: true });
    play(game, ['look', 'destiny ' + d]);
    const c = ctx(game), s = (c.player as Me).destiny!;
    for (let i = 0; i < 40 && c.phase() === 'night'; i++) clock.advance(realMsFor(30));
    c.player.turn = 400; s.chose = 2; s.marks = {}; delete s.pressed;
    const o = offerFor(c, s.id!);
    if (o?.to && c.phase() !== 'night') return { game, clock, c, s, o };
  }
  throw new Error('no destiny offering a way to a place here');
}

describe('version 50: the director and a job take no turns', () => {
  it('gates at 50', () => { expect(TURNS_V).toBe(50); expect(HOLD_AIM_V).toBe(50); expect(LOOP_STEPS_50).toBe(4); });

  it('sets two steps taken in turn aside after four steps', () => {
    for (const v of [50, 49]) {
      const { game } = newGame('turns50-loop', { fixedVersion: v });
      play(game, ['look', 'hints off']);
      const c = ctx(game), ex = c.world.exits(...c.pos());
      const pair = ([['n', 's', 'north', 'south'], ['e', 'w', 'east', 'west']] as const).find(([a, b]) => ex[a]?.to && !ex[a]!.blocked && c.world.exits(...(ex[a]!.to as [number, number, number]))[b]?.to);
      if (!pair) throw new Error('no two rooms to go between');
      play(game, ['go ' + pair[2], 'go ' + pair[3], 'go ' + pair[2], 'go ' + pair[3]]);
      expect(failed(c, 'go ' + pair[2])).toBe(v >= 50);
    }
  });

  it('holds one place until it is reached', () => {
    const { c, s, o } = drifting();
    expect(driftOffer(c)?.cmd).toBe(o.cmd);
    expect(s.pressed!.to).toBe(o.to);
    // another place held: this offer waits, spending the drift's presses
    s.pressed!.to = 'Somewhere Else';
    const n = s.pressed!.n;
    expect(driftOffer(c)).toBeNull();
    expect(s.pressed!.n).toBe(n + 1);
    // the drift's presses spent: quiet, and the held place let go
    s.pressed!.n = PRESS_MAX;
    expect(driftOffer(c)).toBeNull();
    expect(s.pressed!.to).toBeUndefined();
    c.player.turn = (c.player.turn ?? 0) + DRIFT_TURNS + 1;
    expect(driftOffer(c)?.cmd).toBe(o.cmd);
  });

  it('stands down at night and while a job is about to run out', () => {
    const { clock, c } = drifting();
    expect(driftOffer(c)).not.toBeNull();
    c.player.quests = [{ id: 'q', state: 'open', until: c.clock.now() + realMsFor(60) } as unknown as NonNullable<GameContext['player']['quests']>[number]];
    expect(driftOffer(c)).toBeNull();
    c.player.quests = [];
    for (let i = 0; i < 80 && c.phase() !== 'night'; i++) clock.advance(realMsFor(30));
    expect(c.phase()).toBe('night');
    expect(driftOffer(c)).toBeNull();
  });
});
