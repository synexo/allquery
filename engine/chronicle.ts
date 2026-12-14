/**
 * The chronicle (stage 4): a world that keeps running with nobody in it.
 *
 * The big, slow things (rulers, relations between factions, wars, the fortunes
 * of realms, epidemics) run coarsely and are pure functions of the seed, the
 * world day and the saved history, so they come out the same whoever looks
 * first and however often the clock was ticked. The small things (which
 * villager is ill today) are resolved lazily from those coarse outcomes when
 * someone looks.
 *
 * `worldTick` is the world clock's heartbeat: it writes notable events of the
 * realms in play (crownings, wars, peace, outbreaks) to the log as `history`
 * deltas, once each, so what a player was told stays history even if later
 * packs change the odds. It never needs a player to be present.
 *
 * Every draw is at the fixed society version, on streams named here.
 */
import type { Registry, Resolved } from './packs.js';
import type { DeltaStore } from './deltas.js';
import { type Society, type Realm, REALM_SIZE, SOCIETY_V } from './society.js';
import { draw, int, pick, stream } from './streams.js';
import { SEASON_DAYS, worldDay } from './calendar.js';

export const YEAR_DAYS = SEASON_DAYS * 4;
/** Days for a disease to travel one region along the roads, by how it spreads. */
export const SPREAD_DAYS: Record<string, number> = { air: 2, touch: 2, water: 3, bite: 4, data: 1, belief: 1 };
/** How many years a realm's relations look back (the walk starts at the world's first year). */
const RELATION_CLAMP = 3;

export interface DiseaseDef {
  id: string; word: string; genres: string[]; transmission: string[]; chance: number; days: number; reach: number; severity: number;
  symptoms: Record<string, number>; line: string; catch: string; sick: string; cure: string[];
  [k: string]: unknown;
}

export interface Ruler {
  realm: string; n: number; name: string; title: string; from: number; to: number;
  /** Version 5 realms: how the reign began (an heir, a coup, a claim on an empty throne). */
  how?: 'heir' | 'coup' | 'claim';
  /** A player who holds the throne (their name is read when shown, never stored). */
  player?: string;
  /** The throne stands empty: the fallen ruler, how they fell, and the heir who will be crowned if nobody claims it. */
  vacant?: { fallen: string; how: string; heir: string; by: string };
}
/** Days an empty throne waits for a claimant before the heir is crowned. */
export const VACANCY_DAYS = 3;
/** Chance a reign in a version 5 realm began with a coup. */
export const COUP_CHANCE = 0.2;
/** A throne event (props on `throne:<realm>`): a reign that fell, and a claim on the empty throne after it. */
export interface ThroneFell { day: number; by: string; how: string }
export interface ThroneClaim { day: number; by: string; title: string }
export interface Outbreak { id: string; disease: Resolved<DiseaseDef>; realm: string; origin: [number, number]; start: number }
export interface HistoryEntry { realm: string; day: number; kind: 'crowned' | 'fell' | 'war' | 'peace' | 'outbreak'; text: string; key: string }

