/**
 * People (stage 5): disguises and names gone by, tongues, companions and pets
 * with upkeep and decay, thrones and succession, and regional events.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { recordDeed, rumoursAt, reputationIn, type DeedDelta } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { VACANCY_DAYS } from '../engine/chronicle.js';
import { regionalsAt, priceMultHere, lawlessHere } from '../engine/regionals.js';
import { conservation } from '../engine/deltas.js';
import { playerAccount, pay, localCurrency } from '../engine/economy.js';
import { heartOf } from '../systems/lore.js';
import { rulerNow, courtHere } from '../systems/throne.js';
import { breakLaw } from '../systems/society.js';
import { nativeTongue, tonguesAt, recognised, recogniseChance, LEARN_AT } from '../systems/identity.js';
import { FEED_DAYS, WAGE, loyaltyOf } from '../systems/bonds.js';
import { shopOf } from '../systems/town.js';
import { ensureLife } from '../engine/life.js';
import type { Realm } from '../engine/society.js';
import type { CreatureDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
function woke(seed: string, opts: Parameters<typeof newGame>[1] = {}) { const r = newGame(seed, opts); play(r.game, ['look']); return r; }
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
const day = () => realMsFor(24 * 60);
const heal = (g: Game) => { const b = ctxOf(g).player.body; if (b) b.hp = 30; };

/** A realm near the start whose court is not sanctuary ground: stand at its court. */
function toCourt(g: Game): Realm {
  const c = ctxOf(g), W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
  const R0 = W.society.realmOf(rx, ry);
  for (let r = 0; r < 4; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const R = W.society.realmAt(R0.bx + dx, R0.by + dy);
    const [hx, hy] = heartOf(c, ...R.seat);
    if (W.lawAt(hx, hy) === 'sanctuary') continue;
    at(g, hx, hy);
    if (courtHere(c)?.id === R.id) return R;
  }
  throw new Error('no court');
}
/** Keep trying until the guards are got past. */
function slay(g: Game): string {
  for (let i = 0; i < 30; i++) {
    heal(g);
    const out = play(g, ['assassinate the ruler']).join('\n');
    if (out.includes('You get past the guards')) return out;
  }
  throw new Error('never got past the guards');
}

