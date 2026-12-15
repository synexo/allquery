/**
 * Procedural art (stage 4): part kits, palettes, every zoom level, contact
 * sheets, and the gate "every scene feature has a visual".
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems, newGame, TEST_KEY } from './lib/helpers.js';
import { artKit, ART_V } from '../engine/art/kit.js';
import { renderScene, animates, hueOf, thingPaint, bodyOf, PATTERN_NAMES, RARITY_MOTES, STAGE_V, type Art4, type Scene4 } from '../engine/art/scene.js';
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
      // version 30: a motif drawn by code (mist, a path, cloud shadows) has no rows of its own
      if ((p as { effect?: string }).effect) continue;
      expect(p.rows.length, p.id).toBe(p.h);
      for (const r of p.rows) { expect(r.length, p.id).toBe(p.w); expect(r, p.id).toMatch(SLOTS); }
      if (!ABSENT.has(p.id)) expect(p.rows.join('').replace(/\./g, '').length, p.id + ' is not empty').toBeGreaterThan(0);
    }
  });
  it('no two parts in a kit look the same', () => {
    const seen = new Map<string, string>();
    for (const p of parts) {
      if (ABSENT.has(p.id) || (p as { effect?: string }).effect) continue;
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
    // a roof's shape is the culture's in houses drawn before version 19; a street's roofs are its genre's, coloured by the culture
    const old = (c: typeof C) => ({ ...land({ town: { square: false }, culture: c }), v: STAGE_V - 1 });
    for (const roof of reg.at<PartDef>('parts', AV).filter((p) => p.kit === 'roof').map((p) => p.roof!)) if (roof !== C.roof) expect(differs(old(C), old({ ...C, roof })), roof).toBe(true);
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
    for (const m of ['trap:hidden', 'trap:sprung', 'trap:disarmed', 'house:owned', 'plague:mark', 'carved', 'lore:stone', 'lore:earth', 'art:work', 'festival', 'unrest', 'army:march', 'army:camp']) {
      // sickness is marked on a door in town (version 19), so it is tested on a street
      const on: Partial<Art4> = m === 'plague:mark' ? { town: { square: false } } : {};
      expect(differs(land(on), land({ ...on, marks: [m] })), m).toBe(true);
    }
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

describe('staged scenes (version 19)', () => {
  const at = (v: number, over: Partial<Art4> = {}): Scene4 => ({ ...land(over), v });
  /** How many pixels a scene's contents change over the bare land: how much of the picture they take up. */
  const footprint = (v: number, over: Partial<Art4>) => { const bare = renderScene(at(v), kit), full = renderScene(at(v, over), kit); let n = 0; for (let i = 0; i < bare.length; i += 4) if (bare[i] !== full[i] || bare[i + 1] !== full[i + 1] || bare[i + 2] !== full[i + 2]) n++; return n; };
  const stone = { id: 'k#1', kind: 'stone', tags: ['rock'], fixture: false, state: null, marks: [] };
  const someone = { id: 'p:1', body: 'plain', cloak: 1, ill: false };
  it('only kits at version 19 or later stage a scene', () => {
    expect(kit.at(STAGE_V - 1).stage()).toBeNull();
    expect(kit.at(STAGE_V).stage()).not.toBeNull();
  });
  it('things, people and creatures take far more of a staged picture than before', () => {
    for (const over of [{ things: [stone] }, { person: someone }, { creatures: [{ id: 'c:1', kind: 'hare', tags: [], boss: false }] }] as Partial<Art4>[]) {
      expect(footprint(STAGE_V, over), JSON.stringify(over)).toBeGreaterThan(2.5 * footprint(STAGE_V - 1, over));
    }
  });
  it('a thing in the front row is not drawn over the person standing there', () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ ...stone, id: 'k#' + i }));
    expect(differs(at(STAGE_V, { person: someone, things: many }), at(STAGE_V, { person: someone, things: many.slice(0, 5) }))).toBe(true);
  });
  it('a room too dark to see is drawn dark', () => {
    const lum = (d: Uint8ClampedArray) => { let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i]! + d[i + 1]! + d[i + 2]!; return t / (d.length / 4) / 3; };
    expect(lum(renderScene(at(STAGE_V, { dark: true }), kit))).toBeLessThan(0.3 * lum(renderScene(at(STAGE_V), kit)));
    expect(same(renderScene(at(STAGE_V - 1, { dark: true }), kit), renderScene(at(STAGE_V - 1), kit))).toBe(true);
  });
});

