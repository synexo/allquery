/**
 * Making variety felt (design doc): rarity tiers and the perceptual difference test.
 *
 * - Rarity: most rooms are plain and a few per region are remarkable, because
 *   contrast is what makes the remarkable ones register.
 * - Perceptual difference: two same-kind places near each other must differ in
 *   at least one salient, mechanical fact (what can be done there, who is
 *   there and how they behave), not only in wording.
 *
 * Both are measured over version 2 regions on several seeds. A pack that makes
 * every room remarkable, or stamps out identical villages, fails here.
 */
import { describe, expect, it } from 'vitest';
import { createWorld, type World } from '../engine/index.js';
import { coreRegistry } from './lib/helpers.js';

const SEEDS = ['allquery-1', 'lantern', 'x7'];
const N = 16;
const reg = coreRegistry();

type Room = ReturnType<World['room']>;
const remarkable = (r: Room) => !!(r.site || r.setpiece || r.settlement || r.force || r.actor);

/** The mechanical signature of a place: what is there to use and who is there, never how it is worded. */
function signature(W: World, r: Room): string {
  const tags = new Set<string>();
  for (const o of r.objs) for (const t of W.kindDef(o.kind).tags ?? []) tags.add(t);
  return [r.genre, r.biome, r.objs.map((o) => o.kind).sort().join(','), [...tags].sort().join(','), r.actor ? r.actor.role + '/' + r.actor.trait : '-', r.settlement?.trade ?? '-'].join('|');
}

describe.each(SEEDS)('variety felt, seed %s', (seed) => {
  const W = createWorld(seed, { registry: reg, versionOf: () => 2 });
  const regions: { rx: number; ry: number; rooms: number; remarkable: number }[] = [];
  for (let rx = -5; rx < 5; rx++) for (let ry = -5; ry < 5; ry++) {
    let rooms = 0, rem = 0;
    for (let x = rx * N; x < rx * N + N; x++) for (let y = ry * N; y < ry * N + N; y++) {
      const r = W.room(x, y, 0);
      if (!r.exists) continue;
      rooms++;
      if (remarkable(r)) rem++;
    }
    regions.push({ rx, ry, rooms, remarkable: rem });
  }

  it('most rooms are plain', () => {
    const fr = regions.filter((r) => r.rooms).map((r) => r.remarkable / r.rooms).sort((a, b) => a - b);
    const median = fr[fr.length >> 1]!;
    expect(median, 'median share of remarkable rooms per region').toBeGreaterThan(0.03);
    expect(median).toBeLessThan(0.25);
    expect(fr[fr.length - 1]!, 'no region is mostly remarkable').toBeLessThan(0.4);
  });

  it('nearly every region has something remarkable', () => {
    const lived = regions.filter((r) => r.rooms > N * N / 4);
    const none = lived.filter((r) => r.remarkable === 0);
    expect(none.length / lived.length).toBeLessThan(0.03);
  });

  it('neighbouring settlements of the same genre differ in something you can use or meet', () => {
    const squares: { rx: number; ry: number; genre: string; sig: string; name: string }[] = [];
    for (let rx = -5; rx < 5; rx++) for (let ry = -5; ry < 5; ry++) {
      const s = W.places.settlement(rx, ry);
      if (!s) continue;
      const r = W.room(s.x, s.y, 0);
      squares.push({ rx, ry, genre: s.genre, name: s.name, sig: signature(W, r) + '|' + s.cells.length });
    }
    const same: string[] = [];
    for (let i = 0; i < squares.length; i++) for (let j = i + 1; j < squares.length; j++) {
      const a = squares[i]!, b = squares[j]!;
      if (a.genre !== b.genre || Math.max(Math.abs(a.rx - b.rx), Math.abs(a.ry - b.ry)) > 2) continue;
      if (a.sig === b.sig) same.push(a.name + ' and ' + b.name);
    }
    expect(same, 'these neighbouring settlements differ only in wording').toEqual([]);
  });
});