describe('thrones and succession (the stage 5 gate)', () => {
  it('a ruler\'s death opens a vacancy that the heir fills when nobody claims it', () => {
    const { game, clock } = woke('throne-1');
    const c = ctxOf(game);
    const R = toCourt(game);
    expect(R.v).toBeGreaterThanOrEqual(5);
    const before = rulerNow(c, R);
    expect(before.vacant).toBeUndefined();
    // before anyone acts, a version 5 realm's reigns are the chronicle's
    const base = c.chronicle.rulerOn(R, worldDay(c.clock.now()));
    expect([before.name, before.from, before.to]).toEqual([base.name, base.from, base.to]);
    expect(play(game, ['court']).join('\n')).toContain(before.name);
    const out = slay(game);
    expect(out).toContain(before.name);
    // the empty throne, the seal where they fell, the uproar
    const v = rulerNow(c, R);
    expect(v.vacant?.fallen).toBe(before.name);
    expect(play(game, ['court']).join('\n')).toContain('stands empty');
    expect(play(game, ['look']).join('\n')).toContain('seal of office');
    expect(c.store.spawn('regalia:' + R.id + ':' + before.n)?.source).toBe('throne:' + R.id);
    clock.advance(realMsFor(3 * 60));
    expect(lawlessHere(c)).toBe(true);
    expect(breakLaw(c, 'kill-person')).toEqual([]);
    // after the vacancy the heir is crowned: someone fills it
    clock.advance(VACANCY_DAYS * day());
    const heir = rulerNow(c, R);
    expect(heir.vacant).toBeUndefined();
    expect(heir.name).toBe(v.vacant!.heir);
    expect(heir.n).toBe(before.n + 1);
    expect(heir.from).toBe(v.from + VACANCY_DAYS);
    game.worldTick(true);
    const hist = c.chronicle.recorded(c.store, R.id).map((h) => h.text).join('\n');
    expect(hist).toContain(before.name + ' was slain');
    expect(hist).toContain(heir.name + ' was crowned');
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('someone holding regalia may claim the empty throne, rule above their own laws, and give it up', () => {
    const { game, clock } = woke('throne-2');
    const c = ctxOf(game);
    const R = toCourt(game);
    expect(play(game, ['claim the throne']).join('\n')).toContain('not empty');
    slay(game);
    expect(play(game, ['claim the throne']).join('\n')).toContain('no regalia');
    play(game, ['take seal']);
    const crowned = play(game, ['claim the throne']).join('\n');
    expect(crowned).toContain('You are ' + R.government.ruler + ' of ' + R.name);
    const r = rulerNow(c, R);
    expect(r.player).toBe(c.player.id);
    expect(r.how).toBe('claim');
    expect(c.player.rules).toBe(R.id);
    expect(play(game, ['laws']).join('\n')).toContain('You rule as');
    expect(breakLaw(c, 'steal')).toEqual([]);
    game.worldTick(true);
    expect(play(game, ['history']).join('\n')).toMatch(/claimed the empty throne/);
    clock.advance(10 * day());
    expect(rulerNow(c, R).player).toBe(c.player.id);
    expect(play(game, ['abdicate']).join('\n')).toContain('The throne stands empty');
    expect(rulerNow(c, R).vacant?.how).toBe('abdicated');
    clock.advance((VACANCY_DAYS + 1) * day());
    const next = rulerNow(c, R);
    expect(next.vacant).toBeUndefined();
    expect(next.player).toBeUndefined();
    expect(c.player.rules).toBeUndefined();
  });

  it('realms drawn before version 5 keep their reigns, and older games have no thrones to take', () => {
    const { game } = woke('throne-3', { fixedVersion: 4 });
    const c = ctxOf(game);
    const [x, y] = game.player.pos!;
    const R = game.world.society.realmOf(...game.world.regionCoords(x, y));
    expect(R.v).toBe(4);
    const d = worldDay(c.clock.now());
    expect(c.chronicle.rulerAt(R, d, c.store)).toEqual(c.chronicle.rulerOn(R, d));
    expect(play(game, ['assassinate the ruler']).join('\n')).toContain('I don\'t know the word');
  });

  it('some reigns in version 5 realms began with a coup, and the chronicle tells it', () => {
    const { game } = woke('throne-4');
    const c = ctxOf(game);
    let coups = 0;
    for (let bx = -3; bx <= 3; bx++) for (let by = -3; by <= 3; by++) {
      const R = game.world.society.realmAt(bx, by);
      for (const e of c.chronicle.events(R, -400, 400, c.store)) if (/in a coup/.test(e.text)) coups++;
    }
    expect(coups).toBeGreaterThan(0);
  });
});

describe('identity and disguise', () => {
  it('news of a masked deed tells of the mask, and pins it on you only while you wear it', () => {
    const { game, clock } = woke('mask-1');
    const c = ctxOf(game);
    give(game, 'domino mask');
    expect(play(game, ['disguise']).join('\n')).toContain('domino mask. In it, people');
    recordDeed(c, 'steal', 'a purse');
    const d = c.store.log[c.store.log.length - 1] as unknown as DeedDelta;
    expect(d.mask).toBe('domino mask');
    clock.advance(realMsFor(3 * 60));
    const [x, y] = game.player.pos!;
    const [rx, ry] = game.world.regionCoords(x, y);
    expect(rumoursAt(c, rx, ry)[0]!.text).toMatch(/someone in a domino mask/);
    expect(recognised(c, d, rx, ry)).toBe(true);
    const worn = reputationIn(c, rx, ry);
    play(game, ['remove domino mask']);
    expect(recognised(c, d, rx, ry)).toBe(false);
    expect(reputationIn(c, rx, ry)).toBeGreaterThanOrEqual(worn);
  });

  it('far away news carries only a name, so a new name hides you there; near, people know your face', () => {
    const { game, clock } = woke('mask-2');
    const c = ctxOf(game);
    expect(play(game, ['go by ' + 'x'.repeat(60)]).join('\n')).not.toContain('From now on');
    expect(play(game, ['go by zed']).join('\n')).toContain('you go by Zed');
    recordDeed(c, 'steal', 'a purse');
    const d = c.store.log[c.store.log.length - 1] as unknown as DeedDelta;
    expect(d.as).toBe('Zed');
    const [x, y] = game.player.pos!;
    const [rx, ry] = game.world.regionCoords(x, y);
    clock.advance(realMsFor(3 * 24 * 60));
    const far = rumoursAt(c, rx + 3, ry);
    expect(far.some((r) => r.deed.did === d.did)).toBe(true);
    expect(recognised(c, d, rx + 3, ry)).toBe(true);
    play(game, ['go by my own name']);
    expect(game.player.alias).toBeUndefined();
    expect(recognised(c, d, rx + 3, ry)).toBe(false);
    expect(recognised(c, d, rx, ry)).toBe(true);
    // the more they have heard of your face, the likelier they see through a disguise
    expect(recogniseChance(c, rx, ry)).toBeCloseTo(0.1);
    for (let i = 0; i < 9; i++) recordDeed(c, 'give', 'a coin');
    expect(recogniseChance(c, rx, ry)).toBe(0.6);
  });
});

describe('tongues', () => {
  /** A person at home in a town whose tongue isn't yours. */
  function foreigner(g: Game) {
    const c = ctxOf(g), W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
    const mine = nativeTongue(c);
    for (let r = 1; r < 10; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (tonguesAt(c, rx + dx, ry + dy).includes(mine)) continue;
      const s = W.places.settlement(rx + dx, ry + dy);
      if (!s) continue;
      at(g, s.x, s.y);
      const a = c.actorHere();
      if (a && a.homeRegion && !tonguesAt(c, ...a.homeRegion).includes(mine)) return { a, tongue: c.world.society.regionSociety(...a.homeRegion).culture.name };
    }
    throw new Error('no foreigner');
  }
  it('people tell the old days in their own tongue; listening teaches it, and a translator makes it plain', () => {
    const { game } = woke('tongue-1');
    const c = ctxOf(game);
    const { a, tongue } = foreigner(game);
    const name = a.name.split(' ')[0]!.toLowerCase();
    expect(play(game, ['tongues']).join('\n')).toContain('You speak ' + nativeTongue(c));
    // places are always understood: people point
    expect(play(game, ['ask ' + name + ' about this place']).join('\n')).not.toContain('answers at length');
    for (let i = 1; i < LEARN_AT; i++) expect(play(game, ['ask ' + name + ' about history']).join('\n')).toContain('answers at length in ' + tongue);
    const learned = play(game, ['ask ' + name + ' about history']).join('\n');
    expect(learned).toContain('You find you can follow ' + tongue);
    expect(game.player.tongues).toContain(tongue);
    expect(game.player.journal!.some((j) => j.kind === 'tongue')).toBe(true);
    // a fresh character with a phrasebook understands at once
    const g2 = woke('tongue-1').game;
    const f2 = foreigner(g2);
    give(g2, 'phrasebook');
    expect(play(g2, ['ask ' + f2.a.name.split(' ')[0]!.toLowerCase() + ' about history']).join('\n')).not.toContain('answers at length');
  });
});

describe('companions and pets', () => {
  /** An animal that will bond, somewhere near the start: stand with it. */
  function beside(g: Game, ok: (C: CreatureDef) => boolean) {
    const c = ctxOf(g), [sx, sy] = g.world.start();
    for (let r = 0; r < 40; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const ks = c.creatures.creaturesAt(sx + dx, sy + dy, 0, c.clock.now()).filter((k) => ok(k.def));
      if (ks.length) { at(g, sx + dx, sy + dy); return ks[0]!; }
    }
    throw new Error('no animal');
  }
  it('a tamed animal leaves its lair to follow you, wants feeding, and drifts away if neglected', () => {
    const { game, clock } = woke('pet-1');
    const c = ctxOf(game);
    const k = beside(game, (C) => (C.tags ?? []).includes('animal') && C.danger <= 2 && !C.boss);
    const food = k.def.behaviour === 'predator' ? 'raw meat' : 'apple';
    let tamed = false;
    for (let i = 0; i < 20 && !tamed; i++) { give(game, food); tamed = play(game, ['tame ' + k.def.word]).join('\n').includes('it follows'); }
    expect(tamed).toBe(true);
    // a version 6 creature has traits that change these rates (tests/bonds6.test.ts covers them)
    for (const m of game.player.companions!) delete m.tags;
    expect(c.store.prop(k.id, 'tamed')).toBe(c.player.id);
    expect(c.creatures.creaturesAt(...game.player.pos!, c.clock.now()).some((x) => x.id === k.id)).toBe(false);
    expect(play(game, ['companions']).join('\n')).toContain('Your ' + k.def.word + ': loyal');
    expect(play(game, ['look']).join('\n')).toContain('Your ' + k.def.word + ' keeps at your heels');
    // fed in time, it stays; the scene draws it
    clock.advance((FEED_DAYS + 1) * day());
    give(game, food);
    expect(play(game, ['feed ' + k.def.word]).join('\n')).toContain('leans against you');
    const m = game.player.companions![0]!;
    expect(loyaltyOf(c, m)).toBe(5);
    // neglected, it goes back to the wild
    clock.advance((FEED_DAYS + 7) * day());
    const gone = play(game, ['wait']).join('\n');
    expect(gone).toContain('slips away back to the wild');
    expect(game.player.companions).toEqual([]);
    expect(c.store.prop(k.id, 'tamed')).toBeNull();
  });

  it('a hire is paid weekly from your purse, and leaves when the money runs out', () => {
    // at v22: from v23 the first look starts the character's life (and purse) where they wake, and this test moves first
    const { game, clock } = woke('hire-1', { fixedVersion: 22 });
    const c = ctxOf(game);
    const W = game.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
    let a = null as ReturnType<Ctx['actorHere']>;
    for (let r = 0; r < 8 && !a; r++) for (let dx = -r; dx <= r && !a; dx++) for (let dy = -r; dy <= r && !a; dy++) {
      const s = W.places.settlement(rx + dx, ry + dy);
      if (!s) continue;
      at(game, s.x, s.y);
      const here = c.actorHere();
      if (here && !shopOf(c, here)) a = here;
    }
    expect(a).not.toBeNull();
    ensureLife(c);
    const cur = localCurrency(c);
    const purse0 = c.store.purse(playerAccount(c.player.id))[cur] ?? 0;
    expect(play(game, ['hire ' + a!.name.split(' ')[0]!.toLowerCase()]).join('\n')).toContain('Lead on');
    expect(c.store.purse(playerAccount(c.player.id))[cur]).toBe(purse0 - WAGE);
    expect(c.actorHere()).toBeNull();
    clock.advance(7 * day() + 1000);
    expect(play(game, ['wait']).join('\n')).toContain('a week\'s wage');
    expect(c.store.purse(playerAccount(c.player.id))[cur]).toBe(purse0 - 2 * WAGE);
    // spend the rest, then let the wages go unpaid
    pay(c, playerAccount(c.player.id), 'sink:test', c.store.purse(playerAccount(c.player.id))[cur]!, cur);
    clock.advance(16 * day());
    expect(play(game, ['wait']).join('\n')).toContain('unpaid, has had enough');
    expect(c.store.prop(a!.id, 'hiredBy')).toBeNull();
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});

describe('regional events', () => {
  it('a big deed changes the regions its news reaches, for a while, and then they are as they were', () => {
    const { game, clock } = woke('regional-1');
    const c = ctxOf(game);
    const [x, y] = game.player.pos!;
    const [rx, ry] = game.world.regionCoords(x, y);
    expect(priceMultHere(c)).toBe(1);
    recordDeed(c, 'slay-boss', 'a great elk');
    expect(regionalsAt(c, rx, ry)).toEqual([]);
    clock.advance(realMsFor(3 * 60));
    expect(regionalsAt(c, rx, ry).map((r) => r.def.id)).toEqual(['beast-slain']);
    expect(priceMultHere(c)).toBeCloseTo(0.95);
    expect(play(game, ['look']).join('\n')).toContain('Since the great beast fell');
    expect(regionalsAt(c, rx + 5, ry)).toEqual([]);
    clock.advance(7 * day());
    expect(regionalsAt(c, rx, ry)).toEqual([]);
    expect(priceMultHere(c)).toBe(1);
  });
});
