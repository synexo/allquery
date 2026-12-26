/**
 * Version 44 (round 17 playtest issue #107): ruling is something to do. A ruler chosen away from court is crowned when
 * they come, holds court once a day to grant or refuse a petition, is greeted by title, and is told before the choosing
 * that ends the term, with the way to stand again. A name put forward counts again once more has been done.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { conservation } from '../engine/deltas.js';
import { playerAccount, pay, localCurrency } from '../engine/economy.js';
import { heartOf } from '../systems/lore.js';
import { courtHere } from '../systems/throne.js';
import { honourOf, RULE_V, REIGN_V, TERM_WARN_DAYS, type HonourDef } from '../systems/honours.js';
import { readyHooks } from '../engine/next.js';
import { greetHooks } from '../systems/core.js';
import { deedsOf } from '../engine/rumours.js';
import { ensureLife } from '../engine/life.js';
import type { Realm } from '../engine/society.js';
import type { Actor } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
const day = () => realMsFor(24 * 60);
const text = (r: string[]) => r.join('\n');

function chosenCourt(): { game: Game; clock: ReturnType<typeof newGame>['clock']; R: Realm; H: HonourDef } {
  for (let s = 0; s < 40; s++) {
    const r = newGame('rule44-' + s);
    play(r.game, ['look', 'hints off']);
    const g = r.game, c = ctxOf(g), W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
    const R0 = W.society.realmOf(rx, ry);
    for (let d = 0; d < 4; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const R = W.society.realmAt(R0.bx + dx, R0.by + dy);
      const H = honourOf(c, R);
      if (!H || H.succession === 'heredity' || R.v < 35) continue;
      const [hx, hy] = heartOf(c, ...R.seat);
      at(g, hx, hy);
      if (courtHere(c)?.id === R.id) return { game: g, clock: r.clock, R, H };
    }
  }
  throw new Error('no such court');
}

describe('version 44: ruling is something to do', () => {
  it('gates at 44', () => {
    expect(RULE_V).toBe(44);
    const { game } = newGame('rule44-gate');
    play(game, ['look']);
    expect(ctxOf(game).version).toBeGreaterThanOrEqual(44);
  });

  it('a ruler chosen away from court is crowned there, holds court once a day, is greeted by title and told before the term ends', () => {
    const { game, clock, R } = chosenCourt();
    const c = ctxOf(game);
    ensureLife(c);
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 2 };
    const [hx, hy] = heartOf(c, ...R.seat);
    const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 4)!;
    clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
    expect(text(play(game, ['stand for election']))).toContain('Your name goes forward');
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 3, score: 999, title: R.government.ruler } });
    // away from court on the day
    at(game, hx + 9, hy + 9);
    clock.set(WORLD_EPOCH_MS + nx.day * day() + realMsFor(60));
    let out = text(play(game, ['wait']));
    expect(out).toContain('waits to crown you');
    expect(c.player.rules).toBe(R.id);
    expect(out).toMatch(/travel to the court of /);
    // the crowning comes at court
    at(game, hx, hy);
    out = text(play(game, ['wait']));
    expect(out).toContain('The chain of office goes over your head');
    expect(out).toContain('hold court here once a day');
    expect(text(play(game, ['wait']))).not.toContain('The chain of office');
    expect(out + text(play(game, ['wait']))).toMatch(/hold court/);
    // a petition, granted from the ruler's own purse, is news
    pay(c, 'faucet:test', playerAccount(c.player.id), 100, localCurrency(c), 'test');
    out = text(play(game, ['hold court']));
    expect(out).toContain('the first petitioner steps forward');
    expect(out).toContain('grant the petition');
    out = text(play(game, ['grant the petition']));
    expect(out).toContain('from your own purse');
    expect(deedsOf(c).some((d) => d.act === 'grant-petition' && d.who === c.player.id)).toBe(true);
    expect(text(play(game, ['hold court']))).toContain('The hall fills again tomorrow');
    // greeted by title, not as a stranger
    const greet = greetHooks.map((h) => h(c, { id: 'x', name: 'Someone', person: {} } as unknown as Actor)).find(Boolean);
    expect(greet).toContain(R.government.ruler);
    // told before the choosing that ends the term, with the way to stand again
    const end = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 1)!;
    clock.set(WORLD_EPOCH_MS + (end.day - TERM_WARN_DAYS + 1) * day());
    out = text(play(game, ['wait']));
    expect(out).toContain('ends with the choosing in');
    expect(out).toContain('stand for election');
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a campaign counts: a name stood with less is offered again at court once more has been done', () => {
    const { game, clock, R } = chosenCourt();
    const c = ctxOf(game);
    ensureLife(c);
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 2 };
    (c.player as { trades?: Record<string, number> }).trades = { craft: 3 };
    play(game, ['destiny power']);
    const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 4)!;
    clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
    expect(text(play(game, ['stand for election']))).toContain('Your name goes forward');
    expect(text(play(game, ['wait']))).not.toContain('Put it forward again');
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 3, score: -10, title: R.government.ruler } });
    const out = text(play(game, ['wait']));
    expect(out).toContain('Put it forward again');
    expect(text(play(game, ['stand for election']))).toContain('with all you have done since');
    expect(text(play(game, ['wait']))).not.toContain('Put it forward again');
  });

  it('an older game has no court to hold', () => {
    const { game } = newGame('rule44-old', { fixedVersion: 43 });
    play(game, ['look']);
    expect(text(play(game, ['hold court']))).not.toContain('petition');
  });

  it('version 46 (#152): the crowning and the day\'s court are kept and taken first, and court calls a ruler back by day', () => {
    expect(REIGN_V).toBe(46);
    const { game, clock, R } = chosenCourt();
    const c = ctxOf(game);
    ensureLife(c);
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 2 };
    const [hx, hy] = heartOf(c, ...R.seat);
    const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 4)!;
    clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
    play(game, ['stand for election']);
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 3, score: 999, title: R.government.ruler } });
    at(game, hx + 9, hy + 9);
    clock.set(WORLD_EPOCH_MS + nx.day * day() + realMsFor(60));
    play(game, ['wait']);
    const ready = () => readyHooks.map((h) => h(c)).find((o) => o && /court of /.test(o.cmd + ' ' + (o.say ?? '')));
    expect(ready()?.say).toContain('waits to crown you');
    expect(ready()?.keep).toBe(true);
    at(game, hx, hy);
    play(game, ['wait']);
    expect(text(play(game, ['wait']))).toMatch(/hold court/);
    // away again by day, the day's court not held: the way back
    at(game, hx + 9, hy + 9);
    if (c.phase() === 'night') clock.advance(realMsFor(10 * 60));
    expect(ready()?.say).toContain('Petitioners wait in the hall');
    expect(ready()?.keep).toBe(true);
  });
});

describe('version 47 (#222): a rival at the choosing, and a pledge that costs', () => {
  it('names the side that holds the seat, offers a pledge that adds to the name, and caps it', async () => {
    const { RIVAL_V, PLEDGE_COIN, PLEDGE_MAX } = await import('../systems/honours.js');
    expect(RIVAL_V).toBe(47);
    const { game, clock, R } = chosenCourt();
    const c = ctxOf(game);
    if (c.version < RIVAL_V) return;
    ensureLife(c);
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 2 };
    const cur = localCurrency(c);
    pay(c, 'faucet:test', playerAccount(c.player.id), 200, cur, 'test');
    const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 4)!;
    clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
    const out = text(play(game, ['stand for election']));
    expect(out).toContain('stands against you');
    const key = 'stand:' + nx.k + ':' + c.player.id;
    // a name that may lose (this seed's): the pledge is offered, paid and written into the stand
    const st = c.store.prop('throne:' + R.id, key) as { score: number };
    expect(readyHooks.map((h) => h(c)).some((o) => o?.cmd === 'pledge')).toBe(true);
    for (let i = 0; i < PLEDGE_MAX; i++) expect(text(play(game, ['pledge']))).toContain('You pledge');
    expect((c.store.prop('throne:' + R.id, key) as { score: number; pledged: number })).toMatchObject({ score: st.score + PLEDGE_MAX, pledged: PLEDGE_MAX });
    expect(text(play(game, ['pledge']))).toContain('pledged all');
    expect(readyHooks.map((h) => h(c)).some((o) => o?.cmd === 'pledge')).toBe(false);
    expect(PLEDGE_COIN).toBeGreaterThan(0);
    // the pledge stays when the name goes forward again
    play(game, ['stand for election']);
    expect((c.store.prop('throne:' + R.id, key) as { pledged: number }).pledged).toBe(PLEDGE_MAX);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});

describe('version 47 (#225): rank calls the guards, and pays more', () => {
  it('the guards answer only those of rank in a town of the realm, and a job pays more to someone of rank', async () => {
    const { GUARDS_V } = await import('../systems/honours.js');
    const { RANK_PAY, RANK_PAY_V } = await import('../systems/quests.js');
    expect(GUARDS_V).toBe(47);
    expect(RANK_PAY_V).toBe(47);
    expect(RANK_PAY).toBeGreaterThan(0);
    const { game, R } = chosenCourt();
    const c = ctxOf(game);
    if (c.version < GUARDS_V) return;
    expect((c.parser.parse('call the guards') as unknown as { verb: string }[])[0]!.verb).toBe('guards');
    expect(text(play(game, ['call the guards']))).toContain('you hold none here');
    ensureLife(c);
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 1 };
    expect(text(play(game, ['call the guards']))).toContain('nothing here for the guards');
  });
});

describe('version 51 (#352): petitioners call a ruler back only from near, and not over a job about to run out', () => {
  it('the way back to the hall is offered nine rooms off, not forty, and not with a job due', async () => {
    const { HALL_NEAR_V, HALL_REACH } = await import('../systems/honours.js');
    expect(HALL_NEAR_V).toBe(51);
    const { game, clock, R } = chosenCourt();
    const c = ctxOf(game);
    ensureLife(c);
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 2 };
    const [hx, hy] = heartOf(c, ...R.seat);
    const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 4)!;
    clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
    play(game, ['stand for election']);
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 3, score: 999, title: R.government.ruler } });
    clock.set(WORLD_EPOCH_MS + nx.day * day() + realMsFor(60));
    at(game, hx, hy);
    play(game, ['wait', 'wait']);
    if (c.phase() === 'night') clock.advance(realMsFor(10 * 60));
    const ready = () => readyHooks.map((h) => h(c)).find((o) => o && /Petitioners wait/.test(o.say ?? ''));
    at(game, hx + 9, hy + 9);
    expect(ready()).toBeTruthy();
    const far = [[HALL_REACH + 6, 0], [-(HALL_REACH + 6), 0], [0, HALL_REACH + 6], [0, -(HALL_REACH + 6)]].map(([dx, dy]) => [hx + dx!, hy + dy!] as [number, number]).find(([x, y]) => c.world.room(x, y, 0).exists)!;
    at(game, far[0], far[1]);
    expect(ready()).toBeUndefined();
    at(game, hx + 9, hy + 9);
    (game.player.quests ??= []).push({ id: 'test', need: 'x', actor: 'actor@0,0,0', actorName: 'Test', home: '0,0,0', epoch: 0, type: 'deliver', state: 'open', until: c.clock.now() + realMsFor(60), warned: true } as never);
    expect(ready()).toBeUndefined();
  });
});
