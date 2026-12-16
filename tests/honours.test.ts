/**
 * Peaceful roads to power (stage 11, generator v10): honours, trades, chosen
 * rulers and royal marriage. A crown can be earned without killing anyone.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { recordDeed, type DeedDelta } from '../engine/rumours.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { SEASON_DAYS, worldDay } from '../engine/calendar.js';
import { conservation } from '../engine/deltas.js';
import { playerAccount, pay, localCurrency } from '../engine/economy.js';
import { heartOf } from '../systems/lore.js';
import { rulerNow, courtHere } from '../systems/throne.js';
import { breakLaw, fineHooks, workHooks, type JobDef } from '../systems/society.js';
import { honourOf, rankIn, serviceIn, standingIn, weightOf, CAMPAIGN_DAYS, type HonourDef } from '../systems/honours.js';
import { ensureLife } from '../engine/life.js';
import type { Realm } from '../engine/society.js';
import type { Actor } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
const day = () => realMsFor(24 * 60);
type Me = { honours?: Record<string, number>; trades?: Record<string, number>; wed?: unknown; stood?: unknown };

/** Stand at the court of a realm whose government passes the throne the way asked, trying seeds until one has one. */
function courtOf(want: (H: HonourDef) => boolean, ok: (c: Ctx, R: Realm) => boolean = () => true): { game: Game; clock: ReturnType<typeof newGame>['clock']; R: Realm; H: HonourDef } {
  for (let s = 0; s < 40; s++) {
    const r = newGame('honours-' + s, { fixedVersion: 34 }); // v35 makes choosings seasonal and a wedding crown at once (tests/round35.test.ts)
    play(r.game, ['look']);
    const g = r.game, c = ctxOf(g), W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
    const R0 = W.society.realmOf(rx, ry);
    for (let d = 0; d < 4; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const R = W.society.realmAt(R0.bx + dx, R0.by + dy);
      const H = honourOf(c, R);
      if (!H || !want(H)) continue;
      const [hx, hy] = heartOf(c, ...R.seat);
      at(g, hx, hy);
      if (courtHere(c)?.id === R.id && ok(c, R)) return { game: g, clock: r.clock, R, H };
    }
  }
  throw new Error('no such court');
}
/** Be talked of well at court: the deed its faction likes best, done there, and the news given a day to spread. */
function beLiked(g: Game, R: Realm, times: number, clock: { advance(ms: number): void }): void {
  const c = ctxOf(g), f = c.world.society.faction(R.faction)!;
  const deeds = c.registry.all<{ id: string; values: Record<string, number>; spreads: boolean }>('deeds');
  const score = (d: (typeof deeds)[number]) => Object.entries(d.values).reduce((s, [k, n]) => s + (f.weights[k] ?? 0) * n, 0);
  const best = deeds.filter((d) => d.spreads).sort((a, b) => score(b) - score(a))[0]!;
  for (let i = 0; i < times; i++) recordDeed(c, best.id, 'the realm');
  clock.advance(day());
}
const give = (g: Game, n: number) => { const c = ctxOf(g); pay(c, 'faucet:test', playerAccount(c.player.id), n, localCurrency(c), 'test ' + n + ' ' + c.store.log.length); };

