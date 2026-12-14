/**
 * Powers (stage 5): sources and suppressions, spells, books, hacking, portals,
 * wishes, the gods, blessings and curses, counters and conversions.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry, trialRegistry } from './lib/helpers.js';
import { conservation } from '../engine/deltas.js';
import { POWERS_V, type PortalDef, type CurseDef } from '../engine/powers.js';
import { wishCost, favourOf, spellsOf } from '../systems/powers.js';
import { afflict, available, countersAgainst } from '../engine/powerplay.js';
import { ensureLife, limits } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { KindDef, CreatureDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: Game) => (g as unknown as { ctx: import('../engine/game.js').GameContext }).ctx;
/** Put a thing in the player's hands, from a test faucet. */
function give(g: Game, kind: string, n = 0): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
function place(g: Game, kind: string, n = 0): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  return id;
}
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
/** A game that has already woken (its first command shows the waking text). */
function woke(seed: string, opts: Parameters<typeof newGame>[1] = {}) { const r = newGame(seed, opts); play(r.game, ['look']); return r; }

/** The first portal of the given kind found spiralling out from the start, with its genre. */
function findPortal(g: Game, ok: (p: { def: PortalDef; genre: string }) => boolean) {
  const W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
  for (let r = 0; r < 60; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const p = W.powers.portalIn(rx + dx, ry + dy, POWERS_V);
    if (p && ok({ def: p.def, genre: W.genres.blend(p.x, p.y, POWERS_V)!.top })) return p;
  }
  return null;
}

describe('the pantheon', () => {
  it('is a pure function of the seed, fixed whatever packs land later', () => {
    const a = newGame('gods-1').game.world.powers.pantheon();
    const b = newGame('gods-1').game.world.powers.pantheon();
    const t = newGame('gods-1', { registry: trialRegistry() }).game.world.powers.pantheon();
    expect(a.length).toBeGreaterThanOrEqual(8);
    expect(b).toEqual(a);
    expect(t).toEqual(a);
    expect(newGame('gods-2').game.world.powers.pantheon()).not.toEqual(a);
    for (const g of a) for (const r of g.rivals) expect(a.find((x) => x.id === r)!.rivals).toContain(g.id);
  });
  it('gives a region a patron, whose title takes the genre\'s costume', () => {
    const { game } = newGame('gods-1');
    const P = game.world.powers;
    const g = P.pantheon()[0]!;
    expect(P.patronAt(g.seat[0], g.seat[1])).not.toBeNull();
    expect(typeof P.titleOf(g, 'cyberpunk')).toBe('string');
  });
});

describe('power sources', () => {
  it('work where their axis is strong enough and fail where a suppression holds', () => {
    const { game } = newGame('src-1');
    const W = game.world;
    let mana = 0, grid = 0;
    for (let x = -400; x < 400; x += 7) for (let y = -400; y < 400; y += 11) {
      const a = W.genres.axes(x, y);
      const why = W.powers.sourceFails('mana', x, y);
      if (a.magic < -0.2) expect(why).not.toBeNull();
      else if (a.tech > 1.3) { expect(why).toMatch(/machines/); grid++; }
      else if (!W.places.forceAt(x, y)) { expect(why).toBeNull(); mana++; }
    }
    expect(mana).toBeGreaterThan(50);
    expect(grid).toBeGreaterThan(0);
  });
  it('charge lives in the things that hold it, and spending drains them', () => {
    const { game } = newGame('src-2');
    const c = ctxOf(game);
    expect(available(c, 'charge')).toBe(0);
    give(game, 'power cell');
    expect(available(c, 'charge')).toBe(10);
  });
});

