/**
 * Travellers, the compute budget and coarse simulation (stage 4).
 *
 * Every version 4 settlement is home to a few near-player travellers
 * (packs/travellers): merchants, pilgrims and couriers who make a journey each
 * epoch (three world days) along the road to a neighbouring town and back.
 *
 * - Coarse: where a traveller is at any moment, and how their journey went
 *   (sold their load, or were robbed on the road), is a closed-form function of
 *   the seed, their id, the epoch and the saved history. Nobody needs to have
 *   watched, and the answer is the same whoever arrives first.
 * - Full: the travellers that matter most to a region right now (the compute
 *   budget) are stepped hour by hour like any other actor. The stepped agent
 *   follows the same plan, so a test can prove that full and coarse always
 *   agree, and a traveller's tier never changes who they are or where they go.
 * - Resolution: the first time anyone sees a traveller in an epoch, the
 *   outcome is written as a `resolve` delta, so it stays history even if later
 *   packs change the odds.
 *
 * Merchants carry goods (kinds tagged goods) from home and sell them where they
 * arrive, a finite stock. Robbed goods end up in the hoards of lairs nearby,
 * with their provenance.
 */
import type { GameContext } from './game.js';
import type { KindDef } from './types.js';
import type { Resolved, Registry } from './packs.js';
import type { Settlement } from './places.js';
import type { World } from './world.js';
import type { DeltaStore } from './deltas.js';
import { REGION_SIZE } from './world.js';
import { tierOf } from './tiers.js';
import { worldMinutes } from './clock.js';
import { draw, int, pick, pickWeighted, stream } from './streams.js';

/** World minutes in one journey epoch (three world days). */
export const EPOCH_MIN = 3 * 1440;
/** World minutes a traveller takes per room of road. */
export const STEP_MIN = 30;
/** World minutes a traveller stays at the far town. */
export const STAY_MIN = 480;
/** How many actors per region get full simulation. */
export const BUDGET_SLOTS = 4;

export interface TravellerDef {
  id: string; word: string; genres: string[]; weight: number; carries: 'goods' | 'faith' | 'news';
  beast: Record<string, string>;
  lines: { passing: string; home: string; trading: string; robbed: string; talk: string };
  [k: string]: unknown;
}

export interface Traveller {
  id: string; name: string; def: Resolved<TravellerDef>;
  home: Settlement; culture: string;
}

export type Phase = 'home' | 'out' | 'trading' | 'back' | 'robbed';
export interface Journey {
  epoch: number; dest: Settlement | null;
  /** Road cells from home to the destination (empty if staying home). */
  path: string[];
  depart: number; outcome: 'sold' | 'robbed' | 'home';
  /** Where on the path the robbery happened (index), if robbed. */
  robbedAt: number;
  goods: string | null; load: number;
}
export interface Whereabouts { phase: Phase; at: string; index: number; heading: 'out' | 'back' | null }

