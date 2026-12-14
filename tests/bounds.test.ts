/** Golden tests at the edges of the address range. */
import { describe, expect, it } from 'vitest';
import { COORD_LIMIT, inBounds, createWorld } from '../engine/index.js';
import { coreRegistry } from './lib/helpers.js';

const corners: [number, number][] = [[COORD_LIMIT, COORD_LIMIT], [-COORD_LIMIT, -COORD_LIMIT], [COORD_LIMIT, -COORD_LIMIT], [-COORD_LIMIT, COORD_LIMIT]];

describe('address bounds', () => {
  it('generation works at every corner, with no NaN anywhere', () => {
    const W = createWorld('allquery-1', { registry: coreRegistry(), versionOf: () => 1 });
    for (const [x, y] of corners) for (const z of [-1, 0, 1]) {
      const rm = W.room(x, y, z);
      expect(JSON.stringify(rm)).not.toMatch(/NaN|null,null/);
      const f = W.fields(x, y);
      for (const v of Object.values(f)) expect(Number.isFinite(v as number)).toBe(true);
    }
  });
  it('the world ends at the edge: no exit leads out of bounds', () => {
    const W = createWorld('lantern', { registry: coreRegistry(), versionOf: () => 1 });
    for (const [x, y] of corners) for (const e of Object.values(W.exits(x, y, 0))) if (e.to) expect(inBounds(...e.to)).toBe(true);
    const ex = W.exits(COORD_LIMIT, 0, 0);
    if (W.room(COORD_LIMIT, 0, 0).exists) expect(ex.e?.blocked).toBe('The edge of the world');
  });
  it('fields near the edge vary smoothly like anywhere else (no far-lands)', () => {
    const W = createWorld('allquery-1', { registry: coreRegistry(), versionOf: () => 1 });
    let jumps = 0;
    for (let i = 0; i < 200; i++) {
      const a = W.fields(COORD_LIMIT - i, 7) as unknown as Record<string, number>, b = W.fields(COORD_LIMIT - i - 1, 7) as unknown as Record<string, number>;
      if (Math.abs(a.elev! - b.elev!) > 0.25) jumps++;
    }
    expect(jumps).toBeLessThan(5);
  });
});
