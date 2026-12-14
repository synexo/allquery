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
import { moveHooks } from '../engine/game.js';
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

moveHooks.exit.push(exitHook);
moveHooks.after.push((c) => afterHook(c));
cacheHooks.push(dungeonCache);

export const dungeonsSystem: System = {
  id: 'dungeons',
  description: 'Dungeons: entrances, levels, locked doors, hoards, and caches and traps that thicken with depth (stage 9).',
  describe,
};
