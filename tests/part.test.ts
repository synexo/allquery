/** CI's parts (tools/part.ts): together they run every test file and every item, each once. */
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ROOT } from '../tools/packs.js';
import { filesFor, mine, partOf, SLOW, SPLIT, testFiles } from '../tools/part.js';

const all = testFiles(join(ROOT, 'tests'));

describe('parts', () => {
  it('reads a part, and refuses one that is not <i>/<n>', () => {
    expect(partOf('')).toBeUndefined();
    expect(partOf('2/6')).toEqual({ i: 2, n: 6 });
    for (const bad of ['0/6', '7/6', '6', 'a/b', '1/0']) expect(() => partOf(bad)).toThrow();
  });
  it('places every test file in exactly one part, and the split files in all of them', () => {
    for (let n = 1; n <= 8; n++) {
      const seen = new Map<string, number>();
      for (let i = 1; i <= n; i++) for (const f of filesFor(all, { i, n })) seen.set(f, (seen.get(f) ?? 0) + 1);
      for (const f of all) expect(seen.get(f), f + ' in ' + n + ' parts').toBe(SPLIT.includes(f) ? n : 1);
      expect(seen.size).toBe(all.length);
    }
  });
  it('deals every item to exactly one part', () => {
    for (let n = 1; n <= 8; n++) {
      const got = Array.from({ length: 50 }, () => 0);
      for (let i = 1; i <= n; i++) { const take = mine({ i, n }); for (let k = 0; k < 50; k++) if (take()) got[k]!++; }
      expect(got.every((x) => x === 1)).toBe(true);
    }
    const whole = mine(null);
    expect([whole(), whole(), whole()]).toEqual([true, true, true]);
  });
  it('names only test files that exist', () => {
    for (const f of [...SPLIT, ...Object.keys(SLOW)]) expect(all, f).toContain(f);
  });
});
