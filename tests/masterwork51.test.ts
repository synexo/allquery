/**
 * Version 51 (#432, from #318): a masterwork is rare and named. Without its plan a work is at most fine, however sure the
 * hand; with the plan met it is a masterwork only on a good day's hand (a near miss keeps the study and says so); its name
 * is in its form's own style; a rough or fine work shows it in the square; and the last work done for someone is a subject.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { recordDeed } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { practise, skillLevel } from '../engine/body.js';
import { PLAN_CRAFT, RARE_V, jobSubject, madeWorks, masterworkPlan, styledName, workChoices } from '../systems/lore.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');
const DAY = realMsFor(24 * 60);

function atSquare(seed: string) {
  for (let i = 0; i < 8; i++) {
    const { game, clock } = newGame(seed + '-' + i);
    play(game, ['look', 'hints off']);
    const c = ctx(game), [sx, sy] = c.pos();
    for (let r = 0; r <= 14; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const rm = c.world.room(sx + dx, sy + dy, 0);
      if (!rm.settlement?.square) continue;
      c.player.pos = [sx + dx, sy + dy, 0];
      c.player.seen[c.key()] = 1;
      return { game, clock, c };
    }
  }
  throw new Error('no square found');
}
let n = 0;
function give(c: GameContext, kind: string): void {
  const id = 'test:mw51:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
}
const studies = (c: GameContext) => ((c.player as { studies?: { about: string; day: number }[] }).studies ??= []);

describe('version 51: a masterwork that is rare and named (#432)', () => {
  it('gates at the open version', () => expect(RARE_V).toBe(51));

  it('without the plan, the surest hand makes fine work at most', () => {
    const { game, clock, c } = atSquare('rare-1');
    for (let i = 0; i < 2000 && skillLevel(c.registry, c.player, 'craft') < 9; i++) practise(c.registry, c.player, 'craft', 1);
    let masters = 0, fine = 0;
    for (let d = 0; d < 20; d++) {
      const r = text(play(game, ['compose a song about the rain ' + d]));
      if (/it is a masterwork/.test(r)) masters++;
      if (/fine work/.test(r)) fine++;
      clock.advance(DAY);
    }
    expect(masters).toBe(0);
    expect(fine).toBeGreaterThan(0);
  });

  it('with the plan met, a masterwork comes on a good day, a near miss keeps the study, and the name has its form\'s style', () => {
    const { game, clock, c } = atSquare('rare-2');
    for (let i = 0; i < 400 && skillLevel(c.registry, c.player, 'craft') < PLAN_CRAFT; i++) practise(c.registry, c.player, 'craft', 1);
    for (let i = 0; i < 3; i++) recordDeed(c, 'finish-need', 'a neighbour ' + i);
    for (let h = 0; h < 6; h++) { clock.advance(realMsFor(20)); c.player.turn++; }
    let got = '', near = 0;
    for (let d = 0; d < 30 && !got; d++) {
      give(c, 'reed');
      if (!studies(c).length) studies(c).push({ about: 'the heron', day: 0 });
      expect(masterworkPlan(c).every((p) => p.met)).toBe(true);
      const r = text(play(game, ['compose a ballad about the heron with reed']));
      if (/it is a masterwork/.test(r)) got = r;
      else if (/hand was not quite there today/.test(r)) { near++; expect(studies(c).length).toBe(1); }
      clock.advance(DAY);
    }
    expect(got).toMatch(/they call it (?:The Ballad of Heron|A Ballad for Heron)\./);
    expect(near).toBeLessThan(30);
  });

  it('names follow the form', () => {
    const { c } = atSquare('rare-3');
    expect(styledName(c, 'poem', 'the heron', 'k1')).toMatch(/^(?:Lines on|Verses for) Heron$/);
    expect(styledName(c, 'mask', 'Riatan', 'k2')).toMatch(/^The (?:Mask|Face) of Riatan$/);
    expect(styledName(c, 'nothing', 'the heron', 'k3')).toBe('The Heron');
  });

  it('a rough or fine work shows it in the square', () => {
    const { game, clock, c } = atSquare('rare-4');
    for (let d = 0; d < 6; d++) { play(game, ['compose a song about the rain ' + d]); clock.advance(DAY); }
    const qs = madeWorks(c, c.key()).map((w) => w.quality);
    const look = text(play(game, ['look']));
    if (qs.slice(-2).includes(0)) expect(look).toMatch(/You made a rough song here/);
    if (qs.slice(-2).includes(2)) expect(look).toMatch(/You made a fine song here/);
  });

  it('the last work done for someone is a subject for a work', () => {
    const { c } = atSquare('rare-5');
    expect(jobSubject(c)).toBeNull();
    recordDeed(c, 'finish-need', 'Riatan', undefined, 'rescue');
    expect(jobSubject(c)).toBe('the rescue of Riatan');
    expect(workChoices(c).some((w) => / about the rescue of Riatan$/.test(w))).toBe(true);
  });
});