export function createTravellers(W: World, reg: Registry, store: DeltaStore) {
  const S = W.S;
  const memo = new Map<string, unknown>();
  function cached<T>(k: string, fn: () => T): T {
    if (memo.has(k)) return memo.get(k) as T;
    const v = fn();
    if (memo.size > 20000) memo.clear();
    memo.set(k, v);
    return v;
  }

  /** Travellers whose home is the settlement in a region (version 4 regions only). */
  function travellersOf(rx: number, ry: number): Traveller[] {
    return cached('tr' + rx + ',' + ry, () => {
      const v = W.region(rx, ry).v;
      if (v < 4) return [];
      const st = W.places.settlement(rx, ry);
      if (!st) return [];
      const defs = reg.at<TravellerDef>('travellers', v).filter((t) => t.genres.includes(st.genre));
      if (!defs.length) return [];
      const n = int(stream(S, 'traveller', st.id, 'count'), 1, 2);
      const out: Traveller[] = [];
      for (let i = 0; i < n; i++) {
        const id = 'trav:' + rx + ',' + ry + ':' + i;
        const C = W.society.cultureFor(rx, ry, stream(S, 'traveller', id, 'culture'));
        out.push({ id, name: W.society.personName(C, stream(S, 'traveller', id, 'name'), v), def: pickWeighted(stream(S, 'traveller', id, 'kind'), defs), home: st, culture: C.id });
      }
      return out;
    });
  }

  function byId(id: string): Traveller | null {
    const m = /^trav:(-?\d+),(-?\d+):(\d+)$/.exec(id);
    if (!m) return null;
    return travellersOf(Number(m[1]), Number(m[2])).find((t) => t.id === id) ?? null;
  }

  /** The road between two neighbouring settlements, from a to b (the same cells the map draws). */
  function road(a: Settlement, b: Settlement): string[] | null {
    const forward = a.rx < b.rx || (a.rx === b.rx && a.ry < b.ry);
    const cells = forward ? W.places.roadBetween(a, b) : W.places.roadBetween(b, a);
    if (!cells) return null;
    return forward ? cells : cells.slice().reverse();
  }

  /** Where a merchant can go: neighbouring settlements joined by a road. */
  function destinations(t: Traveller): { s: Settlement; path: string[] }[] {
    return cached('dest' + t.id, () => {
      const out: { s: Settlement; path: string[] }[] = [];
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
        const s = W.places.settlement(t.home.rx + dx, t.home.ry + dy);
        if (!s) continue;
        const p = road(t.home, s);
        if (p) out.push({ s, path: p });
      }
      return out;
    });
  }

  const goodsKinds = (genre: string, v: number) => reg.at<KindDef & { genres?: string[] }>('kinds', Math.max(4, v)).filter((k) => (k.tags ?? []).includes('goods') && (!k.genres || k.genres.includes(genre))).map((k) => k.id).sort();

  /** The plan for one epoch: drawn from the seed and the traveller's goal, overridden by saved history. */
  function journey(t: Traveller, epoch: number): Journey {
    return cached('j' + t.id + ':' + epoch, () => {
      const r = stream(S, 'journey', t.id, 'e' + epoch);
      const ds = destinations(t);
      const goods = t.def.carries === 'goods' ? goodsKinds(t.home.genre, W.region(t.home.rx, t.home.ry).v) : [];
      const j: Journey = { epoch, dest: null, path: [], depart: 0, outcome: 'home', robbedAt: -1, goods: null, load: 0 };
      if (!ds.length) return j;
      const d = pick(r, ds);
      j.dest = d.s; j.path = d.path;
      j.depart = int(r, 0, 720);
      j.goods = goods.length ? pick(r, goods) : null;
      j.load = j.goods ? int(r, 2, 4) : 0;
      const danger = t.home.genre === 'post-apocalypse' ? 0.15 : 0.07;
      const u = draw(S, 'journey', t.id, 'outcome:' + epoch);
      j.outcome = u < danger ? 'robbed' : 'sold';
      if (j.outcome === 'robbed') j.robbedAt = Math.max(1, Math.min(j.path.length - 2, Math.floor(draw(S, 'journey', t.id, 'where:' + epoch) * (j.path.length - 1))));
      // saved history wins: a resolved outcome, or a robbery by a player
      const saved = resolvedOutcome(t.id, epoch);
      if (saved) { j.outcome = saved.outcome; if (saved.outcome === 'robbed') j.robbedAt = Math.max(0, saved.index ?? j.robbedAt); }
      if (j.outcome === 'robbed' && j.robbedAt < 1) j.robbedAt = Math.min(1, j.path.length - 1);
      return j;
    });
  }

  function resolvedOutcome(id: string, epoch: number): { outcome: 'sold' | 'robbed'; index?: number } | null {
    for (const d of store.log) if (d.op === 'resolve' && d.actor === id && d.epoch === epoch) return { outcome: d.outcome as 'sold' | 'robbed', index: d.index as number | undefined };
    return null;
  }

  const epochOf = (nowMs: number) => Math.floor(worldMinutes(nowMs) / EPOCH_MIN);
  const minuteIn = (nowMs: number) => worldMinutes(nowMs) - epochOf(nowMs) * EPOCH_MIN;

  /** Coarse: where a traveller is at a moment, in closed form. */
  function whereAt(t: Traveller, nowMs: number): Whereabouts & { journey: Journey } {
    const j = journey(t, epochOf(nowMs));
    const m = minuteIn(nowMs);
    const home = t.home.x + ',' + t.home.y + ',0';
    const L = j.path.length - 1;
    const cell = (i: number) => j.path[i]! + ',0';
    if (!j.dest || m < j.depart) return { phase: 'home', at: home, index: 0, heading: null, journey: j };
    const tOut = m - j.depart;
    if (j.outcome === 'robbed') {
      const k = j.robbedAt;
      if (tOut < k * STEP_MIN) { const i = Math.floor(tOut / STEP_MIN); return { phase: 'out', at: cell(i), index: i, heading: 'out', journey: j }; }
      const tb = tOut - k * STEP_MIN;
      if (tb < STAY_MIN / 4) return { phase: 'robbed', at: cell(k), index: k, heading: null, journey: j };
      const i = k - Math.floor((tb - STAY_MIN / 4) / STEP_MIN);
      if (i > 0) return { phase: 'robbed', at: cell(i), index: i, heading: 'back', journey: j };
      return { phase: 'home', at: home, index: 0, heading: null, journey: j };
    }
    if (tOut < L * STEP_MIN) { const i = Math.floor(tOut / STEP_MIN); return { phase: 'out', at: cell(i), index: i, heading: 'out', journey: j }; }
    const tDest = tOut - L * STEP_MIN;
    if (tDest < STAY_MIN) return { phase: 'trading', at: cell(L), index: L, heading: null, journey: j };
    const tBack = tDest - STAY_MIN;
    if (tBack < L * STEP_MIN) { const i = L - Math.floor(tBack / STEP_MIN); return { phase: 'back', at: cell(i), index: i, heading: 'back', journey: j }; }
    return { phase: 'home', at: home, index: 0, heading: null, journey: j };
  }

  /**
   * Full: the same traveller stepped as an agent, dt world minutes at a time
   * from the start of the epoch. Each step applies one rule of its plan (wait,
   * walk, trade, turn back), carrying any time left over into the next state.
   * The tests prove it always agrees with the closed form (whereAt).
   */
  function stepped(t: Traveller, nowMs: number, dtMin = 10): { phase: Phase; at: string; index: number } {
    const j = journey(t, epochOf(nowMs)), end = minuteIn(nowMs);
    const home = t.home.x + ',' + t.home.y + ',0';
    if (!j.dest) return { phase: 'home', at: home, index: 0 };
    const L = j.path.length - 1, robbed = j.outcome === 'robbed', k = j.robbedAt;
    const cell = (i: number) => j.path[i]! + ',0';
    type St = 'home' | 'out' | 'trading' | 'robbed' | 'back' | 'robbedBack' | 'done';
    let st: St = j.depart <= 0 ? 'out' : 'home', since = 0, m = 0;
    while (m < end) {
      const step = Math.min(dtMin, end - m);
      m += step;
      if (st === 'home') { if (m >= j.depart) { st = 'out'; since = m - j.depart; } }
      else if (st !== 'done') since += step;
      for (;;) {
        if (st === 'out' && since >= (robbed ? k : L) * STEP_MIN) { since -= (robbed ? k : L) * STEP_MIN; st = robbed ? 'robbed' : 'trading'; continue; }
        if (st === 'trading' && since >= STAY_MIN) { since -= STAY_MIN; st = 'back'; continue; }
        if (st === 'robbed' && since >= STAY_MIN / 4) { since -= STAY_MIN / 4; st = 'robbedBack'; continue; }
        if (st === 'back' && since >= L * STEP_MIN) { st = 'done'; continue; }
        if (st === 'robbedBack' && since >= k * STEP_MIN) { st = 'done'; continue; }
        break;
      }
    }
    const step = Math.floor(since / STEP_MIN);
    switch (st) {
      case 'out': return { phase: 'out', at: cell(step), index: step };
      case 'trading': return { phase: 'trading', at: cell(L), index: L };
      case 'robbed': return { phase: 'robbed', at: cell(k), index: k };
      case 'back': return { phase: 'back', at: cell(L - step), index: L - step };
      case 'robbedBack': return { phase: 'robbed', at: cell(k - step), index: k - step };
      default: return { phase: 'home', at: home, index: 0 };
    }
  }

  /** Travellers near a cell (homes in this region and its neighbours) and where they are now. */
  function near(x: number, y: number, nowMs: number): { t: Traveller; w: Whereabouts & { journey: Journey } }[] {
    const rx = Math.floor(x / REGION_SIZE), ry = Math.floor(y / REGION_SIZE);
    const out: { t: Traveller; w: Whereabouts & { journey: Journey } }[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (W.region(rx + dx, ry + dy).v < 4) continue;
      for (const t of travellersOf(rx + dx, ry + dy)) {
        if (store.prop(t.id, 'dead')) continue;
        out.push({ t, w: whereAt(t, nowMs) });
      }
    }
    return out;
  }

  /** Who is in a room now. */
  function at(key: string, nowMs: number): { t: Traveller; w: Whereabouts & { journey: Journey } }[] {
    const [x, y, z] = key.split(',').map(Number) as [number, number, number];
    if (z !== 0) return [];
    return near(x, y, nowMs).filter((n) => n.w.at === key).sort((a, b) => (a.t.id < b.t.id ? -1 : 1));
  }

  /** The goods a merchant still has to sell in an epoch: their load less what has been bought (spawned). */
  function goodsLeft(t: Traveller, epoch: number): string[] {
    const j = journey(t, epoch);
    if (!j.goods || j.outcome === 'robbed') return [];
    const out: string[] = [];
    for (let k = 0; k < j.load; k++) { const id = 'goods:' + t.id + ':' + epoch + ':' + k; if (!store.spawn(id)) out.push(id); }
    return out;
  }

  /** Robbed journeys near a region in the last few epochs: where hoards get their provenance. */
  function robberiesNear(rx: number, ry: number, nowMs: number, epochs = 12): { t: Traveller; j: Journey; at: string }[] {
    const out: { t: Traveller; j: Journey; at: string }[] = [];
    const e0 = epochOf(nowMs);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (W.region(rx + dx, ry + dy).v < 4) continue;
      for (const t of travellersOf(rx + dx, ry + dy)) for (let e = e0 - epochs; e < e0; e++) {
        const j = journey(t, e);
        if (j.outcome === 'robbed' && j.goods) out.push({ t, j, at: j.path[j.robbedAt]! });
      }
    }
    return out.sort((a, b) => b.j.epoch - a.j.epoch || (a.t.id < b.t.id ? -1 : 1));
  }

  return { travellersOf, byId, journey, whereAt, stepped, near, at, goodsLeft, robberiesNear, epochOf, minuteIn, destinations };
}

