/**
 * Version 47 (round 27 playtest issue #266): world events near the player offer a role. In a town touched by a disaster,
 * an outbreak or a feast day, `lend a hand` takes part, once each, as a deed of its own kind that news and songs tell.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { deedsOf } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { ROLE_V, roleHere } from '../systems/events.js';
import { MIDDLE_TURNS } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');

/** A town square, and a day within the next lore year when something there offers a role. */
function withRole(seed: string) {
  for (let i = 0; i < 6; i++) {
    const { game, clock } = newGame(seed + '-' + i, { fixedVersion: 48 });
    play(game, ['look', 'hints off']);
    const c = ctx(game), [sx, sy] = c.pos();
    for (let r = 0; r <= 14; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !c.world.room(sx + dx, sy + dy, 0).settlement?.square) continue;
      c.player.pos = [sx + dx, sy + dy, 0];
      c.player.seen[c.key()] = 1;
      for (let d = 0; d < 60; d++) {
        if (roleHere(c)) return { game, clock, c };
        clock.advance(realMsFor(24 * 60));
      }
      break;
    }
  }
  throw new Error('no role found');
}

describe('version 47: world events offer a role (#266)', () => {
  it('lend a hand takes part once, as a deed told of its own kind', () => {
    const { game, c } = withRole('roles-1');
    expect(c.version).toBeGreaterThanOrEqual(ROLE_V);
    const r = roleHere(c)!;
    const before = deedsOf(c).length;
    const out = text(play(game, ['lend a hand']));
    expect(out).toMatch(/You (spend|keep)/);
    const d = deedsOf(c).slice(before).find((e) => e.who === c.player.id)!;
    expect(d).toBeTruthy();
    expect(r.kind === 'feast' ? d.act : d.form).toBe(r.kind === 'feast' ? 'celebrate' : r.kind === 'tend' ? 'tend' : 'relief');
    // once each
    expect(roleHere(c)?.id).not.toBe(r.id);
  });

  it('is offered as a tap where it can be taken', () => {
    const { game, c } = withRole('roles-2');
    const r = roleHere(c)!;
    c.player.turn = Math.max(c.player.turn, MIDDLE_TURNS);
    const all = text(play(game, ['wait']));
    if (r.kind !== 'feast' || !(c.player.tally?.art)) expect(all).toMatch(/lend a hand|compose/);
    expect(text(play(game, ['lend a hand']))).not.toMatch(/Nobody here needs a hand/);
  });
});
