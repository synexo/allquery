/** Player text: length limits, links, control characters and the word list. */
import { describe, expect, it } from 'vitest';
import { checkPlayerText, LIMITS } from '../engine/index.js';
import { coreRegistry } from './lib/helpers.js';

const words = coreRegistry();

describe('moderation', () => {
  it('lets ordinary text through, trimmed', () => {
    expect(checkPlayerText('  Joe\'s Rest ', 'name', words)).toMatchObject({ ok: true, text: 'Joe\'s Rest' });
  });
  it('refuses links and words on the list, including spaced-out spellings of long ones', () => {
    for (const t of ['www.spam.com', 'see https://x.io', 'fuck this', 'n i g g e r']) expect(checkPlayerText(t, 'carve', words).ok, t).toBe(false);
  });
  it('does not refuse words that only contain a listed word inside them', () => {
    for (const t of ['Scunthorpe', 'class of spicy food', 'a fine kite']) expect(checkPlayerText(t, 'carve', words).ok, t).toBe(true);
  });
  it('enforces length limits and strips control characters', () => {
    expect(checkPlayerText('x'.repeat(LIMITS.name + 1), 'name', words).ok).toBe(false);
    const r = checkPlayerText('a\u0000b‮c', 'carve', words);
    expect(r.ok && r.text).toBe('abc');
  });
});
