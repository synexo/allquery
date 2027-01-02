import { describe, expect, it } from 'vitest';
import { fill, fillTold } from '../engine/text.js';
import { checkRun, parseRun, LOOP_TURNS, PING_STEPS } from '../tools/runcheck.js';
import { HOME_TOWN_V } from '../systems/day.js';
import { TOLD_V } from '../systems/scenes.js';

const tx = (turns: [string, string][]) => turns.map(([c, at], i) => '[' + (i + 1) + '] > ' + c + '  @' + at).join('\n');

describe("round 41's slips", () => {
  it('a plural thing takes a plural verb, and a sentence it begins starts with a capital', () => {
    expect(TOLD_V).toBe(51);
    const s = 'Pipemo takes the shortcut on your word. {thing} leaps ahead, and {thing} is done.';
    expect(fill(s, { thing: 'the feast' })).toBe('Pipemo takes the shortcut on your word. the feast leaps ahead, and the feast is done.');
    expect(fillTold(s, { thing: 'the feast' })).toBe('Pipemo takes the shortcut on your word. The feast leaps ahead, and the feast is done.');
    expect(fillTold('{thing} comes on in half the time.', { thing: 'the bounds' })).toBe('the bounds come on in half the time.');
    // a name ending in ss, or a possessive, is not plural
    expect(fillTold('{thing} is ready.', { thing: 'the press' })).toBe('the press is ready.');
    expect(fillTold("{thing} is ready.", { thing: "the healer's room" })).toBe("the healer's room is ready.");
  });

  it('a day at home walks to the spouse town by name', () => expect(HOME_TOWN_V).toBe(51));

  it('press on back and forth on the diagonal is found as two rooms walked back and forth, and as a loop', () => {
    const turns: [string, string][] = [];
    for (let i = 0; i < LOOP_TURNS + 10; i++) turns.push(['press on', i % 2 ? '12,-61,-3' : '11,-60,-3']);
    const f = checkRun(parseRun(tx(turns)));
    expect(f.some((x) => x.kind === 'ping-pong' && x.count >= PING_STEPS)).toBe(true);
    expect(f.some((x) => x.kind === 'loop')).toBe(true);
  });
});
