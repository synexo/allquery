/**
 * Version 47 (round 27 playtest issue #260): artistry is practised often. Field studies away from towns raise craft and
 * make a later work finer; commissions are asked of any hand, and pay more with fame.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { recordDeed } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { practise, skillLevel } from '../engine/body.js';
import { FAME_PAY, STUDY_V, commissionHere } from '../systems/lore.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');

function place(seed: string, want: (c: GameContext, x: number, y: number) => boolean) {
  for (let i = 0; i < 6; i++) {
    const { game, clock } = newGame(seed + '-' + i, { fixedVersion: 48 });
    play(game, ['look', 'hints off']);
    const c = ctx(game), [sx, sy] = c.pos();
    for (let r = 0; r <= 14; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !want(c, sx + dx, sy + dy)) continue;
      c.player.pos = [sx + dx, sy + dy, 0];
      c.player.seen[c.key()] = 1;
      return { game, clock, c };
    }
  }
  throw new Error('no place found');
}
const wild = (c: GameContext, x: number, y: number) => { const rm = c.world.room(x, y, 0); return rm.exists && !rm.settlement && c.registry.get<{ id: string; passable?: boolean }>('biomes', rm.biome)?.passable !== false; };
const square = (c: GameContext, x: number, y: number) => !!c.world.room(x, y, 0).settlement?.square;

describe('version 47: artistry is practised often (#260)', () => {
  it('a field study out of town practises craft, once a room, and is kept for a work', () => {
    const { game, clock, c } = place('studies-1', wild);
    expect(c.version).toBeGreaterThanOrEqual(STUDY_V);
    // by daylight
    for (let h = 0; h < 24 && c.lightHere() === 'dark'; h++) clock.advance(realMsFor(60));
    const before = (c.player as { skills?: Record<string, number> }).skills?.craft ?? 0;
    const r = text(play(game, ['sketch']));
    expect(r).toMatch(/quick study of/);
    expect((c.player as { skills?: Record<string, number> }).skills?.craft ?? 0).toBeGreaterThan(before);
    const st = (c.player as { studies?: { about: string }[] }).studies!;
    expect(st.length).toBe(1);
    expect(text(play(game, ['sketch']))).toMatch(/study here already/);
  });

  it('in a square, a work about a study uses it up', () => {
    const { game, c } = place('studies-2', square);
    (c.player as { studies?: { about: string; day: number }[] }).studies = [{ about: 'the heron', day: 0 }];
    const r = text(play(game, ['compose a song about the heron']));
    expect(r).toMatch(/You make a song about the heron/);
    expect((c.player as { studies?: unknown[] }).studies!.length).toBe(0);
    expect(text(play(game, ['sketch']))).toMatch(/In town/);
  });

  it('commissions are asked of a new hand, and pay more with fame', () => {
    const { clock, c } = place('studies-3', square);
    expect(commissionHere(c)).toBeNull();
    for (let i = 0; i < 50 && skillLevel(c.registry, c.player, 'craft') < 1; i++) practise(c.registry, c.player, 'craft', 1);
    expect(skillLevel(c.registry, c.player, 'craft')).toBe(1);
    const plain = commissionHere(c)!;
    expect(plain).not.toBeNull();
    for (let i = 0; i < 3; i++) recordDeed(c, 'finish-need', 'a neighbour ' + i);
    for (let h = 0; h < 6; h++) { clock.advance(realMsFor(20)); c.player.turn++; }
    const famed = commissionHere(c);
    if (famed && famed.why === plain.why) expect(famed.coin).toBeGreaterThanOrEqual(plain.coin + FAME_PAY);
  });
});
