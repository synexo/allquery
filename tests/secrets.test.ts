/** No secret-layer fact can be computed from the public seed. */
import { describe, expect, it } from 'vitest';
import { createSecrets, secretKeyFromHex, worldSeedOf, draw, createGame, newSave, manualClock } from '../engine/index.js';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';

const rooms = Array.from({ length: 3000 }, (_, i) => (i % 60) + ',' + Math.floor(i / 60) + ',0');

describe('secret layer', () => {
  it('depends on the key: two servers hosting one seed hide things in different places', () => {
    const a = createSecrets(TEST_KEY, 'allquery-1'), b = createSecrets(secretKeyFromHex('b2'.repeat(32)), 'allquery-1');
    const hidA = rooms.filter((k) => a.draw('cache', k, 'present') < 1 / 12);
    const hidB = new Set(rooms.filter((k) => b.draw('cache', k, 'present') < 1 / 12));
    const overlap = hidA.filter((k) => hidB.has(k)).length;
    expect(hidA.length).toBeGreaterThan(150);
    expect(overlap / hidA.length).toBeLessThan(0.2); // about 1/12 by chance; anything near 1 would mean the key is ignored
  });
  it('is unrelated to the public streams of the same name', () => {
    const s = createSecrets(TEST_KEY, 'allquery-1'), S = worldSeedOf('allquery-1');
    const same = rooms.filter((k) => (s.draw('cache', k, 'present') < 0.5) === (draw(S, 'cache', k, 'present') < 0.5)).length;
    expect(Math.abs(same / rooms.length - 0.5)).toBeLessThan(0.05);
  });
  it('without the key, nothing secret is ever found', () => {
    const save = newSave('allquery-1', 'p');
    const g = createGame(save, { registry: coreRegistry(), systems: coreSystems, clock: manualClock(), secrets: null });
    const out: string[] = [];
    for (const c of ['look', 'search', 'n', 'search', 'e', 'search', 'e', 'search']) out.push(...g.command(c).lines.map((l) => l.s));
    expect(out.join(' ')).not.toMatch(/turn up/);
  });
  it('never puts the key in a save', () => {
    const g = createGame(newSave('allquery-1', 'p'), { registry: coreRegistry(), systems: coreSystems, clock: manualClock(), secrets: createSecrets(TEST_KEY, 'allquery-1') });
    for (const c of ['look', 'search', 'n', 'search']) g.command(c);
    expect(JSON.stringify(g.save())).not.toContain(TEST_KEY.hex);
  });
  it('refuses short keys', () => expect(() => secretKeyFromHex('abc')).toThrow());
});
