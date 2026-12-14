/**
 * Farming (stage 5, version 5 games).
 *
 * Plant a seed and a garden plot is made (a spawn, with the seed moved into
 * it). What grows is a pure function of the days since planting: each whole
 * day adds the soil's fertility (packs/soils) times the season's factor
 * (packs/crops) times the water it had, which is rain over the region that
 * day, a flood, or the player's own watering. A crop ripens when its good days
 * add up, and withers if nobody brings it in within WITHER_DAYS; ash and
 * swarms ruin what grows under them. Nobody has to be there for a field to
 * grow, and the same field gives the same answer to anyone who looks.
 *
 * Mushroom spawn grows only underground, in the dark; algae only in a vat or
 * tank (a thing here with a tech or water-source tag). Harvests come from the
 * 'harvest' faucet with ids built from the plot and its round, and every
 * harvest gives a seed back.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { seasonOfDay, worldDay } from '../engine/calendar.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { v5 } from '../engine/powerplay.js';
import { int, stream } from '../engine/streams.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

export interface CropDef extends Entry { seed: string; yields: string; days: number; count: [number, number]; where: 'soil' | 'dark' | 'vat'; seasons: Record<string, number> }
export interface Planting { crop: string; day: number; by: string; water: number[]; round: number }
export type Growth = { state: 'growing' | 'ripe' | 'withered'; good: number; left: number; ripeDay: number | null };

/** A ripe crop left this many days withers. Watering counts this day and the next. Dry days still grow a little. */
export const WITHER_DAYS = 4, WATER_KEEPS = 2, DRY = 0.3;

const crops = (c: GameContext) => c.registry.all<CropDef>('crops');
const cropOfSeed = (c: GameContext, kind: string) => crops(c).find((C) => C.seed === kind) ?? null;
/** Clock time at noon of a world day (weather holds for six hours, so noon stands for the day). */
export const noonOf = (day: number) => WORLD_EPOCH_MS + realMsFor(day * 1440 + 720 - 360);

/** How fertile the ground of a room is for a crop (0: nothing grows). */
export function fertility(c: GameContext, C: CropDef, x: number, y: number, z: number): number {
  if (C.where === 'dark') return z < 0 ? 1 : 0;
  if (C.where === 'vat') return c.roomThings(x + ',' + y + ',' + z).some((o) => o.tags.includes('tech') || o.tags.includes('water-source')) ? 1 : 0;
  if (z !== 0) return 0;
  const rm = c.world.room(x, y, z);
  return (c.registry.get<{ id: string; fertility: number }>('soils', rm.biome)?.fertility) ?? 0;
}

/** How a planting is doing on a day: a pure function of the place, the days, the weather and the waterings. */
export function growth(c: GameContext, plotAt: string, P: Planting, today = worldDay(c.clock.now())): Growth {
  const C = c.registry.get<CropDef>('crops', P.crop);
  if (!C) return { state: 'withered', good: 0, left: 0, ripeDay: null };
  const [x, y, z] = plotAt.split(',').map(Number) as [number, number, number];
  const [rx, ry] = c.world.regionCoords(x, y);
  const soil = fertility(c, C, x, y, z);
  let good = 0;
  for (let d = P.day; d < today; d++) {
    const ds = c.disasters.at(rx, ry, d);
    if (C.where === 'soil' && ds.some((D) => D.def.crops === 'ruin')) return { state: 'withered', good, left: 0, ripeDay: null };
    const S = seasonOfDay(c.registry, d, c.version);
    const season = C.where === 'soil' ? (C.seasons[S?.id ?? ''] ?? 1) : 1;
    let wet = C.where === 'vat' || P.water.some((w) => d >= w && d < w + WATER_KEEPS);
    if (!wet && C.where === 'soil') wet = !!c.calendar.weather(rx, ry, noonOf(d))?.exposure?.includes('wet') || ds.some((D) => D.def.crops === 'water');
    if (!wet && C.where === 'dark') wet = true; // caves drip
    good += soil * season * (wet ? 1 : DRY);
    if (good >= C.days) {
      if (today - (d + 1) >= WITHER_DAYS) return { state: 'withered', good, left: 0, ripeDay: d + 1 };
      return { state: 'ripe', good, left: 0, ripeDay: d + 1 };
    }
    if (d - P.day > C.days * 8 + 40) break; // nothing can grow here
  }
  return { state: 'growing', good, left: Math.max(0, C.days - good), ripeDay: null };
}

