/**
 * Dungeons (stage 9, generator version 8): what play does with the levels
 * engine/dungeons.ts draws.
 *
 * - The entrance on the ground and each level say where they are and how deep.
 * - A level's locked door (a thing with a lock in the room on the near side)
 *   blocks the passage beyond it until someone unlocks it with the level's key, any
 *   key of its kind, or a lockpick (systems/gear.ts). It always opens from the far side.
 * - Searching a dungeon's rooms finds caches more often, and better ones deeper
 *   (the secret layer, through core's `cacheHooks`); traps lie thicker deeper
 *   (systems/society.ts `trapAt`).
 * - Reaching the hoard on the last level is a deed people talk about ('delve'),
 *   a journal entry and a milestone.
 *
 * Nothing here draws from the public seed: the dungeon itself is a fixed draw, and
 * everything else is deltas or the secret layer.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { moveHooks, wayFor } from '../engine/game.js';
import { readyHooks, isParked, call, unsafe, backWay } from '../engine/next.js';
import type { DungeonLevel as Level } from '../engine/dungeons.js';
import type { Exit } from '../engine/world.js';
import { DUNGEON_V, linkKey } from '../engine/dungeons.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd } from '../engine/life.js';
import { cacheHooks } from './core.js';
import { isLocked } from './gear.js';

const on = (c: GameContext) => c.version >= DUNGEON_V;
const rmAt = (c: GameContext) => { const [x, y, z] = c.pos(); return c.world.room(x, y, z); };

/** What a cache in a dungeon may hold, shallow to deep (the dungeon's own loot, by level). */
export const DUNGEON_CACHE_CHANCE = 0.2;

/** The locked door between two rooms of this level, if this passage is it, and where its door stands. */
function doorOn(c: GameContext, from: [number, number, number], to: [number, number, number]): { id: string; near: boolean } | null {
  const [x, y, z] = from;
  const dg = c.world.dungeons.at(x, y, z);
  if (!dg || !dg.L.door || to[2] !== z) return null;
  const [a, b] = dg.L.door;
  if (linkKey(a, b) !== linkKey(x + ',' + y, to[0] + ',' + to[1])) return null;
  return { id: a + ',' + z + '#dd', near: a === x + ',' + y };
}

function exitHook(c: GameContext, _dir: string, e: Exit | undefined): Exit | null {
  if (!on(c) || !e?.to) return null;
  const d = doorOn(c, c.pos(), e.to);
  if (!d || !d.near) return null;
  const door = c.world.object(d.id);
  if (!door || !isLocked(c, door)) return null;
  return { blocked: 'The locked ' + door.name };
}

function afterHook(c: GameContext): Line[] {
  if (!on(c)) return [];
  const rm = rmAt(c);
  if (!rm.dungeon?.hoard) return [];
  const flag = 'delved:' + c.player.id;
  if (c.store.prop(rm.dungeon.id, flag)) return [];
  c.record({ op: 'set', id: rm.dungeon.id, prop: flag, value: true });
  recordDeed(c, 'delve', rm.dungeon.name);
  return [{ t: 'event', s: 'You have reached the bottom of ' + rm.dungeon.name + '.' }, ...journalAdd(c, 'delve', 'Reached the bottom of ' + rm.dungeon.name + ', ' + rm.dungeon.depth + ' levels down.', rm.dungeon.depth)];
}

function describe(c: GameContext): string[] {
  if (!on(c)) return [];
  const [x, y, z] = c.pos();
  if (z === 0) {
    const D = c.world.dungeons.inRegion(...c.world.regionCoords(x, y));
    if (D && D.x === x && D.y === y && c.world.room(x, y, 0).v >= DUNGEON_V) return [D.def.entrance.replace('{name}', D.name)];
    return [];
  }
  const rm = c.world.room(x, y, z);
  const g = rm.dungeon;
  if (!g) return [];
  const D = c.world.dungeons.inRegion(...c.world.regionCoords(x, y))!;
  const out: string[] = [];
  if (g.entry) out.push(g.level === 1 ? 'You are in ' + g.name + ', the first of its ' + g.depth + ' levels.' : 'You are on level ' + g.level + ' of ' + g.name + '.');
  if (g.down) out.push(D.def.stairs + ' lead down from here.');
  if (g.hoard) out.push('This is the deepest place in ' + g.name + '.');
  const dg = c.world.dungeons.at(x, y, z)!;
  if (dg.L.door && dg.L.door[0] === x + ',' + y) {
    const door = c.world.object(dg.L.door[0] + ',' + z + '#dd');
    if (door) out.push('The ' + door.name + ' here is ' + (isLocked(c, door) ? 'locked.' : 'open.'));
  }
  return out;
}

