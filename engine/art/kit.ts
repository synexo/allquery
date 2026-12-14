/**
 * The art kit: part kits and palettes from the packs, and the rules that pick
 * a part and a paint for anything the world shows. Content lives in
 * packs/parts and packs/palettes; this file holds only the rules that read it.
 */
import type { Registry } from '../packs.js';
import { hex, rampOf, type PartDef, type RGB } from './sprite.js';

/** The first version with part-kit art. Each later version draws with the parts and palettes of its own version. */
export const ART_V = 4;

export interface PaletteDef {
  id: string; of: string;
  ramp?: string[]; wash?: string; strength?: number; accent?: string; map?: string;
  particles?: string; color?: string; density?: number; flash?: boolean;
  skin?: string[]; hair?: string[]; cloak?: string[];
  [k: string]: unknown;
}

export interface ArtKit {
  /** The version whose parts and palettes this kit holds. */
  v: number;
  /**
   * The kit for another version. A place is drawn with the kit of the version
   * that first drew it, so a part added later never changes how it looks.
   */
  at(v: number): ArtKit;
  part(id: string): PartDef | null;
  kit(kit: string): PartDef[];
  /** The part a kind of thing is drawn with: by kind id, else the best-ranked part whose tags it has. */
  thingPart(kind: string, tags: string[], fixture: boolean): PartDef;
  creaturePart(id: string, tags: string[]): PartDef;
  /** True if a creature is drawn by a part made for it or its tags (not the fallback). */
  coversCreature(id: string, tags: string[]): boolean;
  roof(style: string): PartDef;
  beast(words: string): PartDef | null;
  /** Light, middle and dark for a thing's material: the first of its tags with a ramp. */
  ramp(tags: string[]): [RGB, RGB, RGB];
  genre(id: string | null | undefined): { wash: RGB; strength: number; accent: RGB; map: RGB };
  weather(id: string | null | undefined): PaletteDef | null;
  biome(id: string): RGB;
  people(): { skin: RGB[]; hair: RGB[]; cloak: RGB[] };
  map(): Record<string, RGB>;
  /** True if a kind is drawn by a rule made for it (not the fallback). */
  covers(kind: string, tags: string[], fixture: boolean): boolean;
}

const kits = new WeakMap<Registry, Map<number, ArtKit>>();

/** The art kit of a version (default: the newest the packs reach). */
export function artKit(reg: Registry, version?: number): ArtKit {
  const V = Math.max(ART_V, version ?? reg.latest);
  let byV = kits.get(reg);
  if (!byV) kits.set(reg, (byV = new Map()));
  const had = byV.get(V);
  if (had) return had;
  const parts = reg.at<PartDef>('parts', V);
  const pals = reg.at<PaletteDef>('palettes', V);
  const byId = new Map(parts.map((p) => [p.id, p] as const));
  const byKit = new Map<string, PartDef[]>();
  for (const p of parts) byKit.set(p.kit, [...(byKit.get(p.kit) ?? []), p]);
  const pal = new Map(pals.map((p) => [p.id, p] as const));
  const memo = new Map<string, PartDef>();

  const fallback = (kit: string) => byKit.get(kit)?.[0] ?? parts[0]!;
  function choose(kit: string, kind: string, tags: string[]): PartDef | null {
    const list = byKit.get(kit) ?? [];
    const named = list.find((p) => p.kinds?.includes(kind));
    if (named) return named;
    let best: PartDef | null = null;
    for (const p of list) {
      if (!p.tags?.length || !p.tags.every((t) => tags.includes(t))) continue;
      if (!best || (p.rank ?? 0) > (best.rank ?? 0) || ((p.rank ?? 0) === (best.rank ?? 0) && p.tags.length > (best.tags?.length ?? 0))) best = p;
    }
    return best;
  }
  function thingChoice(kind: string, tags: string[], fixture: boolean): PartDef | null {
    if (fixture) return choose('fixture', kind, tags) ?? choose('thing', kind, tags);
    return choose('thing', kind, tags) ?? choose('fixture', kind, tags);
  }

  const k: ArtKit = {
    v: V,
    at: (v) => (Math.max(ART_V, v) === V ? k : artKit(reg, v)),
    part: (id) => byId.get(id) ?? null,
    kit: (name) => byKit.get(name) ?? [],
    thingPart(kind, tags, fixture) {
      const key = 't' + kind + '|' + fixture;
      let p = memo.get(key);
      if (!p) memo.set(key, (p = thingChoice(kind, tags, fixture) ?? fallback('thing')));
      return p;
    },
    covers: (kind, tags, fixture) => thingChoice(kind, tags, fixture) !== null,
    creaturePart(id, tags) {
      const key = 'c' + id;
      let p = memo.get(key);
      if (!p) memo.set(key, (p = choose('creature', id, tags) ?? fallback('creature')));
      return p;
    },
    coversCreature: (id, tags) => choose('creature', id, tags) !== null,
    roof: (style) => (byKit.get('roof') ?? []).find((p) => p.roof === style) ?? fallback('roof'),
    beast: (words) => (byKit.get('beast') ?? []).find((p) => p.words?.includes(words)) ?? null,
    ramp(tags) {
      for (const t of tags) { const r = pal.get('material:' + t)?.ramp; if (r) return [hex(r[0]!), hex(r[1]!), hex(r[2]!)]; }
      const r = pal.get('material:plain')?.ramp;
      return r ? [hex(r[0]!), hex(r[1]!), hex(r[2]!)] : rampOf([136, 128, 112]);
    },
    genre(id) {
      const g = (id && pal.get('genre:' + id)) || pal.get('genre:wild');
      return { wash: hex(g?.wash ?? '#808080'), strength: g?.strength ?? 0, accent: hex(g?.accent ?? '#b04a2a'), map: hex(g?.map ?? '#6e9a48') };
    },
    weather: (id) => (id ? pal.get('weather:' + id) ?? null : null),
    biome: (id) => hex(pal.get('biome:' + id)?.map ?? '#808080'),
    people() {
      const p = pal.get('people');
      return { skin: (p?.skin ?? ['#e0b48a']).map(hex), hair: (p?.hair ?? ['#3a2a1a']).map(hex), cloak: (p?.cloak ?? ['#5a6a3a']).map(hex) };
    },
    map() {
      const m = pal.get('map') ?? ({} as PaletteDef);
      const out: Record<string, RGB> = {};
      for (const [key, v] of Object.entries(m)) if (typeof v === 'string' && v.startsWith('#')) out[key] = hex(v);
      return out;
    },
  };
  byV.set(V, k);
  return k;
}
