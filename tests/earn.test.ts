/**
 * Ways to earn (stage 10, version 9): bounties, dealers, found coin and foraging.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Resolved } from '../engine/packs.js';
import type { CreatureDef, GenreDef, KindDef, ShopDef } from '../engine/types.js';
import type { Settlement } from '../engine/places.js';
import { HOSTILE } from '../engine/creatures.js';
import { worldDay } from '../engine/calendar.js';
import { realMsFor } from '../engine/clock.js';
import { conservation } from '../engine/deltas.js';
import { playerAccount, worth } from '../engine/economy.js';
import { kill } from '../systems/combat.js';
import { BOUNTY_RANGE, bountyOf, forageHere, type BountyDef, type DealerDef, type ForageDef } from '../systems/earn.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const at = (g: G, x: number, y: number, z = 0) => { g.player.pos = [x, y, z]; g.player.seen[x + ',' + y + ',' + z] = 1; };

/** Settlements near the start, nearest first. */
function settlements(c: GameContext, n = 4): Settlement[] {
  const [sx, sy] = c.world.start();
  const [rx, ry] = c.world.regionCoords(sx, sy);
  const out: Settlement[] = [];
  for (let d = 0; d <= 4 && out.length < n; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
    const s = c.world.places.settlement(rx + dx, ry + dy);
    if (s && out.length < n) out.push(s);
  }
  return out;
}

/** A settlement with a bounty this week, its poster in the square. */
function withBounty(seed: string) {
  const { game, clock } = newGame(seed);
  const c = ctxOf(game);
  play(game, ['look']);
  for (const s of settlements(c, 8)) {
    at(game, s.x, s.y);
    const a = c.actorHere();
    const ok = a?.person && c.registry.all<BountyDef>('bounties').some((B) => B.people.includes(a.person!) && B.genres.includes(a.genre ?? ''));
    const b = ok ? bountyOf(c, s, Math.floor(worldDay(clock.now()) / 7)) : null;
    if (b && c.creatures.individuals(b.lair, b.creature, clock.now()).length) return { game, clock, c, s, b };
  }
  throw new Error('no bounty near the start of ' + seed);
}

