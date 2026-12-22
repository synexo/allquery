/**
 * Version 47 (#218): below ground, a player turned back by something ahead that would likely kill them is told so,
 * not that there is nothing new down here.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { FEARED_V, perilHooks } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;

function atEntry(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), [sx, sy] = c.world.start(), [rx, ry] = c.world.regionCoords(sx, sy);
  for (let d = 0; d <= 2; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
    const D = c.world.dungeons.inRegion(rx + dx, ry + dy);
    if (!D) continue;
    game.player.pos = [D.x, D.y, -1];
    game.player.seen[D.x + ',' + D.y + ',-1'] = 1;
    game.player.seen[D.x + ',' + D.y + ',0'] = 1;
    return { game, c, D };
  }
  return null;
}

describe('version 47: turned back below by what lies ahead, the offer says so', () => {
  it('the version gate', () => expect(FEARED_V).toBe(47));

  for (const v of [undefined, 46]) it(v ? 'before 47 it says nothing new' : 'it says something ahead would likely kill you', () => {
    for (const seed of ['lantern', 'moss', 'allquery-1', 'ember', 'tide']) {
      const f = atEntry(seed, v);
      if (!f) continue;
      const { game, c, D } = f;
      ensureLife(c).hp = 9999; ensureLife(c).hunger = 0; ensureLife(c).thirst = 0;
      for (const [id, kind] of [['t47', 'torch'], ['f47', 'tinderbox']] as const) { c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'test' }); c.transfer(id, c.key(), c.invKey); }
      play(game, ['light torch']);
      // every room on this level but the entrance would likely kill
      const hook = (_c: Ctx, t: [number, number, number]) => t[2] < 0 && !(t[0] === D.x && t[1] === D.y);
      perilHooks.push(hook);
      try {
        const out = game.command('wait').lines.map((l) => ('s' in l ? String(l.s) : '')).join('\n');
        if (!/back toward daylight/.test(out)) continue;
        if (v) expect(out).toMatch(/nothing new down here/);
        else expect(out).toMatch(/would likely kill you/);
        return;
      } finally { perilHooks.splice(perilHooks.indexOf(hook), 1); }
    }
    throw new Error('no dungeon entrance turned back from');
  });
});
