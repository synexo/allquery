/**
 * Scenes from version 4 on: the stage 1 renderer paints the land and the sky,
 * then part kits paint everything in it, tinted by genre and culture, with
 * state overlays from deltas and light animation.
 *
 * Rules (the same as the stage 1 renderer):
 * - Draw only what the scene says is there. Every field of Art4 is a scene
 *   feature, and tests/art.test.ts proves each one changes the picture.
 * - Deterministic: integer hashing and plain arithmetic, no trigonometry.
 * - Scenes without art4 (every region before version 4) are drawn by the
 *   stage 1 renderer alone, byte for byte as before.
 */
import { render, W, H, type PixelScene } from '../render/pixel.js';
import { h32, rng } from '../hash.js';
import { Canvas, hex, mix, paint, stamp, slotColour, flickers, rampOf, type RGB, type PartDef, type Paint, type StampOpts } from './sprite.js';
import { daylight } from './daylight.js';
import { drawMotifs } from './motifs.js';
import type { ArtKit, Stage, Townscape } from './kit.js';

/** What a version 4 scene shows, beyond the stage 1 scene. Built by the game and by systems (System.picture). */
export interface Art4 {
  genre: string | null;
  culture: { roof: string; pattern: string; tint: string; wall: string } | null;
  /** A settlement here: its square or its houses. */
  town: { square: boolean } | null;
  weather: string | null;
  /** `hue` (version 21): the colour its name gives it ("blue" for a blue flower), drawn from `hue:<word>` palettes. */
  things: { id: string; kind: string; tags: string[]; fixture: boolean; state: string | null; marks: string[]; hue?: string }[];
  person: { id: string; body: string; cloak: number; ill: boolean } | null;
  travellers: { id: string; body: string; beast: string | null; cloak: number }[];
  /** Stage 7: other players standing here (shared worlds), drawn as figures in the foreground. */
  players?: { id: string; body: string; cloak: number }[];
  creatures: { id: string; kind: string; tags: string[]; boss: boolean }[];
  /** Marks on the scene itself: overlay part ids ('trap:sprung', 'house:owned', 'plague:mark'). */
  marks: string[];
  rarity: string;
  /** Version 19: too dark to see; the picture is darkened to match the words. Absent means lit. */
  dark?: boolean;
  /** Version 30: the room's own words (its line and more), whose gulls, gorse, mist and paths are drawn (engine/art/motifs.ts). */
  said?: string[];
  /** Version 30: the weather covers the sky; the sky is drawn grey, with no sun, moon or stars. */
  overcast?: boolean;
}

export type Scene4 = PixelScene & { art4?: Art4 | null };

/** Scenes in places first drawn at this version or later are staged (packs/palettes/v19-stage.json). */
export const STAGE_V = 19;

/** Version 21: things are drawn in the colour their name gives them (packs/palettes/v21-hues.json). */
export const HUE_V = 21;
/** Colour words in names, and the palette each is drawn from. */
export const HUE_WORDS: Record<string, string> = {
  white: 'white', grey: 'grey', gray: 'grey', black: 'black', jet: 'black', silver: 'silver', silvery: 'silver',
  red: 'red', crimson: 'red', scarlet: 'red', orange: 'orange', yellow: 'yellow', gold: 'gold', golden: 'gold', amber: 'amber',
  brown: 'brown', rust: 'rust', rusty: 'rust', copper: 'copper', bronze: 'bronze', green: 'green', blue: 'blue',
  purple: 'purple', violet: 'violet', pink: 'pink',
};
/** The colour a thing's words give it ("a rusty knife": rust), or undefined. */
export function hueOf(words: string): string | undefined {
  for (const w of words.toLowerCase().split(/[\s-]+/)) if (HUE_WORDS[w]) return HUE_WORDS[w];
  return undefined;
}
/** How a thing is painted: in its material's colours, or (version 21) in the colour its name gives it. */
export function thingPaint(kit: ArtKit, P: PartDef, t: { tags: string[]; hue?: string }, accent: RGB): Paint {
  const hue = t.hue ? kit.hue(t.hue) : null;
  if (!hue) return paint({ ramp: kit.ramp(t.tags), a: accent });
  // petals or a gem take the colour where they are much of the thing; otherwise the whole thing does
  const all = P.rows.join('').replace(/\./g, ''), a = all.split('a').length - 1;
  return a >= all.length / 5 ? paint({ ramp: kit.ramp(t.tags), a: hue[1] }) : paint({ ramp: hue, a: accent });
}

const TINT: Record<string, RGB> = { day: [1, 1, 1], dawn: [0.92, 0.82, 0.86], dusk: [0.9, 0.72, 0.74], night: [0.5, 0.55, 0.72] };
/** How many motes of light each rarity tier shows (plain shows none). */
export const RARITY_MOTES: Record<string, number> = { notable: 3, remarkable: 8, wondrous: 18 };
const PATTERNS = ['plain', 'stripes', 'checks', 'dots', 'zigzag'] as const;
export const PATTERN_NAMES: readonly string[] = PATTERNS;

