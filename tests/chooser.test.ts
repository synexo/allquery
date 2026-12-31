/** Round 34: the chooser bot takes other taps than the first, and is bored by a repeat. */
import { describe, it, expect } from 'vitest';
import { BOTS } from '../tools/sim.js';

describe('the chooser', () => {
  it('takes another tap than the first often, passes over a tap it took three times lately, and takes a lone tap', () => {
    let k = 0;
    const r = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
    const memo: Record<string, unknown> = {};
    const turn = (opts: string[]) => BOTS.chooser!({ last: { messages: [{ kind: 'text', text: 'x', options: opts }] }, r, memo } as never) as string;
    const picks = Array.from({ length: 40 }, () => turn(['choose help', 'choose pay', 'choose day']));
    expect(picks.filter((p) => p !== 'choose help').length).toBeGreaterThan(10);
    const memo2: Record<string, unknown> = { took: ['wait', 'wait', 'wait'] };
    expect(BOTS.chooser!({ last: { messages: [{ kind: 'text', text: 'x', options: ['wait', 'go north'] }] }, r, memo: memo2 } as never)).toBe('go north');
    expect(turn(['flee'])).toBe('flee');
  });
});
