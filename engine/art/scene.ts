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
import { Canvas, hex, mix, paint, stamp, flickers, rampOf, type RGB } from './sprite.js';
import type { ArtKit } from './kit.js';

/** What a version 4 scene shows, beyond the stage 1 scene. Built by the game and by systems (System.picture). */
export interface Art4 {
  genre: string | null;
  culture: { roof: string; pattern: string; tint: string; wall: string } | null;
  /** A settlement here: its square or its houses. */
  town: { square: boolean } | null;
  weather: string | null;
  things: { id: string; kind: string; tags: string[]; fixture: boolean; state: string | null; marks: string[] }[];
  person: { id: string; body: string; cloak: number; ill: boolean } | null;
  travellers: { id: string; body: string; beast: string | null; cloak: number }[];
  /** Stage 7: other players standing here (shared worlds), drawn as figures in the foreground. */
  players?: { id: string; body: string; cloak: number }[];
  creatures: { id: string; kind: string; tags: string[]; boss: boolean }[];
  /** Marks on the scene itself: overlay part ids ('trap:sprung', 'house:owned', 'plague:mark'). */
  marks: string[];
  rarity: string;
}

export type Scene4 = PixelScene & { art4?: Art4 | null };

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
  const base = render({ ...sc, objs: [], actor: null } as PixelScene);
  const cv = new Canvas(W, H, base);
  const frame = opts.frame ?? 0;
  const G = kit.genre(a.genre);
  const light: RGB = sc.z < 0 ? [0.8, 0.78, 0.74] : TINT[sc.phase] ?? [1, 1, 1];
  const r = rng(h32('art4', sc.roomSeed));

  cv.wash(G.wash, G.strength);

  // a settlement's houses, in the culture's own style
  if (a.town && sc.z === 0) houses(cv, kit, sc, a, light, frame);

  // weather over land and sky
  if (sc.z >= 0 && a.weather) weather(cv, kit, sc, a.weather, frame);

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
    const [x, y] = m.startsWith('trap:') ? [64, 95] : m === 'carved' ? [40, 95] : [60, 74];
    stamp(cv, P, x, y, paint({ ramp: kit.ramp(['metal']), a: m === 'plague:mark' ? [200, 40, 30] : G.accent }), { light, scale: m.startsWith('trap:') ? 2 : 1 });
  }

  if (opts.eyesClosed) for (let y = 0; y < H; y++) { const k = Math.max(0, 1 - Math.abs(y - 50) / 5); for (let x = 0; x < W; x++) { const c = cv.get(x, y); cv.set(x, y, [c[0] * k * 0.6, c[1] * k * 0.6, c[2] * k * 0.6]); } }
  return cv.d;
}

function drawThing(cv: Canvas, kit: ArtKit, t: Art4['things'][number], x: number, y: number, s: number, light: RGB, frame: number, accent: RGB): void {
  const P = kit.thingPart(t.kind, t.tags, t.fixture);
  stamp(cv, P, x, y, paint({ ramp: kit.ramp(t.tags), a: accent }), { scale: s, light, frame });
  const marks = [...(t.state ? ['state:' + t.state] : []), ...t.marks];
  marks.forEach((m, i) => {
    const O = kit.part('overlay:' + m);
    if (O) stamp(cv, O, x + i * 4, y - P.h * s, paint({ ramp: kit.ramp(['remains']), a: accent }), { light, frame });
  });
}

function person(cv: Canvas, kit: ArtKit, body: string, id: string, cloak: number, ill: boolean, x: number, y: number, light: RGB, accent: RGB, beast: string | null): void {
  const B = kit.part('body:' + body) ?? kit.kit('body')[0];
  if (!B) return;
  const P = kit.people(), hsh = h32(id);
  const skin = P.skin[hsh % P.skin.length]!;
  const p = paint({ s: ill ? mix(skin, [120, 170, 90], 0.45) : skin, h: P.hair[(hsh >>> 4) % P.hair.length]!, c: P.cloak[cloak % P.cloak.length] ?? P.cloak[0]!, a: accent, ramp: kit.ramp(['metal']) });
  if (beast) {
    const Bt = kit.beast(beast);
    if (Bt) stamp(cv, Bt, Bt.h > 9 ? x - 5 : x + 9, y, paint({ ramp: Bt.beast === 'mule' ? kit.ramp(['hide']) : kit.ramp(['wood']), a: accent }), { light });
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