/** Your plot in this room, and what is planted in it. */
function plotHere(c: GameContext): { o: Thing; P: Planting | null } | null {
  const o = c.roomThings(c.key()).find((t) => t.id.startsWith('plot:' + c.player.id + ':'));
  return o ? { o, P: (c.store.prop(o.id, 'crop') as Planting | null | undefined) ?? null } : null;
}

function plant(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('Nothing you plant here would grow.');
  ensureLife(c);
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const seeds = c.inventory().filter((o) => o.tags.includes('seed'));
  if (!seeds.length) return say('You have no seed to plant. Look for seeds in the wild or at a market.');
  const r = words.length ? c.resolve(words, seeds.map((o) => ({ o, where: 'inv' as const }))) : { list: [{ o: seeds[0]! }] };
  if ('err' in r) return say('You have no seed like that.');
  const seed = r.list[0]!.o, C = cropOfSeed(c, seed.kind);
  if (!C) return say('That won\'t grow into anything.');
  const [x, y, z] = c.pos();
  const soil = fertility(c, C, x, y, z);
  if (soil <= 0) return say(C.where === 'dark' ? 'It grows only in the dark, below ground.' : C.where === 'vat' ? 'It needs a vat or a tank of water to grow in.' : 'Nothing would grow in this ground.');
  const here = plotHere(c);
  if (here?.P && growth(c, c.key(), here.P).state !== 'withered') return say('Your plot here is already planted.');
  const day = worldDay(c.clock.now());
  let id = here?.o.id;
  if (!id) {
    const n = (c.player.tally?.plots ?? 0) + 1;
    (c.player.tally ??= {}).plots = n;
    id = 'plot:' + c.player.id + ':' + n;
    c.record({ op: 'spawn', id, kind: 'garden plot', at: c.key(), v: c.version, source: 'farm' });
  }
  const round = ((here?.P?.round ?? (c.store.prop(id, 'rounds') as number | undefined)) ?? 0) + 1;
  c.transfer(seed.id, c.invKey, id);
  c.record({ op: 'set', id, prop: 'crop', value: { crop: C.id, day, by: c.player.id, water: [], round } satisfies Planting });
  c.record({ op: 'set', id, prop: 'rounds', value: round });
  const rich = soil >= 0.9 ? 'The ground is rich.' : soil >= 0.6 ? 'The ground is fair.' : 'The ground is poor; it will be slow.';
  return say('You plant the ' + seed.name + '. ' + rich + ' Water it when the weather is dry.');
}

function water(c: GameContext): Line[] {
  if (!v5(c)) return say('There is nothing here to water.');
  const h = plotHere(c);
  if (!h?.P) return say('You have nothing planted here to water.');
  const day = worldDay(c.clock.now());
  if (h.P.water.includes(day)) return say('You have watered it today already.');
  const here = c.roomThings(c.key()).some((o) => o.tags.includes('water-source'));
  const full = c.inventory().find((o) => o.tags.includes('vessel') && c.store.prop(o.id, 'state') === 'full');
  if (!here && !full) return say('You need water: fill a flask or a bottle where there is water, or plant near a well.');
  if (!here && full) c.record({ op: 'set', id: full.id, prop: 'state', value: 'empty' });
  c.record({ op: 'set', id: h.o.id, prop: 'crop', value: { ...h.P, water: [...h.P.water.slice(-7), day] } });
  return say('You water the ' + cropWord(c, h.P) + '. The earth darkens and drinks.');
}

const cropWord = (c: GameContext, P: Planting) => { const C = c.registry.get<CropDef>('crops', P.crop); return C ? C.yields.replace(/^sheaf of /, '') : 'crop'; };

