/**
 * Lore (stage 5): named artifacts, the legends and myths people tell, and the
 * feast days of a world. This is the world-level part: everything here is a
 * pure function of the seed and the packs, drawn at LORE_V, so it never
 * changes when later packs land.
 *
 * - An artifact may come out of each event of deep history (packs/artifacts):
 *   who made it, who lost it, and when, all drawn from the event's own stream.
 *   Where it lies now is NOT here: that is a secret fact drawn from the server
 *   key (systems/lore.ts), so nobody can find it from the seed.
 * - A legend is an event of deep history as it is told somewhere: each
 *   generation, in each region the story passes through, it may drift
 *   (packs/legends): the name forgotten, the age doubled, the place moved.
 * - A myth is a story of a god and its rival (packs/myths), set at a real place.
 * - Every event of history and every god has a feast day in the year.
 */
import type { Registry, Resolved, Entry } from './packs.js';
import type { Rng } from './hash.js';
import type { Places, HistoryEvent } from './places.js';
import type { Deity } from './powers.js';
import { stream, draw, pick, pickWeighted, int } from './streams.js';

export const LORE_V = 5;
/** Version 28: a legend that forgot a name still reads whole ("the pirate fleet under someone"). */
export const NAMELESS_V = 28;
/** Version 31: a forgotten name says it was forgotten ("under someone whose name is lost"), so it never reads as a blank. */
export const LOST_NAME_V = 31;
/**
 * Hooks the lore system sets, so older systems can hand over in version 5
 * games without importing it: core SEARCH tries `search` first, people try
 * `ask`, and prayer asks `feast` whether today is the god's feast day.
 */
export const loreHooks: {
  search?: (c: import('./game.js').GameContext) => import('./systems.js').Line[] | null;
  ask?: (c: import('./game.js').GameContext, a: { name: string; homeRegion?: [number, number] }, words: string[]) => import('./systems.js').Line[] | null;
  feast?: (c: import('./game.js').GameContext, g: Deity) => boolean;
} = {};
/** Tongues (systems/identity.ts): asking a person about the old days in a tongue you don't speak. */
export const tongueHooks: {
  ask?: (c: import('./game.js').GameContext, a: import('./world.js').Actor, words: string[]) => { lines: import('./systems.js').Line[]; block: boolean } | null;
} = {};
/** How far a legend travels (regions), and how many years make a generation. */
export const LEGEND_RANGE = 8, GENERATION = 30, LEGEND_DRIFT = 0.25;
/** Days in the world's year (four seasons of twelve days: engine/calendar.ts). */
export const LORE_YEAR = 48;

export interface ArtifactDef extends Entry { id: string; kind: string; genres: string[]; nouns: string[]; words: string[] }
export interface MysteryDef extends Entry { id: string; genres: string[]; heart: string; says: string; worn: string; near: string }
export interface MythDef extends Entry { id: string; domains: string[]; text: string }
export interface LegendDriftDef extends Entry { id: string; weight: number; field: 'who' | 'when' | 'where'; line: string }
export interface ArtworkDef extends Entry { id: string; form: string; genres: string[]; about: 'history' | 'god' | 'deed' | 'ruler'; line: string }
export interface TitleDef extends Entry { id: string; act: string; min: number; rank: number; title: string; line: string }

export interface Artifact {
  /** The history event it came out of (also its lore id). */
  id: string;
  /** The id of the thing when someone finds it. */
  thing: string;
  def: Resolved<ArtifactDef>;
  name: string; noun: string; maker: string; loser: string;
  /** Years since it was lost (it was made `event.years` ago). */
  lostAgo: number;
  event: HistoryEvent;
}

export interface Legend {
  event: HistoryEvent; text: string;
  /** How many times it drifted on the way here, and how (the place it is told at, if it moved). */
  drifts: number; place: string; years: number; nameless: boolean;
  /** 1 when told where it happened, less the further it came and the more it drifted. */
  truth: number;
}

export interface LoreDeps {
  S: number; reg: Registry; places: Places; regionSize: number;
  nameFrom: (grammar: string, r: Rng) => string;
  regionName: (rx: number, ry: number) => string;
  pantheon: () => Deity[];
}