/** Whether a version 4 scene has anything that light animation moves. */
export function animates(sc: Scene4, kitAny: ArtKit): boolean {
  const a = sc.art4;
  if (!a) return false;
  const kit = kitAny.at(sc.v);
  if (a.weather && (kit.weather(a.weather)?.particles ?? 'none') !== 'none') return true;
  if (a.town && sc.phase !== 'day') return true;
  if (RARITY_MOTES[a.rarity]) return true;
  return a.things.some((t) => t.state === 'lit' || flickers(kit.thingPart(t.kind, t.tags, t.fixture))) || a.creatures.some((c) => flickers(kit.creaturePart(c.kind, c.tags)));
}

/** Draw a scene. Pass the art kit for version 4 scenes; frame moves light animation (0 is the still picture). */
export function renderScene(sc: Scene4, kitAny: ArtKit | null, opts: { eyesClosed?: boolean; frame?: number } = {}): Uint8ClampedArray {
  const a = sc.art4;
  if (!a || !kitAny) return render(sc, opts.eyesClosed ? { eyesClosed: true } : undefined);
  const kit = kitAny.at(sc.v);
  const base = render({ ...sc, objs: [], actor: null, ...(a.overcast ? { overcast: true } : {}) } as PixelScene);
  const cv = new Canvas(W, H, base);
  const frame = opts.frame ?? 0;
  const G = kit.genre(a.genre);
  const light: RGB = sc.z < 0 ? [0.8, 0.78, 0.74] : sc.v >= STAGE_V && typeof sc.minute === 'number' ? daylight(sc.minute, sc.v).light : TINT[sc.phase] ?? [1, 1, 1];
  const r = rng(h32('art4', sc.roomSeed));

  cv.wash(G.wash, G.strength);

  // a settlement's houses, in the culture's own style; version 19 draws a street of the genre's buildings instead
  const TS = a.town && sc.z === 0 ? kit.townscape(a.genre) : null;
  if (TS) street(cv, sc, a, TS, light, frame);
  else if (a.town && sc.z === 0) houses(cv, kit, sc, a, light, frame);

  // weather over land and sky
  if (sc.z >= 0 && a.weather) weather(cv, kit, sc, a.weather, frame);

  // version 30: what the room's words name is drawn too
  if (a.said?.length && !a.dark) drawMotifs(cv, kit, sc, a.said, !!a.town, light);

  // version 19: what is here is staged in front, larger, rimmed and shadowed, so it reads against the land
  const ST = kit.stage();
  if (ST) { staged(cv, kit, sc, a, ST, light, frame, G.accent); return finish(cv, kit, sc, a, ST, light, frame, G.accent, opts.eyesClosed); }

  // fixtures stand in the middle ground, small things lie in front, each placed by its own id
  const fixtures = a.things.filter((t) => t.fixture), small = a.things.filter((t) => !t.fixture);
  fixtures.forEach((t, i) => {
    const rh = rng(h32(t.id, 7));
    const x = Math.round(14 + ((i + rh()) / Math.max(1, fixtures.length)) * 100), y = 84 + Math.floor(rh() * 3);
    drawThing(cv, kit, t, x, y, 2, light, frame, G.accent);
  });
  small.forEach((t, i) => {
    const rh = rng(h32(t.id, 99));
    const x = Math.round(10 + ((i + rh()) / Math.max(1, small.length)) * 108), y = Math.round(90 + rh() * 5);
    drawThing(cv, kit, t, x, y, 1, light, frame, G.accent);
  });

  // creatures come in from the left, bosses twice the size with a crown of their kind
  a.creatures.forEach((c, i) => {
    const P = kit.creaturePart(c.kind, c.tags), s = c.boss ? 2 : 1;
    const ramp = c.tags.includes('magic') ? kit.ramp(['magic']) : c.tags.includes('humanoid') ? kit.ramp(['cloth']) : kit.ramp(['pelt']);
    const x = 18 + i * 22 + Math.floor(r() * 6), y = 92;
    stamp(cv, P, x, y, paint({ ramp, a: G.accent }), { scale: s, light, frame, flip: (h32(c.id) & 1) === 1 });
    if (c.boss) { const crown = kit.part('overlay:boss:crown'); if (crown) stamp(cv, crown, x, y - P.h * s - 1, paint({ a: [212, 170, 48], w: [255, 250, 220] }), { light }); }
  });

  // the person who lives here, and travellers passing
  const people = kit.people();
  if (a.person) person(cv, kit, a.person.body, a.person.id, a.person.cloak, a.person.ill, 86, 90, light, G.accent, null);
  a.travellers.forEach((t, i) => person(cv, kit, t.body, t.id, t.cloak, false, 104 + i * 12, 91, light, G.accent, t.beast));
  (a.players ?? []).slice(0, 4).forEach((p, i) => person(cv, kit, p.body, p.id, p.cloak, false, 30 + i * 12, 94, light, G.accent, null));
  void people;

  // a rare place has a light of its own: motes that drift, more the rarer it is
  const motes = RARITY_MOTES[a.rarity] ?? 0;
  if (motes) {
    const rr = rng(h32('rarity', sc.roomSeed)), glow = a.rarity === 'wondrous' ? [255, 236, 170] as RGB : mix(G.accent, [255, 255, 255], 0.6);
    if (a.rarity === 'wondrous') cv.wash([255, 230, 160], 0.08);
    for (let i = 0; i < motes; i++) {
      const x = Math.floor(rr() * W), y = 40 + Math.floor(rr() * 50) - ((frame + i) % 4);
      cv.blend(x, y, glow, 0.85); cv.blend(x + 1, y, glow, 0.35); cv.blend(x - 1, y, glow, 0.35); cv.blend(x, y - 1, glow, 0.35);
    }
  }

  // marks on the scene: traps, a house that is yours, a plague mark
  for (const m of a.marks) {
    const P = kit.part('overlay:' + m);
    if (!P) continue;
    // sickness is marked where people live, hung on a door, never over open country
    const plagueAtDoor = m === 'plague:mark' && sc.v >= STAGE_V;
    if (plagueAtDoor && !(a.town && sc.z === 0)) continue;
    const [x, y] = m.startsWith('trap:') ? [64, 95] : m === 'carved' ? [40, 95] : plagueAtDoor ? [doorAt(sc, a, kit), 76] : [60, 74];
    stamp(cv, P, x, y, paint({ ramp: kit.ramp(['metal']), a: m === 'plague:mark' ? [200, 40, 30] : G.accent }), { light, scale: m.startsWith('trap:') ? 2 : 1 });
  }

  if (opts.eyesClosed) for (let y = 0; y < H; y++) { const k = Math.max(0, 1 - Math.abs(y - 50) / 5); for (let x = 0; x < W; x++) { const c = cv.get(x, y); cv.set(x, y, [c[0] * k * 0.6, c[1] * k * 0.6, c[2] * k * 0.6]); } }
  return cv.d;
}

