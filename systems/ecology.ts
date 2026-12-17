/**
 * Ecology and disasters (stage 5, version 5 games): the world pushing back.
 *
 * Ecology: who eats whom is a pack (packs/foodweb), by creature id or tag.
 * Each kill of a prey creature (one that never opposes players) is counted on its region (the 'hunted' prop,
 * the last HUNT_DAYS world days). When a predator's prey has been killed
 * OVERHUNT times in that time near a settlement, the predator comes to the
 * settlement's square for HUNGRY_DAYS: a large cull, saved as 'eco:<id>' on
 * the region, which the creatures module reads (engine/creatures.ts).
 *
 * Disasters (engine/disasters.ts) are scheduled from the seed; this system
 * tells travellers within reach, draws their mark, and saves what they left
 * where they struck the first time someone stands there. Prices and crops
 * read them directly (engine/regionals.ts, systems/farming.ts).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Entry } from '../engine/packs.js';
import type { Art4 } from '../engine/art/scene.js';
import type { Creature } from '../engine/creatures.js';
import type { CreatureDef } from '../engine/types.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd } from '../engine/life.js';
import { compass, list } from '../engine/text.js';
import { v5 } from '../engine/powerplay.js';
import { ECHO_V } from '../engine/game.js';
import { killHooks } from './combat.js';

export interface FoodwebDef extends Entry { eats: string[]; word: string }
/** Prey kills in a region within HUNT_DAYS that bring a predator to town, and how long it stays. */
export const OVERHUNT = 3, HUNT_DAYS = 7, HUNGRY_DAYS = 7;

const day = () => realMsFor(1440);
/**
 * Only creatures that never oppose players count as prey that can be hunted out: a hostile creature's death must
 * never change another hostile creature (CLAUDE.md, "Actors and the Nemesis patent", rule 1 and rule 5).
 */
export const PREY_BEHAVIOURS: ReadonlySet<CreatureDef['behaviour']> = new Set(['wary', 'tame', 'curious']);
const eats = (F: FoodwebDef, C: CreatureDef) => PREY_BEHAVIOURS.has(C.behaviour) && F.eats.some((e) => e === C.id || (e.startsWith('tag:') && (C.tags ?? []).includes(e.slice(4))));

/** Count a kill; bring a predator in when its prey is hunted out. */
function counted(c: GameContext, k: Creature): Line[] {
  const [x, y] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  const webs = c.registry.all<FoodwebDef>('foodweb').filter((F) => eats(F, k.def));
  if (!webs.length) return [];
  const reg = 'region:' + rx + ',' + ry, now = c.clock.now();
  const hunted = ((c.store.prop(reg, 'hunted') as [string, number][] | undefined) ?? []).filter(([, t]) => now - t < HUNT_DAYS * day());
  hunted.push([k.def.id, now]);
  c.record({ op: 'set', id: reg, prop: 'hunted', value: hunted.slice(-20) });
  const s = c.world.places.settlement(rx, ry);
  if (!s || c.world.lawAt(s.x, s.y) === 'sanctuary') return [];
  const out: Line[] = [];
  for (const F of webs) {
    const P = c.registry.get<CreatureDef>('creatures', F.id);
    if (!P) continue;
    const n = hunted.filter(([id]) => { const C = c.registry.get<CreatureDef>('creatures', id); return C && eats(F, C); }).length;
    const until = c.store.prop(reg, 'eco:' + F.id) as number | undefined;
    if (n < OVERHUNT || (until !== undefined && now < until)) continue;
    c.record({ op: 'set', id: reg, prop: 'eco:' + F.id, value: now + HUNGRY_DAYS * day() });
    recordDeed(c, 'over-hunt', k.def.plural ?? k.def.word + 's');
    out.push({ t: 'dim', s: 'Somewhere a ' + P.word + ' lifts its head. With the ' + (k.def.plural ?? k.def.word + 's') + ' hunted out, the ' + F.word + ' will go hungry to ' + s.name + '.' });
    out.push(...journalAdd(c, 'ecology', 'Hunted out the ' + (k.def.plural ?? k.def.word + 's') + ' near ' + s.name + '.'));
  }
  return out;
}

/** Hungry predators in this region now: their word and the settlement. */
function hungryHere(c: GameContext): { word: string; town: string }[] {
  const [x, y, z] = c.pos();
  if (z !== 0) return [];
  const [rx, ry] = c.world.regionCoords(x, y);
  const s = c.world.places.settlement(rx, ry);
  if (!s) return [];
  const now = c.clock.now(), out: { word: string; town: string }[] = [];
  for (const [prop, until] of c.store.propsOf('region:' + rx + ',' + ry)) {
    if (!prop.startsWith('eco:') || typeof until !== 'number' || now >= until) continue;
    const F = c.registry.get<FoodwebDef>('foodweb', prop.slice(4));
    if (F) out.push({ word: F.word, town: s.name });
  }
  return out;
}

const today = (c: GameContext) => worldDay(c.clock.now());
const disastersHere = (c: GameContext) => { const [x, y, z] = c.pos(); return z === 0 ? c.disasters.at(...c.world.regionCoords(x, y), today(c)) : []; };

/** Save what a disaster left where it struck, the first time someone stands there. */
function aftermath(c: GameContext): Line[] {
  const [x, y, z] = c.pos();
  if (z !== 0) return [];
  const out: Line[] = [];
  for (const D of c.disasters.struck(x, y, today(c))) {
    const first = 'disaster:' + D.id + ':0';
    if (!D.def.aftermath.length || c.store.spawn(first)) continue;
    D.def.aftermath.forEach((kind, k) => c.record({ op: 'spawn', id: 'disaster:' + D.id + ':' + k, kind, at: c.key(), v: c.version, source: 'faucet:disaster' }));
    out.push({ t: 'dim', s: 'The ' + D.def.word + ' left ' + list([...new Set(D.def.aftermath)].map((kd) => 'some ' + kd)) + ' lying here.' });
  }
  return out;
}

export const ecologySystem: System = {
  id: 'ecology',
  description: 'Food webs and hungry predators, disasters from the seed and their aftermath (stage 5).',
  present(c) {
    if (!v5(c)) return [];
    // arriving where a disaster struck finds what it left (saved once)
    const out: Line[] = aftermath(c);
    const hungry = hungryHere(c);
    // version 44 (issue #88): one line for every hungry beast, not a line each
    if (c.version >= ECHO_V && hungry.length > 1) out.push({ t: 'dim', s: 'People in ' + hungry[0]!.town + ' keep their doors shut: hungry ' + list(hungry.map((h) => h.word)) + ' have come down to the town since the game was hunted out.' });
    else for (const h of hungry) out.push({ t: 'dim', s: 'People in ' + h.town + ' keep their doors shut: hungry ' + h.word + ' have come down to the town since the game was hunted out.' });
    const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
    for (const D of disastersHere(c)) {
      if (D.origin[0] === rx && D.origin[1] === ry) out.push({ t: 'text', s: D.def.impact });
      else out.push({ t: 'dim', s: D.def.line.replace('{dir}', compass(D.origin[0] - rx, D.origin[1] - ry)) });
    }
    return out;
  },
  picture(c, art: Art4) {
    if (!v5(c)) return;
    for (const D of disastersHere(c)) if (!art.marks.includes(D.def.mark)) art.marks.push(D.def.mark);
  },
};

killHooks.push((c, k) => counted(c, k));
