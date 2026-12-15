// @ts-nocheck -- ported as-is from the stage 0 prototype; typed scene in, RGBA out.
/**
 * Pixel renderer: turns a scene into a 128 x 96 RGBA buffer.
 *
 * No DOM: the web client copies the buffer to a canvas; any other client can
 * do the same. It may only draw what the scene contains (the no-invention
 * rule). Like the generators it is deterministic: integer hashing, noise and
 * plain arithmetic only, no trigonometry. Any change that alters a picture for
 * an existing scene must be gated on `sc.v` (the region's generator version).
 */
import { h32, rng } from '../hash.js';
import { vnoise } from '../noise.js';
import { daylight } from '../art/daylight.js';

type RGB = [number, number, number] | number[];
export interface PixelScene {
  z: number; v: number; biome: string; site: string | null; phase: 'day' | 'dawn' | 'dusk' | 'night' | string;
  objs: { id: string; kind: string; adj: string; art?: { icon?: string; color?: string } | null }[];
  actor: { cloak: number } | null;
  regionSeed: number; roomSeed: number; carved: boolean;
  /** Minute of the world day: version 19 skies follow it (engine/art/daylight.ts). */
  minute?: number;
  /** Version 30: cloud covers the sky: drawn grey, with no sun, moon or stars. */
  overcast?: boolean;
}

/** round(sin(j / 4) * 2) for j = 0..25, precomputed so no engine's sin is ever called. */
const SMOKE = [0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 0, 0, -1, -1, -2, -2, -2, -2, -2, -2, -1, -1, -1, 0];

export const W = 128, H = 96;
const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x: number, y: number, t: number) => t * 16 > BAYER[(y & 3) * 4 + (x & 3)];

const SKY: Record<string, string[]> = { day: ['#4f9fd6', '#bfe3f0'], dawn: ['#3a4682', '#f4a86a'], dusk: ['#2a2a5e', '#e8775a'], night: ['#060a1c', '#18214a'] };
const TINT: Record<string, number[]> = { day: [1, 1, 1], dawn: [0.92, 0.82, 0.86], dusk: [0.9, 0.72, 0.74], night: [0.36, 0.42, 0.62] };
const GROUND: Record<string, string[]> = {
  meadow: ['#6eae48', '#4d8834', '#9dcc5c'], heath: ['#7a6748', '#5a4b34', '#9a7a58'], scrub: ['#bda46a', '#927c4c', '#dcc690'],
  woods: ['#5c9340', '#3e6c2c', '#86b85a'], forest: ['#2e5a2a', '#1d3e1e', '#467a3a'], marsh: ['#4e6a3a', '#33482a', '#6c8c4c'],
  hills: ['#78a84c', '#557f38', '#a2c86a'], crags: ['#7c7a70', '#55544c', '#a3a296'], snow: ['#e2eaf0', '#b0c0cc', '#ffffff'],
  shore: ['#cbb98a', '#a28f62', '#e6d9ad'], cave: ['#2a231e', '#17120e', '#3e342b'], barrow: ['#3b3328', '#211c15', '#564a3a'],
  canopy: ['#3e7a34', '#24502a', '#5e9a46'], towertop: ['#8a8478', '#5e594f', '#aaa496']
};