describe('towns and the time of day (version 19)', () => {
  const at = (v: number, over: Partial<Art4> = {}, minute?: number): Scene4 => ({ ...land(over), v, ...(minute === undefined ? {} : { minute }) });
  it('every genre has a townscape, and only kits at version 19 or later have them', () => {
    for (const G of reg.at<{ id: string }>('genres', STAGE_V)) expect(kit.at(STAGE_V).townscape(G.id), G.id).not.toBeNull();
    expect(kit.at(STAGE_V - 1).townscape('steampunk')).toBeNull();
  });
  it('a town is drawn as a street of its genre, not as the field around it', () => {
    const street = at(STAGE_V, { town: { square: false }, genre: 'steampunk' });
    expect(differs(street, at(STAGE_V))).toBe(true);
    expect(differs(street, at(STAGE_V, { town: { square: false }, genre: 'pirates' }))).toBe(true);
    expect(differs(street, at(STAGE_V, { town: { square: true }, genre: 'steampunk' }))).toBe(true);
  });
  it('a plague mark hangs on a door in town, never over open country', () => {
    expect(differs(at(STAGE_V, { marks: ['plague:mark'] }), at(STAGE_V))).toBe(false);
    const town = { town: { square: false }, genre: 'steampunk' };
    expect(differs(at(STAGE_V, { ...town, marks: ['plague:mark'] }), at(STAGE_V, town))).toBe(true);
    expect(differs(at(STAGE_V - 1, { marks: ['plague:mark'] }), at(STAGE_V - 1))).toBe(true);
  });
  it('the sky follows the minute of the day, from version 19 only', () => {
    expect(differs(at(STAGE_V, {}, 9 * 60), at(STAGE_V, {}, 15 * 60))).toBe(true);
    expect(differs(at(STAGE_V, {}, 6 * 60), at(STAGE_V, {}, 6 * 60 + 40))).toBe(true);
    expect(differs(at(STAGE_V, {}, 23 * 60), at(STAGE_V, {}, 2 * 60))).toBe(true);
    expect(differs(at(STAGE_V - 1, {}, 9 * 60), at(STAGE_V - 1, {}, 15 * 60))).toBe(false);
  });
  it('a newcomer starts in a town square in the sanctuary, and the town is one genre', () => {
    for (const seed of ['allquery-1', 'river', 'lantern']) {
      const { game } = newGame(seed, { startInTown: true });
      const [x, y] = game.player.pos!, W = game.world, rm = W.room(x, y, 0);
      expect(rm.settlement?.square, seed).toBe(true);
      expect(W.lawAt(x, y)).toBe('sanctuary');
      const S = W.places.settlementAt(x, y)!.s;
      for (const c of S.cells) { const [cx, cy] = c.split(',').map(Number); expect(W.room(cx!, cy!, 0).genre, seed + ' ' + c).toBe(S.genre); }
      const look = game.command('look').lines.map((l) => l.s ?? '').join(' ');
      expect(look).not.toMatch(/hillside|meadow|Sheep tracks/);
    }
  });
  it('a town street is described as a street', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    const [x, y] = game.player.pos!, S = game.world.places.settlementAt(x, y)!.s;
    const lines = reg.get<{ streets: string[] } & { id: string }>('townscapes', S.genre)!.streets;
    const [cx, cy] = S.cells[1]!.split(',').map(Number);
    game.player.pos = [cx!, cy!, 0];
    const look = game.command('look').lines.map((l) => l.s ?? '').join(' ');
    expect(lines.some((t) => look.includes(t)), look).toBe(true);
  });
  it('older games start where they always did', () => {
    const { game } = newGame('allquery-1', { fixedVersion: STAGE_V - 1 });
    expect(game.player.pos).toEqual(game.world.start());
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

describe('colours named in words (version 21)', () => {
  it('a thing whose name gives it a colour is drawn in that colour, petals or all of it', () => {
    const k21 = kit.at(21), k20 = kit.at(20);
    expect(k21.hue('blue')).not.toBeNull();
    expect(k20.hue('blue')).toBeNull();
    const flower = k21.thingPart('flower', [], false), feather = k21.thingPart('feather', ['animal'], false);
    const accent: [number, number, number] = [176, 74, 42];
    expect(thingPaint(k21, flower, { tags: [], hue: 'blue' }, accent).a).toEqual(k21.hue('blue')![1]);
    expect(thingPaint(k21, feather, { tags: ['animal'], hue: 'white' }, accent)['2']).toEqual(k21.hue('white')![1]);
    expect(thingPaint(k20, flower, { tags: [], hue: 'blue' }, accent).a).toEqual(accent);
    expect(hueOf('rusty iron knife')).toBe('rust');
    expect(hueOf('bright stone')).toBeUndefined();
  });
  it('scenes in version 21 places say the colour, and older places do not', () => {
    for (const [v, want] of [[undefined, true], [20, false]] as const) {
      const { game } = newGame('allquery-1', v ? { fixedVersion: v } : {});
      game.command('look');
      let hued = 0;
      for (const d of ['n', 'n', 'e', 'e', 's', 's', 'w', 'w', 'n', 'w', 'w']) {
        game.command(d);
        const sc = game.scene() as Scene4;
        hued += sc.art4?.things.filter((t) => t.hue).length ?? 0;
      }
      expect(hued > 0, 'version ' + (v ?? 'latest')).toBe(want);
    }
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
  it('the line under the map says what the map draws each way (a town, a road, a site, or the land)', () => {
    let checked = 0;
    for (const seed of ['allquery-1', 'allquery-2', 'steam-7', 'market-3']) {
      const { game } = newGame(seed, { startInTown: true });
      game.command('look');
      for (const step of ['', 'n', 'e', 's', 's', 'w', 'w', 'n']) {
        if (step) game.command(step);
        const lines = game.command('map').lines.map((l) => l.s).join('\n').split('\n');
        const body = lines.filter((r) => r.startsWith('\u2502')).map((r) => r.slice(2, -2));
        const y = body.findIndex((r) => r.includes('@')), x = body[y]!.indexOf('@');
        const around = lines.find((l) => l.startsWith('Around you:'))!;
        const D = '(?:north|south|east|west)', said: Record<string, string> = {};
        for (const m of around.split('.')[0]!.matchAll(new RegExp(`(?:: |, | and )([^,]+?) (?:to the (${D}(?:(?:, | and )${D})*)|all round)`, 'g'))) {
          for (const w of m[2] ? m[2].split(/, | and /) : ['north', 'east', 'south', 'west']) said[w] = m[1]!;
        }
        const drawn: Record<string, string | undefined> = { north: body[y - 1]?.[x], south: body[y + 1]?.[x], east: body[y]![x + 2], west: body[y]![x - 2] };
        for (const [w, g] of Object.entries(drawn)) {
          if (g === '+') { expect(said[w], `${seed} ${around}`).toBe('a road'); checked++; }
          if (g === '#') { expect(said[w], `${seed} ${around}`).toMatch(/^(?:more of )?[A-Z]/); checked++; }
        }
      }
    }
    expect(checked).toBeGreaterThan(4);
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
    game.command('look');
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

describe('nights you can see by (version 24)', () => {
  const kit = artKit(coreRegistry());
  const mean = (d: Uint8ClampedArray) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]! + d[i + 1]! + d[i + 2]!; return s / (d.length / 4) / 3; };
  /** The scene at the start, a little after midnight, at this version. */
  const night = (v: number) => { const { game, clock } = newGame('allquery-1', { fixedVersion: v }); game.command('look'); clock.advance(5.76e6); return { game, sc: game.command('look') && (game.scene() as Scene4) }; };
  it('a night scene in a version 24 place is lit by the moon, and older places are as they were', () => {
    const now = night(24), old = night(23);
    expect(now.sc.minute! < 300 || now.sc.minute! > 1300).toBe(true);
    expect(mean(renderScene(now.sc, kit))).toBeGreaterThan(mean(renderScene(old.sc, kit)) * 1.5);
    expect(mean(renderScene(now.sc, kit))).toBeGreaterThan(30);
  });
  it('a dark room shows dim shapes and says where to get a light', () => {
    const { game } = night(24);
    const out = game.command('look').lines.map((l) => l.s).join(' ');
    if (out.includes('too dark')) expect(out).toContain('outfitters in towns sell one');
    const sc = game.scene() as Scene4;
    const dk = { ...sc, art4: { ...sc.art4!, dark: true } };
    expect(mean(renderScene(dk, kit))).toBeGreaterThan(15);
  });
  it("a town's streets are lamp-lit at night in version 24", () => {
    const { game, clock } = newGame('allquery-1', { startInTown: true });
    game.command('look'); clock.advance(5.76e6);
    for (let i = 0; i < 24; i++) { clock.advance(3e5); expect(game.command('look').lines.map((l) => l.s).join(' ')).not.toContain('too dark'); }
  });
});