describe('honours', () => {
  it('away from court, asking after it gives the way there, and its heart is the court', () => {
    const { game, R } = courtOf(() => true);
    const c = ctxOf(game), [hx, hy] = heartOf(c, ...R.seat);
    at(game, hx + 12, hy + 5);
    if (c.world.society.realmOf(...c.world.regionCoords(hx + 12, hy + 5)).id !== R.id) return; // a border: another realm's court
    const out = play(game, ['court']).join(' ');
    expect(out).toMatch(new RegExp('The court of ' + R.name + ' sits in [^,]+, a (?:long|short) walk to the (?:west|north-?west|south-?west)\\.'));
    at(game, hx, hy);
    expect(play(game, ['court']).join(' ')).toContain('rules as');
  });
  it('a court lists its ranks and how its ruler is chosen', () => {
    const { game, R, H } = courtOf(() => true);
    const out = play(game, ['honours']).join('\n');
    expect(out).toContain('Honours of ' + R.name);
    for (const r of H.ranks) expect(out).toContain(r.title);
    expect(out).toMatch(/heredity|chosen by/);
  });

  it('is earned with standing, service and a fee, and then halves fines and changes greetings', () => {
    const { game, clock, R, H } = courtOf(() => true);
    const c = ctxOf(game);
    ensureLife(c);
    expect(play(game, ['seek advancement']).join('\n')).toContain('does not know you well enough');
    beLiked(game, R, 12, clock);
    expect(standingIn(c, R)).toBeGreaterThanOrEqual(H.ranks[0]!.standing);
    // service is what was done for the realm inside it, weighed by what its government values
    const sv0 = serviceIn(c, R, H);
    for (let i = 0; i < 3; i++) recordDeed(c, 'finish-need', 'a need');
    expect(serviceIn(c, R, H)).toBeCloseTo(sv0 + 3 * (H.serves['finish-need'] ?? 0));
    while (serviceIn(c, R, H) < H.ranks[0]!.service) recordDeed(c, 'finish-need', 'a need');
    const fine0 = breakLaw(c, 'steal').map((l) => l.s).join('');
    const out = play(game, ['seek advancement']).join('\n');
    expect(out).toContain(H.ranks[0]!.title);
    expect(rankIn(c, R)).toBe(1);
    expect(c.store.log.some((d) => d.op === 'deed' && (d as unknown as DeedDelta).act === 'honoured')).toBe(true);
    // a rank halves a fine in its own realm
    const owed = (s: string) => Number(/fine of (\d+)/.exec(s)?.[1] ?? NaN);
    const fine1 = breakLaw(c, 'steal').map((l) => l.s).join('');
    if (fine0) expect(owed(fine1)).toBe(Math.ceil(owed(fine0) / 2));
    expect(fineHooks.reduce((f, h) => h(c, f), 9)).toBe(5);
    // the second rank costs a fee
    beLiked(game, R, 12, clock);
    while (serviceIn(c, R, H) < H.ranks[1]!.service) recordDeed(c, 'finish-need', 'a need');
    const fee = H.ranks[1]!.fee, cur = localCurrency(c), acct = playerAccount(c.player.id);
    const have = c.store.balance(acct, cur);
    if (have >= fee) pay(c, acct, 'sink:test', have, cur, 'empty purse');
    if (fee) expect(play(game, ['seek advancement']).join('\n')).toContain('can\'t pay');
    give(game, fee + 5);
    play(game, ['seek advancement']);
    expect(rankIn(c, R)).toBe(2);
    expect(c.store.balance(acct, cur)).toBe(5);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('older games have no honours', () => {
    const r = newGame('honours-old', { fixedVersion: 9 });
    expect(play(r.game, ['honours']).join('\n')).not.toContain('Honours of');
  });
});

describe('chosen rulers', () => {
  it('a player of rank may stand in the weeks before a choosing, and a strong enough name wins a term', () => {
    const { game, clock, R, H } = courtOf((h) => h.succession !== 'heredity');
    const c = ctxOf(game);
    ensureLife(c);
    expect(play(game, ['stand for election']).join('\n')).toContain('Only those of rank');
    (c.player as typeof c.player & Me).honours = { [R.id]: 2 };
    // outside the campaign, names don't go forward
    let nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 1)!;
    if (nx.day - worldDay(c.clock.now()) <= CAMPAIGN_DAYS) { clock.advance((nx.day - worldDay(c.clock.now()) + 1) * day()); nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 1)!; }
    expect(play(game, ['stand for election']).join('\n')).toContain('Names go forward in the last');
    clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
    const before = rulerNow(c, R);
    const out = play(game, ['stand for election']).join('\n');
    expect(out).toContain('Your name goes forward');
    const st = c.store.prop('throne:' + R.id, 'stand:' + nx.k + ':' + c.player.id) as { score: number };
    expect(st.score).toBe(weightOf(c, R, H));
    expect(play(game, ['look']).join('\n')).toContain('Standing:');
    // a name that goes forward changes nothing before the day
    expect(rulerNow(c, R).name).toBe(before.name);
    // whether it wins is a pure function of the stand and the seed: make it a strong one
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 3, score: 99, title: R.government.ruler } });
    // a name put forward on the day itself is too late
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':late', value: { day: nx.day, score: 999, title: R.government.ruler } });
    clock.set(WORLD_EPOCH_MS + nx.day * day() + realMsFor(60));
    const won = play(game, ['wait']).join('\n');
    expect(won).toContain('has chosen you');
    const r = rulerNow(c, R);
    expect([r.player, r.how, r.from, r.to]).toEqual([c.player.id, 'elected', nx.day, c.chronicle.electionDay(R, nx.k + 1)]);
    expect(c.player.rules).toBe(R.id);
    expect(breakLaw(c, 'steal')).toEqual([]);
    // a game held at one version pins nothing, so read the chronicle's events (what the world tick writes) directly
    expect(c.chronicle.events(R, nx.day, nx.day, c.store).map((h) => h.text).join('\n')).toContain('was chosen');
    // the term runs out at the next choosing
    clock.set(WORLD_EPOCH_MS + (c.chronicle.electionDay(R, nx.k + 1) + 1) * day());
    expect(play(game, ['wait']).join('\n')).toContain('Your time as ruler of ' + R.name + ' is over');
    expect(c.player.rules).toBeUndefined();
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a name that falls short loses to the sitting ruler', () => {
    const { game, clock, R } = courtOf((h) => h.succession !== 'heredity');
    const c = ctxOf(game);
    ensureLife(c);
    (c.player as typeof c.player & Me).honours = { [R.id]: 2 };
    const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 1)!;
    clock.set(WORLD_EPOCH_MS + (nx.day - 2) * day());
    play(game, ['stand for election']);
    c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 2, score: 0, title: R.government.ruler } });
    clock.set(WORLD_EPOCH_MS + nx.day * day() + realMsFor(60));
    expect(play(game, ['wait']).join('\n')).toContain('Your name was not enough');
    expect(rulerNow(c, R).player).toBeUndefined();
    expect(c.player.rules).toBeUndefined();
  });

  it('a hereditary throne has nothing to stand for', () => {
    const { game } = courtOf((h) => h.succession === 'heredity');
    expect(play(game, ['stand for election']).join('\n')).toContain('passes by heredity');
  });
});