export function createLore(d: LoreDeps) {
  const { S, reg, places } = d;
  const cache = new Map<string, unknown>();
  const cached = <T>(k: string, f: () => T): T => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k) as T; };

  /** The artifacts of the world's deep history (at version v, never below LORE_V). */
  function artifacts(v = LORE_V): Artifact[] {
    const at = Math.max(v, LORE_V);
    return cached('artifacts@' + at, () => {
      const out: Artifact[] = [];
      const defs = reg.at<ArtifactDef>('artifacts', at);
      for (const h of places.history(at)) {
        const r = stream(S, 'lore', h.id, 'artifact');
        if (r() >= 0.8) continue;
        const fit = defs.filter((a) => a.genres.includes(h.genre));
        if (!fit.length) continue;
        const def = pick(r, fit), noun = pick(r, def.nouns);
        const maker = d.nameFrom('person', stream(S, 'lore', h.id, 'maker'));
        const loser = d.nameFrom('person', stream(S, 'lore', h.id, 'loser'));
        const lostAgo = int(r, Math.min(5, h.years - 1), Math.max(6, h.years - 1));
        out.push({ id: h.id, thing: 'artifact:' + h.id, def, name: 'the ' + noun + ' of ' + maker, noun, maker, loser, lostAgo, event: h });
      }
      return out;
    });
  }
  const artifactByThing = (id: string): Artifact | null => (id.startsWith('artifact:') ? artifacts().find((a) => a.thing === id) ?? null : null);

  /** Its story, as the finder reads it. */
  function provenance(a: Artifact): string {
    return 'It was made by ' + a.maker + ' ' + a.event.years + ' years ago, in the days when ' + a.event.text + '. ' + a.loser + ' lost it near ' + a.event.place + ' ' + a.lostAgo + ' years ago.';
  }

  /** How the mark at the heart of a place reads, by the genre there. */
  function mysteryFor(genre: string | undefined): Resolved<MysteryDef> | null {
    const all = reg.at<MysteryDef>('mysteries', LORE_V);
    return all.find((m) => genre && m.genres.includes(genre)) ?? all[0] ?? null;
  }

  /** An event of deep history as people tell it in region (rx, ry), or null if the story never reached them. */
  /** From version 28, a forgotten name after a word like under reads as someone. */
  function legendAt(h: HistoryEvent, rx: number, ry: number, v = LORE_V): Legend | null {
    const hops = Math.max(Math.abs(rx - h.rx), Math.abs(ry - h.ry));
    if (hops > LEGEND_RANGE) return null;
    const gens = Math.max(1, Math.floor(h.years / GENERATION));
    const drifts = reg.at<LegendDriftDef>('legends', LORE_V);
    let nameless = false, years = h.years, place = h.place, n = 0;
    // each region on the way, and each generation in it, may retell it a little wrong
    for (let i = 1; i <= hops && drifts.length; i++) {
      if (draw(S, 'legend', h.id, 'hop:' + i + ':' + Math.min(gens, 9)) >= LEGEND_DRIFT * Math.min(3, gens)) continue;
      const k = pickWeighted(stream(S, 'legend', h.id, 'kind:' + i), drifts);
      n++;
      if (k.field === 'who') nameless = true;
      else if (k.field === 'when') years *= 2;
      else if (k.field === 'where') { const r = stream(S, 'legend', h.id, 'where:' + i); place = d.regionName(h.rx + (r() < 0.5 ? -1 : 1), h.ry + (r() < 0.5 ? -1 : 1)); }
    }
    let text = h.text;
    if (place !== h.place) text = text.split(h.place).join(place);
    if (nameless) {
      // the name the event was told with is drawn on its own stream (places.ts); here it is forgotten
      const H = reg.get<{ names: string } & Entry>('history', h.id);
      const name = H ? d.nameFrom(H.names, stream(S, 'history', h.id, 'name')) : '';
      if (name) {
        const re = (p: string, f = 'g') => new RegExp(p.replace('NAME', name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), f);
        const who = v >= LOST_NAME_V ? 'someone whose name is lost' : 'someone';
        text = text.replace(re(', NAME,'), '').replace(re('(^|\\band |\\bby |\\bof |, )NAME\\b'), '$1' + who);
        // version 28: after any other word that needs a name ("the fleet under NAME"), someone, not a gap
        if (v >= NAMELESS_V) text = text.replace(re('(\\b(?:under|with|against|for|to|from|beside|after|before|led) )NAME\\b'), '$1' + who);
        text = text.replace(re(' NAME\\b'), '');
      }
    }
    const when = years >= 1000 ? 'Long before anyone can count' : years >= 300 ? 'In the old days, ' + years + ' years ago' : years + ' years ago';
    return { event: h, text: when + ', ' + text + '.', drifts: n, place, years, nameless, truth: Math.max(0, Math.round((1 - 0.25 * n) * 100) / 100) };
  }
  /** The legends told in a region, nearest event first. */
  function legendsAt(rx: number, ry: number, v = LORE_V): Legend[] {
    return places.history(Math.max(v, LORE_V))
      .map((h) => legendAt(h, rx, ry, v)).filter((l): l is Legend => !!l)
      .sort((a, b) => Math.max(Math.abs(a.event.rx - rx), Math.abs(a.event.ry - ry)) - Math.max(Math.abs(b.event.rx - rx), Math.abs(b.event.ry - ry)) || (a.event.id < b.event.id ? -1 : 1));
  }

  /** A god's myth: a story of it and its first rival, set at a real place near its seat. */
  function mythOf(g: Deity): string {
    return cached('myth:' + g.id, () => {
      const all = reg.at<MythDef>('myths', LORE_V);
      const fit = all.filter((m) => m.domains.some((x) => g.domains.includes(x)));
      const r = stream(S, 'myth', g.id, 'which');
      const M = pick(r, fit.length ? fit : all);
      const rival = g.rivals.length ? d.pantheon().find((x) => x.id === g.rivals[0]) : undefined;
      const place = d.regionName(g.seat[0], g.seat[1]);
      return M.text.split('{god}').join(g.name).split('{rival}').join(rival?.name ?? 'the dark').split('{place}').join(place);
    });
  }

  /** Feast days: the day of the year on which an event of history, or a god, is remembered. */
  const feastDay = (id: string): number => int(stream(S, 'feast', id, 'day'), 0, LORE_YEAR - 1);

  return { artifacts, artifactByThing, provenance, mysteryFor, legendAt, legendsAt, mythOf, feastDay };
}
export type Lore = ReturnType<typeof createLore>;
