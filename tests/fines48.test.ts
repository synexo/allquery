/**
 * Version 48 (#149): the weapon is slung each time you come into a town that wants blades sheathed, so walking out and
 * back in the same day is never fined; a fine falls only on taking it in hand inside the town.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { SLING_V, finesOwed } from '../systems/society.js';
import { ensureLife } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';

type Game = ReturnType<typeof newGame>['game'];
const ctx = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
const faction = (c: GameContext) => c.world.society.realmOf(...c.world.regionCoords(c.pos()[0], c.pos()[1])).faction;

function lawTown(seed: string, fixedVersion: number) {
  const { game } = newGame(seed, { fixedVersion });
  play(game, ['look']);
  const c = ctx(game), W = c.world, [sx, sy] = W.start();
  ensureLife(c);
  for (let d = 0; d < 200; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy;
    if (!W.room(x, y, 0).settlement || !W.places.settlementAt(x, y)) continue;
    if (!W.society.regionSociety(...W.regionCoords(x, y)).laws.some((l) => l.id === 'no-weapons')) continue;
    for (const [ox, oy] of [[x + 6, y], [x - 6, y], [x, y + 6], [x, y - 6]] as const) {
      const o = W.room(ox, oy, 0);
      if (o.exists && !o.settlement) return { game, c, town: [x, y, 0] as [number, number, number], out: [ox, oy, 0] as [number, number, number] };
    }
  }
  throw new Error('no town with no-weapons near ' + seed);
}

function inAndOut(fixedVersion: number) {
  const { game, c, town, out } = lawTown('fines-6', fixedVersion);
  c.player.pos = out;
  const id = 'test:spear:48';
  c.record({ op: 'spawn', id, kind: 'spear', at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  play(game, ['wield spear']);
  for (let i = 0; i < 3; i++) {
    c.player.pos = town; play(game, ['wait']);
    c.player.pos = out; play(game, ['wait']);
  }
  return finesOwed(c, faction(c));
}

describe('version 48: in and out of town with a blade, unfined', () => {
  it('gates at 48', () => expect(SLING_V).toBe(48));
  it('coming back into town the same day slings the weapon again, with no fine', () => expect(inAndOut(SLING_V)).toBe(0));
  it('older games fined it as before', () => expect(inAndOut(SLING_V - 1)).toBeGreaterThan(0));
});
