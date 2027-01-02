/**
 * The content and travel round, step 1 (generator v51): a traveller on the road within ROAD_MEET rooms is met on a trip
 * (within two rooms, a 5,000-turn run met about ten travellers to sixty-two beasts), and after a beast the next stop is a
 * traveller when one comes, so the two take turns. Step 2: expeditions go first to a town of a genre not yet met.
 * Step 3: a want's turning point and crisis are drawn from ten each, with setups and endings for every kind of want.
 * Step 4: twelve kinds of tie between the cast, each with ten scenes. Step 5: forty cases to judge. Step 6: traps ten
 * times over, as thick as before. Step 7: creatures in cousins, as many as before, of the same strength. Step 8: more ways
 * to say the lines said most often.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { meetTraveller, ROAD_MEET, ROAD_MEET_V } from '../systems/scenes.js';
import { TAKE_TURNS_V } from '../systems/transport.js';
import { circuitOf, NEW_GENRE_V } from '../systems/circuit.js';
import { expeditionOf, WIDE_V } from '../systems/expedition.js';
import { DAY_START } from '../systems/day.js';
import { DECKS, TIE_KINDS_51 } from '../systems/decks.js';
import { tieKinds, tieVariant, TIES_V } from '../systems/quests.js';
import { arcVariant, ARC_MORE_V, KINDS } from '../systems/cast.js';
import { coreRegistry } from './lib/helpers.js';
import { CASES_51, CASES_V, HOME_COURT_V } from '../systems/destiny.js';
import { HELD_WAY_V, TRIP_LOOP_V } from '../engine/next.js';
import { OWN_WORDS_V } from '../engine/curator.js';
import { trapAt, TRAPS_V } from '../systems/society.js';
import { KIN_V } from '../engine/creatures.js';
import { wordings, WORDS_V } from '../systems/cast.js';
import type { CreatureDef } from '../engine/types.js';
import { border, charterAt, WAVED_V } from '../systems/finance.js';
import { bountyWorth, MEND_V } from '../systems/quests.js';
import { pay, playerAccount } from '../engine/economy.js';
import { deedsOf } from '../engine/rumours.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
function withTraveller(seed: string, off: number) {
  const { game } = newGame(seed, { startInTown: true });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), [x, y] = c.pos();
  const fake = { t: { id: 'trav:test', name: 'Orin', def: { word: 'pedlar' } }, w: { phase: 'out', at: (x + off) + ',' + y + ',0', journey: { epoch: 1 } } };
  const real = c.travellers;
  (c as { travellers: unknown }).travellers = { ...real, near: () => [fake] };
  return { c, restore: () => { (c as { travellers: unknown }).travellers = real; } };
}

describe('content round, step 1: travellers on the road', () => {
  it('gates at the open version', () => { for (const v of [ROAD_MEET_V, TAKE_TURNS_V]) expect(v).toBe(51); });

  it('a traveller a few rooms off on the road is met, one too far off is not', () => {
    const near = withTraveller('road-meet-1', ROAD_MEET - 2);
    expect(meetTraveller(near.c, 'travel to home', 'home').length).toBeGreaterThan(0);
    near.restore();
    const far = withTraveller('road-meet-2', ROAD_MEET + 4);
    expect(meetTraveller(far.c, 'travel to home', 'home')).toEqual([]);
    far.restore();
  });
});

describe('content round, step 2: travel that reaches new genres', () => {
  it('gates at the open version', () => { for (const v of [NEW_GENRE_V, WIDE_V]) expect(v).toBe(51); });

  it('an expedition goes to a town of a genre not yet met, when one is in reach', () => {
    let checked = 0;
    for (const seed of ['exp-1', 'exp-2', 'exp-3', 'exp-4', 'exp-5', 'exp-6']) {
      const { game } = newGame(seed);
      for (const w of ['look', 'hints off', 'wait']) game.command(w);
      const c = ctxOf(game), C = circuitOf(c);
      if (!C || !C.towns.length) continue;
      const a = C.towns[0]!;
      c.player.turn = DAY_START;
      game.player.pos = [a.x, a.y, 0]; game.player.seen[a.x + ',' + a.y + ',0'] = 1;
      game.command('wait');
      const E = expeditionOf(c);
      if (!E) continue;
      const [tx, ty] = E.to.at.split(',').map(Number) as [number, number];
      const g = c.world.places.settlementAt(tx, ty)?.s.genre;
      const met = (c.player as { genresMet?: string[] }).genresMet ?? [];
      expect(met.length).toBeGreaterThan(0);
      expect(met).not.toContain(g);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('content round, step 3: storylines about ten times over', () => {
  const variants = DECKS.filter((D) => /^arc\.(turn|crisis)\.v\d+$/.test(D.id));
  const R = coreRegistry();
  const has = (id: string) => !!R.get('phrases', id);
  it('gates at the open version, and nine more turning points and nine more crises', () => {
    expect(ARC_MORE_V).toBe(51);
    expect(variants.filter((D) => D.id.startsWith('arc.turn.')).length).toBe(9);
    expect(variants.filter((D) => D.id.startsWith('arc.crisis.')).length).toBe(9);
  });
  it('every variant has a setup for every kind of want, and every crisis both endings', () => {
    for (const D of variants) for (const k of KINDS) {
      expect(has(D.id + '.' + k), D.id + '.' + k).toBe(true);
      if (D.id.startsWith('arc.crisis.')) for (const o of ['won', 'lost']) expect(has('arc.end.' + o + D.id.slice('arc.crisis'.length) + '.' + k), o + ' ' + D.id + ' ' + k).toBe(true);
    }
  });
  it('every answer has its clause, its words and its aftermath, and does something', () => {
    for (const D of variants) for (const o of D.beats.a!) {
      for (const p of ['.a.opt.' + o.w, '.a.' + o.w, '.after.' + o.w]) expect(has('deck.' + D.id + p), D.id + p).toBe(true);
      if (o.chance !== undefined) for (const p of ['.a.' + o.w + '.fail', '.after.' + o.w + '.fail']) expect(has('deck.' + D.id + p), D.id + p).toBe(true);
      expect(Object.keys(o.eff).length, D.id + ' ' + o.w).toBeGreaterThan(0);
      if (D.id.startsWith('arc.crisis.')) expect(has('deck.' + D.id + '.a.ask.lead'), D.id).toBe(true);
    }
  });
  it('the variant is drawn for the want and the stage, and the same each time', () => {
    const { game } = newGame('arc-variants', { startInTown: true });
    play(game, ['look']);
    const c = ctxOf(game), seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const v = arcVariant(c, 'person:test' + i, 0, 1 + (i % 2));
      expect(arcVariant(c, 'person:test' + i, 0, 1 + (i % 2))).toBe(v);
      seen.add(v);
      expect(arcVariant(c, 'person:test' + i, 0, 3)).toBe('');
    }
    expect(seen.size).toBeGreaterThan(6);
  });
});

describe('content round, the first check', () => {
  it('gates at the open version', () => { for (const v of [HOME_COURT_V, HELD_WAY_V, TRIP_LOOP_V, OWN_WORDS_V]) expect(v).toBe(51); });
});

describe('content round, step 4: ties between the cast, about forty times over', () => {
  const R = coreRegistry();
  const has = (id: string) => !!R.get('phrases', id);
  const ties = DECKS.filter((D) => D.role === 'tie');
  it('twelve kinds, ten scenes each, in worlds begun at the open version', () => {
    expect(TIES_V).toBe(51);
    expect(TIE_KINDS_51.length).toBe(12);
    for (const k of TIE_KINDS_51) expect(ties.filter((D) => D.id === 'tie.' + k || D.id.startsWith('tie.' + k + '.v')).length, k).toBe(10);
  });
  it('every scene has its words, and every kind its talk and how it ended', () => {
    for (const D of ties) {
      for (const p of ['.a', '.a.ask']) expect(has('deck.' + D.id + p), D.id + p).toBe(true);
      for (const o of D.beats.a!) {
        for (const p of ['.a.' + o.w, '.after.' + o.w]) if (!(D.id === 'tie.rival' || D.id === 'tie.debt' || D.id === 'tie.envy')) expect(has('deck.' + D.id + p), D.id + p).toBe(true);
        if (o.chance !== undefined && D.id.includes('.v')) expect(has('deck.' + D.id + '.a.' + o.w + '.fail'), D.id).toBe(true);
        const k = D.id.split('.')[1]!;
        expect(has('cast.' + k + '.done.' + o.w), k + ' ' + o.w).toBe(true);
      }
    }
    for (const k of TIE_KINDS_51) for (const s of ['a', 'b']) expect(has('cast.' + k + '.' + s), k + s).toBe(true);
  });
  it('a pair meets one scene of its tie, the same each time, and a world begun before keeps the first three kinds', () => {
    const { game } = newGame('ties-fresh', { startInTown: true });
    play(game, ['look']);
    const c = ctxOf(game), seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const v = tieVariant(c, 'actor@' + i + ',0,0', 'actor@0,' + i + ',0', 'feud');
      expect(tieVariant(c, 'actor@0,' + i + ',0', 'actor@' + i + ',0,0', 'feud')).toBe(v);
      seen.add(v);
    }
    expect(seen.size).toBeGreaterThan(6);
    expect(tieKinds(c)).toEqual(TIE_KINDS_51);
    const old = newGame('ties-old', { startInTown: true, fixedVersion: 50 });
    expect(tieKinds(ctxOf(old.game))).toEqual(['rival', 'debt', 'envy']);
  });
});

describe('content round, step 5: judging cases, about ten times over', () => {
  it('forty cases, each with a verdict of its own for either side', () => {
    const R = coreRegistry();
    expect(CASES_V).toBe(51);
    expect(CASES_51).toBe(40);
    for (let n = 0; n < CASES_51; n++) for (const id of ['judge.case.' + n, 'judge.case.' + n + '.for.a', 'judge.case.' + n + '.for.b']) expect(!!R.get('phrases', id), id).toBe(true);
  });
});

describe('content round, step 6: traps, about ten times over', () => {
  type T = { id: string; genres: string[]; since: number; chance: number; word: string; hidden: string; sprung: string; disarmed: string; line: string };
  it('a hundred and twenty new traps, each of any world or of a genre that is drawn', () => {
    const R = coreRegistry(), all = R.all('traps') as unknown as T[], genres = new Set(R.all('genres').map((g) => g.id));
    expect(TRAPS_V).toBe(51);
    const fresh = all.filter((t) => t.since === TRAPS_V);
    expect(fresh.length).toBe(120);
    expect(fresh.filter((t) => t.genres.includes('any')).length).toBeGreaterThanOrEqual(40);
    for (const g of genres) expect(fresh.filter((t) => t.genres.includes(g)).length, g).toBeGreaterThanOrEqual(5);
    for (const t of fresh) {
      for (const g of t.genres) expect(g === 'any' || genres.has(g), t.id + ' ' + g).toBe(true);
      for (const f of ['word', 'hidden', 'sprung', 'disarmed', 'line'] as const) expect(t[f].length, t.id + ' ' + f).toBeGreaterThan(3);
    }
  });

  it('traps lie about as thick as before, and many kinds are met', () => {
    const old = (coreRegistry().all('traps') as unknown as T[]).filter((t) => t.since < TRAPS_V);
    let now = 0, before = 0;
    const kinds = new Set<string>();
    for (const seed of ['traps51-a', 'traps51-b', 'traps51-c']) {
      const { game } = newGame(seed);
      game.command('look');
      const c = ctxOf(game), [x, y] = c.pos();
      for (let dx = -14; dx <= 14; dx++) for (let dy = -14; dy <= 14; dy++) {
        const rm = c.world.room(x + dx, y + dy, -1);
        if (!rm.exists) continue;
        const k = (x + dx) + ',' + (y + dy) + ',-1', t = trapAt(c, k);
        if (t) { now++; kinds.add(t.id); }
        if (old.some((o) => (!rm.genre || o.genres.includes(rm.genre)) && c.secrets!.draw('trap:' + o.id, k, 'present') < o.chance)) before++;
      }
    }
    expect(before).toBeGreaterThan(20);
    expect(now / before).toBeGreaterThan(0.75);
    expect(now / before).toBeLessThan(1.33);
    expect(kinds.size).toBeGreaterThan(12);
  });
});

describe('content round, the second check', () => {
  it('an empty purse at a toll is waved through, and no deed is told of it', () => {
    expect(WAVED_V).toBe(51);
    const { game } = newGame('toll-51');
    game.command('look');
    const c = ctxOf(game), [sx, sy] = c.world.start();
    let spot: [number, number] | null = null;
    for (let d = 0; d < 400 && !spot; d += 2) for (let dx = -d; dx <= d && !spot; dx += 2) for (const dy of [-d, d]) {
      const x = sx + dx, y = sy + dy, h = c.world.places.settlementAt(x, y) ? charterAt(c, x, y) : null;
      if (h && h.C.toll > 0) { spot = [x, y]; break; }
    }
    expect(spot).not.toBeNull();
    game.player.pos = [spot![0], spot![1], 0];
    const acct = playerAccount(game.player.id);
    for (const [cur, n] of Object.entries(c.store.purse(acct))) if (n > 0) pay(c, acct, 'sink:upkeep', n, cur, 'emptied for the test');
    const R = c.world.society.realmOf(...c.world.regionCoords(spot![0], spot![1]));
    const from: [number, number, number] = [spot![0] - 4 * 4 * c.regionSize, spot![1], 0];
    expect(c.world.society.realmOf(...c.world.regionCoords(from[0], from[1])).id).not.toBe(R.id);
    expect(border(c, from).map((l) => l.s).join(' ')).toMatch(/waves you through/);
    expect(deedsOf(c).some((d) => d.act === 'evade-tax')).toBe(false);
  });

  it('a court that wants better of the player says a bounty would mend it, where the realm values one', () => {
    expect(MEND_V).toBe(51);
    const gov = (weights: Record<string, number>) => ({ government: { weights } });
    const { game } = newGame('mend-51');
    const c = ctxOf(game);
    expect(bountyWorth(c, gov({ lawfulness: 3, honesty: 1, generosity: -1 }))).toBeGreaterThan(0);
    expect(bountyWorth(c, gov({ loyalty: 2, greed: 1, lawfulness: -1 }))).toBeLessThan(0);
    for (const id of ['toll.waved', 'court.standing.mend', 'court.mend']) expect(!!coreRegistry().get('phrases', id), id).toBe(true);
  });
});

describe('content round, step 7: creatures in cousins', () => {
  const R = coreRegistry(), all = R.all('creatures') as unknown as (CreatureDef & { since: number })[];
  it('fifty-seven cousins, each fighting exactly as the creature it is like', () => {
    expect(KIN_V).toBe(51);
    const kin = all.filter((K) => K.like);
    expect(kin.length).toBe(57);
    for (const K of kin) {
      const L = all.find((C) => C.id === K.like)!;
      expect(L, K.id).toBeDefined();
      expect(L.like, K.id).toBeUndefined();
      for (const f of ['danger', 'hp', 'attack', 'defence', 'behaviour', 'range', 'boss', 'z'] as const) expect(K[f], K.id + ' ' + f).toEqual(L[f]);
      expect(K.genres).toEqual(L.genres);
      for (const b of K.biomes) expect(L.biomes, K.id).toContain(b);
    }
    // the beasts every world shares have two cousins each, each genre's own one each
    for (const C of all.filter((x) => !x.like)) expect(kin.filter((K) => K.like === C.id).length, C.id).toBe(C.genres ? 1 : 2);
  });

  it('lairs stand where they stood, and many are a cousin', () => {
    let lairs = 0, cousins = 0;
    const kinds = new Set<string>();
    for (const seed of ['kin51-a', 'kin51-b', 'kin51-c']) {
      const { game } = newGame(seed);
      game.command('look');
      const c = ctxOf(game), [x, y] = c.pos();
      for (let dx = -20; dx <= 20; dx++) for (let dy = -20; dy <= 20; dy++) for (const z of [0, -1]) {
        for (const l of c.creatures.lairsAt(x + dx, y + dy, z)) {
          lairs++; kinds.add(l.def.id);
          if (!l.def.like) continue;
          cousins++;
          const rm = c.world.room(x + dx, y + dy, z), L = all.find((C) => C.id === l.def.like)!;
          expect(L.biomes).toContain(rm.biome);
          expect(l.id).toBe('cr@' + rm.key + ':' + l.def.id);
        }
      }
    }
    expect(lairs).toBeGreaterThan(100);
    expect(cousins / lairs).toBeGreaterThan(0.2);
    expect(cousins / lairs).toBeLessThan(0.8);
    expect(kinds.size).toBeGreaterThan(15);
  });
});

describe('content round, step 9: more ways to say the lines said most often', () => {
  const R = coreRegistry(), all = R.all('phrases') as unknown as { id: string; options: string[]; since: number }[];
  const holes = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  it('each line said most often has more wordings, with the same blanks to fill', () => {
    expect(WORDS_V).toBe(51);
    for (const id of ['visit.setout.near', 'visit.coming', 'visit.wait', 'deck.visit.lead', 'arc.odds.even', 'cast.want.roof.0', 'holding.family.kids']) {
      const more = all.find((p) => p.id === id + '.more');
      expect(more, id).toBeDefined();
      expect(more!.options.length, id).toBeGreaterThanOrEqual(3);
    }
    for (const m of all.filter((p) => p.id.endsWith('.more') && p.since === 51 && all.some((b) => b.id === p.id.slice(0, -5)))) {
      const base = all.find((b) => b.id === m.id.slice(0, -5))!;
      for (const o of m.options) expect(holes(o), m.id + ': ' + o).toBe(holes(base.options[0]!));
    }
  });

  it('from v51 the wordings of a line are its own and its more', () => {
    const { game } = newGame('words-51');
    const c = ctxOf(game);
    expect(wordings(c, 'visit.coming')!.length).toBe(all.find((p) => p.id === 'visit.coming')!.options.length + all.find((p) => p.id === 'visit.coming.more')!.options.length);
  });
});