/**
 * Version 19 staging. Fixtures stand in the middle ground, small things lie in
 * a front row, creatures come in from the left and the person who lives here
 * stands to the right, all drawn larger than before with a dark rim and a
 * shadow, nearest last. Travellers stay small, passing in the distance.
 */
function staged(cv: Canvas, kit: ArtKit, sc: Scene4, a: Art4, ST: Stage, light: RGB, frame: number, accent: RGB): void {
  type Fig = { y: number; draw: () => void };
  const figs: Fig[] = [];
  a.travellers.forEach((t, i) => figs.push({ y: 86, draw: () => person(cv, kit, t.body, t.id, t.cloak, false, 104 + i * 10, 86, light, accent, t.beast) }));
  // in a version 19 street the buildings are the backdrop, so a building standing here isn't drawn again
  const inStreet = a.town && !a.town.square && sc.z === 0 && kit.townscape(a.genre);
  const fixtures = a.things.filter((t) => t.fixture && !(inStreet && t.tags.includes('building'))), small = a.things.filter((t) => !t.fixture).slice(0, ST.most);
  fixtures.forEach((t, i) => {
    const rh = rng(h32(t.id, 7));
    const x = Math.round(16 + ((i + rh()) / Math.max(1, fixtures.length)) * 96), y = 82 + Math.floor(rh() * 3);
    figs.push({ y, draw: () => drawStaged(cv, kit, t, x, y, ST.fixture, light, frame, accent, ST) });
  });
  // the front row leaves room for whoever stands here: things take the free places, the rest a row behind
  const taken = [...(a.person ? [92] : []), ...a.creatures.map((c, i) => 24 + i * 28 + (h32(c.id) % 5)), ...(a.players ?? []).slice(0, 4).map((_, i) => 40 + i * 14)];
  const free: number[] = [];
  for (let x = 12; x <= 116; x += 13) if (taken.every((t) => Math.abs(t - x) > 11)) free.push(x);
  small.forEach((t, i) => {
    const rh = rng(h32(t.id, 99)), front = i < free.length;
    const x = front ? free[Math.floor((i * free.length) / Math.min(small.length, free.length))]! + Math.round((rh() - 0.5) * 4) : Math.round(16 + ((i - free.length + rh()) / Math.max(1, small.length - free.length)) * 96);
    const y = front ? 92 + Math.round(rh() * 3) : 87;
    figs.push({ y, draw: () => drawStaged(cv, kit, t, x, y, ST.thing, light, frame, accent, ST) });
  });
  a.creatures.forEach((c, i) => {
    const P = kit.creaturePart(c.kind, c.tags), s = c.boss ? ST.boss : ST.creature;
    const ramp = c.tags.includes('magic') ? kit.ramp(['magic']) : c.tags.includes('humanoid') ? kit.ramp(['cloth']) : kit.ramp(['pelt']);
    const x = 24 + i * 28 + (h32(c.id) % 5), y = 94 + (i % 2);
    const o: StampOpts = { scale: s, light, frame, flip: (h32(c.id) & 1) === 1 };
    figs.push({ y, draw: () => {
      rimmed(cv, P, x, y, paint({ ramp, a: accent }), o, ST);
      if (c.boss) { const crown = kit.part('overlay:boss:crown'); if (crown) stamp(cv, crown, x, y - P.h * s - 1, paint({ a: [212, 170, 48], w: [255, 250, 220] }), { light, scale: 2 }); }
    } });
  });
  (a.players ?? []).slice(0, 4).forEach((p, i) => figs.push({ y: 95, draw: () => person(cv, kit, p.body, p.id, p.cloak, false, 40 + i * 14, 95, light, accent, null, ST) }));
  if (a.person) { const P = a.person; figs.push({ y: 93, draw: () => person(cv, kit, P.body, P.id, P.cloak, P.ill, 92, 93, light, accent, null, ST) }); }
  figs.sort((p, q) => p.y - q.y).forEach((f) => f.draw());
}

