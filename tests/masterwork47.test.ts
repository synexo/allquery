/**
 * Version 47 (round 27 playtest issue #261): the masterwork is a project the player can see coming. With all four parts
 * of its plan in hand (a sure hand, something to make it with, a field study of the subject, a town that knows the
 * player's name) the work is a masterwork; the plan is said after a work, and a work about someone here pleases them.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { recordDeed } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { practise, skillLevel } from '../engine/body.js';
import { opinion } from '../engine/opinion.js';
import { PLAN_CRAFT, PLAN_V, masterworkPlan, planWords } from '../systems/lore.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');

function atSquare(seed: string, person = false) {
  for (let i = 0; i < 8; i++) {
    const { game, clock } = newGame(seed + '-' + i, { fixedVersion: 48 });
    play(game, ['look', 'hints off']);
    const c = ctx(game), [sx, sy] = c.pos();
    for (let r = 0; r <= 14; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const rm = c.world.room(sx + dx, sy + dy, 0);
      if (!rm.settlement?.square || (person && !rm.actor?.person)) continue;
      c.player.pos = [sx + dx, sy + dy, 0];
      c.player.seen[c.key()] = 1;
      return { game, clock, c };
    }
  }
  throw new Error('no square found');
}
let n = 0;
function give(c: GameContext, kind: string): void {
  const id = 'test:mw:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
}

describe('version 47: the masterwork as a visible project (#261)', () => {
  it('the plan says what is missing, and with all of it the work is a masterwork', () => {
    const { game, clock, c } = atSquare('plan-1');
    expect(c.version).toBeGreaterThanOrEqual(PLAN_V);
    expect(masterworkPlan(c).filter((p) => p.met).length).toBe(0);
    expect(planWords(c)).toMatch(/you have 0 of 4: still a sure hand/);
    for (let i = 0; i < 400 && skillLevel(c.registry, c.player, 'craft') < PLAN_CRAFT; i++) practise(c.registry, c.player, 'craft', 1);
    give(c, 'reed');
    (c.player as { studies?: { about: string; day: number }[] }).studies = [{ about: 'the heron', day: 0 }];
    for (let i = 0; i < 3; i++) recordDeed(c, 'finish-need', 'a neighbour ' + i);
    for (let h = 0; h < 6; h++) { clock.advance(realMsFor(20)); c.player.turn++; }
    expect(masterworkPlan(c).every((p) => p.met)).toBe(true);
    const r = text(play(game, ['compose a song about the heron with reed']));
    expect(r).toMatch(/masterwork/);
  });

  it('a work about someone here pleases them, once', () => {
    const { game, c } = atSquare('plan-2', true);
    const a = c.actorHere()!, first = a.name.split(/[ ,]/)[0]!;
    const before = opinion(c, a.id);
    const r = text(play(game, ['compose a song about ' + first]));
    expect(r).toMatch(/is pleased with it/);
    expect(opinion(c, a.id)).toBeGreaterThan(before);
    expect(r).toMatch(/A masterwork wants four things/);
  });
});
