/**
 * Contact sheets: every part, every kind of thing, every creature, culture,
 * weather, body and portrait drawn side by side, so an art pack can be looked
 * over at a glance and tested (tests/art.test.ts, `npm run contact`).
 * Pure: the same registry always gives the same sheets, byte for byte.
 */
import type { Registry } from '../packs.js';
import { h32 } from '../hash.js';
import { kindTags } from '../world.js';
import type { CreatureDef, KindDef, BiomeDef } from '../types.js';
import type { CultureDef } from '../society.js';
import { Canvas, paint, stamp, type PartDef, type RGB } from './sprite.js';
import { ART_V, type ArtKit } from './kit.js';
import { renderCloseup, renderPortrait, renderMap, ART_SIZE } from './views.js';
import { renderScene, bodyOf, type Art4, type Scene4 } from './scene.js';
import { W as SW, H as SH } from '../render/pixel.js';

export interface Tile { label: string; w: number; h: number; d: Uint8ClampedArray }
export interface Sheet { name: string; w: number; h: number; d: Uint8ClampedArray; labels: string[] }

const GAP = 2;
const BG: RGB = [24, 22, 28];

/** Lay tiles out in rows, in the order given. */
export function sheetOf(name: string, tiles: Tile[], cols = 8): Sheet {
  const tw = Math.max(1, ...tiles.map((t) => t.w)), th = Math.max(1, ...tiles.map((t) => t.h));
  const rows = Math.max(1, Math.ceil(tiles.length / cols));
  const cv = new Canvas(GAP + cols * (tw + GAP), GAP + rows * (th + GAP));
  cv.rect(0, 0, cv.w, cv.h, BG);
  tiles.forEach((t, i) => {
    const ox = GAP + (i % cols) * (tw + GAP), oy = GAP + Math.floor(i / cols) * (th + GAP);
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
      const k = (y * t.w + x) * 4;
      cv.set(ox + x, oy + y, [t.d[k]!, t.d[k + 1]!, t.d[k + 2]!]);
    }
  });
  return { name, w: cv.w, h: cv.h, d: cv.d, labels: tiles.map((t) => t.label) };
}

/** One part on a plain tile, scaled to fit. */
export function partTile(kit: ArtKit, P: PartDef, ramp: [RGB, RGB, RGB], frame = 0): Tile {
  const cv = new Canvas(ART_SIZE, ART_SIZE);
  cv.rect(0, 0, ART_SIZE, ART_SIZE, [58, 54, 62]);
  const s = Math.max(1, Math.floor((ART_SIZE - 4) / Math.max(P.w, P.h)));
  const people = kit.people();
  const pt = paint({ ramp, a: [212, 170, 48], s: people.skin[0], h: people.hair[0], c: people.cloak[1], g: [150, 210, 90] });
  const anchorTop = P.kit === 'portrait' || P.kit === 'overlay';
  if (anchorTop) stamp(cv, P, Math.floor((ART_SIZE - P.w * s) / 2), Math.floor((ART_SIZE - P.h * s) / 2), pt, { scale: s, frame, anchor: 'topleft' });
  else stamp(cv, P, ART_SIZE / 2, ART_SIZE - Math.floor((ART_SIZE - P.h * s) / 2), pt, { scale: s, frame });
  return { label: P.id, w: cv.w, h: cv.h, d: cv.d };
}

/** A bare land for weather and culture tiles: the stage 1 sky and ground with nothing in it. */
function land(biome: string, phase: string, seed: string): Scene4 {
  return { z: 0, v: ART_V, biome, site: null, phase, objs: [], actor: null, regionSeed: h32('r:' + seed), roomSeed: h32('m:' + seed), carved: false };
}
function emptyArt(genre: string | null): Art4 {
  return { genre, culture: null, town: null, weather: null, things: [], person: null, travellers: [], creatures: [], marks: [], rarity: 'plain' };
}
const sceneTile = (label: string, sc: Scene4, kit: ArtKit): Tile => ({ label, w: SW, h: SH, d: renderScene(sc, kit) });

