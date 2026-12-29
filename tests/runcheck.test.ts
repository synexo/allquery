import { describe, expect, it } from 'vitest';
import { checkRun, choice, folds, parseRun, report, BACK_MIN, LOOP_TURNS, PING_STEPS, TAP_MIN } from '../tools/runcheck.js';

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

  it('finds steps back and forth with a talk between, and one journey back to the same room again and again (#299)', () => {
    const turns: [string, string, string[]][] = [['look', '0,0,0', []]];
    for (let i = 0; i < 4; i++) turns.push(['go north', '0,1,0', []], ['talk to mira', '0,1,0', []], ['go south', '0,0,0', []]);
    for (let i = 0; i < 20; i++) turns.push(['go east', (i + 1) + ',0,0', []]);
    for (let i = 0; i < BACK_MIN; i++) turns.push(['travel to the lair', '30,0,0', []], ['wait', '30,0,0', []], ['travel to hochiton', '35,0,0', []]);
    const f = checkRun(parseRun(tx(turns)));
    const p = f.filter((x) => x.kind === 'ping-pong');
    expect(p.length).toBe(1);
    expect(p[0]!.count).toBeGreaterThanOrEqual(PING_STEPS);
    expect(f.find((x) => x.kind === 'back again')).toMatchObject({ count: BACK_MIN, what: 'travel to the lair @30,0,0' });
    // there and back once, or a few steps apart and then on, is neither
    const once: [string, string, string[]][] = [['look', '0,0,0', []], ['go north', '0,1,0', []], ['go south', '0,0,0', []], ['go north', '0,1,0', []]];
    for (let i = 0; i < 30; i++) once.push(['go east', (i + 1) + ',1,0', []]);
    once.push(['travel to the lair', '30,0,0', []], ['travel to hochiton', '35,0,0', []], ['travel to the lair', '30,0,0', []]);
    expect(checkRun(parseRun(tx(once))).filter((x) => x.kind === 'ping-pong' || x.kind === 'back again')).toEqual([]);
  });

  it('finds a short circle round four rooms, walked three times on a visit (#179)', () => {
    const rooms = ['0,0,-1', '-1,0,-1', '-1,1,-1', '0,1,-1'], dirs = ['go west', 'go north', 'go east', 'go south'], turns: [string, string, string[]][] = [];
    for (let v = 0; v < 3; v++) {
      for (let i = 0; i < 12; i++) turns.push([dirs[i % 4]!, rooms[i % 4]!, []]);
      for (let i = 0; i < 20; i++) turns.push(['go east', (10 + v * 30 + i) + ',0,0', []]);
    }
    const t = parseRun(tx(turns)), f = checkRun(t);
    const c = f.filter((x) => x.kind === 'circle');
    expect(c.length).toBe(3);
    expect(c[0]).toMatchObject({ from: 1, to: 12, count: 3 });
    expect(c[0]!.what).toContain('round 4 rooms');
    expect(f.some((x) => x.kind === 'loop')).toBe(false);
    expect(report('test', t, f)).toContain('Turns spent in loops: 36.');
    // twice round is not yet a circle, and a walk that only goes on is none
    const twice = checkRun(parseRun(tx(turns.slice(0, 8).concat(turns.slice(12, 32)))));
    expect(twice.some((x) => x.kind === 'circle')).toBe(false);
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

  it('a diagonal that holds the step, or a line that says why it turns aside, is no wrong way', () => {
    const f = checkRun(parseRun(tx([
      ['look', '0,0,0', ['Suggest: Mira is to the southeast. You could try: go east.  [go east]']],
      ['look', '0,1,0', ['Suggest: Mira is to the north, but the way there goes west from here. You could try: go west.  [go west]']],
      // (version 50, #354: the way up along the level)
      ['look', '0,2,-1', ['Suggest: You have what Trak wanted, so the way now is up and home; the way up goes west from here. You could try: go west.  [go west]']],
    ])));
    expect(f.some((x) => x.kind === 'wrong direction')).toBe(false);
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

describe('journeys (#239)', () => {
  it('counts the stops on the way of trips of 20 rooms or more', async () => {
    const { journeys } = await import('../tools/runcheck.js');
    const run = parseRun([
      '[1] > look @0,0,0', 'A field.',
      '[2] > travel to oakham @8,0,0', 'You walk a long way toward Oakham.', 'A wolf is ahead.',
      '[3] > travel to oakham around the wolf @15,0,0', 'You walk a long way toward Oakham.', 'You spot a lamp by the way.',
      '[4] > take lamp @15,0,0', 'You take the lamp.',
      '[5] > travel to oakham @24,0,0', 'You walk a long way, and come at last to Oakham.',
      '[6] > travel to mill @26,0,0', 'You walk east twice and come to Mill.',
    ].join('\n'));
    const j = journeys(run);
    expect(j.trips).toBe(2);
    expect(j.long).toBe(1);
    expect(j.stops).toBe(2);
  });
});

describe('story evidence (#432)', () => {
  it('finds the longest stretches between story beats and the people met three times or more', async () => {
    const { story } = await import('../tools/runcheck.js');
    const room = (n: number, who: string) => ['[' + n + '] > wait @0,0,0', who + ', a kind herbalist of Oakham, is here.'];
    const run = parseRun([
      ...room(1, 'Sinmihe'),
      '[2] > talk to riatan @0,0,0', 'Riatan: "Well met."',
      '[3] > wait @0,0,0', 'Act I of your story: Courtship.',
      ...room(20, 'Sinmihe'),
      ...room(40, 'Sinmihe'),
      '[41] > look @0,0,0', 'Suggest: You could lend a hand (choose help).  [choose help]',
      '[42] > talk to riatan @0,0,0', 'Riatan nods.',
      '[90] > wait @0,0,0', 'A field.',
    ].join('\n'));
    const s = story(run);
    expect(s.beats).toBe(2);
    expect(s.gaps[0]).toEqual({ from: 41, to: 90 });
    expect(s.gaps[1]).toEqual({ from: 3, to: 41 });
    expect(s.recurring).toEqual([{ name: 'Sinmihe', met: 3 }]);
  });
});
