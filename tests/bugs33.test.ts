/**
 * Version 51, the bugs of the 5,000-turn lineage run reviewed in round 33: a level ringed by a signed snare and a bear is
 * walked out of, not waited in (#1); a mount too tired to carry you is led until it has rested, said once (#2); a grave
 * below ground is offered the way back down to (#3); a hoard reached is offered to take (#4); a name put forward is a
 * contest, not won on the day it stands (#5); no word of a choosing or a crowning with something at you (#6); and no
 * newborn is sent away to learn a trade (#7).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import { nextHooks, readyHooks, riskHooks, untouched, wander, WARNED_OUT_V } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { fuelOf, LEAD_REST_V, LEAD_UNTIL, riding } from '../systems/transport.js';
import { GRAVE_BELOW_V, HOARD_TAKE_V, delvesSystem } from '../systems/delves.js';
import { CROWN_WAIT_V, SEAT_LEAD, SEAT_V, honourOf, honoursSystem, weightOf, type HonourDef } from '../systems/honours.js';
import { APPRENTICE_AGE, APPRENTICE_AGE_V, costlyOffer } from '../systems/destiny.js';
import { heartOf } from '../systems/lore.js';
import { courtHere, rulerNow } from '../systems/throne.js';
import type { Dungeon } from '../engine/dungeons.js';
import type { Realm } from '../engine/society.js';
import type { Offer } from '../engine/next.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
const day = () => realMsFor(24 * 60);
const NAME: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };

/** A game at this version with the nearest dungeon of some depth near the start, the player whole and with a lantern. */
function nearDungeon(seed: string, fixedVersion: number) {
  const r = newGame(seed, { fixedVersion });
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game);
  const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  let D: Dungeon | null = null;
  for (let rad = 1; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
    const d = c.world.dungeons.inRegion(sx + dx, sy + dy);
    if (d && d.depth >= 2) { D = d; break; }
  }
  if (!D) throw new Error('no dungeon near the start of ' + seed);
  ensureLife(c).hp = 9999;
  c.record({ op: 'spawn', id: 'lamp.1', kind: 'lantern', at: c.key(), v: c.version, source: 'test' });
  c.transfer('lamp.1', c.key(), c.invKey);
  const put = (x: number, y: number, z: number) => { r.game.player.pos = [x, y, z]; r.game.player.seen[x + ',' + y + ',' + z] = 1; };
  return { ...r, c, D, put };
}
const offers = (hooks: ((c: GameContext, last: never) => Offer | null)[], c: GameContext, say: RegExp) =>
  untouched(c, () => hooks.map((h) => h(c, null as never)).filter((o): o is Offer => !!o && say.test(o.say ?? '')));

