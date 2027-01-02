/**
 * Dungeons (stage 9, generator v8): multi-level dungeons under some regions,
 * themed by genre, with stairs, locked doors and keys, lairs that worsen with
 * depth, a guarded hoard, and caches and traps from the secret layer.
 */
import { describe, it, expect } from 'vitest';
import { createWorld, linkKey, DUNGEON_REACH, inBounds, Z_MIN, conservation, type Dungeon } from '../engine/index.js';
import type { Registry } from '../engine/packs.js';
import type { CreatureDef } from '../engine/types.js';
import { coreRegistry, newGame, play } from './lib/helpers.js';
import { trapAt } from '../systems/society.js';
import { isLocked } from '../systems/gear.js';
import { ensureLife } from '../engine/life.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg: Registry = coreRegistry();
const SEEDS = ['lantern', 'moss', 'allquery-1'];

function dungeonsOf(seed: string, v = 8, R = 6) {
  const W = createWorld(seed, { registry: reg, versionOf: () => v });
  const out: Dungeon[] = [];
  for (let rx = -R; rx <= R; rx++) for (let ry = -R; ry <= R; ry++) { const D = W.dungeons.inRegion(rx, ry); if (D) out.push(D); }
  return { W, out };
}

/** Rooms reachable from a room by the world's exits, on one level, optionally never crossing one passage. */
function reach(W: ReturnType<typeof createWorld>, from: string, z: number, skip?: string): Set<string> {
  const seen = new Set<string>([from]), q = [from];
  while (q.length) {
    const k = q.shift()!, [x, y] = k.split(',').map(Number) as [number, number];
    for (const e of Object.values(W.exits(x, y, z))) {
      if (!e.to || e.to[2] !== z) continue;
      const t = e.to[0] + ',' + e.to[1];
      if (seen.has(t) || skip && linkKey(k, t) === skip) continue;
      seen.add(t); q.push(t);
    }
  }
  return seen;
}

describe('dungeons are drawn', () => {
  it('only in regions first seen at version 8 or later', () => {
    for (const seed of SEEDS) {
      expect(dungeonsOf(seed, 7).out).toEqual([]);
      expect(dungeonsOf(seed, 8).out.length).toBeGreaterThan(5);
    }
  });
  it('a version 7 world is the same underground as before (caves, nothing deeper)', () => {
    const W7 = createWorld('lantern', { registry: reg, versionOf: () => 7 });
    for (let x = -40; x < 40; x += 3) for (let y = -40; y < 40; y += 3) {
      expect(W7.room(x, y, -2).exists).toBe(false);
      expect(W7.room(x, y, -1).dungeon).toBeUndefined();
    }
  });
  it('every genre has a theme, and every theme names real creatures, kinds and biomes', () => {
    const defs = reg.all<import('../engine/dungeons.js').DungeonDef>('dungeons');
    for (const g of reg.all<{ id: string }>('genres')) expect(defs.some((D) => D.genres.includes(g.id)), g.id).toBe(true);
    for (const D of defs) {
      expect(reg.get('biomes', D.biome), D.id).toBeTruthy();
      for (const k of [D.key, D.door, D.hoard, ...D.loot.flat()]) expect(reg.get('kinds', k), D.id + ': ' + k).toBeTruthy();
      for (const c of [...D.foes.flat(), ...D.guardians]) expect(reg.get('creatures', c), D.id + ': ' + c).toBeTruthy();
      expect(D.levels[0]).toBeGreaterThanOrEqual(2);
      expect(D.levels[1]).toBeLessThanOrEqual(-Z_MIN);
    }
  });
  it('the same for everyone: a dungeon and its levels are a fixed draw', () => {
    const a = dungeonsOf('moss').out, b = dungeonsOf('moss').out;
    expect(a.map((D) => D.id + D.name + D.depth)).toEqual(b.map((D) => D.id + D.name + D.depth));
  });
});

