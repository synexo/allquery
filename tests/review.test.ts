import { describe, expect, it } from 'vitest';
import { CHECKS, family, fixedWords, gridAround, keyOf, wordsAround } from '../tools/review.js';

// The sample review's own helpers (tools/review.ts, review/GUIDE.md). A whole review plays every sample, so it
// runs as `npm run review`, not here; these keep the pieces that read the game honest.
describe('sample review', () => {
  it('reads what the text map draws next to you', () => {
    const rows = ['┌───────┐', '│ " # n │', '│ # @ # │', '│ n # n │', '└───────┘'];
    expect(gridAround(rows)).toEqual({ north: '#', east: '#', south: '#', west: '#' });
  });

  it('reads the line under the map, and its key', () => {
    expect(wordsAround('Around you: meadow to the north and grassy hills to the east, south and west.'))
      .toEqual({ north: 'meadow', east: 'grassy hills', south: 'grassy hills', west: 'grassy hills' });
    expect(wordsAround('Around you: forest all round.').south).toBe('forest');
    const k = keyOf('Key: @ you, " meadow, # a settlement, n grassy hills.');
    expect(k.get('#')).toBe('settlement');
    expect(k.get('n')).toBe('grassy hills');
  });

  it('names colour families the way a person would', () => {
    expect(family([230, 40, 40])).toBe('red');
    expect(family([40, 80, 220])).toBe('blue');
    expect(family([60, 170, 60])).toBe('green');
    expect(family([240, 220, 40])).toBe('yellow');
    expect(family([250, 250, 250])).toBe('white');
    expect(family([128, 128, 128])).toBe('grey');
  });

  it('knows scenery from things to carry by the last word of their names', () => {
    const fixed = fixedWords([{ name: 'gate', portable: false }, { name: 'huge boulder', portable: false }, { name: 'stone wall', portable: false }, { name: 'stone', portable: true }, { name: 'iron gate key', portable: true }]);
    expect(fixed.has('boulder')).toBe(true);
    expect(fixed.has('gate')).toBe(true);
    expect(fixed.has('stone')).toBe(false);
  });

  it('every check says what it looks for and when it was added', () => {
    const ids = new Set<string>();
    for (const c of CHECKS) {
      expect(ids.has(c.id), c.id).toBe(false);
      ids.add(c.id);
      expect(c.about.length, c.id).toBeGreaterThan(20);
      expect(c.since, c.id).toBeGreaterThanOrEqual(1);
    }
  });
});
