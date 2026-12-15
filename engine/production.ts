/**
 * Production chains (stage 6, settlements in regions pinned at version 6 or later).
 *
 * Every settlement keeps a few producers (packs/producers): a farm makes food
 * and needs water and tools, a smithy makes tools and needs metal and fuel.
 * A need is met by a producer of that good in the settlement itself or in a
 * settlement within TRADE_RANGE regions, or by the producer's alternative good.
 * When drawn, a settlement adds a small fallback producer (it needs nothing) for
 * any need that would otherwise have only one source, so that no single broken
 * link can stop a chain: that is the stage 6 gate.
 *
 * Everything is a pure function of the seed, the day and the deltas:
 *  - which producers a settlement has: the `production` stream of its id;
 *  - a producer is broken from the day someone wrecks it (`broke:<n>` on
 *    `prod:<settlement>:<producer>`) until locals mend it REPAIR_DAYS later, or
 *    until someone repairs it sooner (`mended:<n>`);
 *  - a producer is idle on a day when a need has had no working source for the
 *    BUFFER_DAYS before it (its stores ran dry).
 * Nothing is ticked: an empty world for a year is one call.
 *
 * Readers: shop prices (scarcity of a good's tags), the `goods` verb, people
 * who talk about the trade, sabotage and repair.
 * Secret facts: none (what a town makes is plain to see).
 */
import type { GameContext } from './game.js';
import type { Entry } from './packs.js';
import type { Settlement } from './places.js';
import { pickWeighted, stream, int } from './streams.js';

export const PRODUCTION_V = 6;
/** Regions (Chebyshev) a settlement trades across for what it needs. */
export const TRADE_RANGE = 2;
/** Days a producer works on from its stores after its last source stops. */
export const BUFFER_DAYS = 2;
/** Days until the locals mend a wrecked producer by themselves. */
export const REPAIR_DAYS = 5;
/** How many producers a settlement draws, before fallbacks. */
/** The id whose props list every break (`<producer id>:<n>` to the day), so readers can skip quiet worlds. */
export const BREAKS = 'prod:breaks';
export const MIN_PRODUCERS = 3, MAX_PRODUCERS = 5;

export interface GoodDef extends Entry { word: string; tags: string[]; fallback: string }
export interface ProducerDef extends Entry {
  word: string; makes: string; needs: string[];
  genres?: string[]; weight?: number; fallback?: boolean;
  /** A need that another good can stand in for (smelters burn timber when fuel is short). */
  alt?: Record<string, string>;
}

export interface Producer { id: string; set: string; def: ProducerDef; rx: number; ry: number; name: string }

export interface ProductionApi {
  /** The producers of the settlement in region (rx, ry), if it is a version 6 settlement. */
  producersOf(rx: number, ry: number): Producer[];
  /** Every producer of a good that a settlement can draw on (its own first). */
  sourcesOf(rx: number, ry: number, good: string): Producer[];
  broken(p: Producer, day: number): { since: number; until: number } | null;
  /** Working on this day: not broken, and every need met within the buffer. */
  working(p: Producer, day: number): boolean;
  /** Working sources of a good for a settlement on a day. */
  supply(rx: number, ry: number, good: string, day: number): number;
}

const cache = new WeakMap<object, Map<string, Producer[]>>();

/**
 * Generator v13: supply that comes from outside the chain (freight a player hauled in). Each hook says whether a
 * good reached a settlement within the stores' buffer before a day; a delivery counts as one working source. Hooks
 * read only props, so the chain stays a pure function of the seed, the day and the deltas.
 */
export const supplyHooks: ((c: GameContext, rx: number, ry: number, good: string, day: number) => number)[] = [];

