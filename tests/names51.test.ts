/**
 * Version 51 (#117): a region whose name is the same or a letter or two from one within two regions of it, with the same
 * word ("Zelmere Mere" beside "Zelmore Mere"), draws its name again: only in a world begun at v51 or later, so no name a
 * player was ever told changes, and the name read without looking is the name the region has when it is looked at.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry } from './lib/helpers.js';
import { createWorldParts } from '../engine/game.js';
import { NEAR_NAME_V, nearName } from '../engine/world.js';
import type { Delta } from '../engine/deltas.js';

const R = 10;
function nearPairs(W: ReturnType<typeof createWorldParts>['W']): number {
  let n = 0;
  for (let rx = -R; rx <= R; rx++) for (let ry = -R; ry <= R; ry++) for (let dx = 0; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
    if (dx === 0 && dy <= 0) continue;
    const a = W.regionName(rx, ry).split(' '), b = W.regionName(rx + dx, ry + dy).split(' ');
    if (a.at(-1) === b.at(-1) && nearName(a.slice(0, -1).join(' ') || a[0]!, b.slice(0, -1).join(' ') || b[0]!)) n++;
  }
  return n;
}

describe('version 51: names apart (#117)', () => {
  it('gates at the open version', () => expect(NEAR_NAME_V).toBe(51));

  it('near names are the same or a letter or two apart', () => {
    expect(nearName('Zelmere', 'Zelmore')).toBe(true);
    expect(nearName('Ithmore', 'Ithomore')).toBe(true);
    expect(nearName('Holash', 'Sabawbrook')).toBe(false);
    expect(nearName('Ula', 'Uli')).toBe(false);
  });

  it('a fresh world has no near names side by side, and an older world keeps the names it had', () => {
    const fresh = createWorldParts('playtest', [], { registry: coreRegistry(), fixedVersion: NEAR_NAME_V });
    const before = createWorldParts('playtest', [], { registry: coreRegistry(), fixedVersion: NEAR_NAME_V - 1 });
    expect(nearPairs(before.W)).toBeGreaterThan(0);
    expect(nearPairs(fresh.W)).toBe(0);
    // a world that already ran under an older version keeps every first name
    const old = createWorldParts('playtest', [], { registry: coreRegistry() });
    const log = [...old.store.log, { op: 'pin', region: '99,99', v: NEAR_NAME_V - 1, did: 'world.0', by: 'world', t: 0, sv: 1, gv: NEAR_NAME_V - 1 } as unknown as Delta];
    const kept = createWorldParts('playtest', log, { registry: coreRegistry() });
    for (let rx = -R; rx <= R; rx++) for (let ry = -R; ry <= R; ry++) expect(kept.W.regionName(rx, ry)).toBe(before.W.regionName(rx, ry));
  });

  it('a region keeps the name it was told by once it is looked at', () => {
    const P = createWorldParts('playtest', [], { registry: coreRegistry() });
    for (let rx = -4; rx <= 4; rx++) for (let ry = -4; ry <= 4; ry++) {
      const told = P.W.regionName(rx, ry);
      expect(P.W.region(rx, ry).name).toBe(told);
    }
  });
});