/** The rest of a staged scene: marks, a rare place's light, darkness, closed eyes. */
function finish(cv: Canvas, kit: ArtKit, sc: Scene4, a: Art4, ST: Stage, light: RGB, frame: number, accent: RGB, eyesClosed?: boolean): Uint8ClampedArray {
  const motes = RARITY_MOTES[a.rarity] ?? 0;
  if (motes && !a.dark) {
    const rr = rng(h32('rarity', sc.roomSeed)), glow = a.rarity === 'wondrous' ? [255, 236, 170] as RGB : mix(accent, [255, 255, 255], 0.6);
    if (a.rarity === 'wondrous') cv.wash([255, 230, 160], 0.08);
    for (let i = 0; i < motes; i++) {
      const x = Math.floor(rr() * W), y = 40 + Math.floor(rr() * 50) - ((frame + i) % 4);
      cv.blend(x, y, glow, 0.85); cv.blend(x + 1, y, glow, 0.35); cv.blend(x - 1, y, glow, 0.35); cv.blend(x, y - 1, glow, 0.35);
    }
  }
  for (const m of a.marks) {
    const P = kit.part('overlay:' + m);
    if (!P) continue;
    // a plague mark is the yellow cloth hung on a door where sickness is, never over open country
    if (m === 'plague:mark' && !(a.town && sc.z === 0)) continue;
    const [x, y] = m.startsWith('trap:') ? [64, 95] : m === 'carved' ? [40, 95] : m === 'plague:mark' ? [doorAt(sc, a, kit), 76] : [60, 74];
    stamp(cv, P, x, y, paint({ ramp: kit.ramp(['metal']), a: m === 'plague:mark' ? ST.plague : accent }), { light, scale: m.startsWith('trap:') ? 2 : 1 });
  }
  // too dark to see: the words say so, and so does the picture
  if (a.dark) cv.wash(ST.dark, ST.darkStrength);
  if (eyesClosed) for (let y = 0; y < H; y++) { const k = Math.max(0, 1 - Math.abs(y - 50) / 5); for (let x = 0; x < W; x++) { const c = cv.get(x, y); cv.set(x, y, [c[0] * k * 0.6, c[1] * k * 0.6, c[2] * k * 0.6]); } }
  return cv.d;
}

/** A shadow on the ground under a figure, then a dark rim round it, then the figure itself. */
function rimmed(cv: Canvas, P: PartDef, x: number, y: number, p: Paint, o: StampOpts, ST: Stage): void {
  const s = o.scale ?? 1, w = P.w * s, x0 = x - Math.floor(w / 2), y0 = y - P.h * s;
  const rx = w / 2 + 1, ry = Math.max(1.5, s * 1.2);
  for (let v = -Math.ceil(ry); v <= Math.ceil(ry); v++) for (let u = -Math.ceil(rx); u <= Math.ceil(rx); u++) {
    const d = (u * u) / (rx * rx) + (v * v) / (ry * ry);
    if (d <= 1) cv.blend(x + u, y + v - 1, ST.shadow, ST.shadowStrength * (1 - d * 0.6));
  }
  const filled = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= P.w || j >= P.h) return false;
    const ch = P.rows[j]![o.flip ? P.w - 1 - i : i]!;
    return slotColour(ch, p, i, j, 0) !== null;
  };
  for (let j = -1; j <= P.h; j++) for (let i = -1; i <= P.w; i++) {
    if (filled(i, j)) continue;
    if (!(filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1))) continue;
    // the rim is one screen pixel wide on the figure's side of the cell
    for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) {
      const near = (filled(i - 1, j) && u === 0) || (filled(i + 1, j) && u === s - 1) || (filled(i, j - 1) && v === 0) || (filled(i, j + 1) && v === s - 1);
      if (near) cv.set(x0 + i * s + u, y0 + j * s + v, ST.rim);
    }
  }
  stamp(cv, P, x, y, p, o);
}

function drawStaged(cv: Canvas, kit: ArtKit, t: Art4['things'][number], x: number, y: number, s: number, light: RGB, frame: number, accent: RGB, ST: Stage): void {
  const P = kit.thingPart(t.kind, t.tags, t.fixture);
  rimmed(cv, P, x, y, thingPaint(kit, P, t, accent), { scale: s, light, frame }, ST);
  const marks = [...(t.state ? ['state:' + t.state] : []), ...t.marks];
  marks.forEach((m, i) => {
    const O = kit.part('overlay:' + m);
    if (O) stamp(cv, O, x + i * 6, y - P.h * s, paint({ ramp: kit.ramp(['remains']), a: accent }), { light, frame, scale: Math.max(1, s - 1) });
  });
}

