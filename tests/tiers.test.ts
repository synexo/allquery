/**
 * Actor tiers, and the rules that keep people and creatures well clear of the
 * Nemesis patent (CLAUDE.md, "Actors and the Nemesis patent"). Each rule has a
 * test here; add one when you add anything that touches people or creatures.
 */
import { describe, expect, it } from 'vitest';
import { tierOf, recall, like, realMsFor, type Actor } from '../engine/index.js';
import { LOCAL_MIN } from '../engine/rumours.js';
import { budget } from '../engine/travellers.js';
import { personIll } from '../systems/society.js';
import { newGame, play } from './lib/helpers.js';
import { needOf } from '../systems/quests.js';
import { kill } from '../systems/combat.js';
import { PREY_BEHAVIOURS } from '../systems/ecology.js';
import type { CreatureDef } from '../engine/types.js';
import type { Resolved } from '../engine/packs.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };

/** People near the start, nearest first, with where they stand. */
function peopleNearStart(c: Ctx, max = 40, radius = 60): { a: Actor; x: number; y: number }[] {
  const W = c.world, [sx, sy] = W.start(), out: { a: Actor; x: number; y: number }[] = [];
  for (let r = 0; r < radius && out.length < max; r++) for (let x = sx - r; x <= sx + r; x++) for (let y = sy - r; y <= sy + r; y++) {
    if (Math.max(Math.abs(x - sx), Math.abs(y - sy)) !== r) continue;
    const a = W.room(x, y, 0).actor;
    if (a?.person) out.push({ a, x, y });
  }
  if (!out.length) throw new Error('nobody near the start');
  return out;
}

const props = (c: Ctx, id: string) => c.store.log.filter((d) => d.op === 'set' && (d as { id: string }).id === id).map((d) => (d as { prop: string }).prop);

describe('actor tiers', () => {
  it('with the switch off, nobody is near-player and nobody passes on gossip', () => {
    const { game } = newGame('allquery-1');
    const c = ctxOf(game);
    expect(c.actorMemory).toBe(false);
    for (const { a } of peopleNearStart(c)) expect(tierOf(c, a)).not.toBe('near-pc');
    const { a } = peopleNearStart(c)[0]!;
    expect(tierOf(c, a)).toBe('background');
    expect(recall(c, a)).toBeNull();
    // an opinion is a plain fact about them, so they become detailed
    like(c, a.id, 10);
    expect(tierOf(c, a)).toBe('detailed');
  });

  it('with the switch on, people caught up in a world event (an open need, an illness) are near-player, and only they are', () => {
    const { game } = newGame('allquery-1', { actorMemory: true });
    const c = ctxOf(game);
    const people = peopleNearStart(c);
    const caught = (a: Actor) => needOf(c, a) !== null || personIll(c, a) !== null;
    const needy = people.filter(({ a }) => caught(a)), settled = people.filter(({ a }) => !caught(a));
    expect(needy.length).toBeGreaterThan(0);
    for (const { a } of needy) expect(tierOf(c, a)).toBe('near-pc');
    for (const { a } of settled) expect(tierOf(c, a)).not.toBe('near-pc');
  });

  it('a near-player person in a settlement gets more of the simulation budget', () => {
    const { game } = newGame('allquery-1', { actorMemory: true });
    const c = ctxOf(game);
    const [sx, sy] = c.world.start();
    const [rx, ry] = c.world.regionCoords(sx, sy);
    const st = c.world.places.settlement(rx, ry);
    if (!st) return;
    at(game, st.x, st.y);
    const a = c.world.room(st.x, st.y, 0).actor;
    const row = budget(c, rx, ry).find((r) => r.id === 'actor@' + st.x + ',' + st.y + ',0')!;
    expect(row.score).toBe(8 + (a && tierOf(c, a) === 'near-pc' ? 2 : 0));
  });
});