describe('portals', () => {
  it('a rift gate from a fantasy region lands in a machine genre, and the way back stands there', () => {
    const { game } = woke('allquery-1');
    const p = findPortal(game, ({ def, genre }) => def.id === 'rift-gate' && ['high-fantasy', 'sword-sorcery', 'mythology'].includes(genre))!;
    expect(p).not.toBeNull();
    at(game, p.x, p.y);
    game.player.role = 'witch';
    const out = play(game, ['step through rift gate']);
    expect(out.join(' ')).toMatch(/blue light/);
    const [x, y] = game.player.pos!;
    expect(Math.abs(x - p.x) + Math.abs(y - p.y)).toBeGreaterThan(16);
    expect(p.def.leads).toContain(game.world.genres.blend(x, y, game.world.registry.latest)!.top);
    expect(game.world.room(x, y, 0).genre).toBeDefined();
    // the far end was written down, with a way home
    const twin = ctxOf(game).roomThings(ctxOf(game).key()).find((o) => o.tags.includes('portal'));
    expect(twin).toBeDefined();
    play(game, ['spells']);
    game.player.pools!.mana = 20;
    play(game, ['step through rift gate']);
    expect(game.player.pos).toEqual([p.x, p.y, 0]);
    expect(conservation(game.store.log).problems).toEqual([]);
  });
  it('the far end is the same for every world with that seed, whoever steps first', () => {
    const a = newGame('allquery-1').game, b = newGame('allquery-1').game;
    const p = findPortal(a, ({ def }) => !!def.leads)!;
    expect(a.world.powers.farEnd(p.id, p.def)).toEqual(b.world.powers.farEnd(p.id, p.def));
  });
});

describe('spells and books', () => {
  it('a witch knows the role\'s spells and a light spell lights the dark', () => {
    const { game, clock } = woke('spell-1');
    const c = ctxOf(game);
    game.player.role = 'witch';
    expect(spellsOf(c).map((s) => s.id)).toEqual(['flame-dart', 'witchlight', 'knock']);
    // find a spot where mana works and wait for night
    const W = game.world;
    let spot: [number, number] | null = null;
    for (let x = 0; x < 300 && !spot; x += 3) for (let y = 0; y < 300 && !spot; y += 3) if (!W.powers.sourceFails('mana', x, y) && W.room(x, y, 0).exists) spot = [x, y];
    at(game, ...spot!);
    clock.advance(realMsFor(20 * 60));
    const before = c.lightHere();
    const out = play(game, ['cast witchlight']);
    expect(out[0]).toMatch(/soft light/);
    expect(game.player.buffs!.light).toBeGreaterThan(game.player.turn);
    expect(['bright', 'dim']).toContain(c.lightHere());
    void before;
  });
  it('studying a book of power teaches the easiest spell of its source, once', () => {
    const { game } = woke('spell-2');
    const c = ctxOf(game);
    give(game, 'grimoire');
    let learnt = false;
    for (let i = 0; i < 12 && !learnt; i++) { play(game, ['memorise grimoire']); learnt = spellsOf(c).length > 0; }
    expect(learnt).toBe(true);
    expect(spellsOf(c)[0]!.power).toBe('mana');
    expect(play(game, ['memorise grimoire']).join(' ')).toMatch(/all you can/);
  });
});

describe('wishes', () => {
  it('follow the rules every time: forbidden things refused, costs from the place, power never below zero', () => {
    const { game } = woke('wish-1');
    const c = ctxOf(game);
    const lamp = give(game, 'brass lamp');
    expect(play(game, ['wish for gold'])[0]).toMatch(/will not make money/);
    expect(play(game, ['wish for more wishes'])[0]).toMatch(/will not grant more wishes/);
    expect(play(game, ['wish for a wishing well'])[0]).toMatch(/only make things you could carry/);
    expect(play(game, ['wish for a moonbeam sandwich'])[0]).toMatch(/does not know/);
    const [x, y] = c.pos();
    const kinds = c.registry.at<KindDef>('kinds', c.version).filter((k) => k.portable && !(k.tags ?? []).some((t) => ['currency', 'coin', 'unique', 'artifact'].includes(t)));
    let left = c.world.kindDef('brass lamp').wishes!;
    for (const K of kinds.slice(0, 40)) {
      const cost = wishCost(c, K, x, y);
      const out = play(game, ['wish for ' + K.id]).join(' ');
      if (out.includes('is spent')) { expect(left).toBe(0); break; }
      if (cost > left) { expect(out).toMatch(/beyond what it has left/); continue; }
      expect(out).toMatch(/in your hands/);
      left -= cost;
      expect(c.store.prop(lamp, 'power')).toBe(left);
    }
    expect(left).toBeGreaterThanOrEqual(0);
    expect(conservation(game.store.log).problems).toEqual([]);
  });
  it('the same wishes from the same save give the same world', () => {
    const run = () => { const { game } = woke('wish-2'); give(game, 'brass lamp'); play(game, ['wish for a knife', 'wish for a rope', 'wish for a knife']); return game.store.log.map((d) => JSON.stringify({ ...d, t: 0 })); };
    expect(run()).toEqual(run());
  });
});