/** Hidden caches in dungeons: likelier than elsewhere, and drawn from the dungeon's own loot for the level. */
function dungeonCache(c: GameContext): { chance: number; kinds: string[] } | null {
  if (!on(c)) return null;
  const [x, y, z] = c.pos();
  const dg = c.world.dungeons.at(x, y, z);
  if (!dg) return null;
  const loot = dg.D.def.loot;
  const tier = Math.min(loot.length - 1, Math.floor(((dg.L.n - 1) * loot.length) / dg.D.depth));
  return { chance: DUNGEON_CACHE_CHANCE + 0.03 * dg.L.n, kinds: loot[tier] ?? [] };
}

/**
 * Version 44: a level's locked door that stands between the player and a job below is met with its key: at the door
 * with its key, `unlock` it; with the key and away from it, the way to it; without the key, the way to where the key
 * lies on this side, and `take` it there; with no key to be had, the job below is left for a while.
 */
export const KEY_DOOR_V = 44;
/** Version 48 (#188): a job already in hand (its thing carried, its lair cleared) is no reason to go on past a door. */
export const HELD_KEY_V = 48;
const DIRWORD: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

/** The cells of a level reachable from `from` along its links without going through its door. */
function sideOf(L: Level, from: string): Set<string> {
  const skip = L.door ? linkKey(L.door[0], L.door[1]) : '';
  const out = new Set([from]), q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]!.split(',').map(Number) as [number, number];
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const t = (x + dx) + ',' + (y + dy), k = linkKey(q[i]!, t);
      if (!L.cells.has(t) || !L.links.has(k) || k === skip || out.has(t)) continue;
      out.add(t); q.push(t);
    }
  }
  return out;
}

/** Version 50 (#256): the way out, unless its step goes into a room you would likely lose in. */
function safeOut(c: GameContext): { cmd: string } | null {
  const o = backWay(c), m = o ? /^go (north|south|east|west|up|down)$/.exec(o.cmd) : null;
  if (!o || !m) return o;
  const to = c.world.exits(...c.pos())[m[1]!.charAt(0)]?.to as [number, number, number] | undefined;
  return to && unsafe(c, to) ? null : o;
}
/** Version 50 (#256): the first step from `from` to `to` along the level's own links, never through its door, or null.
 * (The way-finder over the world's rooms led to the door itself and then back and forth: round 27, and main after it.) */
export const KEY_WAY_V = 50;
/** Check 51d: the way to a locked door, key in hand, past something you would likely lose to, sets the job below aside. */
export const DOOR_GUARD_V = 51;
function stepAlong(L: Level, from: string, to: string): string | null {
  if (from === to) return null;
  const skip = L.door ? linkKey(L.door[0], L.door[1]) : '';
  const first = new Map<string, string>([[from, '']]), q = [from];
  const dirs = [[0, 1, 'n'], [0, -1, 's'], [1, 0, 'e'], [-1, 0, 'w']] as const;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]!.split(',').map(Number) as [number, number];
    for (const [dx, dy, d] of dirs) {
      const t = (x + dx) + ',' + (y + dy), k = linkKey(q[i]!, t);
      if (!L.cells.has(t) || !L.links.has(k) || k === skip || first.has(t)) continue;
      const f = first.get(q[i]!) || d;
      if (t === to) return f;
      first.set(t, f); q.push(t);
    }
  }
  return null;
}

