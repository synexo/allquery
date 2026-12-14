/**
 * Seed sweep: many worlds, cheap structural checks. ALLQUERY_SWEEP sets how many
 * seeds (CI runs more than the default).
 */
import { describe, expect, it } from 'vitest';
import { createWorld, rng, h32, HOSTILE, type DirectionDef } from '../engine/index.js';
import { coreRegistry, newGame, play } from './lib/helpers.js';

const N = Number(process.env.ALLQUERY_SWEEP ?? 40);
const seeds = Array.from({ length: N }, (_, i) => 'sweep-' + i + '-' + h32('s' + i, 7).toString(36));
const registry = coreRegistry();
const dirs = registry.all<DirectionDef>('directions').filter((d) => !d.dz);

describe('seed sweep (' + N + ' seeds)', () => {
  it('every world has a start you can leave', () => {
    const bad: string[] = [];
    for (const seed of seeds) {
      const W = createWorld(seed, { registry, versionOf: () => 1 });
      const [x, y, z] = W.start();
      if (!W.room(x, y, z).exists || !Object.values(W.exits(x, y, z)).some((e) => e.to)) bad.push(seed);
    }
    expect(bad).toEqual([]);
  });

  it('surface exits go both ways', () => {
    const bad: string[] = [];
    for (const seed of seeds.slice(0, 12)) {
      const W = createWorld(seed, { registry, versionOf: () => 1 });
      const [sx, sy] = W.start();
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const x = sx + i, y = sy + j, ex = W.exits(x, y, 0);
        for (const d of dirs) {
          const to = ex[d.id]?.to;
          if (!to) continue;
          const back = dirs.find((b) => b.dx === -d.dx && b.dy === -d.dy)!;
          const r = W.exits(to[0], to[1], 0)[back.id]?.to;
          if (!r || r[0] !== x || r[1] !== y) bad.push(seed + ' ' + x + ',' + y + ' ' + d.id);
        }
      }
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it('two worlds from one seed are identical', () => {
    for (const seed of seeds.slice(0, 8)) {
      const A = createWorld(seed, { registry, versionOf: () => 1 }), B = createWorld(seed, { registry, versionOf: () => 1 });
      const r = rng(h32(seed, 1));
      for (let i = 0; i < 40; i++) {
        const x = Math.floor(r() * 4000) - 2000, y = Math.floor(r() * 4000) - 2000, z = Math.floor(r() * 3) - 1;
        expect(JSON.stringify(A.room(x, y, z))).toBe(JSON.stringify(B.room(x, y, z)));
      }
    }
  });

  it('no text says undefined, NaN or [object Object] after a short walk', () => {
    for (const seed of seeds.slice(0, 15)) {
      const { game } = newGame(seed);
      const out = play(game, ['look', 'n', 'e', 's', 's', 'w', 'w', 'look', 'examine all', 'take all', 'inventory', 'where', 'time', 'search', 'd', 'look', 'u']);
      const text = out.join('\n');
      expect(text, seed).not.toMatch(/undefined|NaN|\[object Object\]/);
    }
  });

  it('no hostile creature ever stands in a sanctuary, and no start lies in a hazard (v3)', () => {
    const bad: string[] = [];
    for (const seed of seeds.slice(0, Math.max(10, Math.floor(N / 4)))) {
      const { game } = newGame(seed);
      const c = game.ctx, [sx, sy, sz] = c.pos(), now = c.clock.now();
      if (c.calendar.hazardAt(sx, sy, sz)) bad.push(seed + ' starts in a hazard');
      if (c.creatures.dangerAt(sx, sy, sz) !== 0) bad.push(seed + ' starts in danger');
      for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
        const x = sx + i, y = sy + j;
        if (c.world.lawAt(x, y) !== 'sanctuary') continue;
        for (let hour = 0; hour < 48; hour += 5) {
          for (const k of c.creatures.creaturesAt(x, y, 0, now + hour * 3_600_000)) if (HOSTILE.has(k.def.behaviour)) bad.push(seed + ' ' + k.def.id + ' at ' + x + ',' + y + ' hour ' + hour);
        }
      }
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });
});