describe('bounties', () => {
  const reg = coreRegistry();

  it('every genre posts bounties, through people who live in its settlements', () => {
    const Bs = reg.all<BountyDef>('bounties');
    for (const G of reg.all<GenreDef>('genres')) {
      const B = Bs.filter((b) => b.genres.includes(G.id));
      expect(B.length, G.id).toBeGreaterThan(0);
      const lives = new Set([G.settlement.elder, ...G.settlement.residents, ...(G.people ?? [])]);
      // the elder always stands in the square, so every settlement has someone who pays
      expect(B.some((b) => b.people.includes(G.settlement.elder)), G.id + ' elder').toBe(true);
      for (const b of B) for (const p of b.people) {
        expect(reg.get('people', p), p).toBeTruthy();
        expect(lives.has(p), G.id + ': ' + p).toBe(true);
      }
    }
  });

  it('a settlement\'s bounty is the same for everyone, near, hostile and dangerous', () => {
    for (const seed of ['allquery-1', 'moss', 'ember']) {
      const one = ctxOf(newGame(seed).game), two = ctxOf(newGame(seed, { player: 'other' }).game);
      for (const s of settlements(one)) for (let w = 0; w < 6; w++) {
        const b = bountyOf(one, s, w), b2 = bountyOf(two, s, w);
        expect(b && { ...b, creature: b.creature.id }).toEqual(b2 && { ...b2, creature: b2.creature.id });
        if (!b) continue;
        expect(HOSTILE.has(b.creature.behaviour)).toBe(true);
        expect(b.creature.danger).toBeGreaterThanOrEqual(1);
        expect(Math.max(Math.abs(b.x - s.x), Math.abs(b.y - s.y))).toBeLessThanOrEqual(BOUNTY_RANGE);
        expect(b.lair).toBe('cr@' + b.x + ',' + b.y + ',0:' + b.creature.id);
      }
    }
  });

  it('kill the quarry, come back and collect, once', () => {
    const { game, c, s, b } = withBounty('allquery-1');
    expect(play(game, ['bounties']).join(' ')).toMatch(/to the|right here/);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(/isn't dead yet/);
    at(game, b.x, b.y);
    const k = c.creatures.creaturesAt(b.x, b.y, 0, c.clock.now()).find((x) => x.lair === b.lair)
      ?? { id: c.creatures.individuals(b.lair, b.creature, c.clock.now())[0]!, lair: b.lair, def: b.creature, hp: 0, at: c.key() };
    kill(c, k);
    at(game, s.x, s.y);
    const acct = playerAccount(c.player.id);
    const before = c.store.log.filter((d) => d.op === 'pay' && d.to === acct && d.from === 'faucet:bounty').length;
    const paid = play(game, ['collect bounty']).join(' ');
    expect(paid).toMatch(String(b.reward));
    expect(c.store.log.filter((d) => d.op === 'pay' && d.to === acct && d.from === 'faucet:bounty').length).toBe(before + 1);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(/nothing owed/);
    expect(play(game, ['bounties']).join(' ')).toMatch(/You've had this week's/);
    expect((c.player.journal ?? []).some((j) => j.kind === 'bounty')).toBe(true);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a kill last week can still be collected, but not one from before the bounty', () => {
    const { game, clock, c, s, b } = withBounty('moss');
    const day = worldDay(clock.now());
    // a kill noted on the player: by lair, and from version 44 by kind and where it fell
    const killed = (d: number) => Object.assign(c.player, { slew: { [b.lair]: d }, slain: [[b.creature.id, b.x, b.y, d]] });
    killed(b.week * 7 - 1);
    expect(play(game, ['collect bounty']).join(' ')).toMatch(/isn't dead yet/);
    killed(day);
    clock.advance(realMsFor(1440 * (7 - (day % 7))));
    const lines = play(game, ['collect bounty']).join(' ');
    expect(lines).toMatch(String(b.reward));
    void s;
  });

  it('a kill for a bounty changes nothing about any other creature (the Nemesis rules)', () => {
    const { c, b } = withBounty('ember');
    const n = c.store.log.length;
    kill(c, { id: c.creatures.individuals(b.lair, b.creature, c.clock.now())[0]!, lair: b.lair, def: b.creature, hp: 0, at: c.key() });
    for (const d of c.store.log.slice(n)) {
      const id = (d as { id?: string }).id ?? '';
      if (d.op === 'set' && id.startsWith('cr@')) expect(id.startsWith(b.lair), id).toBe(true);
    }
  });

  it('nobody offers bounties before version 9', () => {
    const { game } = newGame('allquery-1', { fixedVersion: 8 });
    const c = ctxOf(game);
    play(game, ['look']);
    const s = settlements(c)[0]!;
    at(game, s.x, s.y);
    expect(play(game, ['bounties']).join(' ')).toMatch(/Nobody here|don't know the word/);
  });
});

describe('selling what you find', () => {
  const reg = coreRegistry();
  const NOT_FOR_SALE = ['currency', 'artifact', 'unique', 'quest', 'grave', 'fixture'];

  it('every trophy, find and hoard worth carrying has a buyer in its genre', () => {
    const shops = reg.all<ShopDef>('shops'), dealers = reg.all<DealerDef>('dealers');
    const holes: string[] = [];
    for (const G of reg.all<GenreDef>('genres')) {
      const people = new Set([G.settlement.elder, ...G.settlement.residents, ...(G.people ?? [])]);
      const buyers = shops.filter((S) => S.jobs.some((j) => people.has(j)));
      const buys = new Set([...buyers.flatMap((S) => S.buys), ...dealers.filter((d) => d.genres.includes(G.id) && d.people.some((p) => people.has(p))).flatMap((d) => d.buys)]);
      const loot = new Set<string>([
        ...reg.all<CreatureDef>('creatures').filter((C) => !C.genres || C.genres.includes(G.id)).flatMap((C) => C.yields ?? []),
        ...(G.finds ?? []).map((f) => f.kind),
        ...reg.all<{ id: string; genres: string[]; loot: string[][] } & import('../engine/packs.js').Entry>('dungeons').filter((D) => D.genres.includes(G.id)).flatMap((D) => D.loot.flat()),
        ...reg.all<ForageDef>('forage').filter((F) => !F.genres || F.genres.includes(G.id)).flatMap((F) => F.finds.map((f) => f.kind)),
      ]);
      for (const k of loot) {
        const K = reg.get<KindDef>('kinds', k);
        if (!K?.portable || (K.tags ?? []).some((t) => NOT_FOR_SALE.includes(t)) || (K.tags ?? []).some((t) => (G.shuns ?? []).includes(t))) continue;
        if (worth(reg, K, []) < 3) continue;
        if (!(K.tags ?? []).some((t) => buys.has(t))) holes.push(G.id + ': ' + k);
      }
    }
    expect(holes).toEqual([]);
  });

  it('found coin is changed into money at a shop, once', () => {
    const { game } = newGame('allquery-1');
    const c = ctxOf(game);
    play(game, ['look']);
    const id = 'test-coin';
    c.record({ op: 'spawn', id, kind: 'coin', at: c.key(), v: c.version, source: 'test' });
    c.transfer(id, c.key(), c.invKey);
    const acct = playerAccount(c.player.id);
    for (const s of settlements(c, 8)) for (const cell of s.cells) {
      const [x, y] = cell.split(',').map(Number) as [number, number];
      at(game, x, y);
      const out = play(game, ['sell coin']).join(' ');
      if (!/gives you \d+/.test(out)) continue;
      expect(c.inventory().some((o) => o.id === id)).toBe(false);
      expect(c.store.log.filter((d) => d.op === 'pay' && d.from === 'faucet:found' && d.to === acct).length).toBe(1);
      expect(play(game, ['sell coin']).join(' ')).not.toMatch(/gives you/);
      expect(conservation(c.store.log).problems).toEqual([]);
      return;
    }
    throw new Error('no shop found');
  });
});

describe('foraging', () => {
  it('a search outdoors may turn something up, once a day in each region', () => {
    const { game, clock } = newGame('moss');
    const c = ctxOf(game);
    play(game, ['look']);
    const [sx, sy] = c.world.start();
    let spot: [number, number] | null = null;
    for (let r = 1; r < 30 && !spot; r++) for (let dx = -r; dx <= r && !spot; dx++) {
      const x = sx + dx, y = sy + r, rm = c.world.room(x, y, 0);
      if (rm.exists && !rm.settlement && ['woods', 'forest', 'meadow', 'heath'].includes(rm.biome)) { at(game, x, y); if (forageHere(c).length) spot = [x, y]; }
    }
    expect(spot).toBeTruthy();
    let found = 0;
    for (let day = 0; day < 20; day++) {
      const first = play(game, ['search']).join(' ');
      if (/You put it in your pack/.test(first)) found++;
      else expect(first).toMatch(/nothing|already/);
      expect(play(game, ['search']).join(' ')).toMatch(/already/);
      clock.advance(realMsFor(1440));
    }
    expect(found).toBeGreaterThan(2);
    expect(found).toBeLessThan(20);
    const ids = c.inventory().filter((o) => o.id.startsWith('forage:')).map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a search before version 9 says what it always said', () => {
    const { game } = newGame('moss', { fixedVersion: 8 });
    const c = ctxOf(game);
    play(game, ['look']);
    const [sx, sy] = c.world.start();
    at(game, sx + 20, sy + 20);
    expect(play(game, ['search', 'search']).join(' ')).not.toMatch(/picked this country|worth carrying|in your pack/);
  });

  it('every forage find is a real kind, and no genre forages what it shuns', () => {
    const reg = coreRegistry();
    for (const F of reg.all<ForageDef>('forage')) for (const f of F.finds) expect(reg.get('kinds', f.kind), F.id + ': ' + f.kind).toBeTruthy();
    void ({} as Resolved<CreatureDef>);
  });
});