function drawThing(cv: Canvas, kit: ArtKit, t: Art4['things'][number], x: number, y: number, s: number, light: RGB, frame: number, accent: RGB): void {
  const P = kit.thingPart(t.kind, t.tags, t.fixture);
  stamp(cv, P, x, y, thingPaint(kit, P, t, accent), { scale: s, light, frame });
  const marks = [...(t.state ? ['state:' + t.state] : []), ...t.marks];
  marks.forEach((m, i) => {
    const O = kit.part('overlay:' + m);
    if (O) stamp(cv, O, x + i * 4, y - P.h * s, paint({ ramp: kit.ramp(['remains']), a: accent }), { light, frame });
  });
}

function person(cv: Canvas, kit: ArtKit, body: string, id: string, cloak: number, ill: boolean, x: number, y: number, light: RGB, accent: RGB, beast: string | null, ST?: Stage): void {
  const B = kit.part('body:' + body) ?? kit.kit('body')[0];
  if (!B) return;
  const P = kit.people(), hsh = h32(id);
  const skin = P.skin[hsh % P.skin.length]!;
  const p = paint({ s: ill ? mix(skin, [120, 170, 90], 0.45) : skin, h: P.hair[(hsh >>> 4) % P.hair.length]!, c: P.cloak[cloak % P.cloak.length] ?? P.cloak[0]!, a: accent, ramp: kit.ramp(['metal']) });
  if (beast) {
    const Bt = kit.beast(beast);
    if (Bt) stamp(cv, Bt, Bt.h > 9 ? x - 5 : x + 9, y, paint({ ramp: Bt.beast === 'mule' ? kit.ramp(['hide']) : kit.ramp(['wood']), a: accent }), { light });
  }
  if (ST) {
    rimmed(cv, B, x, y, p, { light, scale: ST.person }, ST);
    if (ill) { const O = kit.part('overlay:sick'); if (O) stamp(cv, O, x, y - B.h * ST.person - 2, paint({ g: [150, 210, 90] }), { light, scale: ST.person }); }
    return;
  }
  stamp(cv, B, x, y, p, { light });
  if (ill) { const O = kit.part('overlay:sick'); if (O) stamp(cv, O, x, y - B.h - 1, paint({ g: [150, 210, 90] }), { light }); }
}

function houses(cv: Canvas, kit: ArtKit, sc: Scene4, a: Art4, light: RGB, frame: number): void {
  const C = a.culture ?? { roof: 'peaked', pattern: 'plain', tint: '#7a5a3a', wall: '#c8b48c' };
  const roof = kit.roof(C.roof), wall = kit.part('wall:house');
  if (!wall) return;
  const tint = hex(C.tint), wallC = hex(C.wall);
  const n = a.town!.square ? 3 : 2;
  const night = sc.phase === 'night' || sc.phase === 'dusk';
  for (let i = 0; i < n; i++) {
    const rh = rng(h32('house:' + i, sc.roomSeed));
    const x = Math.round(6 + i * (116 / n) + rh() * 8), base = 72 + Math.floor(rh() * 3);
    const wp = paint({ ramp: rampOf(wallC), k: mix(wallC, [20, 16, 12], 0.7), w: night ? [255, 214, 120] : [60, 70, 90], a: tint });
    stamp(cv, wall, x, base, wp, { anchor: 'topleft', light: night ? light : undefined, frame: 0 });
    pattern(cv, C.pattern, x + 1, base, wall.w - 3, 2, mix(tint, [0, 0, 0], 0.15), light);
    if (night && frame) for (const [wx, wy] of [[2, 1], [4, 1], [12, 1]] as const) {
      if (h32('win:' + i + ':' + wx + ':' + frame, sc.roomSeed) % 4 === 0) cv.set(x + wx, base + wy, [255, 236, 170]);
    }
    stamp(cv, roof, x, base - roof.h, paint({ ramp: rampOf(tint), a: tint, k: mix(tint, [0, 0, 0], 0.55) }), { anchor: 'topleft', light });
  }
}

/** The street baseline: buildings stand on it, and the paving runs from it to the front. */
const STREET_Y = 80, SQUARE_Y = 76;

/** Where the first door of a town picture is, for a mark hung on it. */
function doorAt(sc: Scene4, a: Art4, kit: ArtKit): number {
  const T = kit.townscape(a.genre);
  if (!T) return 60;
  const r = rng(h32('street:0', sc.roomSeed));
  const w = T.width[0] + Math.floor(r() * (T.width[1] - T.width[0] + 1));
  return Math.max(6, Math.floor(w / 2) - 2);
}

/**
 * Version 19: a town's street in its genre (packs/townscapes). A row of
 * buildings stands across the picture on paving, with the genre's roofs,
 * windows and features; on the square the row stands further back and lower,
 * leaving the middle open. Every choice is drawn from the room's own seed.
 */
