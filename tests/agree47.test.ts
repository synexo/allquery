/** Version 47 (issue #211): more agreements in what is said, and the turn's offers mended too. */
import { describe, expect, it } from 'vitest';
import { AGREE_V, agree47 } from '../engine/game.js';

describe('version 47: words that agree', () => {
  it('gates at 47', () => expect(AGREE_V).toBe(47));
  it('mends articles before vowels, plurals and mass names', () => {
    expect(agree47("You'll forgive a assembly speaker for asking.")).toBe("You'll forgive an assembly speaker for asking.");
    expect(agree47("I'm only a alderman.")).toBe("I'm only an alderman.");
    expect(agree47('You notice a glittering shards.')).toBe('You notice some glittering shards.');
    expect(agree47('You buy an orange rad pills.')).toBe('You buy some orange rad pills.');
    expect(agree47('A silver driftwood lies here.')).toBe('Some silver driftwood lies here.');
    expect(agree47('a rad rat have set up close by to the north.')).toBe('a rad rat has set up close by to the north.');
    expect(agree47('There are some ripe berries here, and it could be useful.')).toBe('There are some ripe berries here, and they could be useful.');
  });
  it('leaves what is right alone', () => {
    for (const s of ['a bag of seeds', 'a one-eyed cat', 'a useful thing', 'a handful of berries', 'A tall oak.', 'an apple'])
      expect(agree47(s)).toBe(s);
  });
});