/** Every sheet for the packs a registry holds, by name. */
export function contactSheets(reg: Registry, kit: ArtKit): Sheet[] {
  const out: Sheet[] = [];
  const biome = reg.at<BiomeDef>('biomes', kit.v).find((b) => b.id === 'meadow')?.id ?? reg.at<BiomeDef>('biomes', kit.v)[0]!.id;

  // every part of every kit, as drawn
  const kits = [...new Set(reg.at<PartDef>('parts', kit.v).map((p) => p.kit))].sort();
  for (const k of kits) out.push(sheetOf('kit-' + k.replace(/[^a-z0-9]+/g, '-'), kit.kit(k).map((p) => partTile(kit, p, kit.ramp(p.tags ?? ['wood'])))));

  // every kind of thing, close up, in its own material
  const kinds = reg.at<KindDef>('kinds', kit.v).filter((K) => !K.deprecated);
  out.push(sheetOf('things', kinds.map((K) => {
    const { tags } = kindTags(reg, K);
    const t = renderCloseup({ view: 'closeup', id: 'contact:' + K.id, kind: K.id, tags, fixture: !K.portable, state: null, marks: [], genre: null }, kit);
    return { label: K.id, w: t.w, h: t.h, d: t.d };
  })));

  // every creature
  const creatures = reg.at<CreatureDef>('creatures', kit.v).filter((C) => !C.deprecated);
  out.push(sheetOf('creatures', creatures.map((C) => {
    const tags = C.tags ?? [];
    const ramp = tags.includes('magic') ? kit.ramp(['magic']) : tags.includes('humanoid') ? kit.ramp(['cloth']) : kit.ramp(['pelt']);
    return { ...partTile(kit, kit.creaturePart(C.id, tags), ramp), label: C.id };
  })));

  // every culture's houses at dusk, so windows show
  const cultures = reg.at<CultureDef>('cultures', kit.v);
  out.push(sheetOf('cultures', cultures.map((C) => {
    const sc = land(biome, 'dusk', 'culture:' + C.id);
    sc.art4 = { ...emptyArt(Object.entries(C.genres).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null), culture: { ...C.art }, town: { square: true } };
    return sceneTile(C.id, sc, kit);
  }), 4));

  // every weather over the same land
  const weathers = reg.at<{ id: string } & Record<string, unknown>>('weather', kit.v);
  out.push(sheetOf('weather', weathers.map((w) => {
    const sc = land(biome, 'day', 'weather');
    sc.art4 = { ...emptyArt(null), weather: w.id };
    return sceneTile(w.id, sc, kit);
  }), 4));

  // people: every body in every genre, and portraits in every mood
  const genres = [null, ...reg.at<{ id: string }>('genres', kit.v).map((g) => g.id)];
  const bodies = kit.kit('body').map((p) => p.id.replace(/^body:/, ''));
  const portraits: Tile[] = [];
  genres.forEach((g, gi) => bodies.forEach((b, bi) => [-1, 0, 1].forEach((mood) => {
    const id = 'contact:' + gi + ':' + bi + ':' + mood;
    const t = renderPortrait({ view: 'portrait', id, body: b, cloak: gi + bi, ill: mood === -1 && bi === 0, mood, genre: g, tint: null }, kit);
    portraits.push({ label: (g ?? 'none') + '/' + b + '/' + mood, w: t.w, h: t.h, d: t.d });
  })));
  out.push(sheetOf('portraits', portraits, 12));
  out.push(sheetOf('people', genres.map((g) => {
    const sc = land(biome, 'day', 'people:' + g);
    sc.art4 = {
      ...emptyArt(g), person: { id: 'p:' + g, body: bodyOf('farmer', g), cloak: 1, ill: false },
      travellers: kit.kit('beast').slice(0, 2).map((B, i) => ({ id: 't:' + i, body: bodies[i % bodies.length]!, beast: B.words?.[0] ?? null, cloak: 3 + i })),
    };
    return sceneTile(g ?? 'none', sc, kit);
  }), 4));

  // maps: every biome's colour and every mark
  const biomes = reg.at<BiomeDef>('biomes', kit.v);
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const legend: Record<string, string> = {};
  biomes.forEach((b, i) => { legend[letters[i % 26]!] = rgbHex(kit.biome(b.id)); });
  const row = biomes.map((_, i) => letters[i % 26]).join('');
  const m = renderMap({ view: 'map', zoom: 'world', rows: [row, row, row], legend, cell: 6,
    marks: ['you', 'settlement', 'seat', 'site', 'rare'].map((mark, i) => ({ x: i * 2, y: 1, mark: mark as 'you' })) }, kit);
  out.push({ name: 'map', w: m.w, h: m.h, d: m.d, labels: biomes.map((b) => b.id) });
  return out;
}

const rgbHex = (c: RGB) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
