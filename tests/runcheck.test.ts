import { describe, expect, it } from 'vitest';
import { checkRun, choice, folds, parseRun, report, LOOP_TURNS, TAP_MIN } from '../tools/runcheck.js';

/** A transcript made of turns: [command, room, lines]. */
const tx = (turns: [string, string, string[]][]) => turns.map(([c, at, ls], i) => ['', '[' + (i + 1) + '] > ' + c + '  @' + at, ...ls].join('\n')).join('\n');

describe('automatic checks over a recorded run', () => {
  it('reads commands and rooms', () => {
    const t = parseRun(tx([['look', '0,0,0', ['A field.']], ['go north', '0,1,0', ['A wood.']]]));
    expect(t.map((x) => [x.n, x.cmd, x.at])).toEqual([[1, 'look', '0,0,0'], [2, 'go north', '0,1,0']]);
    expect(t[1]!.lines).toEqual(['A wood.']);
  });

  it('finds a walk round a few rooms, and two rooms walked back and forth', () => {
    const rooms = ['0,0,0', '0,1,0', '1,1,0'], turns: [string, string, string[]][] = [];
    for (let i = 0; i < LOOP_TURNS + 10; i++) turns.push(['go ' + ['north', 'east', 'south'][i % 3], rooms[i % 3]!, []]);
    for (let i = 0; i < 14; i++) turns.push([i % 2 ? 'go west' : 'go east', i % 2 ? '5,5,0' : '6,5,0', []]);
    const f = checkRun(parseRun(tx(turns)));
    expect(f.some((x) => x.kind === 'loop' && x.from === 1)).toBe(true);
    expect(f.some((x) => x.kind === 'ping-pong' && x.count >= 10)).toBe(true);
  });

  it('finds repeated taps, doubled lines, clashing advice and a hint that taps the wrong way', () => {
    const turns: [string, string, string[]][] = [];
    for (let i = 0; i < TAP_MIN + 2; i++) turns.push(['buy bread', i + ',0,0', ['Nobody will trade with you.']]);
    turns.push(['look', '9,9,0', ['A bell rings.', 'A bell rings.', 'Suggest: You could try: eat bread.  [eat bread]', 'Suggest: Mira is to the north. You could try: go south.  [go south]']]);
    const f = checkRun(parseRun(tx(turns)));
    expect(f.find((x) => x.kind === 'repeated tap')?.what).toBe('buy bread');
    expect(f.find((x) => x.kind === 'doubled line')?.what).toBe('A bell rings.');
    expect(f.find((x) => x.kind === 'clashing advice')?.what).toBe('eat bread / go south');
    expect(f.find((x) => x.kind === 'wrong direction')?.what).toBe('says north, taps go south');
    expect(report('test', parseRun(tx(turns)), f)).toContain('## repeated tap (1)');
  });

  it('scores choice: two or more different taps that are not moves', () => {
    const t = parseRun(tx([
      ['look', '0,0,0', ['Suggest: You could try: go north.  [go north | travel to the mill]']],
      ['look', '0,0,0', ['Suggest: Pick one.  [talk to mira | wares]', 'Suggest: Or this.  [wares]']],
      ['look', '0,0,0', ['Suggest: You could try: eat bread.  [eat bread]', 'Suggest: Or.  [attack the wolf | n]']],
    ]));
    expect(choice(t)).toEqual({ turns: 3, choices: 2, score: 2 / 3 });
  });

  it('counts folded repeats and finds long stretches of them', () => {
    const lines = [];
    for (let i = 1; i <= 30; i++) lines.push('[' + i + '] > wait', i > 5 ? '(2 lines as before)' : 'Time passes.');
    const r = folds(lines.join('\n'));
    expect([r.lines, r.turns]).toEqual([50, 25]);
    expect(r.stretches).toEqual([{ from: 6, to: 30, lines: 50 }]);
    expect(report('test', parseRun(lines.join('\n')), [], lines.join('\n'))).toContain('50 lines left out as already said, in 25 turns');
  });
});
