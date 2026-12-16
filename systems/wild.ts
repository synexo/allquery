/**
 * Wild food (generator v18): living off the land.
 *
 * `gather` looks for something to eat out in the wild. What grows or can be
 * caught depends on the biome (packs/gather): nuts and berries under trees,
 * roots and eggs in the reeds, mussels at the water's edge, lichen under snow.
 * Once a day per player in each region (a `gathered:<pid>` prop on the region,
 * like foraging), likelier with survival skill, drawn on the `gather` stream
 * for the player, the region and the day, and spawned once by key
 * (`gather:<pid>:<region>:<day>`, source `gather`), so a replay or a double tap
 * makes nothing twice. Gathering gives only food that feeds and sells for
 * little, so it keeps a traveller alive without being a way to earn.
 *
 * Nothing here is secret: what grows in a place is plain to anyone who looks.
 * Verb: gather. Kill switch: ALLQUERY_DISABLE=gather.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Entry, Resolved } from '../engine/packs.js';
import type { GenreDef, KindDef } from '../engine/types.js';
import type { Thing } from '../engine/world.js';
import { worldDay } from '../engine/calendar.js';
import { draw, pickWeighted, stream } from '../engine/streams.js';
import { practise, skillLevel } from '../engine/body.js';
import { ensureLife } from '../engine/life.js';
import { an, fill, things } from '../engine/text.js';

export const WILD_V = 18;
/** The chance a day's gathering in a region feeds you: a base, more per survival level, a cap. */
export const GATHER_BASE = 0.6, GATHER_PER_SKILL = 0.05, GATHER_MAX = 0.9;

export interface GatherDef extends Entry { biomes?: string[]; genres?: string[]; finds: { kind: string; weight: number }[]; line: string; none?: string }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];

/** What gathering may turn up here: the entries for this biome and genre, less what the genre shuns. */
export function gatherHere(c: GameContext): { E: Resolved<GatherDef>; kind: string; weight: number }[] {
  return gatherAt(c, ...c.pos());
}
/** What the country at a place could give a gatherer (version 44 reads it for places nearby, for the hungry). */
export function gatherAt(c: GameContext, x: number, y: number, z: number): { E: Resolved<GatherDef>; kind: string; weight: number }[] {
  const rm = c.world.room(x, y, z);
  if (z > 0 || !rm.exists || rm.settlement || rm.dungeon) return [];
  const shuns = c.registry.get<GenreDef>('genres', rm.genre ?? '')?.shuns ?? [];
  const out: { E: Resolved<GatherDef>; kind: string; weight: number }[] = [];
  for (const E of c.registry.at<GatherDef>('gather', c.version)) {
    if (E.biomes && !E.biomes.includes(rm.biome)) continue;
    if (E.genres && !E.genres.includes(rm.genre ?? '')) continue;
    for (const f of E.finds) {
      const K = c.registry.get<KindDef>('kinds', f.kind);
      if (K && !(K.tags ?? []).some((t) => shuns.includes(t))) out.push({ E, kind: f.kind, weight: f.weight });
    }
  }
  return out;
}

function gather(c: GameContext): Line[] {
  if (c.version < WILD_V) return say('You look about for something to eat, but find nothing.');
  const [x, y, z] = c.pos();
  const rm = c.world.room(x, y, z);
  if (rm.settlement) return say('You are in a settlement: food here is grown and sold, not gathered. Someone who sells food will feed you.');
  if (rm.dungeon) return say('Nothing that grows down here is fit to eat.');
  const pool = gatherHere(c);
  if (!pool.length) return say('Nothing grows here that you could eat. Try greener country.');
  const [rx, ry] = c.world.regionCoords(x, y), region = rx + ',' + ry, day = worldDay(c.clock.now());
  const rid = 'region:' + region, flag = 'gathered:' + c.player.id;
  if (c.store.prop(rid, flag) === day) return say('You have already picked this country over today. Try again tomorrow, or somewhere else.');
  c.record({ op: 'set', id: rid, prop: flag, value: day });
  ensureLife(c);
  practise(c.registry, c.player, 'survival');
  const E0 = pool[0]!.E;
  const p = Math.min(GATHER_MAX, GATHER_BASE + GATHER_PER_SKILL * skillLevel(c.registry, c.player, 'survival'));
  if (draw(c.world.S, 'gather', c.player.id, region + ':' + day) >= p) return say(E0.none ?? 'You look about for something to eat, and find nothing today.');
  const f = pickWeighted(stream(c.world.S, 'gather', c.player.id, region + ':' + day + ':kind'), pool);
  const id = 'gather:' + c.player.id + ':' + region + ':' + day;
  if (!c.store.spawn(id)) c.record({ op: 'spawn', id, kind: f.kind, at: c.key(), v: c.version, source: 'gather' });
  const thing = c.world.object(id) as Thing | null;
  const name = thing ? things([thing]) : an(f.kind);
  if (thing && c.transfer(id, c.key(), c.invKey)) return say(fill(f.E.line, { thing: name }) + ' You put it in your pack.');
  return say(fill(f.E.line, { thing: name }));
}

export const wildSystem: System = {
  id: 'wild',
  description: 'Wild food: gathering something to eat out in the wild (stage 18).',
  actions: { gather: (c) => gather(c) },
};
