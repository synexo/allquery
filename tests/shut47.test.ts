/**
 * Version 47 (issue #226): a way that refused a step from here is never offered again from here, whoever offers it.
 * A hazard's way out was offered into a locked door 32 times, until the player died.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { SHUT_V, STUCK_TURNS, failed, noteBefore, offerNext } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const outTap = (out: Line[]) => out.filter((l) => typeof l.s === 'string' && /out of it/.test(l.s)).flatMap((l) => l.opts ?? [])[0];

/** A player standing on ground that hurts, offered a way out of it. */
function inHazard(seed: string, fixedVersion?: number): { c: GameContext; tap: string } | undefined {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), [x0, y0] = c.pos();
  for (let dx = -60; dx <= 60; dx++) for (let dy = -60; dy <= 60; dy++) {
    if (!c.calendar.hazardAt(x0 + dx, y0 + dy, 0)) continue;
    c.player.pos = [x0 + dx, y0 + dy, 0];
    const out: Line[] = [];
    offerNext(c, null, out);
    const tap = outTap(out);
    if (tap) return { c, tap };
  }
  return undefined;
}

describe('version 47: a refused step is not offered again', () => {
  it('gates at 47', () => expect(SHUT_V).toBe(47));

  it('a way out of a hazard that refused a step is not offered again; another is, or none', () => {
    let ran = 0;
    for (const seed of ['shut-1', 'shut-2', 'moss', 'lantern', 'copper', 'route-1']) {
      const h = inHazard(seed);
      if (!h) continue;
      const { c, tap } = h;
      c.player.shut = [c.key(), [tap.slice(3).charAt(0)]];
      const out: Line[] = [];
      offerNext(c, null, out);
      expect(out.flatMap((l) => l.opts ?? []), seed).not.toContain(tap);
      // another way out, when there is one, says why it isn't the one before
      const said = out.find((l) => typeof l.s === 'string' && /out of it/.test(l.s))?.s;
      if (said) expect(said, seed).toMatch(/won't let you through/);
      ran++;
    }
    expect(ran).toBeGreaterThan(0);
  });

  it('before version 47 the hazard\'s way out was offered again', () => {
    for (const seed of ['shut-1', 'shut-2', 'moss', 'lantern', 'copper', 'route-1']) {
      const h = inHazard(seed, SHUT_V - 1);
      if (!h) continue;
      const { c, tap } = h;
      c.player.shut = [c.key(), [tap.slice(3).charAt(0)]];
      const out: Line[] = [];
      offerNext(c, null, out);
      expect(outTap(out)).toBe(tap);
      return;
    }
    throw new Error('no hazard found');
  });
});

describe('version 47: a walk that stopped here is not offered again from here', () => {
  const stopAt = (fixedVersion?: number) => {
    const { game } = newGame('shut-walk', fixedVersion ? { fixedVersion } : {});
    play(game, ['look']);
    const c = ctx(game), cmd = 'travel to somewhere far';
    c.player.shown = [cmd];
    (c.player.recent ??= []).push(cmd);
    noteBefore(c);
    offerNext(c, null, [{ t: 'dim', s: 'You stop: a sabre cat is just ahead to the south. The sabre cat would surely kill you.' }]);
    return { c, cmd };
  };

  it('stopped for a creature ahead, the same walk is set aside here, and offered again elsewhere or later', () => {
    const { c, cmd } = stopAt();
    expect(failed(c, cmd)).toBe(true);
    // (only that walk: a walk elsewhere, or round the creature, is still offered, as journeys now stop with a choice)
    expect(failed(c, 'travel to another place'), 'another walk from here').toBe(false);
    expect(failed(c, 'go west'), 'the way round').toBe(false);
    c.player.turn += STUCK_TURNS + 1;
    expect(failed(c, cmd)).toBe(false);
    c.player.turn -= STUCK_TURNS + 1;
    const [x, y, z] = c.pos();
    c.player.pos = [x + 1, y, z];
    expect(failed(c, cmd)).toBe(false);
  });

  it('before version 47 one stop was not enough', () => {
    const { c, cmd } = stopAt(SHUT_V - 1);
    expect(failed(c, cmd)).toBe(false);
  });
});
