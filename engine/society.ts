/**
 * Society (stage 4, generator v4): realms, cultures, laws and factions.
 *
 * - A realm is a group actor ruling a block of REALM_SIZE x REALM_SIZE regions:
 *   its shape (kingdom, holy see, warlord's domain, machine council...) comes
 *   from the genre blend at its seat, its people from a culture, and it issues
 *   its own currency. Everything here is drawn at a fixed version (4), so a
 *   realm never changes when later packs land; a later version adds content in
 *   its own streams.
 * - A culture is a tag bundle for a people: sound rules for names, greetings, a
 *   custom, a taboo (a deed they hold a grave wrong), food, dress, music and a
 *   building style that the art reads. A region at a realm's edge may be a
 *   borderland, mixing its culture with the neighbour's.
 * - Laws are rules over deeds (packs/laws). A realm's government may make a law;
 *   a region keeps it only if its order axis is at least the law's order, so a
 *   wild frontier of a kingdom has fewer laws than its heartland.
 * - Factions are realms plus the canon orders of packs/factions. Each weighs
 *   deeds by its own values (no single good-evil axis).
 *
 * Nothing here pins a region: it reads the genre field directly.
 *
 * Versions (stage 5): a realm is drawn at its own version, from the genres,
 * governments, cultures and laws of that version. The game decides a realm's
 * version the first time anything reads it and pins it (`realmVersion`), the
 * way regions are pinned, so a realm someone has heard of never changes when
 * later packs land. Realms read before realm pins existed stay at version 4.
 */
import type { Entry, Registry, Resolved } from './packs.js';
import type { Genres } from './genre.js';
import { chance, int, pick, pickWeighted, stream } from './streams.js';
import type { Rng } from './hash.js';

/** Regions per side of a realm. */
export const REALM_SIZE = 4;
/** Realm and culture draws are fixed at this version, forever. */
export const SOCIETY_V = 4;

export interface CultureDef extends Entry {
  id: string; name: string; genres: Record<string, number>;
  sounds: { onset: string[]; vowel: string[]; coda: string[]; syllables: [number, number]; place: string[]; person: string[] };
  greeting: string[]; custom: string; taboo: { act: string; line: string };
  food: string[]; dress: string; music: string;
  art: { roof: string; pattern: string; tint: string; wall: string };
}
export interface GovernmentDef extends Entry {
  id: string; word: string; genres: Record<string, number>; title: string; ruler: string; rulerAlt: string;
  currency: string; seat: string; weights: Record<string, number>; laws: string[];
}
export interface LawDef extends Entry { id: string; line: string; act: string; fine: number; minOrder: number; where: 'settlement' | 'realm'; rate?: number; abilities?: string[] }
export interface FactionDef extends Entry { id: string; name: string; genres: string[]; weights: Record<string, number>; line: string }
export interface VirtueDef extends Entry { id: string; good: string; bad: string }

export interface Realm {
  id: string; bx: number; by: number;
  /** The version the realm was drawn at (4 for every realm read before stage 5). */
  v: number;
  /** The seat: the region the realm is ruled from. */
  seat: [number, number];
  genre: string; government: Resolved<GovernmentDef>; culture: Resolved<CultureDef>;
  /** Short name ("Velmark") and full title ("the Kingdom of Velmark"). */
  name: string; title: string;
  currency: string;
  laws: Resolved<LawDef>[];
  faction: string;
}