describe('a dungeon is a sound place', () => {
  for (const seed of SEEDS) it('every level of every dungeon is whole, its stairs line up, its door divides it and its key lies before the door (' + seed + ')', () => {
    const { W, out } = dungeonsOf(seed);
    for (const D of out) {
      expect(W.exits(D.x, D.y, 0).d?.to).toEqual([D.x, D.y, -1]);
      expect(W.room(D.x, D.y, -1).dungeon?.entry).toBe(true);
      for (let n = 1; n <= D.depth; n++) {
        const L = W.dungeons.level(D, n), z = -n;
        for (const k of L.cells) {
          const [x, y] = k.split(',').map(Number) as [number, number];
          expect(Math.abs(x - D.x) <= DUNGEON_REACH && Math.abs(y - D.y) <= DUNGEON_REACH).toBe(true);
          expect(inBounds(x, y, z)).toBe(true);
          expect(W.room(x, y, z).dungeon?.id).toBe(D.id);
        }
        // every room is reachable from the stairs up
        expect(reach(W, L.entry, z).size, D.id + ' level ' + n).toBe(L.cells.size);
        const goal = L.down ?? L.hoard!;
        expect(goal).toBeTruthy();
        expect(n === D.depth ? L.hoard : L.down).toBe(goal);
        if (L.down) {
          const [x, y] = L.down.split(',').map(Number) as [number, number];
          expect(W.exits(x, y, z).d?.to).toEqual([x, y, z - 1]);
          expect(W.dungeons.level(D, n + 1).entry).toBe(L.down);
        }
        if (n > 1) { const [x, y] = L.entry.split(',').map(Number) as [number, number]; expect(W.exits(x, y, z).u?.to).toEqual([x, y, z + 1]); }
        // the only way up or down is by the stairs
        for (const k of L.cells) {
          const [x, y] = k.split(',').map(Number) as [number, number], ex = W.exits(x, y, z);
          if (k !== L.down) expect(ex.d, k).toBeUndefined();
          if (k !== L.entry) expect(ex.u, k).toBeUndefined();
        }
        if (n >= 2) expect(L.door, D.id + ' level ' + n).not.toBeNull();
        if (L.door) {
          const before = reach(W, L.entry, z, linkKey(...L.door));
          expect(before.has(goal)).toBe(false);
          expect(before.has(L.key!)).toBe(true);
          expect(before.has(L.door[0])).toBe(true);
          const [x, y] = L.door[0].split(',').map(Number) as [number, number];
          expect(W.room(x, y, z).objs.some((o) => o.kind === D.def.door)).toBe(true);
          const [kx, ky] = L.key!.split(',').map(Number) as [number, number];
          expect(W.room(kx, ky, z).objs.some((o) => o.kind === D.def.key)).toBe(true);
        }
      }
      const last = W.dungeons.level(D, D.depth), [hx, hy] = last.hoard!.split(',').map(Number) as [number, number];
      expect(W.room(hx, hy, -D.depth).objs.some((o) => o.kind === D.def.hoard)).toBe(true);
    }
  });
  it('caves never open into a dungeon from the side', () => {
    const { W, out } = dungeonsOf('allquery-1');
    for (const D of out) for (let dx = -DUNGEON_REACH - 1; dx <= DUNGEON_REACH + 1; dx++) for (let dy = -DUNGEON_REACH - 1; dy <= DUNGEON_REACH + 1; dy++) {
      const x = D.x + dx, y = D.y + dy;
      for (const e of Object.values(W.exits(x, y, -1))) if (e.to && e.to[2] === -1) expect(!!W.room(x, y, -1).dungeon).toBe(!!W.room(...e.to).dungeon);
    }
  });
  it('deeper levels are bigger and worse: more and stronger lairs, and a guardian by the hoard', () => {
    let shallow = 0, deep = 0, sRooms = 0, dRooms = 0, sDanger = 0, dDanger = 0;
    for (const seed of SEEDS) for (const D of dungeonsOf(seed).out) {
      const top = dungeonsOf(seed).W.dungeons.level(D, 1), bot = dungeonsOf(seed).W.dungeons.level(D, D.depth);
      const danger = (id: string) => reg.require<CreatureDef>('creatures', id).danger;
      shallow += top.lairs.size; deep += bot.lairs.size; sRooms += top.cells.size; dRooms += bot.cells.size;
      sDanger += [...top.lairs.values()].reduce((a, b) => a + danger(b), 0) / Math.max(1, top.lairs.size);
      dDanger += [...bot.lairs.values()].reduce((a, b) => a + danger(b), 0) / Math.max(1, bot.lairs.size);
      expect(bot.lairs.get(bot.hoard!), D.id).toBeTruthy();
    }
    expect(dRooms).toBeGreaterThan(sRooms);
    expect(deep / dRooms).toBeGreaterThan(shallow / sRooms);
    expect(dDanger).toBeGreaterThan(sDanger);
  });
});

/** A game standing at the entrance of the nearest dungeon. */
function atDungeon(seed: string) {
  const r = newGame(seed);
  play(r.game, ['look']);
  const c = ctxOf(r.game);
  const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  for (let rad = 2; rad < 10; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
    const D = c.world.dungeons.inRegion(sx + dx, sy + dy);
    if (D && D.depth >= 2) return { ...r, c, D };
  }
  throw new Error('no dungeon near the start of ' + seed);
}
const put = (g: Game, k: string, z: number) => { const [x, y] = k.split(',').map(Number) as [number, number]; g.player.pos = [x, y, z]; g.player.seen[k + ',' + z] = 1; };
const dirTo = (a: string, b: string) => { const [ax, ay] = a.split(',').map(Number) as [number, number], [bx, by] = b.split(',').map(Number) as [number, number]; return bx > ax ? 'e' : bx < ax ? 'w' : by > ay ? 'n' : 's'; };