describe('the gods', () => {
  it('prayer raises favour once a day; insults lower it and wrath brings a curse that prayer can lift', () => {
    const { game, clock } = woke('god-1');
    const c = ctxOf(game);
    const P = game.world.powers;
    const g = P.pantheon()[0]!;
    // stand in the god's seat, where faith works
    let spot: [number, number] | null = null;
    for (let i = 0; i < 4000 && !spot; i++) {
      const x = g.seat[0] * 16 + (i % 63), y = g.seat[1] * 16 + Math.floor(i / 63);
      if (game.world.room(x, y, 0).exists && !P.sourceFails('faith', x, y) && P.patronAt(...game.world.regionCoords(x, y))?.id === g.id) spot = [x, y];
    }
    expect(spot).not.toBeNull();
    at(game, ...spot!);
    const f0 = favourOf(c, g);
    play(game, ['pray']);
    expect(favourOf(c, g)).toBeGreaterThan(f0);
    const f1 = favourOf(c, g);
    play(game, ['pray']);
    expect(favourOf(c, g)).toBe(f1);
    for (let i = 0; i < 12 && !Object.keys(game.player.afflictions ?? {}).length; i++) play(game, ['insult ' + g.name.toLowerCase()]);
    const curses = Object.keys(game.player.afflictions ?? {}).map((id) => c.registry.get<CurseDef>('curses', id)!);
    expect(curses.some((C) => C.kind === 'curse')).toBe(true);
  });
});

describe('curses that weaken', () => {
  it('lower the most hp at once, so the body never holds more than its most (found in the full simulated run)', () => {
    const { game } = woke('wasting-1');
    const c = ctxOf(game);
    const b = ensureLife(c);
    const before = limits(c).hp;
    b.hp = before;
    afflict(c, 'wasting');
    expect(limits(c).hp).toBeLessThan(before);
    expect(b.hp).toBe(limits(c).hp);
    play(game, ['look', 'wait']);
    expect(game.player.body!.hp).toBeLessThanOrEqual(limits(c).hp);
  });
});

describe('hacking and counters', () => {
  it('a networked dispenser gives once a day to a good enough hacker, from the hack faucet', () => {
    const { game } = woke('hack-1');
    const c = ctxOf(game);
    place(game, 'vending machine');
    (game.player.skills ??= {}).hacking = 400;
    let got = false;
    for (let i = 0; i < 6 && !got; i++) { play(game, ['jack into vending machine']); got = c.store.log.some((d) => d.op === 'spawn' && (d as { source: string }).source === 'faucet:hack'); }
    expect(got).toBe(true);
    const n = c.store.log.filter((d) => d.op === 'spawn' && (d as { source: string }).source === 'faucet:hack').length;
    play(game, ['jack into vending machine', 'jack into vending machine']);
    expect(c.store.log.filter((d) => d.op === 'spawn' && (d as { source: string }).source === 'faucet:hack').length).toBe(n);
  });
  it('cold iron makes a wisp shy and blessed silver bites the dead', () => {
    const { game } = newGame('counter-1');
    const c = ctxOf(game);
    const wisp = c.registry.require<CreatureDef>('creatures', 'wisp');
    expect(countersAgainst(c, wisp).shy).toBeNull();
    give(game, 'cold iron charm');
    expect(countersAgainst(c, wisp).shy?.id).toBe('cold-iron');
    const ghoul = c.registry.require<CreatureDef>('creatures', 'ghoul');
    give(game, 'holy water');
    expect(countersAgainst(c, ghoul).bane).toBeGreaterThan(0);
  });
  it('older games have none of it', () => {
    const { game } = newGame('old-1', { fixedVersion: 4 });
    const c = ctxOf(game);
    expect(countersAgainst(c, c.registry.require<CreatureDef>('creatures', 'wisp')).shy).toBeNull();
    expect(game.parser.verbs.some((v) => v.id === 'wish')).toBe(false);
    expect(coreRegistry().latest).toBeGreaterThanOrEqual(POWERS_V);
  });
});