export function createChronicle(S: number, reg: Registry, society: Society) {
  const memo = new Map<string, unknown>();
  function cached<T>(k: string, fn: () => T): T {
    if (memo.has(k)) return memo.get(k) as T;
    const v = fn();
    if (memo.size > 20000) memo.clear();
    memo.set(k, v);
    return v;
  }

  // ---------- rulers ----------
  /** Reign lengths in days, from reign 0 (which began before the world's first day). */
  const reignLength = (realm: string, n: number) => int(stream(S, 'reign', realm, 'length:' + n), 2 * YEAR_DAYS, 8 * YEAR_DAYS);
  function reignStart0(realm: string): number { return -int(stream(S, 'reign', realm, 'offset'), 1, reignLength(realm, 0) - 1); }

  function rulerOn(R: Realm, day: number): Ruler {
    let n = 0, from = reignStart0(R.id);
    for (;;) {
      const len = reignLength(R.id, n);
      if (day < from + len || n > 10000) break;
      from += len; n++;
    }
    return ruler(R, n, from);
  }
  function ruler(R: Realm, n: number, from: number): Ruler {
    const r = stream(S, 'reign', R.id, 'ruler:' + n);
    const alt = r() < 0.5;
    const name = society.personName(R.culture, r);
    return { realm: R.id, n, name, title: (alt ? R.government.rulerAlt : R.government.ruler), from, to: from + reignLength(R.id, n) };
  }

  /**
   * Who holds a realm's throne on a day, with what players did to it (version 5
   * realms). The closed-form reigns stand until a reign falls (`fell:<n>` on
   * `throne:<realm>`): the throne stands empty for VACANCY_DAYS, then goes to
   * whoever claimed it (`claim:<n>`), or else to the heir, and the closed form
   * carries on from there. A reign in a version 5 realm may have begun by a coup
   * (its own stream), which changes how history tells it, not when. Realms drawn
   * before version 5 answer exactly as rulerOn.
   */
  function rulerAt(R: Realm, day: number, store?: { propsOf(id: string): [string, unknown][] }): Ruler {
    if (R.v < 5) return rulerOn(R, day);
    const coup = (n: number) => n > 0 && draw(S, 'coup', R.id, 'reign:' + n) < COUP_CHANCE;
    const named = (r: Ruler): Ruler => ({ ...r, how: coup(r.n) ? 'coup' : 'heir' });
    const ev = new Map(store ? store.propsOf('throne:' + R.id) : []);
    const falls = [...ev.entries()].filter(([k]) => k.startsWith('fell:')).map(([, v]) => v as ThroneFell).sort((a, b) => a.day - b.day);
    if (!falls.length) return named(rulerOn(R, day));
    let cur = named(rulerOn(R, Math.min(day, falls[0]!.day)));
    for (let guard = 0; guard < 100000; guard++) {
      const f = ev.get('fell:' + cur.n) as ThroneFell | undefined;
      if (f && f.day >= cur.from && f.day < cur.to) {
        if (day < f.day) return { ...cur, to: f.day };
        const cl = ev.get('claim:' + cur.n) as ThroneClaim | undefined;
        const end = cl && cl.day < f.day + VACANCY_DAYS ? cl.day : f.day + VACANCY_DAYS;
        const heir = ruler(R, cur.n + 1, end);
        if (day < end) return { realm: R.id, n: cur.n, name: 'the regency council', title: 'regents for the empty throne', from: f.day, to: end, vacant: { fallen: cur.player ? '{player:' + cur.player + '}' : cur.name, how: f.how, heir: heir.name, by: f.by } };
        cur = cl && cl.day === end
          ? { realm: R.id, n: cur.n + 1, name: '{player:' + cl.by + '}', title: cl.title, from: end, to: Infinity, how: 'claim', player: cl.by }
          : { ...heir, how: 'heir' };
        continue;
      }
      if (day < cur.to) return cur;
      cur = named(ruler(R, cur.n + 1, cur.to));
    }
    return cur;
  }

  // ---------- relations, wars and fortune ----------
  const yearOf = (day: number) => Math.floor(day / YEAR_DAYS);
  function baseRelation(a: Record<string, number>, b: Record<string, number>): number {
    let dot = 0;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) dot += (a[k] ?? 0) * (b[k] ?? 0);
    return Math.max(-2, Math.min(2, Math.round(dot / 3)));
  }
  /** How two factions feel about each other in a year, -3 (war) to 3 (allies). A seeded walk from their values. */
  function relation(fa: string, fb: string, year: number): number {
    if (fa === fb) return RELATION_CLAMP;
    const [a, b] = fa < fb ? [fa, fb] : [fb, fa];
    return cached('rel' + a + '|' + b + '|' + year, () => {
      const A = society.faction(a), B = society.faction(b);
      if (!A || !B) return 0;
      let r = baseRelation(A.weights, B.weights);
      for (let y = 0; y <= Math.max(0, year); y++) {
        const u = draw(S, 'relation', a + '|' + b, 'year:' + y);
        r += u < 0.2 ? -1 : u > 0.8 ? 1 : 0;
        r = Math.max(-RELATION_CLAMP, Math.min(RELATION_CLAMP, r));
      }
      return r;
    });
  }
  const neighbours = (R: Realm) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => society.realmAt(R.bx + dx!, R.by + dy!));
  /** Realms this realm is at war with on a day (neighbours whose relation has fallen to -3). */
  function warsOf(R: Realm, day: number): Realm[] {
    const y = yearOf(day);
    return neighbours(R).filter((o) => relation(R.faction, o.faction, y) <= -RELATION_CLAMP);
  }

  // ---------- epidemics ----------
  function outbreaksOf(R: Realm, season: number): Outbreak[] {
    return cached('ob' + R.id + ':' + season, () => {
      const out: Outbreak[] = [];
      for (const D of reg.at<DiseaseDef>('diseases', R.v)) {
        if (!D.genres.includes(R.genre)) continue;
        if (draw(S, 'epidemic:' + D.id, R.id, 'season:' + season) >= D.chance / 3) continue;
        const start = season * SEASON_DAYS + int(stream(S, 'epidemic:' + D.id, R.id, 'start:' + season), 0, SEASON_DAYS - 1);
        out.push({ id: D.id + '@' + R.id + ':' + season, disease: D, realm: R.id, origin: R.seat, start });
      }
      return out;
    });
  }
  const spreadOf = (D: DiseaseDef) => Math.min(...D.transmission.map((t) => SPREAD_DAYS[t] ?? 2));
  /** Epidemics raging in a region on a day: each spreads from its realm's seat one region per few days, then burns out. */
  function epidemicsAt(rx: number, ry: number, day: number): { outbreak: Outbreak; since: number; until: number }[] {
    const out: { outbreak: Outbreak; since: number; until: number }[] = [];
    const bx = Math.floor(rx / REALM_SIZE), by = Math.floor(ry / REALM_SIZE);
    const season = Math.floor(day / SEASON_DAYS);
    for (let dbx = -2; dbx <= 2; dbx++) for (let dby = -2; dby <= 2; dby++) {
      const R = society.realmAt(bx + dbx, by + dby);
      for (let s = season - 3; s <= season; s++) for (const ob of outbreaksOf(R, s)) {
        const hops = Math.max(Math.abs(rx - ob.origin[0]), Math.abs(ry - ob.origin[1]));
        if (hops > ob.disease.reach) continue;
        const since = ob.start + hops * spreadOf(ob.disease);
        const until = since + ob.disease.days;
        if (day >= since && day < until) out.push({ outbreak: ob, since, until });
      }
    }
    return out.sort((a, b) => (a.outbreak.id < b.outbreak.id ? -1 : 1));
  }
  /** Lazy resolution: is this person ill today? Drawn from the epidemics here, the day and their id. */
  function illness(personId: string, rx: number, ry: number, day: number): Resolved<DiseaseDef> | null {
    for (const e of epidemicsAt(rx, ry, day)) {
      if (draw(S, 'illness', personId, e.outbreak.id + ':' + day) < 0.15 * e.outbreak.disease.severity) return e.outbreak.disease;
    }
    return null;
  }

  /** A realm's fortunes, about 0.5 (ruin) to 1.5 (golden age): slow seeded drift, less in war and plague. */
  function fortune(R: Realm, day: number): number {
    const season = Math.floor(day / SEASON_DAYS);
    const a = draw(S, 'fortune', R.id, 'season:' + season), b = draw(S, 'fortune', R.id, 'season:' + (season + 1));
    const t = (day - season * SEASON_DAYS) / SEASON_DAYS;
    let f = 1 + 0.3 * ((a + (b - a) * t) - 0.5);
    f -= 0.15 * warsOf(R, day).length;
    const [sx, sy] = R.seat;
    for (const e of epidemicsAt(sx, sy, day)) f -= 0.05 * e.outbreak.disease.severity;
    return Math.round(Math.max(0.5, Math.min(1.5, f)) * 100) / 100;
  }

  /** What one realm's chronicle says happened on the days from..to (inclusive), in order. */
  function events(R: Realm, from: number, to: number, store?: { propsOf(id: string): [string, unknown][] }): HistoryEntry[] {
    const out: HistoryEntry[] = [];
    // crownings
    if (R.v >= 5) {
      // version 5 realms: coups, fallen rulers, empty thrones and claims
      let rl = rulerAt(R, from, store);
      for (let guard = 0; guard < 10000; guard++) {
        if (rl.from >= from && rl.from <= to) {
          if (rl.vacant) out.push({ realm: R.id, day: rl.from, kind: 'fell', key: 'fell:' + rl.n, text: cap(rl.vacant.fallen) + ' ' + (rl.vacant.how === 'abdicated' ? 'gave up the throne' : rl.vacant.how === 'died' ? 'died' : 'was slain') + ', and the throne of ' + R.name + ' stood empty.' });
          else if (rl.how === 'claim') out.push({ realm: R.id, day: rl.from, kind: 'crowned', key: 'crowned:' + rl.n, text: cap(rl.name) + ' claimed the empty throne and was crowned ' + rl.title + ' of ' + R.name + '.' });
          else if (rl.how === 'coup') out.push({ realm: R.id, day: rl.from, kind: 'crowned', key: 'crowned:' + rl.n, text: cap(rl.name) + ' seized the throne of ' + R.name + ' in a coup and took the title of ' + rl.title + '.' });
          else out.push({ realm: R.id, day: rl.from, kind: 'crowned', key: 'crowned:' + rl.n, text: cap(rl.name) + ' was crowned ' + rl.title + ' of ' + R.name + '.' });
        }
        if (rl.to > to) break;
        rl = rulerAt(R, rl.to, store);
      }
    } else for (let rl = rulerOn(R, from); ;) {
      if (rl.from >= from && rl.from <= to) out.push({ realm: R.id, day: rl.from, kind: 'crowned', key: 'crowned:' + rl.n, text: cap(rl.name) + ' was crowned ' + rl.title + ' of ' + R.name + '.' });
      if (rl.to > to) break;
      rl = ruler(R, rl.n + 1, rl.to);
    }
    // wars and peace, at the turn of each year
    for (let y = Math.max(1, yearOf(from)); y <= yearOf(to); y++) {
      const day = y * YEAR_DAYS;
      if (day < from || day > to) continue;
      for (const o of neighbours(R)) {
        const now = relation(R.faction, o.faction, y), before = relation(R.faction, o.faction, y - 1);
        if (now <= -RELATION_CLAMP && before > -RELATION_CLAMP) out.push({ realm: R.id, day, kind: 'war', key: 'war:' + o.id + ':' + y, text: 'War broke out between ' + R.name + ' and ' + o.name + '.' });
        if (now > -RELATION_CLAMP && before <= -RELATION_CLAMP) out.push({ realm: R.id, day, kind: 'peace', key: 'peace:' + o.id + ':' + y, text: R.name + ' made peace with ' + o.name + '.' });
      }
    }
    // outbreaks that began in the realm
    for (let s = Math.floor(from / SEASON_DAYS); s <= Math.floor(to / SEASON_DAYS); s++) for (const ob of outbreaksOf(R, s)) {
      if (ob.start >= from && ob.start <= to) out.push({ realm: R.id, day: ob.start, kind: 'outbreak', key: 'outbreak:' + ob.id, text: cap(ob.disease.word) + ' broke out in ' + R.name + '.' });
    }
    return out.sort((a, b) => a.day - b.day || (a.key < b.key ? -1 : 1));
  }

  /**
   * The world clock's tick: write the notable events of every realm in play
   * (realms with a pinned region, and their neighbours) up to now, once each.
   * Idempotent: ticking twice, or ticking every day instead of once a year,
   * writes the same history.
   */
  function worldTick(store: DeltaStore, nowMs: number, gv: number): number {
    const today = worldDay(nowMs);
    const done = new Set<string>();
    for (const d of store.log) if (d.op === 'history') { const h = d as unknown as HistoryEntry; done.add(h.realm + '|' + h.key); }
    const realms = new Map<string, Realm>();
    let first = Infinity;
    for (const d of store.log) if (d.op === 'pin' && Number((d as { v?: number }).v) >= SOCIETY_V && !String((d as { region: string }).region).startsWith('realm:')) {
      const [rx, ry] = String((d as { region: string }).region).split(',').map(Number) as [number, number];
      const R = society.realmOf(rx, ry);
      for (const o of [R, ...neighbours(R)]) realms.set(o.id, o);
      first = Math.min(first, worldDay(d.t ?? 0));
    }
    if (!realms.size) return 0;
    let n = 0;
    // history is written from two years before anyone first came, so ticking daily or once a decade writes the same
    const from = first - 2 * YEAR_DAYS;
    for (const R of [...realms.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      for (const e of events(R, from, today, store)) {
        if (done.has(R.id + '|' + e.key)) continue;
        store.record({ op: "history", realm: R.id, day: e.day, kind: e.kind, key: e.key, text: e.text }, 'world', nowMs, gv);
        done.add(R.id + '|' + e.key);
        n++;
      }
    }
    return n;
  }

  /** Recorded history for a realm (newest last). */
  function recorded(store: DeltaStore, realm: string): HistoryEntry[] {
    return store.log.filter((d) => d.op === 'history' && (d as { realm?: string }).realm === realm).map((d) => { const h = d as unknown as HistoryEntry; return { realm, day: Number(h.day), kind: h.kind, key: String(h.key), text: String(h.text) }; }).sort((a, b) => a.day - b.day);
  }

  return { rulerOn, rulerAt, relation, warsOf, epidemicsAt, illness, fortune, events, worldTick, recorded, yearOf, outbreaksOf };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type Chronicle = ReturnType<typeof createChronicle>;
export { pick };
