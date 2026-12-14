/**
 * Powers (stage 5, generator v5): power sources, the pantheon, portals and the
 * things powers add to a room.
 *
 * A power source (packs/sources) is a need or a container. Mana, faith and psi
 * live in pools on the character, sized by a stat; charge and fuel live in
 * things that hold them. The local blend decides which sources work: each reads
 * one genre axis, and suppressions (packs/suppressions) switch a source off
 * where another axis runs high or a force holds. Nothing here is a special case
 * per genre, so a pack that adds a source or a suppression needs no code.
 *
 * The pantheon is a pure function of the seed, drawn at a fixed version
 * (POWERS_V) so a later domains pack never changes the gods a world already
 * has. Each deity has domains, a temperament, rivals, a seat and a sway; the
 * patron of a region is the deity with the most sway there, and its domains
 * bias what the region's rooms hold.
 *
 * Portals are placed one chance per region; the far end is a hash of the
 * portal's id, found the first time anyone steps through and then written down.
 */
import type { Registry, Resolved, Entry } from './packs.js';
import type { Rng } from './hash.js';
import type { Genres } from './genre.js';
import type { Places } from './places.js';
import type { BiomeDef, KindDef } from './types.js';
import { stream, draw, pick, int } from './streams.js';
import { inBounds } from './coords.js';

/** The version the pantheon and portal rules are drawn at. Never changes. */
export const POWERS_V = 5;

/**
 * Hooks for verbs older packs already own: `cast` is a word of `use` (stage 3),
 * `hack` a word of `cut` and `offer` a word of `give`. Those systems ask these
 * first in version 5 games, and each returns null when it isn't its business.
 */
export const powerHooks: {
  cast?: (c: import('./game.js').GameContext, i: import('./grammar.js').Intent) => import('./systems.js').Line[] | null;
  hack?: (c: import('./game.js').GameContext, i: import('./grammar.js').Intent) => import('./systems.js').Line[] | null;
  offer?: (c: import('./game.js').GameContext, i: import('./grammar.js').Intent) => import('./systems.js').Line[] | null;
  /** After a prayer is heard (not on cooldown): the god and the player's favour with them. */
  prayed?: (c: import('./game.js').GameContext, god: { id: string; name: string; domains: string[] }, favour: number) => import('./systems.js').Line[];
  /** After a hack succeeds: the effect and the thing hacked. */
  /** Studying a thing that teaches something other than spells (a recipe card): null when not its business. */
  study?: (c: import('./game.js').GameContext, thing: import('./world.js').Thing) => import('./systems.js').Line[] | null;
  hacked?: (c: import('./game.js').GameContext, effect: string, thing: string | null) => import('./systems.js').Line[];
} = {};

export interface SourceDef extends Entry {
  word: string; axis: string; min: number;
  /** A pool on the character (mana, faith, psi): base plus stat times per. */
  pool?: { stat: string; base: number; per: number };
  /** Turns per point regained (0: only prayer or refills restore it). */
  every?: number;
  /** A container tag (charge, fuel): carried things with this tag hold the source. */
  holder?: string;
  skill?: string;
  works: string; fails: string;
}
export interface SpellDef extends Entry {
  /** The power source it draws on (not `source`: the registry writes the pack file there). */
  word: string; words: string[]; power: string; cost: number; stat: string; text: string; cooldown: number; deed?: string;
  effect: { damage?: number; type?: string; area?: boolean; rule?: string; unlock?: boolean; grants?: string; turns?: number; heal?: number; only?: string[]; calm?: boolean; reveal?: boolean };
}
export interface PortalDef extends Entry { kind: string; genres: string[]; chance: number; leads?: string[]; cost?: { source: string; amount: number }; line: string; arrive: string }
export interface DomainDef extends Entry { word: string; title: string; costume?: Record<string, string>; likes: string[]; values: Record<string, number>; opposes: string[]; bias: string[]; blessing: string; curse: string }
export interface TemperamentDef extends Entry { word: string; gain: number; loss: number; wrath: number; line: string }
export interface CurseDef extends Entry {
  word: string; kind: 'blessing' | 'curse'; stats?: Record<string, number>; resist?: Record<string, number>; blocks?: string[]; days: number; text: string;
  lift?: { by: string; favour?: number; tags?: string[] }[]; lifted?: string;
}
export interface CounterDef extends Entry { word: string; carried: string[]; creatures?: string[]; creatureTags?: string[]; shy?: boolean; bane?: number; resist?: Record<string, number>; line: string }
export interface SuppressionDef extends Entry { sources: string[]; above?: Record<string, number>; below?: Record<string, number>; force?: string; line: string }
export interface ConversionDef extends Entry { from: string; to: string; rate: number; at?: string[]; word: string }
export interface HackDef extends Entry { needs: string[]; effect: string; difficulty: number; text: string; fail: string }

