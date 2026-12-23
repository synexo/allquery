/**
 * Version 34 (review round 10): a player who only taps walks less and loops less. A long way to a trouble or a place is
 * offered as one journey; terms turned down today aren't pressed again that day; after dark with no light the way out is
 * said, not pressed, and a shop that sells a light offers it with its price; a cave mouth just climbed out of isn't
 * offered again at once; below ground the way on past a warning is offered when every other way only leads back, and a
 * trap spotted is offered to be made safe. A fight about even is offered too, and says so. Buying taps offer only what
 * the player can pay for.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { TRAVEL_V } from '../engine/next.js';
import { EVEN_V, oddsNote } from '../systems/combat.js';
import type { GameContext } from '../engine/game.js';

type Line = { t: string; s?: string; opts?: string[] };

/** Play by tapping only: the first command of the last offer each turn. */
function tap(seed: string, turns: number, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  let cmd = 'look', none = 0, streak = 0, worst = 0;
  const sent: string[] = [], said: string[] = [];
  for (let i = 0; i < turns; i++) {
    const r = game.command(cmd);
    sent.push(cmd);
    const lines = r.lines as Line[];
    const text = lines.map((l) => l.s ?? '').join(' ');
    said.push(text);
    // (a walk out of a dungeon after going round its rooms, "toward the way out", is the cure for pacing, not pacing)
    if (/This place is familiar/.test(text) && !/toward the way out/.test(text)) worst = Math.max(worst, ++streak); else streak = 0;
    const with_ = lines.filter((l) => l.opts?.length);
    if (!with_.length) { none++; cmd = 'look'; continue; }
    cmd = with_[with_.length - 1]!.opts![0]!;
  }
  return { game, none, sent, said, worst };
}

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

describe('version 34: less walking, fewer loops', () => {
  it('gates at 34 and has its words', () => {
    expect(TRAVEL_V).toBe(34);
    expect(EVEN_V).toBe(34);
    const { game } = newGame('allquery-1');
    for (const id of ['aim.travel', 'fight.even']) expect(ctx(game).world.phrases(id).length, id).toBeGreaterThan(0);
  });

  it('a fight about even says so; older games call it hard', () => {
    expect(oddsNote(ctx(newGame('allquery-1').game), 0.5)).toMatch(/about even/);
    expect(oddsNote(ctx(newGame('allquery-1', { fixedVersion: TRAVEL_V - 1 }).game), 0.5)).toMatch(/hard fight/);
  });

  // fewer than half of a tapping player's turns are single steps, and they never pace the same few rooms for long
  it('a player who only taps travels rather than steps, and never paces about', () => {
    for (const seed of ['allquery-1', 'copper', 'lantern']) {
      const { none, sent, worst } = tap(seed, 300);
      expect(none, seed).toBe(0);
      expect(sent.filter((x) => /^go /.test(x)).length / sent.length, seed).toBeLessThan(0.4);
      expect(sent.filter((x) => /^travel to /.test(x)).length, seed).toBeGreaterThan(20);
      // (a search of a dungeon level, every room seen, can run to a dozen or so; pacing a few rooms ran to 50 and more)
      expect(worst, seed).toBeLessThan(18);
    }
  });

  it('terms turned down are not pressed again the same day, and buying taps are always affordable', () => {
    for (const seed of ['copper', 'lantern']) {
      const { said } = tap(seed, 300);
      expect(said.filter((s) => /We have talked enough for one day/.test(s)).length, seed).toBeLessThan(2);
      expect(said.filter((s) => /and you haven't got it/.test(s)).length, seed).toBe(0);
    }
  });

  it('a pointer offers the journey first, and taking it gets you there', () => {
    // (pinned at 46: from 47 the one pointed to is one of the region's cast, and this seed's lies past danger)
    const { game } = newGame('allquery-1', { startInTown: true, fixedVersion: 46 });
    const out = play(game, ['look', 'talk']).join('\n');
    const m = /You could travel to ([A-Z][a-z]+) in one go, or go (?:north|south|east|west) a step at a time\./.exec(out);
    expect(m, out).not.toBeNull();
    // a journey stops when someone is met on the way; taking it again goes on
    let there = '';
    for (let i = 0; i < 4 && !new RegExp(m![1]! + ', [^\\n]*is here\\.').test(there); i++) there = play(game, ['travel to ' + m![1]!.toLowerCase()]).join('\n');
    expect(there).toMatch(new RegExp(m![1]! + ', [^\\n]*is here\\.'));
  });

  // an offered journey is one the walk can take: no place past its reach, no trouble under other ground, no way it can't find
  it('a journey offered as a tap is never refused', () => {
    for (const seed of ['beacon', 'salt']) {
      const { game } = newGame(seed);
      let cmd = 'look', rnd = 12345, prev: string[] = [];
      const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (let i = 0; i < 250; i++) {
        const r = game.command(cmd);
        const text = r.lines.map((l) => ('s' in l ? String(l.s) : '')).join('\n');
        // (a walk that got some of the way and says why it stopped is a walk, not a refusal)
        if (prev.includes(cmd) && /^travel to /.test(cmd) && !/You walk /.test(text)) expect(text, seed + ' ' + i + ' ' + cmd).not.toMatch(/^(?:You could travel to (?!.* in one go)|Not from under the ground|You are already there|The way on isn't clear)/m);
        const offers = r.lines.filter((l) => 'opts' in l && l.opts?.length) as { opts: string[] }[];
        prev = offers.flatMap((l) => l.opts);
        const o = offers.length ? offers[offers.length - 1]!.opts : [];
        cmd = o.length ? (next() < 0.2 ? o[Math.floor(next() * o.length)]! : o[0]!) : 'look';
      }
    }
  });

  it('older games are unchanged', () => {
    const { said } = tap('allquery-1', 120, TRAVEL_V - 1);
    const all = said.join('\n');
    expect(all).not.toMatch(/in one go, or go [a-z]+ a step at a time|no light of your own after dark|about even, it could go either way/);
  });
});