describe('version 51: the bugs of round 33', () => {
  it('gates at the open version', () => { for (const v of [WARNED_OUT_V, LEAD_REST_V, GRAVE_BELOW_V, HOARD_TAKE_V, SEAT_V, CROWN_WAIT_V, APPRENTICE_AGE_V]) expect(v).toBe(51); });

  it('every way warned of, one only for a trap\'s sign: on past the sign, not a wait for ever (#1)', () => {
    for (const v of [WARNED_OUT_V, WARNED_OUT_V - 1]) {
      const { game } = newGame('bugs33-warned', { fixedVersion: v });
      play(game, ['look', 'hints off']);
      const c = ctxOf(game), ex = c.world.exits(...c.pos());
      const ways = Object.keys(NAME).filter((d) => ex[d]?.to && !ex[d]!.blocked);
      expect(ways.length).toBeGreaterThan(1);
      const signed = ways.find((d) => d !== 'u' && d !== 'd')!, deadly = ways.filter((d) => d !== signed);
      c.player.signs = { [ex[signed!]!.to!.join(',')]: 1 };
      const bad = new Set(deadly.map((d) => ex[d]!.to!.join(',')));
      const hook = (_c: GameContext, to: [number, number, number]) => (bad.has(to.join(',')) ? 0 : null);
      riskHooks.push(hook);
      try {
        // (the wait has been tried already: the bear is still there)
        c.player.recent = ['wait', 'wait'];
        const o = untouched(c, () => wander(c));
        if (v >= WARNED_OUT_V) expect(o?.cmd).toBe('go ' + NAME[signed!]);
        else expect(o?.cmd).toBe('wait');
      } finally { riskHooks.splice(riskHooks.indexOf(hook), 1); }
    }
  });

  it('a mount too tired to carry you is led until it has rested, said once, and carries you again (#2)', () => {
    const { game, clock } = newGame('mount-49', { startInTown: false, fixedVersion: LEAD_REST_V });
    play(game, ['look', 'hints off']);
    const c = ctxOf(game), id = 'test:camel';
    c.record({ op: 'spawn', id, kind: 'camel', at: c.key(), v: c.version, source: 'faucet:test' });
    c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
    c.record({ op: 'set', id, prop: 'fuel', value: { n: 0, t: c.clock.now() } });
    play(game, ['ride camel']);
    const start = c.pos(), r = riding(c)!;
    const [x, y] = start;
    let to: string | undefined;
    for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 0], [-4, 0], [0, 4], [0, -4]]) if (c.world.room(x + dx!, y + dy!, 0).exists) { to = x + dx! + ',' + (y + dy!) + ',0'; break; }
    const hook = () => [{ name: 'Testa\'s trouble', at: to! }];
    walkHooks.push(hook);
    try {
      const first = play(game, ['travel to testas trouble']).join('\n');
      expect(first).toMatch(/too tired to carry you, so you lead it on foot/);
      // led, it tires no more: walked back and led again, nothing said and nothing spent
      const led = fuelOf(c, r.o, r.T);
      game.player.pos = [...start];
      const again = play(game, ['travel to testas trouble']).join('\n');
      expect(again).not.toMatch(/too tired/);
      expect(fuelOf(c, r.o, r.T)).toBeGreaterThanOrEqual(led);
      expect(riding(c)).not.toBeNull();
      // rested with time, it carries you again, and says so once
      clock.advance(day());
      expect(fuelOf(c, r.o, r.T)).toBeGreaterThanOrEqual(Math.ceil(r.T.max * LEAD_UNTIL));
      game.player.pos = [...start];
      const rested = play(game, ['travel to testas trouble']).join('\n');
      expect(rested).toMatch(/has rested/);
      expect(rested).not.toMatch(/too tired/);
      game.player.pos = [...start];
      expect(play(game, ['travel to testas trouble']).join('\n')).not.toMatch(/has rested/);
    } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
  });

  it('a grave below ground is offered the way back down to, and along the level to it (#3)', () => {
    for (const v of [GRAVE_BELOW_V, GRAVE_BELOW_V - 1]) {
      const { c, D, put } = nearDungeon('moss', v);
      const L = c.world.dungeons.level(D, 1);
      // a cell of the first level, away from its entry, with no lair in it, joined to the entry along the level
      const cell = [...L.cells].find((k) => k !== L.entry && !L.lairs.has(k) && [...L.links].some((l) => l.split('|').includes(k)))!;
      const [gx, gy] = cell.split(',').map(Number) as [number, number];
      const at = gx + ',' + gy + ',-1', grave = 'grave:' + c.player.id + ':1';
      c.player.deaths = 1;
      c.record({ op: 'spawn', id: grave, kind: 'grave', at, v: c.version, source: 'death' });
      c.record({ op: 'set', id: grave, prop: 'of', value: c.player.id });
      c.record({ op: 'spawn', id: 'test:satchel', kind: 'satchel', at: c.key(), v: c.version, source: 'test' });
      c.transfer('test:satchel', c.key(), grave);
      put(D.x, D.y, 0);
      const down = offers(nextHooks, c, /Your grave/);
      if (v < GRAVE_BELOW_V) { expect(down).toEqual([]); continue; }
      expect(down[0]?.cmd).toBe('go down');
      const [ex, ey] = L.entry.split(',').map(Number) as [number, number];
      put(ex, ey, -1);
      const along = offers(nextHooks, c, /Your grave/);
      expect(along[0]?.cmd).toMatch(/^go (north|south|east|west)$/);
      // with no light of your own, not offered
      c.transfer('lamp.1', c.invKey, c.key());
      expect(offers(nextHooks, c, /Your grave/)).toEqual([]);
    }
  });

  it('a hoard reached is offered to take, and the way back to it on its level (#4)', () => {
    const { game, c, D, put } = nearDungeon('moss', HOARD_TAKE_V);
    const L = c.world.dungeons.level(D, D.depth), z = -D.depth;
    const [hx, hy] = L.hoard!.split(',').map(Number) as [number, number];
    put(hx, hy, z);
    // reaching the hoard on a delve notes it
    (c.player as { deep?: unknown }).deep = { now: { id: D.id, name: D.name, rx: 0, ry: 0, x: D.x, y: D.y, depth: D.depth, turn: c.player.turn } };
    delvesSystem.tick!(c);
    expect((c.player as { deep?: { loot?: { at: string } } }).deep?.loot?.at).toBe(c.key());
    const loose = c.roomThings(c.key()).filter((o) => o.id.includes('#dl.'));
    expect(loose.length).toBeGreaterThan(0);
    const take = offers(readyHooks, c, /hoard is yours/);
    expect(take[0]?.cmd).toMatch(/^take /);
    // a room along the level from it: the way back (its guardian beaten: the way back is never into a fight you would
    // likely lose)
    for (const k of c.creatures.creaturesAt(hx, hy, z, c.clock.now())) c.record({ op: 'set', id: k.id, prop: 'dead', value: true });
    const next = [...L.links].map((l) => l.split('|')).find((p) => p.includes(L.hoard!))!.find((k) => k !== L.hoard!)!;
    const [nx, ny] = next.split(',').map(Number) as [number, number];
    put(nx, ny, z);
    const way = offers(readyHooks, c, /still to take/);
    expect(way[0]?.cmd).toMatch(/^go (north|south|east|west)$/);
    // all taken, the hoard is done with
    put(hx, hy, z);
    const box = c.roomThings(c.key()).find((o) => o.id.endsWith('#dt'))!;
    const takeAll = () => { for (let i = 0; i < 12; i++) { const o = offers(readyHooks, c, /hoard is yours/)[0]; if (!o) break; play(game, [o.cmd]); } };
    // a locked chest with no key or pick to hand is left be, once what lies loose is taken
    c.record({ op: 'set', id: box.id, prop: 'locked', value: true });
    takeAll();
    expect(c.roomThings(c.key()).filter((o) => o.id.includes('#dl.'))).toEqual([]);
    expect(offers(readyHooks, c, /hoard/)).toEqual([]);
    expect(c.contentsOf(box).length).toBeGreaterThan(0);
    // (and the hoard is done with) unlocked and reached again, it is opened and emptied
    expect((c.player as { deep?: { loot?: unknown } }).deep?.loot).toBeUndefined();
    c.record({ op: 'set', id: box.id, prop: 'locked', value: false });
    (c.player as { deep?: { loot?: unknown } }).deep!.loot = { id: D.id, at: c.key(), turn: c.player.turn };
    takeAll();
    expect(c.isOpen(box)).toBe(true);
    expect(c.contentsOf(box)).toEqual([]);
    expect(c.roomThings(c.key()).filter((o) => o.id.includes('#dl.'))).toEqual([]);
    expect(offers(readyHooks, c, /hoard/)).toEqual([]);
  });

  /** At the court of a realm whose throne is chosen, at this version. */
  function court(fixedVersion: number): { game: Game; clock: ReturnType<typeof newGame>['clock']; c: GameContext; R: Realm; H: HonourDef } {
    for (let s = 0; s < 40; s++) {
      const r = newGame('honours-' + s, { fixedVersion });
      play(r.game, ['look', 'hints off']);
      const g = r.game, c = ctxOf(g), W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy), R0 = W.society.realmOf(rx, ry);
      for (let d = 0; d < 4; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
        const R = W.society.realmAt(R0.bx + dx, R0.by + dy), H = honourOf(c, R);
        if (!H || H.succession === 'heredity' || R.v < 5) continue;
        const [hx, hy] = heartOf(c, ...R.seat);
        g.player.pos = [hx, hy, 0]; g.player.seen[hx + ',' + hy + ',0'] = 1;
        if (courtHere(c)?.id === R.id) return { game: g, clock: r.clock, c, R, H };
      }
    }
    throw new Error('no court with a choosing');
  }

  it('a name put forward is met by the seat\'s side, and the count is won by what comes after (#5)', () => {
    for (const v of [SEAT_V, SEAT_V - 1]) {
      const { game, clock, c, R, H } = court(v);
      ensureLife(c);
      (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 3 };
      const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 1)!;
      clock.set(WORLD_EPOCH_MS + (nx.day - 3) * day());
      play(game, ['stand for election']);
      const key = 'stand:' + nx.k + ':' + c.player.id, st = c.store.prop('throne:' + R.id, key) as { score: number; seat?: number };
      if (v < SEAT_V) { expect(st.seat).toBeUndefined(); continue; }
      const w = weightOf(c, R, H);
      expect(st.seat).toBe(w + SEAT_LEAD);
      // put forward again with more behind it, the seat's side stays as it mustered
      play(game, ['stand for election']);
      expect((c.store.prop('throne:' + R.id, key) as { seat?: number }).seat).toBe(w + SEAT_LEAD);
      // the count (pure: the stand and the seed): a name of great weight that went forward as it was loses to a seat
      // mustered against it at more than its luck can make up, and wins once canvassing has carried it past
      const count = (score: number, seat: number) => {
        const props: [string, unknown][] = [[key, { day: nx.day - 3, score, title: R.government.ruler, seat }]];
        return c.chronicle.rulerAt(R, nx.day, { propsOf: (id: string) => (id === 'throne:' + R.id ? props : []) }).player;
      };
      expect(count(100, 105)).toBeUndefined();
      expect(count(106, 105)).toBe(c.player.id);
      // older stands, with no seat, are counted as they were
      expect(c.chronicle.rulerAt(R, nx.day, { propsOf: (id: string) => (id === 'throne:' + R.id ? [[key, { day: nx.day - 3, score: 100, title: R.government.ruler }]] : []) }).player).toBe(c.player.id);
    }
  });

  it('word of a choosing waits until nothing is at you (#6)', () => {
    for (const v of [CROWN_WAIT_V, CROWN_WAIT_V - 1]) {
      const { clock, c, R } = court(v);
      ensureLife(c);
      (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 3 };
      const nx = c.chronicle.nextElection(R, worldDay(c.clock.now()) + 1)!;
      c.record({ op: 'set', id: 'throne:' + R.id, prop: 'stand:' + nx.k + ':' + c.player.id, value: { day: nx.day - 3, score: 999, title: R.government.ruler } });
      (c.player as { honours?: unknown; stood?: unknown }).stood = { realm: R.id, k: nx.k };
      clock.set(WORLD_EPOCH_MS + nx.day * day() + realMsFor(60));
      expect(rulerNow(c, R).player).toBe(c.player.id);
      // a boar at you
      const boar = { id: 'test:boar', def: { ...c.registry.get<{ id: string }>('creatures', 'boar')!, behaviour: 'territorial' } };
      c.record({ op: 'set', id: boar.id, prop: 'angry', value: c.player.id });
      const was = c.creatures.creaturesAt;
      (c.creatures as { creaturesAt: unknown }).creaturesAt = () => [boar];
      let lines: string;
      try { lines = honoursSystem.tick!(c).map((l) => l.s).join('\n'); } finally { (c.creatures as { creaturesAt: unknown }).creaturesAt = was; }
      if (v >= CROWN_WAIT_V) {
        expect(lines).not.toMatch(/chosen you/);
        expect(c.player.rules).toBeUndefined();
        // the fight over, the word comes
        expect(honoursSystem.tick!(c).map((l) => l.s).join('\n')).toMatch(/chosen you/);
      } else expect(lines).toMatch(/chosen you/);
      expect(c.player.rules).toBe(R.id);
    }
  });

  it('a newborn is not offered for an apprenticeship, nor sent (#7)', () => {
    for (const v of [APPRENTICE_AGE_V, APPRENTICE_AGE_V - 1]) {
      const { game } = newGame('bugs33-kin', { fixedVersion: v });
      play(game, ['look', 'hints off', 'destiny lineage']);
      const c = ctxOf(game), now = Math.floor(worldDay(c.clock.now()));
      pay(c, 'faucet:test', playerAccount(c.player.id), 200, localCurrency(c), 'test coin');
      const kid = { name: 'Bo', born: now };
      (c.player as { household?: unknown }).household = { spouse: { id: 'actor@test', name: 'Ada', at: c.key() }, children: [kid] };
      if (v >= APPRENTICE_AGE_V) {
        expect(costlyOffer(c)).toBeNull();
        expect(play(game, ['apprentice bo']).join('\n')).toMatch(/too young/);
        kid.born = now - APPRENTICE_AGE;
        expect(costlyOffer(c)?.cmd).toBe('apprentice bo');
      } else expect(costlyOffer(c)?.cmd).toBe('apprentice bo');
    }
  });
});
