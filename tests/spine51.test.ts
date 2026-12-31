/**
 * Round 34, game fix 3: a late spine (generator v51). A threat out of a dungeon not yet delved grows toward the home
 * country in stages told town by town, with choices (rally, shelter, go), and ends at the dungeon's hoard or is lost.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor } from '../engine/clock.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { opinion } from '../engine/opinion.js';
import { circuitDrawn } from '../systems/circuit.js';
import { castTown } from '../systems/cast.js';
import { deepRecord } from '../systems/delves.js';
import { FAR_RETRY, LOST_STAGE, SPINE_REST, SPINE_START, SPINE_V, spineNow, stageOf } from '../systems/spine.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const day = () => realMsFor(24 * 60);
const optsOf = (r: { lines: { opts?: string[] }[] }) => r.lines.flatMap((l) => l.opts ?? []);
const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');

/** A game in a town of its home country with a spine just begun (the first seed whose neighbourhood has a dungeon). */
function begun() {
  for (const seed of ['spine-1', 'spine-2', 'spine-3', 'spine-4', 'spine-5', 'spine-6', 'spine-7', 'spine-8']) {
    const { game, clock } = newGame(seed, { startInTown: true });
    play(game, ['look', 'wait']);
    const c = ctxOf(game);
    if (!circuitDrawn(c)) continue;
    c.player.turn = SPINE_START + 1;
    const r = game.command('wait');
    const S = spineNow(c);
    if (!S) continue;
    // a light and coin, so the way there and taking in are open
    c.record({ op: 'spawn', id: 'test:lamp', kind: 'lantern', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer('test:lamp', c.key(), c.invKey);
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: 400, cur: localCurrency(c), why: 'test' });
    return { game, clock, c, S, first: r };
  }
  throw new Error('no seed with a spine');
}

describe('a late spine', () => {
  it('begins late with word of a threat whose source is a dungeon, handed to the delve', () => {
    const { c, S, first } = begun();
    expect(c.version).toBeGreaterThanOrEqual(SPINE_V);
    expect(text(first)).toContain(S.name);
    expect(stageOf(S)).toBe(0);
    // the source is the delve in hand, so the way down and along is the delve's
    expect(deepRecord(c).now).toBe(S.id);
    expect((c.player.known as Record<string, number>)['dg:' + S.id]).toBe(1);
    // the telling comes with a choice as taps (rally here; the way to the source too, once a light is carried)
    expect(optsOf(first)).toContain('rally');
  }, 300_000);

  it('grows by world days in stages told once a town, with rally and shelter, and points to the source', () => {
    const { game, clock, c, S } = begun();
    const C = circuitDrawn(c)!;
    expect(c.world.places.settlementAt(c.pos()[0], c.pos()[1])?.s.id).toBe(C.home);
    clock.advance(day() * 1.05);
    const one = game.command('wait');
    expect(stageOf(S)).toBe(1);
    expect(text(one)).toContain(S.townName);
    // a stage is told once a town: the next turn says nothing of it
    expect(text(game.command('wait'))).not.toContain(S.townName);
    const rallied = text(game.command('rally'));
    expect(rallied).toMatch(/stand with you|come round|not sure of you|shuts its doors|wardens/);
    expect(text(game.command('rally'))).toMatch(/already rallied/);
    const hold = S.hold;
    clock.advance(day() * (1.1 + hold));
    const two = game.command('wait');
    expect(stageOf(S)).toBe(2);
    expect(text(two)).toMatch(/on the road to/);
    expect(optsOf(two)).toContain('shelter');
    // the way to the source is pressed from the second stage (a ready hook), above ground, by day
    const offers = [two, game.command('look')].flatMap(optsOf);
    expect(offers).toContain('travel to ' + S.name.toLowerCase());
    const home = C.cast.filter((id) => id !== C.rival && castTown(c, C, id)?.id === C.home);
    const before = home.map((id) => opinion(c, id));
    expect(text(game.command('shelter'))).toMatch(/taken in/);
    expect(home.every((id, i) => opinion(c, id) > before[i]!)).toBe(true);
    expect(text(game.command('shelter'))).toMatch(/already/);
  }, 300_000);

  it('left alone it is lost: the towns of home think less of you, and the next comes after a rest from further off', () => {
    const { game, clock, c, S } = begun();
    const C = circuitDrawn(c)!;
    const home = C.cast.filter((id) => id !== C.rival && castTown(c, C, id)?.id === C.home);
    const before = home.map((id) => opinion(c, id));
    clock.advance(day() * (LOST_STAGE / 0.7 + 0.5));
    const out = text(game.command('wait'));
    expect(out).toContain(S.townName);
    expect(spineNow(c)).toBeUndefined();
    expect(home.every((id, i) => opinion(c, id) < before[i]!)).toBe(true);
    const st = (c.player as { spine?: { done?: string[]; dist?: number } }).spine!;
    expect(st.done).toContain(S.id);
    expect(st.dist).toBe(S.dist);
    // rested: none at once
    play(game, ['wait']);
    expect(spineNow(c)).toBeUndefined();
    c.player.turn += SPINE_REST + 1;
    play(game, ['wait']);
    const next = spineNow(c);
    if (next) expect(next.dist).toBeGreaterThan(S.dist);
  }, 300_000);

  it('a delve given up is said once and opened again a while later, once', () => {
    const { game, c, S } = begun();
    const deep = (c.player as { deep?: { now?: unknown; tried?: string[] } }).deep!;
    delete deep.now; (deep.tried ??= []).push(S.id);
    expect(text(game.command('wait'))).toMatch(/turned back from it/);
    expect(text(game.command('wait'))).not.toMatch(/turned back from it/);
    c.player.turn += FAR_RETRY + 1;
    expect(text(game.command('wait'))).toMatch(/tried again/);
    expect(deepRecord(c).now).toBe(S.id);
    deep.tried!.push(S.id);
    play(game, ['wait']);
    c.player.turn += FAR_RETRY + 1;
    expect(text(game.command('wait'))).not.toMatch(/tried again/);
  }, 300_000);

  it('reaching the hoard ends it with the towns\' thanks and a deed of service', () => {
    const { game, c, S } = begun();
    const C = circuitDrawn(c)!;
    const all = C.cast.filter((id) => id !== C.rival);
    const before = all.map((id) => opinion(c, id));
    // stood in the hoard's room with its guardian down (a room with nothing hostile in it stands in for it here)
    (S as { hoardAt?: string }).hoardAt = c.key();
    const out = text(game.command('wait'));
    expect(out).toMatch(/ended|is dead|cold now/);
    expect(spineNow(c)).toBeUndefined();
    expect(all.every((id, i) => opinion(c, id) > before[i]!)).toBe(true);
    const deeds = c.store.log.filter((d: { op: string }) => d.op === 'deed' && (d as { form?: string }).form === 'steward');
    expect(deeds.length).toBeGreaterThan(0);
  }, 300_000);
});