function harvest(c: GameContext): Line[] {
  if (!v5(c)) return say('There is nothing here to harvest.');
  const h = plotHere(c);
  if (!h?.P) return say('You have nothing planted here.');
  const C = c.registry.get<CropDef>('crops', h.P.crop)!;
  const g = growth(c, c.key(), h.P);
  if (g.state === 'growing') return say('The ' + cropWord(c, h.P) + ' isn\'t ripe yet.');
  c.record({ op: 'set', id: h.o.id, prop: 'crop', value: null });
  if (g.state === 'withered') return say('The ' + cropWord(c, h.P) + ' has withered; there is nothing to bring in. You clear the plot.');
  const [x, y, z] = c.pos();
  const soil = fertility(c, C, x, y, z);
  const r = stream(c.world.S, 'harvest', h.o.id, 'round:' + h.P.round);
  const n = Math.max(1, Math.round(C.count[0] + (C.count[1] - C.count[0]) * soil * (0.5 + 0.5 * (int(r, 0, 10) / 10))));
  const ids = [...Array.from({ length: n }, (_, k) => [String(k), C.yields]), ['seed', C.seed]] as [string, string][];
  for (const [k, kind] of ids) {
    const id = 'harvest:' + h.o.id + ':' + h.P.round + ':' + k;
    c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'harvest' });
    if (c.world.kindDef(kind).portable) c.transfer(id, c.key(), c.invKey);
  }
  recordDeed(c, 'harvest', n + ' ' + C.yields);
  return [{ t: 'text', s: 'You bring in ' + n + ' ' + (n > 1 ? plural(C.yields) : C.yields) + ', and keep ' + an(C.seed) + ' back for next time.' }, ...journalAdd(c, 'farm', 'Harvested ' + n + ' ' + C.yields + '.')];
}
const plural = (w: string) => w.startsWith('sheaf of') ? w.replace('sheaf', 'sheaves') : w.endsWith('o') ? w + 'es' : w + 's';

/** Every plot this player has planted (ids from the log). */
function plots(c: GameContext): { id: string; at: string; P: Planting | null }[] {
  const out: { id: string; at: string; P: Planting | null }[] = [];
  const pre = 'plot:' + c.player.id + ':';
  for (let n = 1; n <= (c.player.tally?.plots ?? 0); n++) {
    const id = pre + n, s = c.store.spawn(id);
    if (!s) continue;
    out.push({ id, at: c.store.locationOf(id) ?? (s as { at: string }).at, P: (c.store.prop(id, 'crop') as Planting | null | undefined) ?? null });
  }
  return out;
}

function cropsVerb(c: GameContext): Line[] {
  if (!v5(c)) return say('You have planted nothing.');
  const mine = plots(c).filter((p) => p.P);
  if (!mine.length) return say('You have nothing planted. Plant a seed in good ground and water it in dry weather.');
  const here = c.key();
  return mine.map((p) => {
    const g = growth(c, p.at, p.P!);
    const where = p.at === here ? 'here' : 'at ' + p.at.split(',').slice(0, 2).join(',');
    const what = cropWord(c, p.P!);
    return { t: 'text' as const, s: 'Your ' + what + ' ' + where + ': ' + (g.state === 'ripe' ? 'ripe, ready to harvest.' : g.state === 'withered' ? 'withered.' : 'growing, about ' + Math.ceil(g.left) + ' good day' + (Math.ceil(g.left) === 1 ? '' : 's') + ' to go.') };
  });
}

export const farmingSystem: System = {
  id: 'farming',
  description: 'Planting, watering and harvest; growth by days, season, weather and soil (stage 5).',
  actions: { plant, water: (c) => water(c), harvest: (c) => harvest(c), crops: (c) => cropsVerb(c) },
  present(c) {
    if (!v5(c)) return [];
    const h = plotHere(c);
    if (!h?.P) return [];
    const g = growth(c, c.key(), h.P);
    const w = cropWord(c, h.P);
    return [{ t: 'dim', s: g.state === 'ripe' ? 'Your ' + w + ' here is ripe.' : g.state === 'withered' ? 'Your ' + w + ' here has withered.' : 'Your ' + w + ' is growing here.' }];
  },
};

