/**
 * Version 51, fun across 5,000 turns: what a 5,000-turn lineage run found once the destinies were behind it. Visitors
 * stopped arriving (#450), the same errands came round, the towns stopped changing, family spoke like strangers (#453),
 * the road's steps came in bulk (#454), there was nothing left to aim at, and coin piled up with nothing to spend it on.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { pay, playerAccount, localCurrency, worthIn } from '../engine/economy.js';
import { ARRIVE_V, VARIETY_V } from '../systems/scenes.js';
import { BEAST_GAP_V, TURN_BACK_V } from '../systems/transport.js';
import { GROW_V, GROW_TURNS, circuitOf } from '../systems/circuit.js';
import { MARKS_V, STAGES, wantStage, wantRound } from '../systems/cast.js';
import { KIN_WORDS_V } from '../systems/household.js';
import { KNOWN_AIM_V, PACE_V, DESTINIES, destinyState } from '../systems/destiny.js';
import { CHAPTERS_V } from '../systems/chapters.js';
import { FUND_V, fundPrice } from '../systems/patronage.js';
import { LORE_ECHO_V } from '../engine/game.js';
import { SLING_SAID_V } from '../systems/society.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
const DAY = realMsFor(24 * 60);
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));

function inTown(seed: string) {
  const { game, clock } = newGame(seed, { startInTown: true });
  play(game, ['look', 'hints off', 'wait']);
  const c = ctxOf(game);
  ensureLife(c);
  return { game, clock, c, C: circuitOf(c)! };
}

describe('version 51: fun across 5,000 turns', () => {
  it('gates at the open version', () => {
    for (const v of [ARRIVE_V, VARIETY_V, BEAST_GAP_V, TURN_BACK_V, GROW_V, MARKS_V, KIN_WORDS_V, KNOWN_AIM_V, PACE_V, CHAPTERS_V, FUND_V, LORE_ECHO_V, SLING_SAID_V]) expect(v).toBe(51);
  });

  it('the home country grows by a town now and then, told as word come down the road', () => {
    const { game, c, C } = inTown('fun5000-grow');
    expect(C).toBeDefined();
    const n = C.towns.length, cast = C.cast.length;
    C.turn = (c.player.turn ?? 0) - GROW_TURNS - 1;
    const out = play(game, ['wait']).join(' ');
    if (C.towns.length > n) {
      expect(out).toMatch(/Word comes down the road from/);
      expect(C.towns[C.towns.length - 1]!.grown).toBeDefined();
      expect(C.cast.length).toBeGreaterThanOrEqual(cast);
    }
    // never more than once at a time
    const m = C.towns.length;
    play(game, ['wait']);
    expect(C.towns.length).toBe(m);
  });

  // (the core loop, item 2: a want can come to nothing, and what it left is to be seen there too)
  it('what the people of a town got done stays to be seen in its square', () => {
    const { game, c, C } = inTown('fun5000-marks');
    (c.player as { cast?: { start?: number } }).cast!.start = today(c) - 12;
    const home = C.towns[0]!;
    c.player.pos = [home.x, home.y, 0];
    const out = play(game, ['look']).join(' ');
    expect(out).toMatch(/grinds the town's grain|new roof stands out|drawn up where everyone|Young trees stand|Children's voices|free of debt|steady trade|flowers at the door|stands idle|tarpaulin flaps|wreck of|Dead saplings|stands shuttered|stranger's cattle|boards across|crosses the street|sour well|forge is cold|make faces|empty field|stands empty|wall now runs/);
  });

  it('paying for someone\'s work moves it on, and costs more the next time', () => {
    const { game, clock, c, C } = inTown('fun5000-fund');
    const cur = localCurrency(c);
    pay(c, 'faucet:start', playerAccount(c.player.id), 500, cur, 'test');
    const at = (id: string) => { c.player.pos = id.slice('actor@'.length).split(',').map(Number) as [number, number, number]; return c.actorHere()?.id === id; };
    let who: string | undefined;
    for (let h = 0; h < 12 && !who; h++) { who = C.cast.find((id) => id !== C.rival && wantStage(c, id) < STAGES && at(id)); if (!who) clock.advance(realMsFor(120)); }
    at(who!);
    expect(who).toBeDefined();
    const before = worthIn(c, playerAccount(c.player.id), cur), price = fundPrice(c), stage = wantStage(c, who!), round = wantRound(c, who!);
    const out = play(game, ['fund']).join(' ');
    expect(out).toMatch(/You pay/);
    expect(worthIn(c, playerAccount(c.player.id), cur)).toBe(before - price);
    expect(wantStage(c, who!) > stage || wantRound(c, who!) > round).toBe(true);
    expect(fundPrice(c)).toBeGreaterThan(price);
    expect(play(game, ['fund']).join(' ')).not.toMatch(/You pay/);
  });

  it('once every destiny is reached, chapters open, count what the player does, and close', () => {
    const { game, c } = inTown('fun5000-chapters');
    const s = destinyState(c);
    s.id = 'wealth';
    s.reached = Object.fromEntries(DESTINIES.map((d, i) => [d, i + 1]));
    for (const d of DESTINIES) s.marks[d] = { done: 1 };
    const opened = play(game, ['wait', 'wait', 'wait', 'wait', 'wait', 'wait']).join(' ');
    expect(opened).toMatch(/A new chapter of your story/);
    const ch = (c.player as { chapters?: { now?: { d: string; need: number } } }).chapters!.now!;
    expect(ch).toBeDefined();
    // the first chapter is the first destiny fulfilled (power, here), counted from the journal
    if (ch.d === 'power') {
      for (let i = 0; i < ch.need; i++) (c.player.journal ??= []).push({ kind: 'judge', text: 'Settled a quarrel.', turn: c.player.turn ?? 0, day: 0 } as never);
      expect(play(game, ['wait']).join(' ')).toMatch(/That chapter of your story closes/);
    }
  });

  it('the one you married speaks of your children as yours', () => {
    const { game, c } = inTown('fun5000-kin');
    const a = c.actorHere() ?? null;
    if (!a) return;
    c.record({ op: 'set', id: a.id, prop: 'spouse', value: { pid: c.player.id } });
    c.record({ op: 'set', id: a.id, prop: 'child:0', value: { name: 'Ama' } });
    expect(play(game, ['look']).join(' ')).toMatch(/married to you; your child Ama plays nearby/);
  });

  it('a day later, the first town is still where it was', () => {
    const { game, clock, C } = inTown('fun5000-still');
    const first = C.towns.slice(0, 3).map((t) => t.id);
    clock.advance(DAY);
    play(game, ['wait']);
    expect(C.towns.slice(0, 3).map((t) => t.id)).toEqual(first);
  });
});
