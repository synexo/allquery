/**
 * Version 44 (round 17 playtest issue #79): hunger advice that feeds. Food lying here is eaten where it lies, gathering
 * comes before a search of the ground, a shut shop is waited for a few turns at most, a fresh forage that finds nothing
 * says so, and hungry is said as hungry until it is starving.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { FEED_V, FOOD_WAIT, STARVING, HUNGER_AT } from '../systems/earn.js';
import { gatherHere } from '../systems/wild.js';
import { ensureLife } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';

type Game = ReturnType<typeof newGame>['game'];
const ctx = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
const offered = (g: Game, cmd = 'wait') => { const lines = g.command(cmd).lines; return { opts: lines.flatMap((l) => l.opts ?? []), text: lines.map((l) => l.s).join('\n') }; };
const hungry = (c: GameContext, n: number) => { ensureLife(c).hunger = n; c.player.body!.thirst = 0; c.player.body!.fatigue = 0; };

/** A wild room near the start where gathering works, with the player in it. */
function wild(seed: string, version?: number) {
  const { game, clock } = newGame(seed, version ? { fixedVersion: version } : {});
  play(game, ['look']);
  const c = ctx(game), [sx, sy] = c.world.start();
  for (let d = 2; d < 40; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy, rm = c.world.room(x, y, 0);
    if (!rm.exists || rm.settlement || rm.dungeon || c.calendar.hazardAt(x, y, 0)) continue;
    c.player.pos = [x, y, 0];
    if (!gatherHere(c).length || c.creatures.creaturesAt(x, y, 0, c.clock.now()).length) continue;
    return { game, clock, c };
  }
  throw new Error('no wild room near ' + seed);
}

describe('version 44: hunger advice that feeds', () => {
  it('gates at 44', () => {
    expect(FEED_V).toBe(44);
    expect(STARVING).toBeGreaterThan(HUNGER_AT);
  });

  it('food lying here is eaten where it lies', () => {
    const { game, c } = wild('feed-1');
    c.record({ op: 'spawn', id: 'test:meat', kind: 'raw meat', at: c.key(), v: c.version, source: 'faucet:test' });
    hungry(c, 80);
    const o = offered(game);
    expect(o.opts[0]).toMatch(/^eat .*meat/);
    expect(o.text).toMatch(/You are hungry, and there is/);
    const ate = play(game, [o.opts[0]!]).join('\n');
    expect(ate).toMatch(/You eat the/);
  });

  it('gathering comes before a search of the ground, and hungry is not yet starving', () => {
    const { game, c } = wild('feed-2');
    hungry(c, 75);
    const o = offered(game);
    expect(o.opts).toContain('gather');
    expect(o.text).not.toMatch(/You are starving/);
    hungry(c, 95);
    expect(offered(game).text).toMatch(/You are starving/);
  });

  it('before version 44 the ground is searched, and 70 is already starving', () => {
    const { game, c } = wild('feed-2', 43);
    hungry(c, 75);
    const o = offered(game);
    expect(o.opts).not.toContain('gather');
    expect(o.text).toMatch(/You are starving/);
  });

  it('a shut shop is waited for a few turns at most', () => {
    let tried = 0;
    for (const seed of ['feed-3', 'feed-4', 'feed-5', 'feed-6', 'feed-7', 'feed-8']) {
      const { game, clock } = newGame(seed);
      play(game, ['look']);
      const c = ctx(game), W = c.world, [sx, sy] = W.start();
      for (let i = 0; i < 48 && c.phase() !== 'night'; i++) clock.advance(30 * 60 * 1000 / 12);
      for (let d = 0; d < 60; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
        const x = sx + dx, y = sy + dy;
        if (!W.room(x, y, 0).settlement || W.room(x, y, 0).actor) continue;
        c.player.pos = [x, y, 0];
        hungry(c, 80);
        const first = offered(game);
        if (!/sells food at this hour/.test(first.text)) continue;
        tried++;
        let rests = 0;
        for (let i = 0; i < 12; i++) { hungry(c, 80); const o = offered(game, 'rest'); if (/sells food at this hour/.test(o.text)) rests++; else break; }
        expect(rests).toBeLessThanOrEqual(FOOD_WAIT);
        return;
      }
    }
    expect(tried).toBeGreaterThan(0);
  });
});
