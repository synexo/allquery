/**
 * Version 51: toward a 10 out of 10 over 5,000 turns. The road's steps come one at a time even once it is chosen (the
 * #454 fix). Item 1: the realm's troubles, and great works raised with coin.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { destinyState, PACE_TURNS } from '../systems/destiny.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { RAISE_DAYS, REALM_TROUBLE_V, TROUBLE_DAYS, troubleOf, WORKS_V } from '../systems/realm.js';
import { circuitDrawn } from '../systems/circuit.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;

describe('the road paced once chosen (#454)', () => {
  it('a road chosen after a fulfilment takes its steps one at a time when they come all at once', () => {
    const { game } = newGame('stakes-pace');
    play(game, ['look', 'destiny lineage']);
    const c = ctxOf(game), s = destinyState(c);
    (s.reached ??= {}).lineage = c.player.turn;
    play(game, ['destiny power']);
    expect(s.id).toBe('power');
    (c.player as { honours?: Record<string, number> }).honours = { test: 3 };
    const told: number[] = [];
    for (let i = 0; i < PACE_TURNS * 3; i++) {
      const out = play(game, ['wait']).join('\n');
      if (/A step toward your destiny/.test(out)) told.push(c.player.turn);
    }
    expect(told.length).toBe(3);
    expect(told[1]! - told[0]!).toBeGreaterThanOrEqual(PACE_TURNS);
    expect(told[2]! - told[1]!).toBeGreaterThanOrEqual(PACE_TURNS);
  }, 300_000);
});

const day = () => realMsFor(24 * 60);
function inTown(seed: string) {
  const { game, clock } = newGame(seed, { startInTown: true });
  play(game, ['look', 'wait']);
  const c = ctxOf(game), [x, y] = c.pos();
  const R = c.world.society.regionSociety(...c.world.regionCoords(x, y)).realm;
  return { game, clock, c, R };
}
describe('item 1: the realm in trouble', () => {
  it('a realm where you hold a rank calls on you, aid meets it town by town, and it is a deed of service', () => {
    const { game, clock, c, R } = inTown('stakes-realm');
    expect(c.version).toBeGreaterThanOrEqual(REALM_TROUBLE_V);
    expect(c.world.room(...c.pos()).settlement).toBeTruthy();
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 1 };
    // the next span with a trouble in this realm
    let span = Math.floor(worldDay(c.clock.now()) / TROUBLE_DAYS);
    while (!troubleOf(c, R.id, span)) span++;
    clock.advance(day() * (span * TROUBLE_DAYS - worldDay(c.clock.now())) + realMsFor(60));
    const kind = troubleOf(c, R.id, span)!;
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: 500, cur: localCurrency(c), why: 'test' });
    const opened = play(game, ['wait']).join('\n');
    expect(opened).toMatch(/calls on those of rank/);
    const first = play(game, ['aid']).join('\n');
    expect(first).toMatch(/more days of help would see it through/);
    // again the same day in the same town: nothing more
    expect(play(game, ['aid']).join('\n')).toMatch(/Nothing in this town calls/);
    // the next days, until it is met (need 2 + the rank, here 3)
    let met = '';
    for (let d = 0; d < 3 && !met; d++) { clock.advance(day()); const o = play(game, ['aid']).join('\n'); if (/passes|go down|safe again|burns out|settled/.test(o)) met = o; }
    expect(met, kind).not.toBe('');
    expect((c.player.journal ?? []).some((j) => j.kind === 'trouble')).toBe(true);
    expect(c.store.log.some((d) => d.op === 'deed' && (d as { form?: string }).form === 'steward')).toBe(true);
  }, 300_000);

  it('a trouble left unmet when its days run out is talked of as neglect', () => {
    const { game, clock, c, R } = inTown('stakes-realm');
    (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 2 };
    let span = Math.floor(worldDay(c.clock.now()) / TROUBLE_DAYS);
    while (!troubleOf(c, R.id, span)) span++;
    clock.advance(day() * (span * TROUBLE_DAYS - worldDay(c.clock.now())) + realMsFor(60));
    play(game, ['wait']);
    clock.advance(day() * TROUBLE_DAYS);
    const out = play(game, ['wait']).join('\n');
    expect(out).toMatch(/has passed with too little help/);
  }, 300_000);
});

describe('item 1: great works', () => {
  it('coin raises a work that stands in the square, once a town, for everyone', () => {
    const { game, clock, c } = inTown('stakes-works');
    expect(c.version).toBeGreaterThanOrEqual(WORKS_V);
    expect(circuitDrawn(c)).toBeTruthy();
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: 500, cur: localCurrency(c), why: 'test' });
    const out = play(game, ['raise well']).join('\n');
    expect(out).toMatch(/new well/);
    expect(play(game, ['raise well']).join('\n')).toMatch(/already has/);
    clock.advance(day() * (RAISE_DAYS + 1));
    // to the square of this town, where the work stands
    const S = c.world.places.settlementAt(c.pos()[0], c.pos()[1])!.s;
    const sq = S.cells[0]!.split(',').map(Number) as [number, number];
    c.player.pos = [sq[0], sq[1], 0];
    expect(play(game, ['look']).join('\n')).toMatch(/has a new well standing, some of it raised with your coin/);
  }, 300_000);
});

describe('item 2: help that comes back', () => {
  it('a job done for someone is returned days later in their town, in the way the aim can use, once', () => {
    const { game, clock, c } = inTown('stakes-favour');
    const [x, y] = c.pos();
    (c.player.quests ??= []).push({ id: 'test@a#1', need: 'test', actor: 'person:test', actorName: 'Ada Brook', home: x + ',' + y + ',0', epoch: 1, type: 'fetch', state: 'done' } as never);
    const ds = destinyState(c) as { id?: string };
    ds.id = 'wealth';
    play(game, ['wait']);
    const before = play(game, ['wait']).join('\n');
    expect(before).not.toMatch(/Let me pay it back/);
    clock.advance(day() * 7);
    const cur = localCurrency(c), purse = () => c.store.balance(playerAccount(c.player.id), cur);
    const had = purse();
    const out = play(game, ['wait']).join('\n');
    expect(out).toMatch(/Ada finds you.*Let me pay it back/);
    expect(purse()).toBeGreaterThan(had);
    expect(play(game, ['wait', 'wait']).join('\n')).not.toMatch(/pay it back/);
  }, 300_000);
});

describe('item 3: the story sends you below', () => {
  it('a town talks of a dungeon, and its mouth and levels lead down toward the hoard', async () => {
    const { DEEP_START } = await import('../systems/delves.js');
    let found = false;
    for (const seed of ['stakes-deep-1', 'stakes-deep-2', 'stakes-deep-3', 'stakes-deep-4', 'stakes-deep-5', 'stakes-deep-6']) {
      const { game, c } = inTown(seed);
      c.player.turn = DEEP_START + 1;
      const told = play(game, ['wait']).join('\n');
      const d = (c.player as { deep?: { now?: { x: number; y: number; name: string } } }).deep?.now;
      if (!d) continue;
      found = true;
      expect(told).toMatch(/holds a hoard that something guards/);
      c.record({ op: 'spawn', id: 'test:lamp', kind: 'lantern', at: c.key(), v: c.version, source: 'faucet:test' });
      c.transfer('test:lamp', c.key(), c.invKey);
      c.player.pos = [d.x, d.y, 0];
      const at = game.command('look');
      const opts = at.lines.flatMap((l) => (l as { opts?: string[] }).opts ?? []);
      expect(opts.some((o) => o === 'go down' || o === 'press on')).toBe(true);
      expect(at.lines.map((l) => l.s).join('\n')).toMatch(/levels to the hoard/);
      const below = game.command('go down');
      const o2 = below.lines.flatMap((l) => (l as { opts?: string[] }).opts ?? []);
      expect(o2.some((o) => /^go (north|south|east|west|down)$/.test(o) || o === 'press on')).toBe(true);
      break;
    }
    expect(found).toBe(true);
  }, 300_000);
});

describe('item 5: the family as people', () => {
  it('a child at home wants your time, a grown child comes along, and the heir acts while you are away', () => {
    const { game, clock, c } = inTown('stakes-kin');
    const S = c.world.places.settlementAt(c.pos()[0], c.pos()[1])!.s, cell = S.cells[S.cells.length - 1]!.split(',').map(Number) as [number, number];
    c.player.pos = [cell[0], cell[1], 0];
    const d = Math.floor(worldDay(c.clock.now()));
    (c.player as { household?: unknown }).household = { spouse: { actor: 'person:test', name: 'Ren Holt', gen: 0, day: d - 10, at: c.key() }, children: [{ name: 'Tam Holt', born: d - 5 }, { name: 'Ida Holt', born: d - 20, grown: true, met: true }], heir: 'Ida Holt', home: d };
    const look = game.command('look');
    const opts = look.lines.flatMap((l) => (l as { opts?: string[] }).opts ?? []);
    expect(opts.some((o) => o === 'play with tam' || o === 'press on'), JSON.stringify(look.lines.slice(-3))).toBe(true);
    expect(play(game, ['play with tam']).join('\n')).toMatch(/Tam/);
    expect(play(game, ['play with tam']).join('\n')).toMatch(/happy with the time/);
    (c.player as { kin?: { bond?: Record<string, number> } }).kin!.bond = { 'Ida Holt': 2 };
    expect(play(game, ['take along ida']).join('\n')).toMatch(/packs a bag/);
    // away from home: the heir's word comes
    const [x, y] = c.pos();
    c.player.pos = [x + 30, y, 0];
    clock.advance(day() * 3);
    const away = play(game, ['wait', 'wait']).join('\n');
    expect(away).toMatch(/Word from home: Ida|Ida turns for home/);
  }, 300_000);
});

describe('item 6: less said again', () => {
  it('a run of waits is told as one', () => {
    const { game } = newGame('stakes-waits');
    play(game, ['look']);
    expect(play(game, ['wait']).join('\n')).toMatch(/Time passes/);
    expect(play(game, ['wait', 'wait']).join('\n')).not.toMatch(/Time passes/);
    play(game, ['look']);
    expect(play(game, ['wait']).join('\n')).toMatch(/Time passes/);
  });
});
