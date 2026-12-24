/**
 * Version 49 (#299): with every way from a room one the game warned of, the step taken is the way on (toward the way
 * up below ground), never back into the room just left. Main after round 28 sent a tapper "carefully" back the way
 * it came while another line led it on, and it went between two rooms of a mine for 213 steps.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ONWARD_V, SAFEST_V, riskHooks, wander } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const NAMES: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

/** A room on a dungeon level with two or more ways along it, every one of them warned of, and the first one the way in. */
function warnedEverywhere(fixedVersion: number) {
  for (const seed of ['lantern', 'moss', 'copper']) {
    const { game } = newGame(seed, { fixedVersion });
    play(game, ['look']);
    const c = ctx(game);
    const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
    for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) {
      const D = c.world.dungeons.inRegion(sx + dx, sy + dy);
      if (!D) continue;
      const L = c.world.dungeons.level(D, 1);
      for (const k of L.cells) {
        const [x, y] = k.split(',').map(Number) as [number, number];
        const ex = c.world.exits(x, y, -1), ways = Object.keys(NAMES).filter((d) => ex[d]?.to && !ex[d]!.blocked && ex[d]!.to![2] === -1);
        if (ways.length < 2 || ex.u?.to) continue;
        const back = ex[ways[0]!]!.to!.join(',');
        c.player.pos = [x, y, -1];
        for (const d of ways) { const t = ex[d]!.to!.join(','); c.player.seen[t] = 1; (c.player.signs ??= {})[t] = 1; }
        c.player.seen[k + ',-1'] = 1;
        c.player.trail = [back, k + ',-1'];
        return { c, back, ways, ex };
      }
    }
  }
  throw new Error('no dungeon corridor found');
}

describe('version 49: on past a warning, not back', () => {
  it('gates at 49', () => expect(ONWARD_V).toBe(49));

  it('with every way warned of, the step offered is not back into the room just left', () => {
    const { c, back, ways, ex } = warnedEverywhere(ONWARD_V);
    c.player.body!.hp = 999;
    (c.player.recent ??= []).push('wait');
    const o = wander(c);
    expect(o?.cmd).toMatch(/^go /);
    const d = ways.find((w) => 'go ' + NAMES[w] === o!.cmd);
    expect(d).toBeTruthy();
    expect(ex[d!]!.to!.join(',')).not.toBe(back);
    // an older game still takes the first way
    const old = warnedEverywhere(48);
    old.c.player.body!.hp = 999;
    (old.c.player.recent ??= []).push('wait');
    expect(wander(old.c)?.cmd).toBe('go ' + NAMES[old.ways[0]!]);
  });

  it('version 50 (#297): never "carefully" into a room where something would likely win; with every way so, it waits', () => {
    expect(SAFEST_V).toBe(50);
    const { c, back, ways, ex } = warnedEverywhere(SAFEST_V);
    c.player.body!.hp = 999;
    (c.player.recent ??= []).push('wait');
    const onward = ways.filter((w) => ex[w]!.to!.join(',') !== back).map((w) => ex[w]!.to!.join(','));
    const deadly = new Set(onward);
    const hook = (_c: GameContext, to: [number, number, number]) => (deadly.has(to.join(',')) ? 0.2 : null);
    riskHooks.unshift(hook);
    try {
      const o = wander(c);
      const d = ways.find((w) => 'go ' + NAMES[w] === o?.cmd);
      if (o?.cmd.startsWith('go ')) expect(deadly.has(ex[d!]!.to!.join(','))).toBe(false);
      deadly.add(back);
      expect(wander(c)?.cmd).toMatch(/^(?:wait|rest)$/);
    } finally { riskHooks.splice(riskHooks.indexOf(hook), 1); }
  });
});