export function production(c: GameContext): ProductionApi {
  const W = c.world, reg = c.registry, S = W.S;
  let base = cache.get(W);
  if (!base) cache.set(W, (base = new Map()));
  const settle = (rx: number, ry: number): Settlement | null => (W.region(rx, ry).v >= PRODUCTION_V ? W.places.settlement(rx, ry) : null);

  /** The producers a settlement draws by itself, before fallbacks. */
  function drawn(rx: number, ry: number): Producer[] {
    const k = 'd' + rx + ',' + ry;
    const hit = base!.get(k);
    if (hit) return hit;
    const s = settle(rx, ry);
    const out: Producer[] = [];
    if (s) {
      const r = stream(S, 'production', s.id, 'producers');
      const pool = reg.all<ProducerDef>('producers').filter((p) => !p.fallback && (!p.genres || p.genres.includes(s.genre)));
      const n = int(r, MIN_PRODUCERS, MAX_PRODUCERS);
      const left = [...pool];
      while (out.length < n && left.length) {
        const P = pickWeighted(r, left);
        left.splice(left.indexOf(P), 1);
        out.push({ id: 'prod:' + s.id + ':' + P.id, set: s.id, def: P, rx, ry, name: P.word });
      }
    }
    base!.set(k, out);
    return out;
  }
  const near = (rx: number, ry: number) => {
    const out: [number, number][] = [];
    for (let dx = -TRADE_RANGE; dx <= TRADE_RANGE; dx++) for (let dy = -TRADE_RANGE; dy <= TRADE_RANGE; dy++) if (dx || dy) out.push([rx + dx, ry + dy]);
    return out;
  };
  /** Sources of a good among drawn producers only (no fallbacks): what redundancy counts. */
  const drawnSources = (rx: number, ry: number, good: string) => [drawn(rx, ry), ...near(rx, ry).map(([x, y]) => drawn(x, y))].flat().filter((p) => p.def.makes === good);

  function producersOf(rx: number, ry: number): Producer[] {
    const k = 'p' + rx + ',' + ry;
    const hit = base!.get(k);
    if (hit) return hit;
    const own = drawn(rx, ry);
    const out = [...own];
    const s = own[0] ? settle(rx, ry) : null;
    if (s) {
      // every need keeps two sources: add the good's fallback where there would be fewer
      for (const p of own) for (const g of p.def.needs) {
        const alt = p.def.alt?.[g];
        const n = drawnSources(rx, ry, g).length + (alt ? drawnSources(rx, ry, alt).length : 0) + out.filter((q) => q.def.fallback && q.def.makes === g).length;
        if (n >= 2) continue;
        const G = reg.get<GoodDef>('goods', g);
        const F = G ? reg.get<ProducerDef>('producers', G.fallback) : undefined;
        if (!F) continue;
        for (let i = n; i < 2; i++) {
          const id = 'prod:' + s.id + ':' + F.id + (i > n ? ':' + i : '');
          if (!out.some((q) => q.id === id)) out.push({ id, set: s.id, def: F, rx, ry, name: F.word });
        }
      }
    }
    base!.set(k, out);
    return out;
  }

  function sourcesOf(rx: number, ry: number, good: string): Producer[] {
    return [producersOf(rx, ry), ...near(rx, ry).map(([x, y]) => producersOf(x, y))].flat().filter((p) => p.def.makes === good);
  }

  function broken(p: Producer, day: number): { since: number; until: number } | null {
    const ev = c.store.propsOf(p.id);
    if (!ev.length) return null;
    const breaks = ev.filter(([k]) => k.startsWith('broke:')).map(([k, v]) => ({ n: k.slice(6), day: v as number }));
    for (const b of breaks) {
      const mended = c.store.prop(p.id, 'mended:' + b.n) as number | undefined;
      const until = Math.min(b.day + REPAIR_DAYS, mended ?? Infinity);
      if (day >= b.day && day < until) return { since: b.day, until };
    }
    return null;
  }

  const memo = new Map<string, boolean>();
  /** Every break ever recorded (`prod:breaks` lists them), so a world with none costs nothing. */
  const breakDays = c.store.propsOf(BREAKS).map(([, v]) => v as number);
  const anyBreak = (day: number) => breakDays.some((b) => b <= day && b + REPAIR_DAYS + 2 * BUFFER_DAYS >= day);
  function working(p: Producer, day: number, depth = 0): boolean {
    if (broken(p, day)) return false;
    if (!p.def.needs.length) return true;
    // a need fails only when every source of it (and of its stand-in) was down for the whole buffer
    const k = p.id + '@' + day;
    const hit = memo.get(k);
    if (hit !== undefined) return hit;
    // nothing wrecked anywhere within the window: everyone works (the common case, and cheap)
    if (!anyBreak(day)) return true;
    const outside = (g: string, t: number) => supplyHooks.reduce((n, h) => n + h(c, p.rx, p.ry, g, t), 0) > 0;
    // shortages carry two links down the chain; past that the stores and other trade carry it
    if (depth >= 2) return true;
    memo.set(k, true);
    let ok = true;
    for (const g of p.def.needs) {
      const srcs = [...sourcesOf(p.rx, p.ry, g), ...(p.def.alt?.[g] ? sourcesOf(p.rx, p.ry, p.def.alt[g]!) : [])].filter((q) => q.id !== p.id);
      let fed = false;
      for (let t = day - BUFFER_DAYS; t < day && !fed; t++) fed = outside(g, t) || srcs.some((q) => (c.store.changed(q.id) || q.def.needs.length ? working(q, t, depth + 1) : true));
      if (!fed) { ok = false; break; }
    }
    memo.set(k, ok);
    return ok;
  }

  function supply(rx: number, ry: number, good: string, day: number): number {
    return sourcesOf(rx, ry, good).filter((q) => working(q, day)).length + supplyHooks.reduce((n, h) => n + h(c, rx, ry, good, day), 0);
  }

  return { producersOf, sourcesOf, broken, working: (p, d) => working(p, d), supply };
}

/** How short a good is in a settlement today, as a price multiplier: plenty is cheaper, none dearer. */
export function goodsScarcity(made: boolean, supply: number): number {
  if (supply === 0) return 1.6;
  if (made) return 0.9;
  return supply === 1 ? 1.2 : 1;
}