export interface RegionSociety {
  realm: Realm;
  culture: Resolved<CultureDef>;
  /** A borderland's second culture, if it mixes with a neighbouring realm's. */
  border: Resolved<CultureDef> | null;
  /** Laws in force in this region (the realm's laws its order allows). */
  laws: Resolved<LawDef>[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Version 44: names that are common words are drawn again (issue 117). */
export const PLAIN_NAME_V = 44;

export function createSociety(S: number, reg: Registry, genres: Genres, regionSize: number, realmVersion: (bx: number, by: number) => number = () => SOCIETY_V) {
  const memo = new Map<string, unknown>();
  function cached<T>(k: string, fn: () => T): T {
    if (memo.has(k)) return memo.get(k) as T;
    const v = fn();
    if (memo.size > 20000) memo.clear();
    memo.set(k, v);
    return v;
  }

  /** A word from a culture's sound rules. */
  function word(C: CultureDef, r: Rng): string {
    const [lo, hi] = C.sounds.syllables;
    const n = int(r, lo, hi);
    let s = '';
    for (let i = 0; i < n; i++) s += pick(r, C.sounds.onset) + pick(r, C.sounds.vowel) + (i === n - 1 || chance(r, 0.3) ? pick(r, C.sounds.coda) : '');
    return s;
  }
  /** A place name in a culture's sounds. */
  function placeName(C: CultureDef, r: Rng): string {
    const base = word(C, r);
    return cap(chance(r, 0.55) ? base + pick(r, C.sounds.place) : base);
  }
  /** A person's name in a culture's sounds. From version 44 (`PLAIN_NAME_V`), drawn for people in places drawn at v44 or
   * later, a name that is a common word (`name.shun`: "To", "Not") is drawn again from the same stream, so it never reads
   * as part of a command; `v` is the version of the place or realm the person belongs to. */
  function personName(C: CultureDef, r: Rng, v = 0): string {
    const once = () => cap(word(C, r) + pick(r, C.sounds.person));
    let name = once();
    if (v < PLAIN_NAME_V) return name;
    const shun = new Set(reg.get<{ id: string; options: string[] }>('phrases', 'name.shun')?.options ?? []);
    for (let i = 0; i < 8 && name.toLowerCase().split(/[ ,'-]+/).some((w) => shun.has(w)); i++) name = once();
    return name;
  }

  const weightFor = (gw: Record<string, number>, blend: { id: string; w: number }[]) => blend.reduce((a, b) => a + (gw[b.id] ?? 0) * b.w, 0);

  function realmAt(bx: number, by: number): Realm {
    const v = Math.max(SOCIETY_V, realmVersion(bx, by));
    return cached('realm' + bx + ',' + by + '@' + v, () => {
      const id = bx + ',' + by;
      const sr = stream(S, 'realm', id, 'seat');
      const seat: [number, number] = [bx * REALM_SIZE + int(sr, 0, REALM_SIZE - 1), by * REALM_SIZE + int(sr, 0, REALM_SIZE - 1)];
      const cx = seat[0] * regionSize + regionSize / 2, cy = seat[1] * regionSize + regionSize / 2;
      const bl = genres.blend(cx, cy, v);
      const blend = bl ? bl.weights : [{ id: 'wild', w: 1 }];
      const genre = bl ? bl.top : 'wild';
      const govs = reg.at<GovernmentDef>('governments', v).map((g) => ({ g, weight: weightFor(g.genres, blend) })).filter((x) => x.weight > 0);
      const cults = reg.at<CultureDef>('cultures', v).map((c) => ({ c, weight: weightFor(c.genres, blend) })).filter((x) => x.weight > 0);
      const government = (govs.length ? pickWeighted(stream(S, 'realm', id, 'government'), govs).g : reg.at<GovernmentDef>('governments', v)[0]!);
      const culture = (cults.length ? pickWeighted(stream(S, 'realm', id, 'culture'), cults).c : reg.at<CultureDef>('cultures', v)[0]!);
      const name = placeName(culture, stream(S, 'realm', id, 'name'));
      const laws = government.laws.map((l) => reg.get<LawDef>('laws', l)).filter((l): l is Resolved<LawDef> => !!l && l.since <= v);
      return {
        id, bx, by, v, seat, genre, government, culture, name,
        title: government.title.replace('{name}', name),
        currency: name + ' ' + government.currency,
        laws, faction: 'realm:' + id,
      };
    });
  }

  const realmOf = (rx: number, ry: number) => realmAt(Math.floor(rx / REALM_SIZE), Math.floor(ry / REALM_SIZE));

  /** The order axis at a region's centre, in standard units. */
  const orderOf = (rx: number, ry: number) => genres.axes(rx * regionSize + regionSize / 2, ry * regionSize + regionSize / 2).order;

  function regionSociety(rx: number, ry: number): RegionSociety {
    const realm = realmOf(rx, ry);
    return cached('rs' + rx + ',' + ry + '@' + realm.v, () => {
      let border: Resolved<CultureDef> | null = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const other = realmOf(rx + dx, ry + dy);
        if (other.id !== realm.id && other.culture.id !== realm.culture.id) { border = other.culture; break; }
      }
      if (border && !chance(stream(S, 'realm', rx + ',' + ry, 'border'), 0.5)) border = null;
      const order = orderOf(rx, ry);
      return { realm, culture: realm.culture, border, laws: realm.laws.filter((l) => order >= l.minOrder) };
    });
  }

  /** The culture a name or a person in a region draws from (a borderland mixes two). */
  function cultureFor(rx: number, ry: number, r: Rng): Resolved<CultureDef> {
    const rs = regionSociety(rx, ry);
    return rs.border && chance(r, 0.4) ? rs.border : rs.culture;
  }

  /** Every faction a region's people care about: their realm, and the canon orders of their genre. */
  function factionsAt(rx: number, ry: number): { id: string; name: string; weights: Record<string, number>; line: string }[] {
    const realm = realmOf(rx, ry);
    const out = [{ id: realm.faction, name: realm.title, weights: realm.government.weights, line: realm.title + ' is ruled from its ' + realm.government.seat + '.' }];
    for (const F of reg.at<FactionDef>('factions', realm.v)) if (F.genres.includes(realm.genre)) out.push({ id: 'order:' + F.id, name: F.name, weights: F.weights, line: F.line });
    return out;
  }

  /** A faction's values, by id ('realm:<bx>,<by>' or 'order:<id>'). */
  function faction(id: string): { id: string; name: string; weights: Record<string, number> } | null {
    if (id.startsWith('realm:')) {
      const [bx, by] = id.slice(6).split(',').map(Number) as [number, number];
      const R = realmAt(bx, by);
      return { id, name: R.title, weights: R.government.weights };
    }
    const F = reg.get<FactionDef>('factions', id.slice(6));
    return F ? { id, name: F.name, weights: F.weights } : null;
  }

  return { realmAt, realmOf, regionSociety, cultureFor, placeName, personName, factionsAt, faction, orderOf };
}

export type Society = ReturnType<typeof createSociety>;
