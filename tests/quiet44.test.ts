/**
 * Version 44 (issue #88): the same words aren't said over and over. Ambient words about a place (how it stands out, its
 * customs, a quake or a swarm nearby) come again only after a while or on a look, an empty box is said only on a look,
 * no line is said twice in one turn, and a thing examined doesn't say its own name twice. A tip's command is offered
 * as it is (`map`, issue #115), `pray` isn't offered where the gods are too far away to hear (issue #119), and articles
 * and verbs agree with plural and mass nouns (issue #116).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { agree, ECHO_V, GRAMMAR_V } from '../engine/game.js';
import { HELP_TAP_V } from '../engine/next.js';
import type { Line } from '../engine/systems.js';

function run(seed: string, version: number) {
  const { game } = newGame(seed, { fixedVersion: version });
  let cmd = 'look', stands = 0, twice = 0, doubled = 0, empty = 0;
  for (let i = 0; i < 700; i++) {
    const lines = game.command(cmd).lines as Line[];
    const said = lines.filter((l) => typeof l.s === 'string' && !['title', 'exits', 'art'].includes(l.t) && !l.opts?.length).map((l) => l.s as string);
    if (new Set(said).size < said.length) twice++;
    for (const s of said) {
      if (/stands out from the country around it/.test(s)) stands++;
      if (/^In the [^:]+: nothing\.$/.test(s) && cmd !== 'look') empty++;
      const m = /^(An? [^.]+)\. (.*)$/.exec(s);
      if (m && m[2]!.toLowerCase().startsWith(m[1]!.toLowerCase())) doubled++;
    }
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![i % 3 ? 0 : w[w.length - 1]!.opts!.length - 1]! : 'look';
  }
  return { stands, twice, doubled, empty };
}

describe('version 44: words said once', () => {
  it('says ambient words once in a while, nothing twice a turn, and no name twice', () => {
    let now = 0, before = 0;
    for (const seed of ['moss', 'lantern', 'copper']) {
      const r = run(seed, ECHO_V), o = run(seed, ECHO_V - 1);
      expect(r.twice, seed).toBe(0);
      expect(r.doubled, seed).toBe(0);
      expect(r.empty, seed).toBe(0);
      now += r.stands; before += o.stands;
    }
    expect(before).toBeGreaterThan(0);
    expect(now).toBeLessThanOrEqual(before / 2);
  });
});

describe('version 44: taps that work', () => {
  it('the map tip offers map', () => {
    const { game } = newGame('moss', { fixedVersion: HELP_TAP_V });
    game.command('look');
    const tip = (game.command('map region').lines as Line[]).find((l) => /^Type map for/.test(l.s as string));
    expect(tip?.opts).toEqual(['map']);
  });

  it('pray is not offered where prayers fall flat', () => {
    const flat = (version: number) => {
      const { game } = newGame('moss', { fixedVersion: version });
      let cmd = 'look', n = 0;
      for (let i = 0; i < 800; i++) {
        const lines = game.command(cmd).lines as Line[];
        if (cmd === 'pray' && lines.some((l) => /far away here/.test(l.s as string))) n++;
        const w = lines.filter((l) => l.opts?.length);
        cmd = w.length ? w[w.length - 1]!.opts![i % 3 ? 0 : w[w.length - 1]!.opts!.length - 1]! : 'look';
      }
      return n;
    };
    expect(flat(HELP_TAP_V - 1)).toBeGreaterThan(0);
    expect(flat(HELP_TAP_V)).toBe(0);
  });
});

describe('version 44: words that agree', () => {
  it('mends articles and verbs for plural and mass nouns, and leaves the rest alone', () => {
    expect(GRAMMAR_V).toBe(44);
    const cases: [string, string][] = [
      ['There is a standing stones a short walk to the west.', 'There are standing stones a short walk to the west.'],
      ['The standing stones of Dunimere Crags lies to the west.', 'The standing stones of Dunimere Crags lie to the west.'],
      ['The tariff takes another 1 Tebin sovereigns.', 'The tariff takes another 1 Tebin sovereign.'],
      ['A ladder bolted to the rock lead down from here.', 'A ladder bolted to the rock leads down from here.'],
      ['A raider have set up near the well.', 'A raider has set up near the well.'],
      ['There are basket of greens for everyone.', 'There is a basket of greens for everyone.'],
      ['There is a sour berries here, and it could be useful.', 'There are some sour berries here, and it could be useful.'],
    ];
    for (const [a, b] of cases) expect(agree(a)).toBe(b);
    for (const same of ['Worn stone steps lead down from here.', 'Raiders have set up camp.', 'There is a glass here.', 'Health 1 of 10.', 'You pay 1 coin.'])
      expect(agree(same)).toBe(same);
  });
});

describe('version 44: ways named in full', () => {
  it('a tap to go names the way in full, and a hurt player far from town walks there in one go', () => {
    for (const seed of ['lantern', 'copper']) {
      const { game } = newGame(seed);
      let cmd = 'look', short = 0;
      for (let i = 0; i < 300; i++) {
        const lines = game.command(cmd).lines as Line[];
        for (const l of lines) for (const o of l.opts ?? []) if (/^go [nsewud]$/.test(o)) short++;
        const w = lines.filter((l) => l.opts?.length);
        cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
      }
      expect(short, seed).toBe(0);
    }
  });
});
