/** Stage 4 society: realms, cultures, laws, the chronicle, rumours, travellers, the budget, crime, traps and the past. */
import { describe, expect, it } from 'vitest';
import { createGame, manualClock, newSave } from '../engine/index.js';
import { REALM_SIZE } from '../engine/society.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { worldDay } from '../engine/calendar.js';
import { realMsFor } from '../engine/clock.js';
import { BUDGET_SLOTS, budget } from '../engine/travellers.js';
import { rumourAt, recordDeed, deedsOf, standingWord } from '../engine/rumours.js';
import { breakLaw, finesOwed, lawsHere, pastOf, trapAt, SYMPTOM_TURNS, symptomLine } from '../systems/society.js';
import { ensureLife } from '../engine/life.js';
import { coreRegistry, coreSystems, newGame, play } from './lib/helpers.js';

const reg = coreRegistry();
const SEEDS = ['allquery-1', 'moss', 'x7', 'quartz'];
const text = (g: ReturnType<typeof newGame>, cmd: string) => g.game.command(cmd).lines.map((l) => l.s).join('\n');

describe.each(SEEDS)('society, seed %s', (seed) => {
  const g = newGame(seed);
  g.game.command('look');
  const W = g.game.world, Soc = W.society, C = g.game.ctx.chronicle;

  it('realms are blocks of regions with a seat inside, fixed by the seed', () => {
    for (let bx = -2; bx <= 2; bx++) for (let by = -2; by <= 2; by++) {
      const R = Soc.realmAt(bx, by);
      expect(Math.floor(R.seat[0] / REALM_SIZE)).toBe(bx);
      expect(Math.floor(R.seat[1] / REALM_SIZE)).toBe(by);
      for (let i = 0; i < REALM_SIZE; i++) expect(Soc.realmOf(bx * REALM_SIZE + i, by * REALM_SIZE + REALM_SIZE - 1 - i).id).toBe(R.id);
      expect(R.name).toMatch(/^[A-Z][a-z'-]+$/);
      expect(R.title).toContain(R.name);
      expect(R.currency.startsWith(R.name + ' ')).toBe(true);
      // the same answer from a fresh world
      const again = newGame(seed).game.world.society.realmAt(bx, by);
      expect([again.name, again.government.id, again.culture.id]).toEqual([R.name, R.government.id, R.culture.id]);
    }
  });

  it('a region keeps only the laws its order allows, and names come from its culture\'s sounds', () => {
    for (let rx = -6; rx <= 6; rx += 3) for (let ry = -6; ry <= 6; ry += 3) {
      const rs = Soc.regionSociety(rx, ry), order = Soc.orderOf(rx, ry);
      for (const l of rs.laws) expect(order).toBeGreaterThanOrEqual(l.minOrder);
      for (const l of rs.realm.laws) if (order >= l.minOrder) expect(rs.laws).toContain(l);
      if (rs.border) expect(rs.border.id).not.toBe(rs.culture.id);
    }
    const R = Soc.realmAt(0, 0), S = R.culture.sounds;
    const letters = new Set([...S.onset, ...S.vowel, ...S.coda, ...S.place, ...S.person].join('').toLowerCase());
    for (let i = 0; i < 4; i++) for (const ch of C.rulerOn(R, i * YEAR_DAYS * 3).name.toLowerCase()) expect(letters.has(ch), ch).toBe(true);
  });

  it('reigns follow one another with no gap, and relations stay in bounds', () => {
    const R = Soc.realmAt(0, 0);
    let rl = C.rulerOn(R, 0);
    expect(rl.from).toBeLessThanOrEqual(0);
    for (let i = 0; i < 6; i++) { const next = C.rulerOn(R, rl.to); expect(next.n).toBe(rl.n + 1); expect(next.from).toBe(rl.to); rl = next; }
    for (let y = 0; y < 30; y++) for (const o of [Soc.realmAt(1, 0), Soc.realmAt(0, 1)]) {
      const r = C.relation(R.faction, o.faction, y);
      expect(r).toBeGreaterThanOrEqual(-3); expect(r).toBeLessThanOrEqual(3);
      expect(C.relation(o.faction, R.faction, y)).toBe(r);
    }
  });

  it('epidemics spread outward from the seat and end', () => {
    let seen = 0;
    for (let bx = -2; bx <= 2; bx++) for (let by = -2; by <= 2; by++) {
      const R = Soc.realmAt(bx, by);
      for (let s = 0; s < 40; s++) for (const ob of C.outbreaksOf(R, s)) {
        seen++;
        const [ox, oy] = ob.origin;
        const at = (rx: number, ry: number) => C.epidemicsAt(rx, ry, 10000).length >= 0 && C.epidemicsAt(rx, ry, ob.start + 400).some((e) => e.outbreak.id === ob.id);
        // the seat has it from the first day, a region two away later or never
        const first = (rx: number, ry: number) => { for (let d = ob.start; d < ob.start + 200; d++) if (C.epidemicsAt(rx, ry, d).some((e) => e.outbreak.id === ob.id)) return d; return Infinity; };
        expect(first(ox, oy)).toBe(ob.start);
        if (ob.disease.reach >= 2) expect(first(ox + 2, oy)).toBeGreaterThan(ob.start);
        expect(at(ox, oy), 'burnt out by a year later').toBe(false);
      }
    }
    expect(seen, 'some outbreaks across 25 realms in 40 seasons').toBeGreaterThan(0);
  });

  it('a deed is news at home first and further away later, and only as far as it spreads', () => {
    const h = newGame(seed);
    h.game.command('look');
    const c = h.game.ctx, [x, y] = h.game.player.pos!;
    const [rx, ry] = W.regionCoords(x, y);
    recordDeed(c, 'slay-boss', 'a great beast');
    const d = deedsOf(c).at(-1)!;
    expect(rumourAt(c, d, rx, ry)).toBeNull();
    h.clock.advance(realMsFor(121));
    const home = rumourAt(c, d, rx, ry)!;
    expect(home.text).toContain('a great beast');
    expect(home.truth).toBe(1);
    expect(rumourAt(c, d, rx + 3, ry)).toBeNull();
    h.clock.advance(realMsFor(3 * 12 * 60));
    const far = rumourAt(c, d, rx + 3, ry)!;
    expect(far.hops).toBe(3);
    expect(far.truth).toBeLessThanOrEqual(1);
    expect(rumourAt(c, d, rx + 9, ry), 'beyond the rumour range').toBeNull();
    expect(standingWord(80)).toMatch(/^are /);
  });

  it('the compute budget gives full simulation to a few travellers, and travellers are stable', () => {
    const [x, y] = g.game.player.pos!;
    const [rx, ry] = W.regionCoords(x, y);
    const b = budget(g.game.ctx, rx, ry);
    expect(b.filter((e) => e.tier === 'full').length).toBeLessThanOrEqual(BUDGET_SLOTS);
    for (let i = 1; i < b.length; i++) expect(b[i - 1]!.score).toBeGreaterThanOrEqual(b[i]!.score);
    const T = g.game.ctx.travellers;
    for (const t of T.travellersOf(rx, ry)) {
      expect(T.byId(t.id)?.name).toBe(t.name);
      for (const dst of T.destinations(t)) expect(dst.path.length).toBeGreaterThan(1);
    }
  });

  it('a witnessed crime is a fine owed to the realm, and pay fine settles it', () => {
    // find a settlement with a weapon or theft law in force
    const h = newGame(seed, { player: 'outlaw' });
    h.game.command('look');
    const [sx, sy] = h.game.player.pos!;
    const [r0x, r0y] = W.regionCoords(sx, sy);
    let done = false;
    for (let rx = r0x - 3; rx <= r0x + 3 && !done; rx++) for (let ry = r0y - 3; ry <= r0y + 3 && !done; ry++) {
      const s = W.places.settlement(rx, ry);
      if (!s || W.lawAt(s.x, s.y) === 'sanctuary') continue;
      h.game.player.pos = [s.x, s.y, 0];
      const L = lawsHere(h.game.ctx).find((l) => l.act === 'steal');
      if (!L) continue;
      const R = Soc.realmOf(rx, ry);
      // the call and the fine, and from version 44 the way to settle it
      expect(breakLaw(h.game.ctx, 'steal', 'theft').length).toBeGreaterThanOrEqual(2);
      expect(finesOwed(h.game.ctx, R.faction)).toBe(L.fine);
      expect(text(h, 'laws')).toMatch(/fine/i);
      // a fine is paid from the purse into a sink
      h.game.store.record({ op: 'pay', from: 'faucet:test', to: 'player:' + h.game.player.id, amount: L.fine, cur: R.currency, at: rx + ',' + ry }, 'world', h.clock.now(), 4);
      text(h, 'pay fine');
      expect(finesOwed(h.game.ctx, R.faction)).toBe(0);
      expect(h.game.store.log.some((d) => d.op === 'pay' && d.to === 'sink:fines')).toBe(true);
      done = true;
    }
    expect(done, 'a town with a law against theft within three regions').toBe(true);
  });
});

describe('secret layer and version gates', () => {
  it('traps and the past need the server key', () => {
    const save = newSave('allquery-1', 'nokey');
    const game = createGame(save, { registry: reg, systems: coreSystems, clock: manualClock(), secrets: null });
    game.command('look');
    expect(pastOf(game.ctx)).toBeNull();
    let anyKeyed = 0;
    const keyed = newGame('allquery-1');
    keyed.game.command('look');
    expect(pastOf(keyed.game.ctx)).not.toBeNull();
    const [x, y] = keyed.game.player.pos!;
    for (let dx = -16; dx <= 16; dx++) for (let dy = -16; dy <= 16; dy++) {
      const k = (x + dx) + ',' + (y + dy) + ',-1';
      expect(trapAt(game.ctx, k)).toBeNull();
      if (trapAt(keyed.game.ctx, k)) anyKeyed++;
    }
    expect(anyKeyed, 'some traps under the start with the key').toBeGreaterThan(0);
  });

  it('a version 3 game has none of the stage 4 verbs or deeds', () => {
    const { game } = newGame('allquery-1', { fixedVersion: 3 });
    const out = play(game, ['look', 'news', 'laws', 'standing', 'history', 'work']).join('\n');
    expect(out).not.toMatch(/They say|is ruled|crowned/);
    expect(game.store.log.some((d) => d.op === 'deed' || d.op === 'history')).toBe(false);
    expect(game.worldTick(true)).toBe(0);
  });

  it('the history verb tells of the realm\'s past', () => {
    const h = newGame('moss');
    h.game.command('look');
    h.clock.advance(realMsFor(60 * 24 * 2));
    const out = text(h, 'history');
    expect(out).toMatch(/crowned|War|peace|broke out/);
    expect(worldDay(h.clock.now())).toBeGreaterThanOrEqual(2);
  });
});

describe('traveller lines', () => {
  it('use only the slots the game fills (a seeker once spoke of "{faith}")', () => {
    const filled = new Set(['name', 'word', 'beast', 'load', 'heading', 'dest', 'from', 'place', 'faith']);
    for (const T of coreRegistry().all<{ id: string; lines: Record<string, string> }>('travellers')) {
      for (const [k, line] of Object.entries(T.lines)) for (const m of line.matchAll(/\{(\w+)\}/g)) {
        expect(filled.has(m[1]!), T.id + '.' + k + ' uses {' + m[1] + '}').toBe(true);
      }
    }
  });
});

describe('illness', () => {
  it('symptoms come every few turns, so an illness of days is no death every few minutes', () => {
    const g = newGame('moss');
    g.game.command('look');
    const p = g.game.player, b = ensureLife(g.game.ctx);
    // scurvy: hunger +2 a time; it lasts world days, thousands of turns
    p.sick = { disease: 'scurvy', until: g.clock.now() + 10 ** 9 } as typeof p.sick;
    b.hunger = 0; b.thirst = 0;
    const start = p.turn;
    // a few world minutes a turn, so the body's pace (v14) never holds its own hunger back
    for (let i = 0; i < 200; i++) { g.clock.advance(realMsFor(3)); g.game.command('wait'); b.thirst = 0; b.fatigue = 0; }
    const turns = p.turn - start;
    // the body's own hunger (1 every 8 turns) plus the illness (2 every SYMPTOM_TURNS)
    expect(b.hunger).toBeLessThanOrEqual(Math.ceil(turns / 8) + 2 * Math.ceil(turns / SYMPTOM_TURNS) + 2);
    expect(b.hunger).toBeGreaterThan(Math.floor(turns / 8));
    expect(p.deaths ?? 0).toBe(0);
  });
});

describe('symptom lines', () => {
  it('read well whether or not a disease word starts with "the", and agree in number', () => {
    expect(symptomLine('marsh fever')).toBe('The marsh fever drags at you.');
    expect(symptomLine('the dread dreams')).toBe('The dread dreams drag at you.');
    expect(symptomLine('the sweats')).toBe('The sweats drag at you.');
    expect(symptomLine('grey cough')).toBe('The grey cough drags at you.');
    for (const D of coreRegistry().all<{ id: string; word: string }>('diseases')) expect(symptomLine(D.word), D.id).not.toMatch(/The the/);
  });
});