describe('royal marriage', () => {
  it('a player of high rank may win the heir\'s hand, and rules beside them once they are crowned', () => {
    // a court whose next reign is the heir's, with a few seasons left to ask in
    const heirNext = (c: Ctx, R: Realm) => { const r = rulerNow(c, R); return r.to - r.from > 0 && r.to - worldDay(c.clock.now()) > 6 * SEASON_DAYS && c.chronicle.rulerAt(R, r.to, c.store).how === 'heir'; };
    const { game, clock, R, H } = courtOf((h) => h.succession === 'heredity', heirNext);
    const c = ctxOf(game);
    ensureLife(c);
    expect(play(game, ['propose']).join('\n')).toContain('Only those of rank');
    (c.player as typeof c.player & Me).honours = { [R.id]: 4 };
    const r0 = rulerNow(c, R);
    const heir = c.chronicle.heirName(R, r0.n);
    let yes = '';
    for (let s = 0; s < 40 && !yes; s++) {
      const out = play(game, ['propose to the heir']).join('\n');
      expect(out).toContain(heir);
      if (out.includes('there will be a wedding')) yes = out;
      else {
        expect(play(game, ['propose']).join('\n')).toMatch(/given you an answer this season|already promised/);
        clock.advance(SEASON_DAYS * day());
        if (rulerNow(c, R).n !== r0.n) throw new Error('the reign ended before an answer');
      }
    }
    expect(yes).not.toBe('');
    const n = rulerNow(c, R).n;
    expect(c.store.prop('throne:' + R.id, 'wed:' + n)).toBeTruthy();
    expect(play(game, ['propose']).join('\n')).toContain('already promised');
    // when the reign ends the heir is crowned with the player beside them, unless a coup comes first
    clock.set(WORLD_EPOCH_MS + rulerNow(c, R).to * day() + realMsFor(60));
    const next = rulerNow(c, R);
    const news = play(game, ['wait']).join('\n');
    if (next.how === 'heir') {
      expect(next.name).toBe(c.chronicle.heirName(R, n));
      expect(next.consort).toBe(c.player.id);
      expect(news).toContain('you rule beside them as ' + (H.consort ?? 'consort'));
      expect(c.player.rules).toBe(R.id);
      expect(breakLaw(c, 'steal')).toEqual([]);
      expect(play(game, ['abdicate']).join('\n')).toContain('not yours to give up');
      expect(play(game, ['court']).join('\n')).toContain('with you beside them');
      // that reign ends too, and with it the player's rule
      clock.set(WORLD_EPOCH_MS + next.to * day() + realMsFor(60));
      play(game, ['wait']);
      expect(c.player.rules).toBeUndefined();
    } else {
      expect(news).toContain('came to nothing');
      expect(c.player.rules).toBeUndefined();
    }
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('chosen rulers have no heir to marry', () => {
    const { game } = courtOf((h) => h.succession !== 'heredity');
    expect(play(game, ['propose']).join('\n')).toContain('chosen, not born');
  });
});

describe('trades', () => {
  it('skill in the work raises a worker through the ranks of a trade, and the wage with it', () => {
    const { game } = courtOf(() => true);
    const c = ctxOf(game);
    ensureLife(c);
    const J = { id: 'forge-work', skill: 'craft', wage: 10 } as unknown as JobDef;
    const a = { name: 'Ana' } as unknown as Actor;
    const hook = workHooks[workHooks.length - 1]!;
    expect(hook(c, J, a, 10)).toEqual({ wage: 10, lines: [] });
    (c.player.skills ??= {}).craft = 100;
    const r = hook(c, J, a, 10);
    expect(r.wage).toBeGreaterThan(10);
    expect(r.lines.map((l) => l.s).join('\n')).toMatch(/Ana/);
    expect((c.player as typeof c.player & Me).trades?.craft).toBeGreaterThanOrEqual(1);
    // promoted once: the next day's work pays the same without a speech
    expect(hook(c, J, a, 10)).toEqual({ wage: r.wage, lines: [] });
  });
});

describe('the Nemesis rules hold', () => {
  it('nothing on the roads to power reads a fight', () => {
    const { game } = courtOf(() => true);
    const c = ctxOf(game);
    const fights = ['kill-creature', 'slay-boss', 'attack-player', 'attack-person', 'win-duel', 'kill-person', 'regicide'];
    for (const H of c.registry.all<HonourDef>('honours')) for (const f of fights) expect(H.serves[f] ?? 0, H.id + ' ' + f).toBe(0);
  });
});
