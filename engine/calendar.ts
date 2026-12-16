/**
 * Time as an input (generator version 3): seasons, weather, light and hazard zones.
 *
 * None of this is stored. Each answer is a function of the seed, the place and
 * the world clock, so everyone in a region sees the same sky at the same time:
 *
 *   season  = f(world day)
 *   weather = f(seed, region, 6-hour block)          stream 'weather'
 *   light   = f(hour, weather, depth, light sources)
 *   hazard  = f(seed, hazard id, cell)                its own noise field
 *
 * Every draw is on a stream of its own, so adding a weather or a hazard never
 * moves another draw. Regions pinned before version 3 have no weather or
 * hazards (their play is unchanged).
 */
import { fbm } from './noise.js';
import { draw, pickWeighted, streamSeed } from './streams.js';
import { worldMinutes, phaseOf, type Phase } from './clock.js';
import type { Registry, Resolved } from './packs.js';
import type { HazardDef, SeasonDef, WeatherDef } from './types.js';
import type { World } from './world.js';

/** World days in a season. 12 world days = 24 real hours, so each real day brings a new season. */
export const SEASON_DAYS = 12;
/** Weather holds for a 6-hour block of world time. */
export const WEATHER_BLOCK_MIN = 6 * 60;

export const worldDay = (clockMs: number) => Math.floor(worldMinutes(clockMs) / 1440);

export function seasonOf(reg: Registry, clockMs: number, v = 3): Resolved<SeasonDef> | null {
  return seasonOfDay(reg, worldDay(clockMs), v);
}
export function seasonOfDay(reg: Registry, day: number, v = 3): Resolved<SeasonDef> | null {
  const ss = reg.at<SeasonDef>('seasons', v).slice().sort((a, b) => a.order - b.order);
  if (!ss.length) return null;
  const n = Math.floor(day / SEASON_DAYS);
  return ss[((n % ss.length) + ss.length) % ss.length]!;
}

export type Light = 'bright' | 'dim' | 'dark';

/** Version 30: weather fronts (see wkey in createCalendar). */
export const FRONT_V = 30, FRONT = 3;

export function createCalendar(W: World, reg: Registry) {
  const S = W.S;
  const N = 16;

  /** Version 30: weather comes in fronts of FRONT x FRONT regions, so one step doesn't take you from a storm to a clear sky.
   * Neighbouring regions share the draw; each still picks only the weather its own climate allows. */
  const wkey = (rx: number, ry: number, v: number): string => v >= FRONT_V ? 'front:' + Math.floor(rx / FRONT) + ',' + Math.floor(ry / FRONT) : rx + ',' + ry;

  /** The raw weather draw for a region and block (before persistence). */
  function rawWeather(rx: number, ry: number, block: number, v: number): Resolved<WeatherDef> | null {
    const cx = rx * N + 8, cy = ry * N + 8;
    const f = W.fields(cx, cy);
    const season = seasonOfDay(reg, Math.floor((block * WEATHER_BLOCK_MIN) / 1440), v);
    const t = f.temp + (season?.temp ?? 0);
    const bl = W.genres.blend(cx, cy, v);
    const opts = reg.at<WeatherDef>('weather', v).filter((w) =>
      (!w.genres || (bl && w.genres.includes(bl.top))) &&
      (!w.temp || (t >= w.temp[0] && t <= w.temp[1])) &&
      (!w.moist || (f.moist >= w.moist[0] && f.moist <= w.moist[1])));
    if (!opts.length) return null;
    return pickWeighted(W.streamFor('weather', wkey(rx, ry, v), 'block:' + block), opts);
  }

  /** The weather over a region now. Weather often holds from one block to the next. */
  function weather(rx: number, ry: number, clockMs: number): Resolved<WeatherDef> | null {
    const v = W.region(rx, ry).v;
    if (v < 3) return null;
    const block = Math.floor(worldMinutes(clockMs) / WEATHER_BLOCK_MIN);
    const keep = draw(S, 'weather', wkey(rx, ry, v), 'keep:' + block) < 0.45;
    return rawWeather(rx, ry, keep ? block - 1 : block, v);
  }

  /** How bright a place is: the hour, the weather, depth, and any light carried or here. */
  function light(x: number, y: number, z: number, clockMs: number, lit: boolean): Light {
    if (lit) return z < 0 ? 'dim' : 'bright';
    if (z < 0) return 'dark';
    const ph: Phase = phaseOf(Math.floor(worldMinutes(clockMs) / 60) % 24);
    const [rx, ry] = W.regionCoords(x, y);
    const w = weather(rx, ry, clockMs);
    const dim = (ph === 'night' ? 2 : ph === 'day' ? 0 : 1) + (w?.dim ?? 0);
    return dim >= 3 ? 'dark' : dim >= 1 ? 'dim' : 'bright';
  }

  // a room's hazard reads only the seed, the room and its region's version, so it is kept per room
  const hazards = new Map<string, Resolved<HazardDef> | null>();
  /** The hazard zone a cell lies in, if any (version 3 regions only). */
  function hazardAt(x: number, y: number, z: number): Resolved<HazardDef> | null {
    const R = W.regionOf(x, y);
    const k = x + ',' + y + ',' + z + '@' + R.v;
    let h = hazards.get(k);
    if (h === undefined) { h = hazardOf(x, y, z, R.v); if (hazards.size > 100000) hazards.clear(); hazards.set(k, h); }
    return h;
  }

  function hazardOf(x: number, y: number, z: number, v: number): Resolved<HazardDef> | null {
    const R = { v };
    if (R.v < 3 || z > 0) return null;
    const b = W.room(x, y, z).biome;
    const bl = W.genres.blend(x, y, R.v);
    if (W.lawAt(x, y) === 'sanctuary') return null;
    // people settle where the land lets them live: no hazard inside a settlement
    if (z === 0 && W.places.settlementAt(x, y)) return null;
    for (const h of reg.at<HazardDef>('hazards', R.v)) {
      if (h.genres && !(bl && h.genres.includes(bl.top))) continue;
      if (h.biomes && !h.biomes.includes(b)) continue;
      if (fbm(streamSeed(S, 'hazard', h.id, 'field'), x / 7, y / 7) > h.threshold) return h;
    }
    return null;
  }

  return { weather, light, hazardAt, season: (clockMs: number, v = 3) => seasonOf(reg, clockMs, v) };
}

export type Calendar = ReturnType<typeof createCalendar>;
