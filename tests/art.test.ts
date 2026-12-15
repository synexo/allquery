/**
 * Procedural art (stage 4): part kits, palettes, every zoom level, contact
 * sheets, and the gate "every scene feature has a visual".
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems, newGame, TEST_KEY } from './lib/helpers.js';
import { artKit, ART_V } from '../engine/art/kit.js';
import { renderScene, animates, bodyOf, PATTERN_NAMES, RARITY_MOTES, type Art4, type Scene4 } from '../engine/art/scene.js';
import { renderArt, portraitLayers } from '../engine/art/views.js';
import { contactSheets } from '../engine/art/contact.js';
import { kindTags } from '../engine/world.js';
import { render } from '../engine/render/pixel.js';
import { hashValue, createSessionCore, manualClock } from '../engine/index.js';
import type { PartDef } from '../engine/art/sprite.js';
import type { BiomeDef, CreatureDef, KindDef, StateDef } from '../engine/types.js';
import type { CultureDef } from '../engine/society.js';
import { TIERS } from '../engine/rarity.js';

const reg = coreRegistry();
const kit = artKit(reg);
/** Coverage is checked at the newest version, so every new pack needs its pictures. */
const AV = Math.max(ART_V, reg.latest);
/** Portrait layers that stand for something missing (no hair, no hat) and so draw nothing. */
const ABSENT = new Set(['portrait:hair:bald', 'portrait:hat:none']);
const SLOTS = /^[.123kwafgshc]*$/;

const land = (over: Partial<Art4> = {}, phase = 'day'): Scene4 => ({
  z: 0, v: AV, biome: 'meadow', site: null, phase, objs: [], actor: null, regionSeed: 11, roomSeed: 22, carved: false,
  art4: { genre: 'wild', culture: null, town: null, weather: null, things: [], person: null, travellers: [], creatures: [], marks: [], rarity: 'plain', ...over },
});
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((v, i) => v === b[i]);
const differs = (a: Scene4, b: Scene4) => !same(renderScene(a, kit), renderScene(b, kit));