export function render(sc: PixelScene, opts?: { eyesClosed?: boolean }): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  const r = rng(sc.roomSeed), rr = rng(sc.regionSeed);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  const get = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  const ell = (cx, cy, rx, ry, cl, cm, cd, rough) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const e = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      const edge = rough ? vnoise(sc.roomSeed, (cx + x) / 2.3, (cy + y) / 2.3) * 0.5 : 0;
      if (e > 1 - edge * 0.6 + 0.2) continue;
      const lit = -x / rx - y / ry;
      set(cx + x, cy + y, lit > 0.55 ? cl : lit < -0.35 ? cd : cm);
    }
  };
  const sky = [], skyline = new Array(W).fill(0);
  const ph = sc.phase, z = sc.z;
  // version 19: the sky, the sun and the moon follow the minute of the day
  const DL = sc.v >= 19 && typeof sc.minute === 'number' ? daylight(sc.minute, sc.v) : null;
  const haze0 = () => DL ? DL.bottom : hex(SKY[ph][1]);

  function drawSky(hor) {
    if (DL) {
      const t = DL.top, b = DL.bottom;
      for (let y = 0; y < hor; y++) for (let x = 0; x < W; x++) { const k = y / hor; set(x, y, dith(x, y, k) ? b : t); }
      sky.push(t, b);
      if (sc.overcast) {
        // a lid of cloud: the day's colours pulled toward grey, and soft bands of heavier cloud
        const g = mixc(t, hex('#9aa2aa'), 0.7), g2 = mixc(b, hex('#b4b8bc'), 0.7), band = mixc(g, hex('#7c848c'), 0.5);
        for (let y = 0; y < hor; y++) for (let x = 0; x < W; x++) { const k = y / hor; set(x, y, dith(x, y, k) ? g2 : g); }
        for (let i = 0; i < 4; i++) { const y0 = 4 + i * Math.floor(hor / 5) + Math.floor(rr() * 4);
          for (let x = 0; x < W; x++) { const dy = ((x + i * 17) % 28) < 14 ? 0 : 1; set(x, y0 + dy, band); if ((x + i) % 3) set(x, y0 + dy + 1, band); } }
        return;
      }
      if (DL.sun) {
        const sx = 6 + Math.round(DL.sun.across * 116), sy = Math.round(hor - 3 - DL.sun.high * (hor - 14)), low = Math.min(1, DL.sun.high / 0.35);
        const c = mixc(hex('#ff9a5a'), hex('#fffbe0'), low);
        ell(sx, sy, low < 1 ? 6 : 5, low < 1 ? 6 : 5, c, mixc(c, hex('#ffb070'), 0.3), mixc(c, hex('#ff9060'), 0.5));
      }
      if (DL.light[0] > 0.6) {
        const nc = 2 + Math.floor(rr() * 3), cc = mixc(b, [255, 255, 255], 0.6);
        for (let i = 0; i < nc; i++) { const cx = rr() * W, cy = 6 + rr() * (hor * 0.45);
          for (let k = 0; k < 4; k++) ell(cx + k * 5 - 8, cy - (k % 2) * 2, 5, 2, cc, cc, mixc(cc, b, 0.4)); }
      }
      return;
    }
    const [t, b] = SKY[ph].map(hex);
    for (let y = 0; y < hor; y++) for (let x = 0; x < W; x++) { const k = y / hor; set(x, y, dith(x, y, k) ? b : t); }
    sky.push(t, b);
    if (ph === 'day') ell(100, 16, 5, 5, hex('#fffbe0'), hex('#fff2b0'), hex('#ffe58a'));
    if (ph === 'dawn' || ph === 'dusk') ell(ph === 'dawn' ? 22 : 106, hor - 6, 7, 7, hex('#ffe0a0'), hex('#ffb070'), hex('#ff9060'));
    // clouds
    const nc = ph === 'night' ? 0 : 2 + Math.floor(rr() * 3);
    for (let i = 0; i < nc; i++) { const cx = rr() * W, cy = 6 + rr() * (hor * 0.45); const cc = hex(ph === 'day' ? '#f4fbff' : '#c98a8a');
      for (let k = 0; k < 4; k++) ell(cx + k * 5 - 8, cy - (k % 2) * 2, 5, 2, cc, cc, mixc(cc, b, 0.4)); }
  }
  function ridge(base, amp, scale, seedK, col, snowcap) {
    for (let x = 0; x < W; x++) {
      const h = base - vnoise(sc.regionSeed ^ seedK, x / scale, 0.5) * amp - vnoise(sc.regionSeed ^ (seedK * 3), x / (scale / 3), 1.5) * amp * 0.25;
      for (let y = Math.max(0, Math.floor(h)); y < H; y++) set(x, y, y < h + 2 && snowcap ? hex('#eef3f6') : col);
      if (!skyline[x] || h < skyline[x]) skyline[x] = Math.floor(h);
    }
  }
  function groundFill(y0, cols) {
    const [b, dk, lt] = cols.map(hex);
    for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = vnoise(sc.roomSeed, x / 3, y / 1.6);
      set(x, y, n > 0.68 ? lt : n < 0.3 ? dk : b);
    }
  }
  // ---------- sprites ----------
  const tree = (x, yb, s) => {
    rect(x - Math.max(1, s / 8), yb - s * 0.55, Math.max(2, s / 4), s * 0.55, hex('#4a3424'));
    ell(Math.round(x), Math.round(yb - s * 0.7), Math.round(s * 0.5), Math.round(s * 0.42), hex('#8cc35c'), hex('#5a9a3c'), hex('#356a28'), true);
  };
  const pine = (x, yb, s, snowy) => {
    rect(x - 1, yb - s * 0.25, 2, s * 0.25, hex('#3d2a1c'));
    for (let j = 0; j < s; j++) { const w = Math.round((j % (s / 3)) * 0.45 + j * 0.18); for (let i = -w; i <= w; i++) set(x + i, yb - s * 0.2 - (s - j), i < -w / 2 ? hex(snowy && j % 5 < 1 ? '#e8f0f0' : '#3f7a3c') : i > w / 2 ? hex('#173a1c') : hex('#25562a')); }
  };
  const rock = (x, yb, s, c) => ell(Math.round(x), Math.round(yb - s * 0.4), Math.round(s * 0.6), Math.round(s * 0.42), mixc(c, [255, 255, 255], 0.3), c, mixc(c, [0, 0, 0], 0.35));
  const bush = (x, yb, s, c) => ell(Math.round(x), Math.round(yb - s * 0.35), Math.round(s * 0.6), Math.round(s * 0.38), mixc(c, [255, 255, 220], 0.25), c, mixc(c, [0, 0, 0], 0.35), true);
  const reed = (x, yb, s) => { for (let j = 0; j < s; j++) set(x + (j > s * 0.7 ? 1 : 0), yb - j, hex(j > s - 3 ? '#7a5434' : '#6d8a3e')); };

  function scatter(kind, n, y0, y1) {
    const items = [];
    for (let i = 0; i < n; i++) items.push([r() * W, y0 + r() * (y1 - y0)]);
    items.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of items) {
      const s = 4 + (y - y0) * 0.55;
      if (kind === 'tree') tree(x, y, s * 1.7);
      else if (kind === 'pine') pine(Math.round(x), y, Math.round(s * 1.9), sc.biome === 'snow');
      else if (kind === 'rock') rock(x, y, s * 0.9, hex(sc.biome === 'snow' ? '#8a929a' : '#8a877c'));
      else if (kind === 'gorse') bush(x, y, s * 0.8, hex(sc.biome === 'heath' ? '#8a6a92' : '#7a7a3a'));
      else if (kind === 'bush') bush(x, y, s * 0.8, hex('#5a8a3a'));
      else if (kind === 'reed') reed(Math.round(x), y, Math.round(s * 1.4));
      else if (kind === 'pool') ell(Math.round(x), Math.round(y), Math.round(s * 1.3), Math.round(s * 0.35), hex('#6a8a8a'), hex('#22403e'), hex('#1a302e'));
      else if (kind === 'flower') { set(x, y, hex(['#f4e04a', '#f0f0f0', '#c070e0', '#6aa0f0'][Math.floor(x * 7 + y) % 4])); }
    }
  }

  function site(k, cx, base) {
    const stone = hex('#8f897c'), stoneD = hex('#5f5a50'), stoneL = hex('#b4ae9e'), dark = hex('#16120e');
    if (k === 'tower') {
      for (let x = -8; x <= 8; x++) { const top = 26 + Math.round(vnoise(sc.roomSeed, x / 2, 3) * 10) + (x > 3 ? 6 : 0);
        for (let y = top; y < base; y++) set(cx + x, y, (y % 4 === 0 || (x + (y >> 2)) % 6 === 0) ? stoneD : x < -4 ? stoneL : x > 5 ? stoneD : stone); }
      rect(cx - 2, base - 30, 3, 5, dark); rect(cx - 5, base - 16, 2, 4, dark); rect(cx + 2, base - 9, 4, 9, dark);
    } else if (k === 'stones') {
      for (let i = 0; i < 6; i++) { const x = cx - 30 + i * 12 + (i % 2) * 3, h = 12 + ((sc.roomSeed >> i) & 7), y = base - (i % 2 ? 0 : 4);
        for (let j = 0; j < h; j++) for (let w = 0; w < 5; w++) set(x + w, y - j, w === 0 ? stoneL : w === 4 ? stoneD : (j + w) % 7 === 0 ? hex('#8aa070') : stone); }
    } else if (k === 'shrine') {
      rect(cx - 8, base - 12, 16, 12, stone); rect(cx - 2, base - 8, 4, 8, dark);
      for (let j = 0; j < 7; j++) rect(cx - 10 + j, base - 13 - j, 20 - j * 2, 1, hex(j % 2 ? '#4f7a3a' : '#5f8a44'));
    } else if (k === 'cabin') {
      for (let y = base - 14; y < base; y++) for (let x = cx - 13; x <= cx + 13; x++) set(x, y, y % 3 === 0 ? hex('#5a3c26') : hex('#7d5636'));
      for (let j = 0; j < 9; j++) rect(cx - 15 + j, base - 15 - j, 30 - j * 2, 1, hex(j % 2 ? '#3a2a22' : '#4a362a'));
      rect(cx - 3, base - 9, 5, 9, dark); rect(cx + 2, base - 9, 2, 9, hex('#8a6440')); rect(cx + 6, base - 11, 4, 3, hex('#2a3a44'));
    } else if (k === 'well') {
      rect(cx - 7, base - 6, 14, 6, stone); rect(cx - 7, base - 6, 14, 1, stoneL); rect(cx - 6, base - 18, 1, 12, hex('#5a3c26')); rect(cx + 5, base - 18, 1, 12, hex('#5a3c26'));
      for (let j = 0; j < 4; j++) rect(cx - 8 + j, base - 19 - j, 16 - j * 2, 1, hex('#6a3a2a'));
    } else if (k === 'camp') {
      for (let j = 0; j < 10; j++) rect(cx + 8 + j, base - j, 18 - j * 2, 1, hex(j % 3 ? '#c8b088' : '#a89068'));
      rect(cx - 6, base - 2, 10, 2, hex('#5a3c26'));
      const fl = ['#ffe680', '#ffb040', '#ff7a30'];
      for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) < 3 - j / 3) set(cx - 1 + i, base - 3 - j, hex(fl[Math.min(2, Math.abs(i) + (j > 4 ? 1 : 0))]));
      for (let j = 0; j < 26; j++) { const sx = cx - 1 + SMOKE[j]!; if (dith(sx, j, 0.5)) set(sx, base - 11 - j, hex('#9a9a9a')); }
    } else if (k === 'barrow') {
      ell(cx, base - 2, 30, 13, hex('#8ab85a'), hex('#5f8f3c'), hex('#3f6a2a'));
      rect(cx - 4, base - 10, 8, 10, dark); rect(cx - 6, base - 12, 12, 2, stoneL); rect(cx - 6, base - 10, 2, 10, stone); rect(cx + 4, base - 10, 2, 10, stoneD);
    } else if (k === 'cavemouth') {
      ell(cx, base - 10, 22, 14, stoneL, stone, stoneD, true);
      ell(cx, base - 4, 8, 8, dark, dark, dark); rect(cx - 8, base - 4, 17, 4, dark);
    } else if (k === 'bigtree') {
      rect(cx - 3, base - 30, 7, 30, hex('#4a3424')); rect(cx - 3, base - 30, 2, 30, hex('#6a4a30'));
      ell(cx, base - 40, 24, 16, hex('#8cc35c'), hex('#5a9a3c'), hex('#356a28'), true);
    } else if (k === 'cairn') {
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - j; i++) rock(cx - (5 - j) * 2.5 + i * 5 + 2, base - j * 4, 5, hex('#8f897c'));
    } else if (k === 'spring') {
      ell(cx, base - 2, 10, 3, hex('#c8eaff'), hex('#4a9ac8'), hex('#2a6a98'));
      rock(cx - 12, base, 5, hex('#7a8a6a')); rock(cx + 12, base, 6, hex('#7a8a6a'));
    }
  }

  const ICON = {
    stone: (x, y, o) => rock(x, y, 4, hex(o.adj === 'white' ? '#e0ddd0' : o.adj === 'mossy' ? '#6a8a5a' : '#8f8a80')),
    flint: (x, y) => rock(x, y, 3, hex('#2a2a2e')), boulder: (x, y) => rock(x, y, 14, hex('#8a877c')),
    stick: (x, y) => { for (let i = 0; i < 7; i++) set(x + i, y - (i >> 1), hex('#7a5434')); },
    driftwood: (x, y) => { for (let i = 0; i < 8; i++) set(x + i, y - ((i * 3) >> 3), hex('#c8c4b8')); },
    bone: (x, y) => { rect(x, y, 6, 1, hex('#ece6d6')); set(x - 1, y - 1, hex('#ece6d6')); set(x + 6, y - 1, hex('#ece6d6')); },
    pinecone: (x, y) => { rect(x, y - 3, 2, 4, hex('#7a5030')); set(x, y - 3, hex('#a07040')); },
    mushroom: (x, y, o) => { rect(x + 1, y - 2, 1, 3, hex('#f0e8d8')); rect(x - 1, y - 3, 5, 2, hex(o.adj === 'red-capped' ? '#d83a2a' : o.adj === 'pale' ? '#e8e0d0' : '#9a6a3a')); },
    feather: (x, y, o) => { const c = hex({ black: '#202020', barred: '#8a7050', white: '#f4f4f4', blue: '#3a6ad0' }[o.adj] || '#888'); for (let i = 0; i < 6; i++) set(x + i, y - (i >> 1), c); },
    reed: (x, y) => reed(x, y, 9), shell: (x, y) => ell(x, y - 1, 2, 2, hex('#ffd8d0'), hex('#f0a8a0'), hex('#c07870')),
    flower: (x, y, o) => { rect(x, y - 4, 1, 5, hex('#3a7a2a')); const c = hex({ yellow: '#f8e040', blue: '#5a8af0', white: '#ffffff', purple: '#b060d8' }[o.adj] || '#fff'); set(x, y - 5, c); set(x - 1, y - 4, c); set(x + 1, y - 4, c); },
    crystal: (x, y, o) => { const c = hex(o.adj === 'violet' ? '#b07af0' : '#c8f0ff'); for (let j = 0; j < 6; j++) for (let i = -2 + (j >> 1); i <= 2 - (j >> 1); i++) set(x + i, y - j, j === 5 ? [255, 255, 255] : c); },
    coin: (x, y, o) => { rect(x, y - 1, 2, 2, hex(o.adj === 'silver' ? '#e0e0e8' : '#e0a040')); },
    key: (x, y) => { rect(x, y, 5, 1, hex('#d0a040')); rect(x - 2, y - 1, 2, 3, hex('#d0a040')); },
    note: (x, y) => { rect(x, y - 3, 4, 4, hex('#f4ecd4')); set(x + 1, y - 2, hex('#6a6a6a')); set(x + 2, y - 1, hex('#6a6a6a')); },
    satchel: (x, y) => { rect(x, y - 4, 6, 5, hex('#8a5a30')); rect(x, y - 4, 6, 1, hex('#6a4020')); },
    lantern: (x, y) => { rect(x, y - 5, 4, 5, hex('#a0a8a8')); rect(x + 1, y - 4, 2, 3, hex('#ffd870')); },
    knife: (x, y) => { rect(x, y, 3, 1, hex('#e8e0c8')); rect(x + 3, y, 4, 1, hex('#c8d0d8')); },
    ribbon: (x, y, o) => { const c = hex(o.adj === 'green' ? '#3a9a4a' : o.adj === 'faded' ? '#c89090' : '#d02a2a'); for (let i = 0; i < 6; i++) set(x + i, y - (i % 2), c); },
    candle: (x, y) => { rect(x, y - 4, 2, 4, hex('#f0e8c8')); set(x, y - 5, hex('#ffb040')); },
    stump: (x, y) => { rect(x - 3, y - 4, 7, 4, hex('#6a4a30')); rect(x - 3, y - 5, 7, 1, hex('#a07a50')); },
    log: (x, y) => { rect(x - 7, y - 3, 15, 3, hex('#5a3c26')); rect(x - 7, y - 3, 15, 1, hex('#7a5636')); rect(x + 7, y - 3, 1, 3, hex('#b08a5a')); },
    chest: (x, y) => { rect(x - 4, y - 5, 9, 5, hex('#7a4a26')); rect(x - 4, y - 5, 9, 1, hex('#3a3a3a')); rect(x, y - 4, 1, 2, hex('#d0a040')); }
  };

  // ---------- compose ----------
  if (z === 0) {
    const b = sc.biome;
    const hor = b === 'snow' || b === 'crags' ? 44 : 52;
    drawSky(hor);
    const haze = haze0();
    ridge(hor - 2, b === 'crags' || b === 'snow' || b === 'hills' ? 20 : 11, 22, 0x1234, mixc(hex('#4a5a6a'), haze, 0.45), b === 'snow' || b === 'crags');
    ridge(hor + 4, 6, 12, 0x4321, mixc(hex(GROUND[b] ? GROUND[b][1] : '#555'), haze, 0.35), false);
    const g0 = hor + 6;
    if (b === 'shore') {
      const wc = [hex('#3a7aa8'), hex('#5a9ac8'), hex('#a8d8f0')];
      for (let y = hor; y < hor + 14; y++) for (let x = 0; x < W; x++) set(x, y, vnoise(sc.roomSeed, x / 6, y) > 0.78 ? wc[2] : (y - hor) % 5 === 0 && dith(x, y, 0.4) ? wc[1] : wc[0]);
      groundFill(hor + 14, GROUND.shore);
    } else groundFill(g0, GROUND[b] || GROUND.meadow);
    const plan = { meadow: [['flower', 40], ['bush', 2], ['tree', 1]], heath: [['gorse', 10], ['rock', 2]], scrub: [['bush', 5], ['rock', 3]],
      woods: [['tree', 6], ['bush', 3]], forest: [['pine', 12], ['tree', 3]], marsh: [['pool', 4], ['reed', 18]], hills: [['bush', 3], ['rock', 2], ['tree', 1]],
      crags: [['rock', 9]], snow: [['rock', 5], ['pine', 2]], shore: [['reed', 5], ['rock', 3]] }[b] || [];
    for (const [k, n] of plan) scatter(k, n, g0 + 2, b === 'forest' || b === 'woods' ? 86 : 92);
    if (sc.site) site(sc.site, 64 + Math.round((r() - 0.5) * 24), 78);
  } else if (z < 0) {
    const barrow = sc.biome === 'barrow', [b0, dk, lt] = (GROUND[sc.biome] || GROUND.cave).map(hex);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = vnoise(sc.roomSeed, x / (barrow ? 8 : 4), y / (barrow ? 4 : 5));
      const brick = barrow && (y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 5) % 10 === 0);
      set(x, y, brick ? dk : n > 0.66 ? lt : n < 0.3 ? dk : b0);
    }
    if (!barrow) for (let i = 0; i < 14; i++) { const x = r() * W, l = 4 + r() * 14; for (let j = 0; j < l; j++) for (let w = -Math.floor((l - j) / 5); w <= Math.floor((l - j) / 5); w++) set(x + w, j, lt); }
    const fl = hex(barrow ? '#4a4030' : '#3a322a');
    for (let y = 70; y < H; y++) for (let x = 0; x < W; x++) if (dith(x, y, 0.6)) set(x, y, fl);
    // the light you see by: a pool around the centre
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - 64) / 70, dy = (y - 70) / 60, k = Math.max(0.35, 1.4 - Math.sqrt(dx * dx + dy * dy)); const c = get(x, y); set(x, y, [c[0] * k, c[1] * k, c[2] * k]); }
  } else {
    const tower = sc.biome === 'towertop';
    drawSky(60);
    ridge(62, 10, 26, 0x1234, mixc(hex('#4a5a6a'), haze0(), 0.5), false);
    ridge(68, 5, 14, 0x777, mixc(hex('#3a6a3a'), haze0(), 0.3), false);
    for (let i = 0; i < 70; i++) { const x = r() * W, y = 70 + r() * 30; bush(x, y, 6 + (y - 70) * 0.35, hex(['#3e7a34', '#4f8a3a', '#2e6a2a'][i % 3])); }
    if (tower) { for (let x = 0; x < W; x++) { const cren = Math.floor(x / 12) % 2 === 0; for (let y = cren ? 76 : 82; y < H; y++) set(x, y, (y % 5 === 0 || x % 12 === 0) ? hex('#5e594f') : hex('#8f897c')); } }
    else { for (let x = 0; x < W; x++) { const y0 = 84 - Math.round(x * 0.12); for (let y = y0; y < y0 + 6; y++) set(x, y, y === y0 ? hex('#7a5a3a') : hex('#4a3424')); }
      for (let i = 0; i < 6; i++) bush(10 + i * 22, 94, 10, hex('#3a7a30')); }
  }

  // objects in the foreground, each placed by its own id
  const FIX = new Set(['standing stone', 'offering bowl', 'cold hearth', 'well', 'campfire', 'carved lintel', 'broken stair']);
  const objs = sc.objs.filter((o) => !FIX.has(o.kind));
  objs.forEach((o, i) => {
    const rh = rng(h32(o.id, 99));
    const x = Math.round(10 + ((i + rh()) / Math.max(1, objs.length)) * 108), y = Math.round(84 + rh() * 9);
    (ICON[(o.art && o.art.icon) || o.kind] || ICON.stone)(x, y, o);
  });
  if (sc.carved) { const c = hex('#2a2018'); for (let i = 0; i < 9; i++) set(54 + i * 2, 94 - (i % 2), c); }
  if (sc.actor) {
    const cl = hex(['#8a3a2a', '#3a5a8a', '#5a6a3a', '#6a4a7a', '#8a7a3a', '#4a4a4a'][sc.actor.cloak]);
    const nx = 84, ny = 88;
    rect(nx, ny - 9, 5, 9, cl); rect(nx, ny - 9, 1, 9, mixc(cl, [255, 255, 255], 0.25)); rect(nx + 4, ny - 9, 1, 9, mixc(cl, [0, 0, 0], 0.35));
    rect(nx + 1, ny - 12, 3, 3, hex('#e0b48a')); rect(nx, ny - 13, 5, 2, mixc(cl, [0, 0, 0], 0.2)); set(nx + 2, ny - 11, hex('#3a2a1a'));
    rect(nx + 1, ny, 1, 1, hex('#2a2018')); rect(nx + 3, ny, 1, 1, hex('#2a2018'));
  }

  // light: tint by time of day, then stars and firelight on top
  if (z >= 0 && DL) {
    const t = DL.light;
    if (t[0] < 1 || t[1] < 1 || t[2] < 1) for (let i = 0; i < d.length; i += 4) { d[i] *= t[0]; d[i + 1] *= t[1]; d[i + 2] *= t[2]; }
    for (let i = 0; i < (sc.overcast ? 0 : DL.stars); i++) { const x = Math.floor(rr() * W), y = Math.floor(rr() * 40); if (y < skyline[x] - 1) set(x, y, i % 7 ? [200, 210, 240] : [255, 255, 255]); }
    if (DL.moon && !sc.overcast) { const hor = skyline[64] || 50, mx = 6 + Math.round(DL.moon.across * 116), my = Math.round(Math.max(6, hor - 4 - DL.moon.high * (hor - 14)));
      ell(mx, my, 4, 4, hex('#f4f0dc'), hex('#dcd8c4'), hex('#b8b4a0')); }
    if (sc.site === 'camp' && z === 0 && t[0] < 0.95) for (let y = 40; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - 64) / 50, dy = (y - 76) / 30, k = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) * (t[0] < 0.6 ? 0.9 : 0.4);
      if (k > 0) { const c = get(x, y); set(x, y, [c[0] + 120 * k, c[1] + 60 * k, c[2] + 10 * k]); }
    }
  } else if (z >= 0 && ph !== 'day') {
    const t = TINT[ph];
    for (let i = 0; i < d.length; i += 4) { d[i] *= t[0]; d[i + 1] *= t[1]; d[i + 2] *= t[2]; }
    if (ph === 'night') {
      for (let i = 0; i < 60; i++) { const x = Math.floor(rr() * W), y = Math.floor(rr() * 40); if (y < skyline[x] - 1) set(x, y, i % 7 ? [200, 210, 240] : [255, 255, 255]); }
      ell(26, 12, 4, 4, hex('#f4f0dc'), hex('#dcd8c4'), hex('#b8b4a0'));
    }
    if (sc.site === 'camp' && z === 0) for (let y = 40; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - 64) / 50, dy = (y - 76) / 30, k = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) * (ph === 'night' ? 0.9 : 0.4);
      if (k > 0) { const c = get(x, y); set(x, y, [c[0] + 120 * k, c[1] + 60 * k, c[2] + 10 * k]); }
    }
  }
  if (opts && opts.eyesClosed) for (let y = 0; y < H; y++) { const k = Math.max(0, 1 - Math.abs(y - 50) / 5); for (let x = 0; x < W; x++) { const c = get(x, y); set(x, y, [c[0] * k * 0.6, c[1] * k * 0.6, c[2] * k * 0.6]); } }
  return d;
}