export interface Deity {
  id: string; name: string; domains: string[]; temperament: string;
  seat: [number, number]; sway: number; rivals: string[];
}

export interface PortalSite { id: string; x: number; y: number; def: Resolved<PortalDef> }

export interface PowersDeps {
  S: number; reg: Registry; genres: Genres; places: Places; regionSize: number;
  rawBiome: (x: number, y: number) => string; biomeDef: (id: string) => BiomeDef;
  nameFrom: (kind: string, r: Rng) => string;
}

/** How far the far end of a portal may lie from it, in cells. */
export const PORTAL_REACH = 4096;

export function createPowers(d: PowersDeps) {
  const { S, reg, genres, places, regionSize: N } = d;
  const memo = new Map<string, unknown>();
  function cached<T>(k: string, fn: () => T): T {
    if (memo.has(k)) return memo.get(k) as T;
    const v = fn();
    if (memo.size > 20000) memo.clear();
    memo.set(k, v);
    return v;
  }

  // ---------- the pantheon ----------
  function pantheon(): Deity[] {
    return cached('pantheon', () => {
      const doms = reg.at<DomainDef>('domains', POWERS_V);
      const temps = reg.at<TemperamentDef>('temperaments', POWERS_V);
      if (!doms.length || !temps.length) return [];
      const r = stream(S, 'pantheon', 'world', 'canon');
      const order = doms.map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).map((o) => o.x);
      const n = Math.min(order.length, int(r, 8, 12));
      const gods: Deity[] = [];
      for (let i = 0; i < n; i++) {
        const D = order[i]!, gr = stream(S, 'pantheon', 'god:' + D.id, 'draw');
        const domains = [D.id];
        const spare = order.slice(n);
        if (spare.length && gr() < 0.35) domains.push(pick(gr, spare).id);
        gods.push({
          id: 'god:' + D.id,
          name: d.nameFrom('person', stream(S, 'pantheon', 'god:' + D.id, 'name')),
          domains, temperament: pick(gr, temps).id,
          seat: [int(gr, -24, 24), int(gr, -24, 24)], sway: int(gr, 6, 20), rivals: [],
        });
      }
      for (const g of gods) {
        const mine = reg.require<DomainDef>('domains', g.domains[0]!);
        g.rivals = gods.filter((o) => o !== g && (mine.opposes.includes(o.domains[0]!) || reg.require<DomainDef>('domains', o.domains[0]!).opposes.includes(mine.id))).map((o) => o.id);
      }
      return gods;
    });
  }
  const deity = (id: string) => pantheon().find((g) => g.id === id) ?? null;
  /** Deities whose sway reaches a region, strongest first. */
  function deitiesAt(rx: number, ry: number): Deity[] {
    return cached('gods@' + rx + ',' + ry, () => pantheon()
      .map((g) => ({ g, s: g.sway - Math.max(Math.abs(g.seat[0] - rx), Math.abs(g.seat[1] - ry)) }))
      .filter((e) => e.s >= 0).sort((a, b) => b.s - a.s || (a.g.id < b.g.id ? -1 : 1)).map((e) => e.g));
  }
  const patronAt = (rx: number, ry: number): Deity | null => deitiesAt(rx, ry)[0] ?? null;
  /** A deity's title as a genre would say it (a sea god is a shipping-lane AI in a cyberpunk city). */
  function titleOf(g: Deity, genre?: string | null): string {
    const D = reg.require<DomainDef>('domains', g.domains[0]!);
    return (genre ? D.costume?.[genre] : undefined) ?? D.title;
  }

  // ---------- sources ----------
  /** Why a source fails at a cell, or null if it works. */
  function sourceFails(src: string, x: number, y: number): string | null {
    const Sd = reg.get<SourceDef>('sources', src);
    if (!Sd) return 'There is no such power.';
    const a = genres.axes(x, y) as unknown as Record<string, number>;
    if ((a[Sd.axis] ?? 0) < Sd.min) return Sd.fails;
    const force = places.forceAt(x, y);
    for (const s of reg.all<SuppressionDef>('suppressions')) {
      if (!s.sources.includes(src)) continue;
      if (s.force && force?.id === s.force) return s.line;
      if (s.above && Object.entries(s.above).some(([k, v]) => (a[k] ?? 0) > v)) return s.line;
      if (s.below && Object.entries(s.below).some(([k, v]) => (a[k] ?? 0) < v)) return s.line;
    }
    return null;
  }

  // ---------- portals ----------
  /** The portal in a region, if it has one. Regions before version 5 have none. */
  function portalIn(rx: number, ry: number, v: number): PortalSite | null {
    if (v < POWERS_V) return null;
    return cached('portal' + rx + ',' + ry, () => {
      const cx = rx * N + 8, cy = ry * N + 8;
      const bl = genres.blend(cx, cy, v);
      if (!bl) return null;
      for (const P of reg.at<PortalDef>('portals', POWERS_V)) {
        if (!P.genres.includes(bl.top)) continue;
        if (draw(S, 'portal:' + P.id, rx + ',' + ry, 'place') >= P.chance) continue;
        const r = stream(S, 'portal:' + P.id, rx + ',' + ry, 'cell');
        for (let k = 0; k < 24; k++) {
          const x = rx * N + int(r, 1, N - 2), y = ry * N + int(r, 1, N - 2);
          if (!d.biomeDef(d.rawBiome(x, y)).passable || places.settlementAt(x, y)) continue;
          // the portal stands where its own genre holds, not merely somewhere in the region
          if (!P.genres.includes(genres.blend(x, y, v)?.top ?? '')) continue;
          return { id: 'portal@' + x + ',' + y, x, y, def: P };
        }
        return null;
      }
      return null;
    });
  }

  /**
   * Where a portal leads: a hash of its id. Candidates are drawn in order from
   * the portal's own stream; the first passable cell whose genre the portal
   * leads to wins. Reads no region's version, so finding it pins nothing.
   */
  function farEnd(portalId: string, P: PortalDef): [number, number] {
    const [ox, oy] = portalId.split('@')[1]!.split(',').map(Number) as [number, number];
    const r = stream(S, 'portal', portalId, 'far');
    let fallback: [number, number] | null = null;
    for (let k = 0; k < 400; k++) {
      const x = ox + int(r, -PORTAL_REACH, PORTAL_REACH), y = oy + int(r, -PORTAL_REACH, PORTAL_REACH);
      if (!inBounds(x, y, 0) || Math.abs(x - ox) < N * 2 && Math.abs(y - oy) < N * 2) continue;
      if (!d.biomeDef(d.rawBiome(x, y)).passable) continue;
      fallback ??= [x, y];
      if (!P.leads) return [x, y];
      const bl = genres.blend(x, y, reg.latest);
      if (bl && P.leads.includes(bl.top)) return [x, y];
    }
    return fallback ?? [ox, oy];
  }

  // ---------- what powers add to a room ----------
  const BOOKS = () => reg.at<KindDef>('kinds', POWERS_V).filter((k) => typeof k.teaches === 'string');
  /**
   * Version 5 things in a ground room: its portal, a shrine to the patron, the
   * patron's domain finds and now and then a book of whichever power runs
   * strongest here. Each draw is on a stream of its own.
   */
  function roomExtras(x: number, y: number, key: string, v: number, square: boolean): { id: string; kind: string }[] {
    if (v < POWERS_V) return [];
    const out: { id: string; kind: string }[] = [];
    const add = (tag: string, kind: string) => { if (reg.get('kinds', kind)) out.push({ id: key + '#v5.' + tag, kind }); };
    const rx = Math.floor(x / N), ry = Math.floor(y / N);
    const P = portalIn(rx, ry, v);
    if (P && P.x === x && P.y === y) add('portal', P.def.kind);
    const g = patronAt(rx, ry);
    if (g) {
      if (square || draw(S, 'shrine', key, g.id) < 0.008) add('shrine.' + g.id.slice(4), 'shrine');
      for (const dom of g.domains) {
        const D = reg.require<DomainDef>('domains', dom);
        D.bias.forEach((k, i) => { if (draw(S, 'domain:' + dom, key, 'bias:' + i) < 0.03) add('bias.' + dom + '.' + i, k); });
      }
    }
    const a = genres.axes(x, y) as unknown as Record<string, number>;
    if (draw(S, 'powers', key, 'book') < 0.006) {
      const works = reg.all<SourceDef>('sources').filter((s) => !sourceFails(s.id, x, y)).sort((p, q) => (a[q.axis] ?? 0) - q.min - ((a[p.axis] ?? 0) - p.min));
      const book = works.length ? BOOKS().find((b) => b.teaches === works[0]!.id) : undefined;
      if (book) add('book', book.id);
    }
    if ((a.tech ?? 0) > 1.5 && (a.strangeness ?? 0) > 0.8 && draw(S, 'powers', key, 'engine') < 0.004) add('engine', 'reality engine');
    return out;
  }

  /** Which deity a shrine (by its id) belongs to. */
  const shrineGod = (thingId: string): Deity | null => {
    const m = /#v5\.shrine\.(.+)$/.exec(thingId);
    return m ? deity('god:' + m[1]) : null;
  };

  return { pantheon, deity, deitiesAt, patronAt, titleOf, sourceFails, portalIn, farEnd, roomExtras, shrineGod };
}
export type Powers = ReturnType<typeof createPowers>;