function street(cv: Canvas, sc: Scene4, a: Art4, T: Townscape, light: RGB, frame: number): void {
  const L = (c: RGB): RGB => [c[0] * light[0], c[1] * light[1], c[2] * light[2]];
  const set = (x: number, y: number, c: RGB) => { if (x >= 0 && x < W && y >= 0 && y < H) cv.set(x, y, L(c)); };
  const rect = (x: number, y: number, w: number, h: number, c: RGB) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  const night = sc.phase === 'night' || sc.phase === 'dusk';
  const square = !!a.town?.square;
  const base = square ? SQUARE_Y : STREET_Y, k = square ? 0.72 : 1;
  const r = rng(h32('street', sc.roomSeed));
  const has = (f: string) => T.features.includes(f);
  // the culture's own colours lean the genre's: its walls a little, its roofs more (and its pattern on a band below the eaves)
  const C = a.culture, WC = C ? mix(T.wall, hex(C.wall), 0.3) : T.wall, RC = C ? mix(T.roofColour, hex(C.tint), 0.45) : T.roofColour;
  const dark = mix(WC, [0, 0, 0], 0.45), light2 = mix(WC, [255, 255, 255], 0.18);

  // the paving, from the foot of the houses to the front of the picture
  const g1 = T.ground, g2 = mix(T.ground, [0, 0, 0], 0.22), g3 = mix(T.ground, [255, 255, 255], 0.12);
  for (let y = base; y < H; y++) for (let x = 0; x < W; x++) {
    let c = g1;
    switch (T.paving) {
      case 'cobbles': c = ((x + (y % 4 < 2 ? 0 : 2)) % 4 === 0 || y % 2 === 0 && (x + y) % 7 === 0) ? g2 : (x * 7 + y * 3) % 11 === 0 ? g3 : g1; break;
      case 'flags': c = (y - base) % 6 === 0 || (x + ((y - base) / 6 | 0) * 5) % 10 === 0 ? g2 : g1; break;
      case 'boards': c = x % 5 === 0 ? g2 : (x * 3 + y) % 13 === 0 ? g3 : g1; break;
      case 'wet': c = (x + y * 3) % 9 === 0 ? mix(g1, T.trim, 0.35) : (x * 5 + y) % 17 === 0 ? mix(g1, T.glow, 0.3) : g1; break;
      case 'metal': c = (y - base) % 5 === 0 ? g2 : x % 16 === 0 ? g3 : g1; break;
      case 'grass': c = (x * 13 + y * 7) % 5 === 0 ? g2 : (x * 3 + y * 11) % 7 === 0 ? g3 : g1; break;
      default: c = (x * 13 + y * 7) % 9 === 0 ? g2 : (x * 5 + y * 3) % 11 === 0 ? g3 : g1;
    }
    set(x, y, c);
  }
  // a kerb along the foot of the houses
  for (let x = 0; x < W; x++) set(x, base, g2);

  // masts stand behind the houses, down at the harbour
  if (has('mast')) for (let m = 0; m < 3; m++) {
    const mx = 12 + Math.floor(r() * 104), top = base - 52 * k - Math.floor(r() * 8);
    for (let y = Math.floor(top); y < base - 10; y++) set(mx, y, [60, 44, 30]);
    for (let i = -6; i <= 6; i++) set(mx + i, Math.floor(top) + 6, [60, 44, 30]);
  }

  // the row of buildings
  let x = -Math.floor(r() * 6), i = 0;
  while (x < W) {
    const rb = rng(h32('street:' + i, sc.roomSeed));
    const w = Math.round((T.width[0] + Math.floor(rb() * (T.width[1] - T.width[0] + 1))) * k);
    const h = Math.round((T.height[0] + Math.floor(rb() * (T.height[1] - T.height[0] + 1))) * k);
    // on the square, the middle stays open
    if (square && x + w > 40 && x < 88) { x = 88; i++; continue; }
    const top = base - h, shade = rb() < 0.5 ? WC : mix(WC, [255, 255, 255], 0.08 + rb() * 0.08);
    rect(x, top, w, h, shade);
    // a dark line between houses, so each reads as its own
    for (let y = top; y < base; y++) set(x + w - 1, y, dark);
    if (has('stack')) for (let y = top + 6; y < base; y += 7) for (let j = 0; j < w; j++) set(x + j, y, dark);
    if (has('beams')) { for (let y = top; y < base; y += 6) for (let j = 0; j < w; j++) set(x + j, y, T.trim); for (let j = 0; j < w; j += 6) for (let y = top; y < base; y++) set(x + j, y, T.trim); }
    if (has('patches')) for (let n = 0; n < 3; n++) rect(x + Math.floor(rb() * (w - 5)), top + Math.floor(rb() * (h - 6)), 5, 4, n % 2 ? T.trim : light2);
    if (has('hazard')) for (let j = 0; j < w; j++) set(x + j, base - 3, ((j >> 1) & 1) ? T.trim : [20, 20, 20]);
    if (has('pipes')) for (let j = 0; j < w; j++) { set(x + j, top + 3, [90, 96, 100]); set(x + j, top + 4, [60, 64, 68]); }

    // windows, lit at night
    const lit = (n: number) => night && (h32('win:' + i + ':' + n + ':' + (frame >> 1), sc.roomSeed) % 3 !== 0);
    const win = (wx: number, wy: number, ww: number, wh: number, n: number) => rect(wx, wy, ww, wh, lit(n) ? T.glow : mix(WC, [20, 26, 40], 0.75));
    let n = 0;
    switch (T.windows) {
      case 'grid': for (let wy = top + 4; wy < base - 10; wy += 7) for (let wx = x + 3; wx < x + w - 4; wx += 6) win(wx, wy, 3, 4, n++); break;
      case 'band': for (let wy = top + 3; wy < base - 8; wy += 4) { for (let wx = x + 2; wx < x + w - 3; wx++) set(wx, wy, lit(n) || (h32('band:' + i + ':' + wy + ':' + wx, sc.roomSeed) % 5 === 0) ? T.glow : mix(WC, [20, 26, 40], 0.6)); n++; } break;
      case 'arched': for (let wx = x + 3; wx < x + w - 4; wx += 7) { win(wx, top + 6, 3, 5, n++); set(wx + 1, top + 5, lit(n - 1) ? T.glow : dark); } break;
      case 'round': for (let wx = x + 4; wx < x + w - 5; wx += 8) { win(wx, top + 6, 4, 4, n++); set(wx, top + 6, shade); set(wx + 3, top + 6, shade); set(wx, top + 9, shade); set(wx + 3, top + 9, shade); } break;
      case 'slit': for (let wx = x + 3; wx < x + w - 3; wx += 5) win(wx, top + 4, 2, 2, n++); break;
      default: break;
    }
    if (C && h > 12) pattern(cv, C.pattern, x + 1, top + 1, w - 2, 2, mix(hex(C.tint), [0, 0, 0], 0.15), light);
    // a door at the foot of each house
    const dx = x + Math.floor(w / 2) - 2;
    rect(dx, base - 8, 4, 8, mix(WC, [30, 20, 10], 0.7));

    // the roof
    const rc = RC, re = mix(rc, [0, 0, 0], 0.3);
    switch (T.roof) {
      case 'peak': for (let j = 0; j <= Math.floor(w / 2) + 1; j++) for (let y = 0; y < Math.max(1, Math.floor((Math.floor(w / 2) + 1 - j) * 0.6)); y++) { set(x - 1 + j, top - 1 - y, y === 0 ? re : rc); set(x + w - j, top - 1 - y, y === 0 ? re : rc); } break;
      case 'gable': for (let j = 0; j < w + 2; j++) { const hgt = Math.max(1, Math.floor(Math.min(j, w + 1 - j) * 0.8)); for (let y = 0; y < hgt; y++) set(x - 1 + j, top - 1 - y, y === hgt - 1 ? re : rc); } break;
      case 'dome': { const rx = w / 2, ry = Math.min(10, w / 2); for (let j = 0; j < w; j++) { const u = (j + 0.5 - rx) / rx, hgt = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * ry); for (let y = 0; y < hgt; y++) set(x + j, top - 1 - y, y === hgt - 1 ? light2 : rc); } break; }
      case 'sawtooth': for (let j = 0; j < w; j++) { const hgt = 1 + (j % 6); for (let y = 0; y < hgt; y++) set(x + j, top - 1 - y, rc); } break;
      case 'false': rect(x, top - 6, w, 6, shade); for (let j = 0; j < w; j++) set(x + j, top - 6, re); rect(x + 2, top - 4, w - 4, 3, T.trim); break;
      default: for (let j = 0; j < w; j++) { set(x + j, top - 1, re); set(x + j, top - 2, rc); }
    }
    // things on the roof
    if (has('chimney')) { const cx = x + 3 + Math.floor(rb() * Math.max(1, w - 8)), ch = top - 6 - Math.floor(rb() * 3); rect(cx, ch, 3, top - ch, mix(WC, [0, 0, 0], 0.25)); for (let p = 0; p < 4; p++) cv.blend(cx + 1 + ((p + frame) % 2), ch - 2 - p * 2, [200, 200, 200], 0.5 - p * 0.1); }
    if (has('smoke') && rb() < 0.6) for (let p = 0; p < 5; p++) cv.blend(x + Math.floor(w / 2) + ((p + frame) % 2), top - 6 - p * 2, [190, 190, 190], 0.45 - p * 0.08);
    if (has('antenna') && rb() < 0.7) { const ax = x + 2 + Math.floor(rb() * Math.max(1, w - 4)); for (let y = top - 8; y < top; y++) set(ax, y, [140, 140, 150]); if (night || frame & 1) set(ax, top - 9, T.trim); }
    if (has('solar')) for (let j = 2; j < w - 2; j += 3) set(x + j, top - 2, [40, 70, 130]);
    if (has('neon') && rb() < 0.8) { const nx = x + 1 + Math.floor(rb() * Math.max(1, w - 4)), ny = top + 3 + Math.floor(rb() * Math.max(1, h - 20)); const c = rb() < 0.5 ? T.trim : T.glow; for (let y = 0; y < 9; y++) { cv.set(nx, ny + y, c); cv.set(nx + 1, ny + y, c); cv.blend(nx - 1, ny + y, c, 0.3); cv.blend(nx + 2, ny + y, c, 0.3); } }
    if (has('sign') && rb() < 0.7) { set(x + 2, base - 14, dark); rect(x + 1, base - 13, 6, 3, T.trim); }
    if (has('vines')) for (let v = 0; v < Math.floor(w * h / 40); v++) set(x + Math.floor(rb() * w), top + Math.floor(rb() * h), rb() < 0.5 ? [70, 130, 60] : [96, 160, 70]);
    if (has('shield')) { const sx = x + 3 + Math.floor(rb() * Math.max(1, w - 8)); rect(sx, base - 14, 4, 4, rb() < 0.5 ? T.trim : [150, 40, 30]); set(sx + 1, base - 13, [230, 220, 200]); }
    if (has('columns')) for (let j = x + 1; j < x + w - 1; j += 5) for (let y = top + 2; y < base; y++) set(j, y, light2);
    if (has('porch')) { for (let j = 0; j < w; j++) set(x + j, base - 9, T.trim); for (let j = 0; j < w; j += 4) for (let y = base - 9; y < base; y++) set(x + j, y, T.trim); }
    if (has('lights') && (frame + i) % 2 === 0) set(x + Math.floor(w / 2), top - 2, T.trim);
    x += w; i++;
  }
  // between and before the houses
  if (has('bridge') && !square) rect(0, base - 34, W, 2, light2);
  if (has('lamp')) for (let lx = 10 + Math.floor(r() * 10); lx < W; lx += 34) { for (let y = base - 16; y < base + 2; y++) set(lx, y, [30, 30, 34]); rect(lx - 1, base - 19, 3, 3, [30, 30, 34]); set(lx, base - 18, night ? T.glow : [220, 210, 170]); if (night) for (let gy = -3; gy <= 3; gy++) for (let gx = -3; gx <= 3; gx++) if (gx * gx + gy * gy <= 9) cv.blend(lx + gx, base - 18 + gy, T.glow, 0.25); }
  if (has('fence')) for (let fx = 0; fx < W; fx += 3) { set(fx, base + 1, [230, 226, 214]); set(fx, base + 2, [230, 226, 214]); }
  if (has('rail')) for (let fx = 4; fx < W; fx += 40) { rect(fx, base + 1, 14, 1, [90, 64, 40]); set(fx, base + 2, [90, 64, 40]); set(fx + 13, base + 2, [90, 64, 40]); }
  if (has('drum')) { const dx = 20 + Math.floor(r() * 80); rect(dx, base - 5, 5, 6, [70, 60, 50]); for (let p = 0; p < 3; p++) cv.blend(dx + 1 + p, base - 6 - ((p + frame) % 2), [255, 150, 50], 0.8); }
  if (night) cv.wash([10, 12, 30], 0.1);
}

