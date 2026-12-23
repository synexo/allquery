/**
 * Version 47 (#223): a recurring cast. A few people in each region want things far more often than the rest, are
 * pointed to first, and speak of their ties to each other.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { castOf, inCast, needOf, tiesOf, CAST_V, needNear } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import { REGION_SIZE } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;

describe('version 47: a recurring cast', () => {
  it('the version gate', () => expect(CAST_V).toBe(47));

  it('the cast is a few of the region\'s own people, the same every time', () => {
    const { game } = newGame('lantern');
    const c = ctxOf(game), [sx, sy] = c.world.start(), [rx, ry] = c.world.regionCoords(sx, sy);
    const ids = castOf(c, rx, ry);
    expect(ids.length).toBeGreaterThan(1);
    expect(ids.length).toBeLessThanOrEqual(3);
    expect(castOf(ctxOf(newGame('lantern').game), rx, ry)).toEqual(ids);
    for (const id of ids) {
      const [x, y] = id.slice('actor@'.length).split(',').map(Number) as [number, number];
      expect(c.world.regionCoords(x, y)).toEqual([rx, ry]);
    }
  });

  it('the cast want things far more often than the rest', () => {
    const { game, clock } = newGame('lantern');
    const c = ctxOf(game), [sx, sy] = c.world.start(), [r0x, r0y] = c.world.regionCoords(sx, sy);
    // the busiest region near the start (most regions out in the wild have only a few people, all of them the cast)
    let rx = r0x, ry = r0y, most = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      let n = 0;
      for (let x = (r0x + dx) * REGION_SIZE; x < (r0x + dx + 1) * REGION_SIZE; x++) for (let y = (r0y + dy) * REGION_SIZE; y < (r0y + dy + 1) * REGION_SIZE; y++) if (c.world.room(x, y, 0).actor?.person) n++;
      if (n > most) { most = n; rx = r0x + dx; ry = r0y + dy; }
    }
    expect(most).toBeGreaterThan(6);
    let castN = 0, castT = 0, restN = 0, restT = 0;
    for (let d = 0; d < 40; d++) {
      for (let x = rx * REGION_SIZE; x < (rx + 1) * REGION_SIZE; x++) for (let y = ry * REGION_SIZE; y < (ry + 1) * REGION_SIZE; y++) {
        const a = c.world.room(x, y, 0).actor;
        if (!a?.person) continue;
        const has = needOf(c, a) ? 1 : 0;
        if (inCast(c, a)) { castT++; castN += has; } else { restT++; restN += has; }
      }
      clock.advance(realMsFor(24 * 60 * 3));
    }
    expect(castN / castT).toBeGreaterThan(1.5 * (restN / restT));
  });

  it('ties pair the cast with each other, and talking to one says one of them', () => {
    for (const seed of ['lantern', 'moss', 'allquery-1']) {
      const { game } = newGame(seed);
      play(game, ['look', 'hints off']);
      const c = ctxOf(game), [sx, sy] = c.world.start(), [rx, ry] = c.world.regionCoords(sx, sy);
      const ids = castOf(c, rx, ry);
      if (ids.length < 2) continue;
      const k = ids[0]!.slice('actor@'.length), [x, y] = k.split(',').map(Number) as [number, number];
      const a = c.world.room(x, y, 0).actor!;
      const ties = tiesOf(c, a);
      expect(ties.length).toBeGreaterThan(0);
      for (const t of ties) expect(ids).toContain(t.other);
      game.player.pos = [x, y, 0]; game.player.seen[k + ',0'] = 1;
      const first = play(game, ['talk']).join('\n');
      const o = ties.map((t) => c.world.room(...(t.other.slice(6).split(',').map(Number) as [number, number]), 0).actor!);
      expect(o.some((p) => first.includes(p.name.split(' ')[0]!))).toBe(true);
      // said once a day
      const again = play(game, ['talk']).join('\n');
      const tie = first.split('\n').find((l) => o.some((p) => l.includes(p.name.split(' ')[0]! + ' the ')) && !/work|trouble/.test(l));
      expect(tie).toBeTruthy();
      expect(again).not.toContain(tie!);
      return;
    }
    throw new Error('no cast to talk to');
  });

  it('pointing to work picks one of the cast before a stranger', () => {
    let tried = 0;
    for (const seed of ['lantern', 'moss', 'allquery-1', 'ember']) {
      const { game } = newGame(seed);
      const c = ctxOf(game), [sx, sy] = c.world.start();
      const o = needNear(c, sx + ',' + sy + ',0');
      if (!o) continue;
      tried++;
      const near: boolean[] = [];
      // if any of the cast in range has a need, the one pointed to is of the cast
      const [rx, ry] = c.world.regionCoords(...(o.a.id.slice(6).split(',').map(Number) as [number, number]));
      near.push(inCast(c, o.a) || castOf(c, rx, ry).every((id) => { const [x, y] = id.slice(6).split(',').map(Number) as [number, number]; return !needOf(c, c.world.room(x, y, 0).actor); }));
      expect(near.every(Boolean)).toBe(true);
    }
    expect(tried).toBeGreaterThan(0);
  });
});
