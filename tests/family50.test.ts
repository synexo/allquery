/**
 * Version 50 (round 29, lineage after the wedding): a married player whose aim is a household keeps near home. A job that
 * lies far from home says so and is never the tap, a journey doesn't stop for someone whose job lies far from it, and
 * the director's piece is a family aim: the way home from afar.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { FAMILY_V, pieceFor, type DestinyState } from '../systems/destiny.js';
import { ANCHOR_V, HOME_REACH, anchorOf, farFromAnchor, needOf } from '../systems/quests.js';
import { ARRIVED_V, journeyOn } from '../engine/next.js';
import type { Household } from '../systems/household.js';
import { worldDay } from '../engine/calendar.js';
import type { Actor } from '../engine/world.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type P = { household?: Household; destiny?: DestinyState };

/** A lineage player, wed to someone whose home is `at` (a room key), standing where they are. */
function wed(C: GameContext, a: Actor, at: string) {
  const day = Math.floor(worldDay(C.clock.now()));
  (C.player as P).household = { spouse: { actor: a.id, name: a.name, gen: a.gen ?? 0, day, at } };
}

/** A game in a start town with lineage chosen, and someone near with a need. */
function nearNeed(fixedVersion?: number) {
  for (let i = 0; i < 30; i++) {
    const { game } = newGame('family50-' + i, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
    play(game, ['hints off', 'look', 'destiny lineage']);
    const C = ctx(game), [x, y] = C.pos();
    for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) {
      const a = C.world.room(x + dx, y + dy, 0).actor;
      const n = a?.person ? needOf(C, a) : null;
      const near = !n?.target || ((t) => Math.max(Math.abs(t[0]! - x - dx), Math.abs(t[1]! - y - dy)))(n.target.split(',').map(Number)) <= 8;
      if (a && n && near && !n.met && !n.failed && C.clock.now() < n.ends) return { game, C, a, at: (x + dx) + ',' + (y + dy) + ',0' };
    }
  }
  throw new Error('no one near with a need');
}

describe('version 50: lineage after the wedding keeps near home', () => {
  it('gates at 50', () => {
    expect([FAMILY_V, ANCHOR_V, ARRIVED_V]).toEqual([50, 50, 50]);
  });

  it('a job far from home says so and offers no accept; near home it is taken on as before', () => {
    // (at version 50: from 51, #410, a job a short walk from where the player stands is offered even far from home)
    const { game, C, a, at } = nearNeed(50);
    const spouse = a;
    const [x, y] = at.split(',').map(Number) as [number, number];
    // home far off: the job here lies far from it
    wed(C, spouse, (x + HOME_REACH + 20) + ',' + y + ',0');
    expect(anchorOf(C)).toBeTruthy();
    expect(farFromAnchor(C, needOf(C, a)!)).toBeTruthy();
    C.player.pos = [x, y, 0];
    const far = game.command('talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase());
    const text = far.lines.map((l) => l.s).join('\n');
    expect(text).toMatch(/far from home/);
    expect(text).not.toMatch(/Type accept/);
    expect(far.lines.some((l) => (l as { opts?: string[] }).opts?.includes('accept'))).toBe(false);
    // home here: the same job is near home, and offered
    wed(C, spouse, at);
    expect(farFromAnchor(C, needOf(C, a)!)).toBeUndefined();
  });

  it('not married, or another aim: nothing is kept near', () => {
    const { C, a, at } = nearNeed();
    // (from version 51 the home country keeps jobs near its home town for everyone: systems/circuit.ts)
    const home = (C.player as { circuit?: { towns: { x: number; y: number }[] } }).circuit?.towns[0];
    const none = home ? home.x + ',' + home.y + ',0' : undefined;
    expect(anchorOf(C)?.at).toBe(none);
    wed(C, a, at);
    expect(anchorOf(C)?.at).toBe(at);
    (C.player as P).destiny!.id = 'wealth';
    expect(anchorOf(C)?.at).toBe(none);
  });

  it('far from home, the director\'s piece is the way home', () => {
    const { C, a } = nearNeed();
    const [x, y] = C.pos();
    wed(C, a, x + ',' + y + ',0');
    C.player.pos = [x + 12, y, 0];
    const o = pieceFor(C, 'lineage');
    expect(o?.cmd).toBe('travel to home');
    expect(o?.say).toMatch(/at home in/);
    // at home, no way home
    C.player.pos = [x, y, 0];
    expect(pieceFor(C, 'lineage')?.cmd).not.toBe('travel to home');
  });

  it('a journey that came to its place is not offered again after a step on', () => {
    const { C, a } = nearNeed();
    const [x, y] = C.pos();
    wed(C, a, x + ',' + y + ',0');
    const home = x + ',' + y + ',0', t = C.player.turn ?? 0;
    C.player.journey = { to: home, avoid: '', turn: t - 1, name: 'home' };
    C.player.recent = ['travel to home', 'go north'];
    C.player.trail = [...(C.player.trail ?? []), home, x + ',' + (y + 1) + ',0'];
    C.player.pos = [x, y + 1, 0];
    expect(journeyOn(C)).toBeNull();
  });
});