/** A culture's pattern along the top of a wall. */
function pattern(cv: Canvas, name: string, x: number, y: number, w: number, h: number, c: RGB, light: RGB): void {
  const lc: RGB = [c[0] * light[0], c[1] * light[1], c[2] * light[2]];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const on = name === 'stripes' ? i % 3 === 0 : name === 'checks' ? (i + j) % 2 === 0 : name === 'dots' ? i % 3 === 1 && j === 0 : name === 'zigzag' ? (i % 4 < 2 ? j === 0 : j === 1) : j === 0;
    if (on) cv.set(x + i, y + j, lc);
  }
}

function weather(cv: Canvas, kit: ArtKit, sc: Scene4, id: string, frame: number): void {
  const Wd = kit.weather(id);
  if (!Wd || !Wd.particles || Wd.particles === 'none') return;
  if (Wd.wash) cv.wash(hex(Wd.wash), Wd.strength ?? 0);
  const col = hex(Wd.color ?? '#ffffff');
  const r = rng(h32('weather:' + id, sc.roomSeed));
  const n = Wd.density ?? 0, fall = frame * 3;
  switch (Wd.particles) {
    case 'streak':
      for (let i = 0; i < n; i++) { const x = Math.floor(r() * W), y = (Math.floor(r() * H) + fall) % H; for (let k = 0; k < 3; k++) cv.blend(x - k, y + k, col, 0.6); }
      if (Wd.flash && frame % 7 === 3) cv.wash([255, 255, 240], 0.25);
      break;
    case 'flake':
      for (let i = 0; i < n; i++) { const x = (Math.floor(r() * W) + (frame & 1)) % W, y = (Math.floor(r() * H) + fall) % H; cv.set(x, y, col); }
      break;
    case 'rime':
      for (let i = 0; i < n; i++) { const x = Math.floor(r() * W), y = 70 + Math.floor(r() * 26); cv.blend(x, y, col, 0.8); }
      break;
    case 'haze':
      for (let y = 30; y < H; y++) for (let x = 0; x < W; x++) cv.blend(x, y, col, 0.12 + ((y - 30) / 66) * 0.25);
      break;
    case 'shimmer':
      for (let i = 0; i < n; i++) { const x = Math.floor(r() * W), y = 56 + Math.floor(r() * 14) + (frame % 2); cv.blend(x, y, col, 0.5); }
      break;
    case 'band':
      for (let b = 0; b < n; b++) {
        const y0 = 6 + b * 9 + Math.floor(r() * 6);
        for (let x = 0; x < W; x++) { const dy = ((x + frame * 2 + b * 13) % 24) < 12 ? 0 : 1; for (let k = 0; k < 3; k++) cv.blend(x, y0 + k + dy, col, 0.3); }
      }
      break;
  }
}

const GUARDS = /guard|watch|soldier|knight|warden|sheriff|ranger|marshal|enforcer/;
/** Which body part a person wears: by role first (guards wear armour), then by genre. */
export function bodyOf(role: string, genre: string | null | undefined): string {
  if (GUARDS.test(role)) return 'armour';
  if (genre === 'high-fantasy') return 'robe';
  if (genre === 'post-apocalypse') return 'rags';
  return 'coat';
}