function phrase(c: GameContext, id: string, vars: Record<string, string>): string {
  const s = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '';
  return s.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

/** Toward a 10 over 5,000 turns, item 3: a reason besides a job to go on past a level's door (systems/delves.ts: a delve
 * to this dungeon's hoard). A hook must only read. */
export const pastDoorHooks: ((c: GameContext, rx: number, ry: number) => boolean)[] = [];
readyHooks.push((c) => {
  if (c.version < KEY_DOOR_V) return null;
  const [x, y, z] = c.pos();
  if (z >= 0) return null;
  const dg = c.world.dungeons.at(x, y, z);
  if (!dg?.L.door) return null;
  const [a, b] = dg.L.door;
  const door = c.world.object(a + ',' + z + '#dd');
  if (!door || !isLocked(c, door)) return null;
  const here = x + ',' + y, side = sideOf(dg.L, here);
  // past the door already, or not on its near side
  if (!side.has(a) || side.has(b)) return null;
  // a reason to go on: a job in this dungeon that lies past the door (on this level, or below when the way down is past it)
  const [rx, ry] = c.world.regionCoords(x, y);
  const want = (c.player.quests ?? []).some((q) => {
    if (q.state !== 'open' || !q.target || isParked(c, q.target)) return false;
    // version 48 (#188): a job whose thing is already in hand, or whose lair is cleared, leads home, not on past the door
    if (c.version >= HELD_KEY_V && ((!!q.item && c.inventory().some((o) => o.id === q.item)) || (q.type === 'cull' && (q.progress ?? 0) >= 1))) return false;
    const [tx, ty, tz] = q.target.split(',').map(Number) as [number, number, number];
    if (tz > z || c.world.regionCoords(tx, ty).join(',') !== rx + ',' + ry) return false;
    return tz === z ? !side.has(tx + ',' + ty) : !(dg.L.down && side.has(dg.L.down));
  });
  // version 50 (#256): set aside because the way to the key is guarded: the way out, saying why, until out of the level
  // (the reason is said once; after it, just the way out)
  const pl = c.player as typeof c.player & { keyGuard?: string };
  if (c.version >= KEY_WAY_V && pl.keyGuard === rx + ',' + ry && c.player.parked?.[0] === 'below:' + rx + ',' + ry) {
    const out = safeOut(c);
    return out ? { cmd: out.cmd, keep: true, say: phrase(c, 'door.guarded.on', { cmd: out.cmd }) } : null;
  }
  if (!want && !pastDoorHooks.some((h) => h(c, rx, ry))) return null;
  const tag = c.world.kindDef(door.kind).lock?.key;
  const held = tag ? c.inventory().find((t) => t.tags.includes(tag)) : undefined;
  const step = (cell: string) => {
    const [tx, ty] = cell.split(',').map(Number) as [number, number];
    const d = c.version >= KEY_WAY_V ? stepAlong(dg.L, here, cell) : wayFor(c.version, c.world, x, y, z, tx, ty);
    return d ? 'go ' + DIRWORD[d] : null;
  };
  if (held) {
    if (here === a) {
      const cmd = 'unlock ' + call(c, door);
      return { cmd, keep: true, say: phrase(c, 'door.unlock', { door: door.name, cmd }) };
    }
    const cmd = step(a);
    // (check 51d: the way to the door goes past something you would likely lose to: set aside as for a guarded key; the
    // door was led to and stepped back from, round and round, for twenty turns of a wealth run)
    if (cmd && c.version >= DOOR_GUARD_V) {
      const d = cmd.split(' ')[1]![0]!, [dx, dy] = ({ n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] } as Record<string, [number, number]>)[d]!;
      if (unsafe(c, [x + dx, y + dy, z])) {
        c.player.parked = ['below:' + rx + ',' + ry, c.player.turn];
        pl.keyGuard = rx + ',' + ry;
        const out = safeOut(c);
        return out ? { cmd: out.cmd, keep: true, say: phrase(c, 'door.guarded.held', { door: door.name, cmd: out.cmd }) }
          : { cmd: 'wait', keep: true, say: phrase(c, 'door.guarded.held.wait', { door: door.name, cmd: 'wait' }) };
      }
    }
    return cmd ? { cmd, keep: true, say: phrase(c, 'door.toward', { door: door.name, cmd }) } : null;
  }
  // the key: where it lies now (where it was drawn, unless it has been moved)
  const kid = dg.L.key ? dg.L.key + ',' + z + '#dk' : null;
  const key = kid ? c.world.object(kid) : undefined;
  const at = kid ? c.store.locationOf(kid) ?? dg.L.key + ',' + z : undefined;
  const [kx, ky, kz] = (at ?? '').split(',').map(Number);
  if (key && at && kz === z && side.has(kx + ',' + ky)) {
    if (at === c.key()) {
      const cmd = 'take ' + call(c, key);
      return { cmd, keep: true, say: phrase(c, 'door.take', { door: door.name, key: key.name, cmd }) };
    }
    const cmd = step(kx + ',' + ky);
    // version 50 (#256): the way to the key goes into a room you would likely lose in: the job below is set aside, and
    // the way out says why (main, after #256's first fix: a drowned sailor by the key, and the door tried again and again)
    if (cmd && c.version >= KEY_WAY_V) {
      const d = cmd.split(' ')[1]![0]!, [dx, dy] = ({ n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] } as Record<string, [number, number]>)[d]!;
      if (unsafe(c, [x + dx, y + dy, z])) {
        c.player.parked = ['below:' + rx + ',' + ry, c.player.turn];
        pl.keyGuard = rx + ',' + ry;
        // (with no way out but past it, waiting for it to move on)
        const out = safeOut(c);
        return out ? { cmd: out.cmd, keep: true, say: phrase(c, 'door.guarded', { door: door.name, key: key.name, cmd: out.cmd }) }
          : { cmd: 'wait', keep: true, say: phrase(c, 'door.guarded.wait', { door: door.name, key: key.name, cmd: 'wait' }) };
      }
    }
    if (cmd) return { cmd, keep: true, say: phrase(c, 'door.fetch', { door: door.name, cmd }) };
  }
  // no key to be had: every job below this region waits a while, and the player is led on to other things
  c.player.parked = ['below:' + rx + ',' + ry, c.player.turn];
  return null;
});

moveHooks.exit.push(exitHook);
moveHooks.after.push((c) => afterHook(c));
cacheHooks.push(dungeonCache);

export const dungeonsSystem: System = {
  id: 'dungeons',
  description: 'Dungeons: entrances, levels, locked doors, hoards, and caches and traps that thicken with depth (stage 9).',
  describe,
};