describe('design around the Nemesis patent', () => {
  it('rule 2: attacking a person writes no record of the encounter on them, only an opinion', () => {
    const { game } = newGame('allquery-1', { actorMemory: true });
    const c = ctxOf(game);
    const p = peopleNearStart(c, 200, 80).find(({ x, y }) => c.world.lawAt(x, y) !== 'sanctuary');
    expect(p).toBeTruthy();
    at(game, p!.x, p!.y);
    play(game, ['attack ' + p!.a.name.toLowerCase()]);
    const set = props(c, p!.a.id);
    expect(set.length).toBeGreaterThan(0);
    for (const prop of set) expect(prop, prop).toMatch(/^opinion:/);
    expect(c.store.prop(p!.a.id, 'memory')).toBeUndefined();
  });

  it('rule 1: killing a hostile creature changes no other creature', () => {
    const { game } = newGame('eco-1', { actorMemory: true });
    const c = ctxOf(game);
    play(game, ['look']);
    const [sx, sy] = c.world.start();
    const look = () => {
      const all: string[] = [];
      for (let x = sx - 12; x <= sx + 12; x++) for (let y = sy - 12; y <= sy + 12; y++)
        for (const k of c.creatures.creaturesAt(x, y, 0, c.clock.now())) all.push(JSON.stringify({ id: k.id, def: k.def.id, hp: k.hp, at: k.at }));
      return all;
    };
    const wolf = c.registry.require<CreatureDef>('creatures', 'wolf') as Resolved<CreatureDef>;
    expect(PREY_BEHAVIOURS.has(wolf.behaviour)).toBe(false);
    const before = look();
    const lair = 'cr@' + (sx + 30) + ',' + sy + ',0:wolf';
    for (let i = 0; i < 4; i++) kill(c, { id: lair + '~0.' + i, lair, def: wolf, hp: 0, at: c.key() });
    expect(look()).toEqual(before);
    // and nothing was written about any other creature or lair
    for (const d of c.store.log) {
      const id = (d as { id?: string }).id ?? '';
      if (d.op === 'set' && id.startsWith('cr@')) expect(id.startsWith(lair), id).toBe(true);
    }
  });

  it('rule 5: hostile creatures never answer what a player did to other hostile creatures', () => {
    const { game } = newGame('eco-1', { actorMemory: true });
    const c = ctxOf(game);
    play(game, ['look']);
    const [sx, sy] = c.world.start();
    const s = c.world.places.near(sx, sy, 6).find((e) => e.type === 'settlement' && c.world.lawAt(e.x, e.y) !== 'sanctuary')!;
    at(game, s.x + 1, s.y);
    const [rx, ry] = c.world.regionCoords(s.x, s.y);
    for (const C of c.registry.all<CreatureDef>('creatures')) {
      if (PREY_BEHAVIOURS.has(C.behaviour)) continue;
      const lair = 'cr@' + s.x + ',' + (s.y + 1) + ',0:' + C.id;
      for (let i = 0; i < 4; i++) kill(c, { id: lair + '~0.' + i, lair, def: C as Resolved<CreatureDef>, hp: 0, at: c.key() });
    }
    expect(c.store.prop('region:' + rx + ',' + ry, 'hunted')).toBeUndefined();
    for (const d of c.store.log) if (d.op === 'set') expect((d as { prop: string }).prop.startsWith('eco:')).toBe(false);
  });

  it('rule 3: fighting a person never promotes them; only a world event does', () => {
    const { game } = newGame('allquery-1', { actorMemory: true });
    const c = ctxOf(game);
    const p = peopleNearStart(c, 200, 80).find(({ a, x, y }) => c.world.lawAt(x, y) !== 'sanctuary' && needOf(c, a) === null && personIll(c, a) === null);
    expect(p).toBeTruthy();
    at(game, p!.x, p!.y);
    for (let i = 0; i < 3; i++) play(game, ['attack ' + p!.a.name.toLowerCase()]);
    expect(tierOf(c, p!.a)).not.toBe('near-pc');
  });

  it('rule 2: gossip is the news that reached the town, the same from everyone, and a disguise hides you', () => {
    const { game, clock } = newGame('allquery-1', { actorMemory: true });
    const c = ctxOf(game);
    play(game, ['look']);
    const people = peopleNearStart(c, 200, 80);
    const [rx, ry] = c.world.regionCoords(people[0]!.x, people[0]!.y);
    const town = people.filter(({ x, y }) => { const [a, b] = c.world.regionCoords(x, y); return a === rx && b === ry; });
    expect(town.length).toBeGreaterThan(1);
    at(game, town[0]!.x, town[0]!.y);
    for (const { a } of town) expect(recall(c, a)).toBeNull();
    c.record({ op: 'deed', act: 'attack-person', who: c.player.id, at: c.key(), what: 'a guard', place: 'the market' });
    clock.advance(realMsFor(LOCAL_MIN + 30));
    const heard = town.map(({ a }) => recall(c, a)?.replace(a.name, 'X'));
    expect(heard[0]).toMatch(/looks a lot like you/);
    for (const h of heard) expect(h).toBe(heard[0]);

    const masked = newGame('allquery-1', { actorMemory: true });
    const m = ctxOf(masked.game);
    play(masked.game, ['look']);
    at(masked.game, town[0]!.x, town[0]!.y);
    m.record({ op: 'deed', act: 'attack-person', who: m.player.id, at: m.key(), what: 'a guard', place: 'the market', mask: 'hood' } as Parameters<Ctx['record']>[0]);
    masked.clock.advance(realMsFor(LOCAL_MIN + 30));
    for (const { a } of town) expect(recall(m, a)).toBeNull();
  });
  it('rule 3: rulers rise by succession, election or marriage, and no choosing or heir reads a fight', () => {
    const { game, clock } = newGame('allquery-1');
    const c = ctxOf(game);
    play(game, ['look']);
    const [sx, sy] = c.world.start(), R = c.world.society.realmOf(...c.world.regionCoords(sx, sy));
    const day = Math.floor(realMsFor(24 * 60));
    const read = () => [0, 1, 2, 3].map((k) => [c.chronicle.incumbentScore(R, k), c.chronicle.heirName(R, k), c.chronicle.rulerAt(R, 400 + k * 60, c.store).name]);
    const before = JSON.stringify(read());
    for (let i = 0; i < 20; i++) c.record({ op: 'deed', act: i % 2 ? 'kill-creature' : 'slay-boss', who: c.player.id, at: c.key(), what: 'a beast', place: 'the wilds' } as Parameters<Ctx['record']>[0]);
    clock.advance(10 * day);
    expect(JSON.stringify(read())).toBe(before);
    // and no government counts a fight as service to the realm
    for (const H of c.registry.all<{ id: string; serves: Record<string, number> }>('honours')) for (const f of ['kill-creature', 'slay-boss', 'win-duel', 'attack-player']) expect(H.serves[f] ?? 0).toBe(0);
  });
  it('rule 1: a party fighting together writes only on the creature it fights', async () => {
    const { sharedWorld } = await import('./lib/shared.js');
    const { swingHooks } = await import('../systems/combat.js');
    const { w } = sharedWorld('nemesis-group');
    w.join('ana', 'Ana'); w.join('bo', 'Bo');
    w.command('ana', 'wait'); w.command('bo', 'wait');
    w.command('ana', 'invite Bo'); w.command('bo', 'join');
    const c = w.game('ana')!.ctx, b = w.game('bo')!.ctx;
    const wolf = c.registry.require<CreatureDef>('creatures', 'wolf') as Resolved<CreatureDef>;
    const k = { id: 'cr@' + c.key() + ':wolf~0.0', lair: 'cr@' + c.key() + ':wolf', def: wolf, hp: wolf.hp, at: c.key() };
    const n = c.store.log.length;
    for (const g of [c, b, c]) swingHooks.forEach((h) => h(g, k));
    kill(c, k);
    for (const d of c.store.log.slice(n)) {
      const id = (d as { id?: string }).id ?? '';
      if (d.op === 'set' && id.startsWith('cr@')) expect(id.startsWith(k.lair), id).toBe(true);
    }
  });
  it('rule 1: an army is never fought, and nothing a player does to a creature moves or grows it', async () => {
    const { armyAt } = await import('../engine/armies.js');
    const { atWar } = await import('../engine/war.js');
    const { YEAR_DAYS } = await import('../engine/chronicle.js');
    const { game } = newGame('nemesis-army'); play(game, ['look']);
    const c = (game as unknown as { ctx: Ctx }).ctx, W = c.world.society;
    const [gx, gy] = game.world.start(), S = W.realmOf(...c.world.regionCoords(gx, gy));
    let found: { A: ReturnType<typeof W.realmAt>; B: ReturnType<typeof W.realmAt>; y: number } | null = null;
    for (let dx = -2; dx <= 2 && !found; dx++) for (let y = 0; y < 40 && !found; y++) {
      const A = W.realmAt(S.bx + dx, S.by), B = W.realmAt(S.bx + dx + 1, S.by);
      if (atWar(c, A, B, y)) found = { A, B, y };
    }
    expect(found).not.toBeNull();
    const { A, B, y } = found!;
    const t = y * YEAR_DAYS + 2.5, before = JSON.stringify(armyAt(c, A, B, t), (k, v) => (k === 'R' || k === 'O' || k === 'def' ? undefined : v));
    const wolf = c.registry.require<CreatureDef>('creatures', 'wolf') as Resolved<CreatureDef>;
    kill(c, { id: 'cr@' + c.key() + ':wolf~0.0', lair: 'cr@' + c.key() + ':wolf', def: wolf, hp: wolf.hp, at: c.key() });
    expect(JSON.stringify(armyAt(c, A, B, t), (k, v) => (k === 'R' || k === 'O' || k === 'def' ? undefined : v))).toBe(before);
    expect(play(game, ['attack army']).join(' ')).not.toMatch(/you (hit|strike|kill)/i);
  });
});