export type Travellers = ReturnType<typeof createTravellers>;

/**
 * The compute budget: rank the actors that matter to a region right now.
 * Near players first, then those caught up in events (anything saved about
 * them), then those who hold power. The top BUDGET_SLOTS get full simulation.
 */
export function budget(c: GameContext, rx: number, ry: number): { id: string; score: number; tier: 'full' | 'coarse' }[] {
  const now = c.clock.now();
  const [px, py] = c.pos();
  const prx = Math.floor(px / REGION_SIZE), pry = Math.floor(py / REGION_SIZE);
  const rows: { id: string; score: number }[] = [];
  for (const { t, w } of c.travellers.near(rx * REGION_SIZE + 8, ry * REGION_SIZE + 8, now)) {
    const [x, y] = w.at.split(',').map(Number) as [number, number];
    const d = Math.max(Math.abs(x - px), Math.abs(y - py));
    let score = d === 0 ? 10 : Math.floor(x / REGION_SIZE) === prx && Math.floor(y / REGION_SIZE) === pry ? 5 : 1;
    if (c.store.changed(t.id) || c.store.log.some((dd) => dd.op === 'resolve' && dd.actor === t.id)) score += 2;
    if (w.phase === 'trading') score += 1;
    rows.push({ id: t.id, score });
  }
  const st = c.world.places.settlement(rx, ry);
  if (st) {
    const here = prx === rx && pry === ry;
    // A settlement person caught up in a world event (tier near-pc) gets more of the budget. Only read where the
    // player stands, so the budget never draws (and pins) a region nobody has seen.
    const a = here ? c.world.room(st.x, st.y, 0).actor : null;
    rows.push({ id: 'actor@' + st.x + ',' + st.y + ',0', score: 3 + (here ? 5 : 0) + (a && tierOf(c, a) === 'near-pc' ? 2 : 0) });
  }
  rows.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  return rows.map((r, i) => ({ ...r, tier: i < BUDGET_SLOTS ? 'full' : 'coarse' }));
}

