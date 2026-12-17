/**
 * Version 44 (round 16 and 17 playtests, issue 117): a person's name is never a common word ("To", "Not"), so it never
 * reads as part of a command. Only people in places drawn at v44 or later; older places keep their names.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry } from './lib/helpers.js';
import { createSociety, PLAIN_NAME_V } from '../engine/society.js';
import { stream } from '../engine/streams.js';
import type { CultureDef } from '../engine/society.js';

describe('version 44: names that are not common words', () => {
  it('the version gate', () => expect(PLAIN_NAME_V).toBe(44));

  it('names drawn at v44 are never a shunned word, and before v44 they are as they were', () => {
    const reg = coreRegistry();
    const shun = new Set(reg.get<{ id: string; options: string[] }>('phrases', 'name.shun')!.options);
    const soc = createSociety(7, reg, undefined as never, 16);
    let changed = 0, bad = 0;
    for (const C of reg.all<CultureDef>('cultures')) {
      for (let i = 0; i < 400; i++) {
        const old = soc.personName(C, stream(7, 'test', C.id + i, 'name'), 43);
        const now = soc.personName(C, stream(7, 'test', C.id + i, 'name'), 44);
        const words = (n: string) => n.toLowerCase().split(/[ ,'-]+/);
        if (words(old).some((w) => shun.has(w))) { bad++; expect(now).not.toBe(old); }
        else expect(now).toBe(old);
        expect(words(now).some((w) => shun.has(w))).toBe(false);
        if (now !== old) changed++;
      }
    }
    expect(bad).toBeGreaterThan(0);
    expect(changed).toBe(bad);
  });
});
