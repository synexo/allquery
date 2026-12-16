/**
 * Version 44 (round 17 playtest issue #80): a bounty is met by any of the named kind killed near its lair, the kill that
 * pays is used up, the notice says so, and a town drawn at 44 picks a kind of quarry before a lair, so one common beast
 * doesn't take nearly every week.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Settlement } from '../engine/places.js';
import { worldDay } from '../engine/calendar.js';
import { kill } from '../systems/combat.js';
import { bountyOf, QUARRY_NEAR, QUARRY_V, type BountyDef } from '../systems/earn.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const at = (g: G, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };

function settlements(c: GameContext, n: number): Settlement[] {
  const [sx, sy] = c.world.start();
  const [rx, ry] = c.world.regionCoords(sx, sy);
  const out: Settlement[] = [];
  for (let d = 0; d <= 5 && out.length < n; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
    const s = c.world.places.settlement(rx + dx, ry + dy);
    if (s && out.length < n) out.push(s);
  }
  return out;
}

function withBounty(seed: string, version?: number) {
  const { game, clock } = newGame(seed, version ? { fixedVersion: version } : {});
  const c = ctxOf(game);
  play(game, ['look']);
  for (const s of settlements(c, 8)) {
    at(game, s.x, s.y);
    const a = c.actorHere();
    const ok = a?.person && c.registry.all<BountyDef>('bounties').some((B) => B.people.includes(a.person!) && B.genres.includes(a.genre ?? ''));
    const b = ok ? bountyOf(c, s, Math.floor(worldDay(clock.now()) / 7)) : null;
    if (b) return { game, c, s, b };
  }
  throw new Error('no bounty near the start of ' + seed);
}

/** One of the bounty's kind, but from another lair, dx rooms east of the bounty's lair. */
const stranger = (c: GameContext, b: NonNullable<ReturnType<typeof bountyOf>>, dx: number) => {
  const lair = 'cr@' + (b.x + dx) + ',' + b.y + ',0:' + b.creature.id;
  return { id: lair + '~9.0', lair, def: b.creature, hp: 0, at: (b.x + dx) + ',' + b.y + ',0' };
};

describe('version 44: bounties that pay', () => {
  it('gates at 44', () => expect(QUARRY_V).toBe(44));

  it('any of the named kind killed near its lair pays, once, and the notice says so', () => {
    const { game, c, s, b } = withBounty('quarry-1');
    expect(play(game, ['bounties']).join(' ')).toMatch(new RegExp('or any ' + b.creature.word));
    kill(c, stranger(c, b, 1));
    at(game, s.x, s.y);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(String(b.reward));
    expect((c.player as { slain?: unknown[] }).slain ?? []).toEqual([]);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(/nothing owed/);
  });

  it('one of the kind killed far from the lair does not', () => {
    const { game, c, s, b } = withBounty('quarry-1');
    kill(c, stranger(c, b, QUARRY_NEAR + 1));
    at(game, s.x, s.y);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(/isn't dead yet/);
  });

  it('an older game still wants the one from the lair', () => {
    const { game, c, s, b } = withBounty('quarry-1', 43);
    expect(play(game, ['bounties']).join(' ')).not.toMatch(/or any/);
    kill(c, stranger(c, b, 1));
    at(game, s.x, s.y);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(/isn't dead yet/);
  });

  it('a town drawn at 44 spreads its weeks over the kinds near it', () => {
    let older = 0, newer = 0, weeks = 0;
    for (const seed of ['quarry-1', 'quarry-2', 'moss', 'ember']) {
      const o = ctxOf(newGame(seed, { fixedVersion: 43 }).game), n = ctxOf(newGame(seed).game);
      for (const s of settlements(n, 6)) {
        const count = (c: GameContext) => {
          const m = new Map<string, number>();
          for (let w = 0; w < 40; w++) { const b = bountyOf(c, s, w); if (b) m.set(b.creature.id, (m.get(b.creature.id) ?? 0) + 1); }
          return m;
        };
        const a = count(o), z = count(n);
        if (a.size < 2) continue;
        weeks++;
        older += Math.max(...a.values()); newer += Math.max(...z.values());
      }
    }
    expect(weeks).toBeGreaterThan(3);
    expect(newer).toBeLessThan(older);
  });
});