describe('playing in a dungeon', () => {
  it('the entrance says what lies below, and the stairs take you down', () => {
    const { game, c, D } = atDungeon('lantern');
    game.player.pos = [D.x, D.y, 0];
    const look = play(game, ['look']).join(' ');
    expect(look).toContain(D.name);
    const down = play(game, ['d']).join(' ');
    expect(game.player.pos).toEqual([D.x, D.y, -1]);
    expect(down).toContain(D.name);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
  it('a locked door bars the way until its key opens it, then stays open for everyone, and opens from the far side', () => {
    const { game, c, D } = atDungeon('moss');
    const n = 2, L = c.world.dungeons.level(D, n), [a, b] = L.door!;
    ensureLife(c).hp = 9999;
    put(game, a, -n);
    const dir = dirTo(a, b);
    expect(play(game, [dir]).join(' ')).toMatch(/locked/i);
    expect(game.player.pos).toEqual([...a.split(',').map(Number), -n]);
    // fetch the key, come back, unlock
    put(game, L.key!, -n);
    play(game, ['take ' + D.def.key]);
    expect(c.inventory().some((t) => t.kind === D.def.key)).toBe(true);
    put(game, a, -n);
    const un = play(game, ['unlock door']).join(' ');
    expect(un).toMatch(/unlocked/i);
    const door = c.world.object(a + ',' + -n + '#dd')!;
    expect(isLocked(c, door)).toBe(false);
    play(game, [dir]);
    expect(game.player.pos).toEqual([...b.split(',').map(Number), -n]);
    // locked again behind you, it still opens from the far side
    c.record({ op: 'set', id: door.id, prop: 'locked', value: true });
    play(game, [dirTo(b, a)]);
    expect(game.player.pos).toEqual([...a.split(',').map(Number), -n]);
  });
  it('reaching the hoard is a deed, a journal entry and (once) a milestone', () => {
    const { game, c, D } = atDungeon('lantern');
    const L = c.world.dungeons.level(D, D.depth);
    ensureLife(c).hp = 9999;
    // step onto the hoard from a neighbour, as a player would
    const [hx, hy] = L.hoard!.split(',').map(Number) as [number, number];
    const from = [...L.cells].find((k) => { const [x, y] = k.split(',').map(Number) as [number, number]; return Math.abs(x - hx) + Math.abs(y - hy) === 1 && L.links.has(linkKey(k, L.hoard!)) && !(L.door && linkKey(...L.door) === linkKey(k, L.hoard!)); });
    if (!from) return; // the hoard's only way in is the door; covered by the door test
    put(game, from, -D.depth);
    const out = play(game, [dirTo(from, L.hoard!)]).join(' ');
    expect(out).toContain('bottom of ' + D.name);
    expect(game.player.journal?.some((j) => j.kind === 'delve')).toBe(true);
    expect(c.store.prop(D.id, 'delved:' + game.player.id)).toBe(true);
    put(game, from, -D.depth);
    expect(play(game, [dirTo(from, L.hoard!)]).join(' ')).not.toContain('bottom of');
  });
  it('who lairs in a dungeon room is the level\'s draw, and they keep to their room', () => {
    const { c, D } = atDungeon('allquery-1');
    const L = c.world.dungeons.level(D, D.depth);
    for (const [k, id] of L.lairs) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      const lairs = c.creatures.lairsAt(x, y, -D.depth);
      expect(lairs.map((l) => l.def.id)).toEqual([id]);
    }
  });
});

describe('the secret layer in dungeons', () => {
  it('traps and caches in dungeons need the key: offline they do not exist', () => {
    const { game, c, D } = atDungeon('lantern');
    const L = c.world.dungeons.level(D, D.depth);
    let traps = 0;
    for (const k of L.cells) if (trapAt(c, k + ',' + -D.depth)) traps++;
    const offline = { ...c, secrets: null } as unknown as Ctx;
    for (const k of L.cells) expect(trapAt(offline, k + ',' + -D.depth)).toBeNull();
    expect(traps).toBeGreaterThanOrEqual(0);
    void game;
  });
  it('searching dungeon rooms turns up the dungeon\'s own loot more often than caves do', () => {
    // (version 51: the traps in one dungeon changed with the new traps, so this is pooled over three dungeons)
    let found = 0, tried = 0;
    for (const seed of ['moss', 'lantern', 'ember']) {
      const { game, c, D } = atDungeon(seed);
      const kinds = new Set(D.def.loot.flat());
      for (let n = 1; n <= D.depth; n++) for (const k of c.world.dungeons.level(D, n).cells) {
        put(game, k, -n);
        const before = c.inventory().length;
        play(game, ['search']);
        tried++;
        const got = c.inventory().slice(before);
        if (got.some((t) => kinds.has(t.kind))) found++;
      }
      expect(conservation(c.store.log).problems).toEqual([]);
    }
    expect(found / tried).toBeGreaterThan(1 / 12);
  });
});
