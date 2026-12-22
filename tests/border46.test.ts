/**
 * Version 46 (round 16, #126): what guards take at a border is counted, not listed twice, and coming into a town shut
 * against the sick says plainly that you are in.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { charterAt, contrabandOf, border, SEIZED_V } from '../systems/finance.js';
import { quarantineAt, KEPT_OUT_V } from '../systems/alchemy.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const day = () => realMsFor(24 * 60);
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind.replace(/\s/g, '-') + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}

describe('border searches and quarantines, said plainly (version 46)', () => {
  it('guards who take two of a kind say "two spears", not "the spear and the spear"', () => {
    const r = newGame('fin-7'); play(r.game, ['look']); ensureLife(ctxOf(r.game));
    const g = r.game, c = ctxOf(g), W = g.world, [sx, sy] = W.start();
    expect(c.version).toBeGreaterThanOrEqual(SEIZED_V);
    let found = false;
    for (let d = 0; d < 400 && !found; d += 2) for (let dx = -d; dx <= d && !found; dx += 2) for (const dy of [-d, d]) {
      const x = sx + dx, y = sy + dy;
      if (!W.places.settlementAt(x, y)) continue;
      const h = charterAt(c, x, y);
      if (!h || !(h.C.search > 0 && contrabandOf(c, h.R, h.C) === 'weapon')) continue;
      g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; found = true; break;
    }
    expect(found).toBe(true);
    const at = g.player.pos!, from: [number, number, number] = [at[0] - 4 * 4 * c.regionSize, at[1], 0];
    give(g, 'spear'); give(g, 'spear');
    let said = '';
    for (let t = 0; t < 200 && !said; t++) { g.player.turn++; said = border(c, from).find((l) => /search your pack/.test(l.s))?.s ?? ''; }
    expect(said).toMatch(/They take two (?:long )?spears\./);
    expect(said).not.toMatch(/the spear and the spear/);
  });

  it('slipping into a quarantined town and being seen says you are in, and fined', () => {
    let hit: { seed: string; rx: number; ry: number; d: number } | null = null;
    for (let s = 0; s < 6 && !hit; s++) {
      const { game } = newGame('quarantine-' + s); play(game, ['look']);
      const c = ctxOf(game), W = game.world, [sx, sy] = W.start(), [srx, sry] = W.regionCoords(sx, sy);
      for (let d = 0; d < 400 && !hit; d += 3) for (let dx = -6; dx <= 6 && !hit; dx++) for (let dy = -6; dy <= 6 && !hit; dy++) {
        const rx = srx + dx, ry = sry + dy;
        if (W.places.settlement(rx, ry) && quarantineAt(c, rx, ry, d)) hit = { seed: 'quarantine-' + s, rx, ry, d };
      }
    }
    expect(hit).not.toBeNull();
    const { game, clock } = newGame(hit!.seed); play(game, ['look']);
    const c = ctxOf(game);
    expect(c.version).toBeGreaterThanOrEqual(KEPT_OUT_V);
    clock.advance(day() * (hit!.d - worldDay(c.clock.now())) + realMsFor(60));
    const q = quarantineAt(c, hit!.rx, hit!.ry, worldDay(c.clock.now()))!;
    const S = game.world.places.settlement(hit!.rx, hit!.ry)!;
    let seen = '';
    for (const cell of S.cells) {
      const [x, y] = cell.split(',').map(Number) as [number, number];
      for (const [ox, oy] of [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]] as [number, number][]) {
        if (S.cells.includes(ox + ',' + oy) || !game.world.room(ox, oy, 0).exists) continue;
        const ex = game.world.exits(ox, oy, 0);
        const d = Object.keys(ex).find((k) => ex[k]!.to && ex[k]!.to![0] === x && ex[k]!.to![1] === y);
        if (!d) continue;
        for (let t = 0; t < 40 && !seen; t++) {
          game.player.pos = [ox, oy, 0];
          c.player.sick = { disease: q.outbreak.disease.id, since: c.clock.now(), until: c.clock.now() + day() * 5 };
          c.player.sneaking = true;
          const out = play(game, ['go ' + d]).join('\n');
          if (/against the law/.test(out)) seen = out;
        }
        break;
      }
      if (seen) break;
    }
    expect(seen).toContain('You may stay, but the town is shut to the sick');
  });
});