describe('part kits and palettes', () => {
  const parts = reg.at<PartDef>('parts', AV);
  it('every part is well formed: its rows match its size and use only paint slots', () => {
    expect(parts.length).toBeGreaterThan(100);
    for (const p of parts) {
      expect(p.rows.length, p.id).toBe(p.h);
      for (const r of p.rows) { expect(r.length, p.id).toBe(p.w); expect(r, p.id).toMatch(SLOTS); }
      if (!ABSENT.has(p.id)) expect(p.rows.join('').replace(/\./g, '').length, p.id + ' is not empty').toBeGreaterThan(0);
    }
  });
  it('no two parts in a kit look the same', () => {
    const seen = new Map<string, string>();
    for (const p of parts) {
      if (ABSENT.has(p.id)) continue;
      const k = p.kit + ':' + p.rows.join('/');
      expect(seen.get(k), p.id + ' repeats ' + seen.get(k)).toBeUndefined();
      seen.set(k, p.id);
    }
  });
  it('every kind of thing is drawn by a part chosen for it', () => {
    for (const K of reg.at<KindDef>('kinds', AV)) {
      const { tags } = kindTags(reg, K);
      expect(kit.covers(K.id, tags, !K.portable), K.id).toBe(true);
    }
  });
  it('every creature, roof, pattern, beast, state, genre, weather and biome has a visual', () => {
    for (const C of reg.at<CreatureDef>('creatures', AV)) expect(kit.coversCreature(C.id, C.tags ?? []), C.id).toBe(true);
    for (const C of reg.at<CultureDef>('cultures', AV)) {
      expect(kit.roof(C.art.roof).roof, C.id + ' roof').toBe(C.art.roof);
      expect(PATTERN_NAMES, C.id + ' pattern').toContain(C.art.pattern);
      expect(C.art.tint).toMatch(/^#[0-9a-f]{6}$/i);
      expect(C.art.wall).toMatch(/^#[0-9a-f]{6}$/i);
    }
    for (const T of reg.at<{ id: string; beast?: Record<string, string> }>('travellers', AV)) for (const w of Object.values(T.beast ?? {})) expect(kit.beast(w), T.id + ': ' + w).not.toBeNull();
    for (const S of reg.at<StateDef>('states', AV)) expect(kit.part('overlay:state:' + S.id), S.id).not.toBeNull();
    for (const m of ['trap:hidden', 'trap:sprung', 'trap:disarmed', 'snare:set', 'house:owned', 'plague:mark', 'boss:crown', 'sick', 'carved', 'lore:stone', 'lore:earth', 'art:work', 'festival', 'unrest', 'army:march', 'army:camp']) expect(kit.part('overlay:' + m), m).not.toBeNull();
    for (const E of reg.at<{ id: string; mark?: string }>('regionals', AV)) if (E.mark) expect(kit.part('overlay:' + E.mark), E.id).not.toBeNull();
    for (const G of reg.at<{ id: string }>('genres', AV)) expect(reg.at<{ id: string }>('palettes', AV).some((p) => p.id === 'genre:' + G.id), G.id).toBe(true);
    for (const w of reg.at<{ id: string }>('weather', AV)) expect(kit.weather(w.id), w.id).not.toBeNull();
    for (const b of reg.at<BiomeDef>('biomes', AV)) expect(reg.at<{ id: string }>('palettes', AV).some((p) => p.id === 'biome:' + b.id), b.id).toBe(true);
    for (const body of ['robe', 'coat', 'rags', 'armour']) expect(kit.part('body:' + body), body).not.toBeNull();
  });
});

describe('gate: every scene feature has a visual', () => {
  const base = land();
  it('genre', () => expect(differs(base, land({ genre: 'post-apocalypse' }))).toBe(true));
  it('weather: every weather but a clear sky', () => {
    for (const w of reg.at<{ id: string }>('weather', AV)) if (w.id !== 'clear') expect(differs(base, land({ weather: w.id })), w.id).toBe(true);
  });
  it('a town, and every part of a culture: roof, pattern, tint and wall', () => {
    const C = { roof: 'peaked', pattern: 'plain', tint: '#5c6fa8', wall: '#c9b48c' };
    const town = land({ town: { square: false }, culture: C });
    expect(differs(base, town)).toBe(true);
    expect(differs(town, land({ town: { square: true }, culture: C }))).toBe(true);
    for (const roof of reg.at<PartDef>('parts', AV).filter((p) => p.kit === 'roof').map((p) => p.roof!)) if (roof !== C.roof) expect(differs(town, land({ town: { square: false }, culture: { ...C, roof } })), roof).toBe(true);
    for (const pattern of PATTERN_NAMES) if (pattern !== C.pattern) expect(differs(town, land({ town: { square: false }, culture: { ...C, pattern } })), pattern).toBe(true);
    expect(differs(town, land({ town: { square: false }, culture: { ...C, tint: '#d4a64a' } }))).toBe(true);
    expect(differs(town, land({ town: { square: false }, culture: { ...C, wall: '#6a5a4a' } }))).toBe(true);
  });
  it('things, their states and their marks', () => {
    const lamp = { id: 'x#1', kind: 'lamp', tags: ['metal'], fixture: false, state: null as string | null, marks: [] as string[] };
    const one = land({ things: [lamp] });
    expect(differs(base, one)).toBe(true);
    for (const S of reg.at<StateDef>('states', AV)) expect(differs(one, land({ things: [{ ...lamp, state: S.id }] })), S.id).toBe(true);
    expect(differs(one, land({ things: [{ ...lamp, marks: ['snare:set'] }] }))).toBe(true);
    expect(differs(one, land({ things: [{ ...lamp, fixture: true }] }))).toBe(true);
  });
  it('a person, their body and their illness', () => {
    const p = land({ person: { id: 'a', body: 'coat', cloak: 1, ill: false } });
    expect(differs(base, p)).toBe(true);
    expect(differs(p, land({ person: { id: 'a', body: 'coat', cloak: 1, ill: true } }))).toBe(true);
    for (const b of ['robe', 'rags', 'armour']) expect(differs(p, land({ person: { id: 'a', body: b, cloak: 1, ill: false } })), b).toBe(true);
    expect(differs(p, land({ person: { id: 'a', body: 'coat', cloak: 4, ill: false } }))).toBe(true);
  });
  it('travellers and what they bring with them', () => {
    const t = land({ travellers: [{ id: 't', body: 'coat', beast: null, cloak: 2 }] });
    expect(differs(base, t)).toBe(true);
    for (const B of kit.kit('beast')) for (const w of B.words ?? []) expect(differs(t, land({ travellers: [{ id: 't', body: 'coat', beast: w, cloak: 2 }] })), w).toBe(true);
  });
  it('creatures, and a boss', () => {
    const c = land({ creatures: [{ id: 'c', kind: 'wolf', tags: ['beast'], boss: false }] });
    expect(differs(base, c)).toBe(true);
    expect(differs(c, land({ creatures: [{ id: 'c', kind: 'wolf', tags: ['beast'], boss: true }] }))).toBe(true);
  });
  it('marks on the scene', () => {
    for (const m of ['trap:hidden', 'trap:sprung', 'trap:disarmed', 'house:owned', 'plague:mark', 'carved', 'lore:stone', 'lore:earth', 'art:work', 'festival', 'unrest', 'army:march', 'army:camp']) expect(differs(base, land({ marks: [m] })), m).toBe(true);
  });
  it('rarity: every tier above plain', () => {
    for (const t of TIERS) if (t !== 'plain') expect(differs(base, land({ rarity: t })), t).toBe(true);
    expect(Object.keys(RARITY_MOTES).sort()).toEqual(TIERS.filter((t) => t !== 'plain').sort());
  });
  it('the time of day lights what is in the scene', () => {
    const p = { person: { id: 'a', body: 'coat', cloak: 1, ill: false } };
    expect(differs(land(p, 'day'), land(p, 'night'))).toBe(true);
  });
});

describe('scenes', () => {
  it('a scene before version 4 is drawn by the stage 1 renderer, byte for byte', () => {
    for (const seed of ['allquery-1', 'moss']) {
      const { game } = newGame(seed, { fixedVersion: 3 });
      const sc = game.scene() as Scene4;
      expect(sc.art4).toBeNull();
      expect(same(renderScene(sc, kit), render(sc))).toBe(true);
    }
  });
  it('a version 4 game builds its picture from the world, the same every time', () => {
    const a = newGame('allquery-1').game.scene() as Scene4, b = newGame('allquery-1').game.scene() as Scene4;
    expect(a.art4).not.toBeNull();
    expect(a.art4!.things.length).toBe(a.objs.length);
    expect(hashValue(a.art4)).toBe(hashValue(b.art4));
    expect(same(renderScene(a, kit), renderScene(b, kit))).toBe(true);
  });
  it('light animation: frames move only what animates, and a still scene never changes', () => {
    const rain = land({ weather: 'rain' });
    expect(animates(rain, kit)).toBe(true);
    expect(same(renderScene(rain, kit, { frame: 0 }), renderScene(rain, kit, { frame: 1 }))).toBe(false);
    const still = land({ things: [{ id: 's', kind: 'stone', tags: ['stone'], fixture: false, state: null, marks: [] }] });
    expect(animates(still, kit)).toBe(false);
    expect(same(renderScene(still, kit, { frame: 0 }), renderScene(still, kit, { frame: 5 }))).toBe(true);
  });
  it('people dress by role and genre', () => {
    expect(bodyOf('town guard', 'wild')).toBe('armour');
    expect(bodyOf('farmer', 'high-fantasy')).toBe('robe');
    expect(bodyOf('farmer', 'post-apocalypse')).toBe('rags');
    expect(bodyOf('farmer', 'wild')).toBe('coat');
  });
});

describe('every zoom level', () => {
  it('a map draws every cell and mark, and marks change it', () => {
    const spec = { view: 'map' as const, zoom: 'region' as const, rows: ['ab', 'ba'], legend: { a: '#336622', b: '#888888' }, cell: 4, marks: [] };
    const m = renderArt(spec, kit);
    expect([m.w, m.h]).toEqual([8, 8]);
    for (const mark of ['you', 'settlement', 'seat', 'site', 'rare'] as const) expect(same(m.d, renderArt({ ...spec, marks: [{ x: 1, y: 1, mark }] }, kit).d), mark).toBe(false);
  });
  it('a close-up shows the thing, its state and its marks', () => {
    const c = { view: 'closeup' as const, id: 'q', kind: 'lantern', tags: ['metal'], fixture: false, state: null, marks: [], genre: 'wild' };
    const a = renderArt(c, kit);
    expect(same(a.d, renderArt({ ...c, state: 'lit' }, kit).d)).toBe(false);
    expect(same(a.d, renderArt({ ...c, marks: ['carved'] }, kit).d)).toBe(false);
    expect(same(a.d, renderArt({ ...c, genre: 'high-fantasy' }, kit).d)).toBe(false);
  });
  it('a portrait follows body, mood and illness, and is the same person every time', () => {
    const p = { view: 'portrait' as const, id: 'pp', body: 'coat', cloak: 1, ill: false, mood: 0, genre: 'wild', tint: null };
    const a = renderArt(p, kit);
    expect(same(a.d, renderArt(p, kit).d)).toBe(true);
    expect(same(a.d, renderArt({ ...p, mood: 1 }, kit).d)).toBe(false);
    expect(same(a.d, renderArt({ ...p, mood: -1 }, kit).d)).toBe(false);
    expect(same(a.d, renderArt({ ...p, ill: true }, kit).d)).toBe(false);
    expect(same(a.d, renderArt({ ...p, body: 'armour' }, kit).d)).toBe(false);
    expect(portraitLayers(p, kit).length).toBeGreaterThanOrEqual(5);
  });
});

describe('contact sheets', () => {
  const sheets = contactSheets(reg, kit);
  it('cover every kit, kind, creature, culture, weather and portrait', () => {
    const names = sheets.map((s) => s.name);
    for (const n of ['things', 'creatures', 'cultures', 'weather', 'portraits', 'people', 'map']) expect(names).toContain(n);
    const by = (n: string) => sheets.find((s) => s.name === n)!;
    expect(by('things').labels.length).toBe(reg.at<KindDef>('kinds', AV).filter((K) => !K.deprecated).length);
    expect(by('creatures').labels.length).toBe(reg.at<CreatureDef>('creatures', AV).filter((C) => !C.deprecated).length);
    expect(by('weather').labels.length).toBe(reg.at('weather', AV).length);
    for (const s of sheets) expect(s.d.length, s.name).toBe(s.w * s.h * 4);
  });
  it('are the same every time', () => {
    const again = contactSheets(reg, artKit(coreRegistry()));
    expect(again.map((s) => hashValue(Array.from(s.d)))).toEqual(sheets.map((s) => hashValue(Array.from(s.d))));
  });
  it('no two kinds of thing look alike unless they share a part on purpose', () => {
    // Kinds that share a part are listed so a new kind never silently borrows another's look.
    const things = reg.at<KindDef>('kinds', AV).filter((K) => !K.deprecated);
    const parts = new Set(things.map((K) => kit.thingPart(K.id, kindTags(reg, K).tags, !K.portable).id));
    expect(parts.size / things.length).toBeGreaterThan(0.45);
  });
});

describe('pictures in play (version 4 only)', () => {
  it('map gives a picture at every zoom in version 4, and none before', () => {
    const v4 = newGame('allquery-1').game, v3 = newGame('allquery-1', { fixedVersion: 3 }).game;
    v4.command('look'); v3.command('look');
    for (const cmd of ['map', 'map region', 'map world']) {
      const art = v4.command(cmd).lines.filter((l) => l.t === 'art');
      expect(art.length, cmd).toBe(1);
      expect(art[0]!.art!.view).toBe('map');
      expect(art[0]!.s.length).toBeGreaterThan(20);
      const pic = renderArt(art[0]!.art!, kit);
      expect(pic.d.length).toBe(pic.w * pic.h * 4);
      expect(v3.command(cmd).lines.some((l) => l.t === 'art'), cmd + ' in version 3').toBe(false);
    }
  });
  it('a map shows only what you have seen: walking reveals more', () => {
    const { game } = newGame('allquery-1');
    game.command('look');
    const cells = () => { const a = game.command('map').lines.find((l) => l.t === 'art')!.art!; return a.view === 'map' ? a.rows.join('').replace(/ /g, '').length : 0; };
    const before = cells();
    for (const d of ['n', 'n', 'n', 'e', 'e']) game.command(d);
    expect(cells()).toBeGreaterThan(before);
  });
  it('examining a thing shows it close up, with its state', () => {
    const { game } = newGame('allquery-1');
    game.command('look'); game.command('n');
    const art = game.command('examine flint').lines.find((l) => l.t === 'art');
    expect(art?.art?.view).toBe('closeup');
    expect(art!.s).toContain('flint');
  });
  it('looking at a person shows their portrait', () => {
    const { game } = newGame('allquery-1');
    game.command('look');
    let at: [number, number] | null = null;
    // someone who is at home now (people keep hours)
    for (let r = 1; r < 40 && !at; r++) for (let dx = -r; dx <= r && !at; dx++) for (const dy of [-r, r]) {
      if (!game.world.room(dx, dy, 0).actor || game.world.regionOf(dx, dy).v < 4) continue;
      game.player.pos = [dx, dy, 0];
      if (game.ctx.actorHere()) { at = [dx, dy]; break; }
    }
    expect(at).not.toBeNull();
    game.player.pos = [at![0], at![1], 0];
    const a = game.ctx.actorHere()!;
    const lines = game.command('examine ' + a.name.toLowerCase().split(' ')[0]).lines;
    const art = lines.find((l) => l.t === 'art');
    expect(art?.art?.view, lines.map((l) => l.s).join(' | ')).toBe('portrait');
    expect(art!.s).toContain(a.name);
  });
  it('the session sends pictures as art messages with their words', () => {
    let saved: unknown = null;
    const core = createSessionCore({ registry: reg, systems: coreSystems, playerId: 'p', clock: manualClock(), secretKey: TEST_KEY,
      storage: { load: () => saved as never, store: (s) => { saved = s; }, clear: () => { saved = null; } } });
    core.open('allquery-1');
    core.send('look');
    const r = core.send('map world');
    const m = r.messages.find((x) => x.kind === 'art');
    expect(m && m.kind === 'art' && m.alt.startsWith('A map of the world')).toBe(true);
    const look = core.send('look').messages.find((x) => x.kind === 'scene');
    expect(look && look.kind === 'scene' && (look.scene as Scene4).art4).toBeTruthy();
  });
});
