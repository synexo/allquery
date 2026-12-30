/**
 * Lore (stage 5): named artifacts and the mysteries of where they lie, legends
 * and myths, the first to find the old places, planted rumours, works of art,
 * feast days and titles.
 *
 * - Where an artifact lies is a secret fact: a cell near the heart of the
 *   place it was lost, drawn from the server key (`c.secrets`). Three clues
 *   point to it at real addresses: the legend people tell names the place; a
 *   mark at the heart of that place says how far and which way (its words
 *   come from the key, so offline they are worn away); and the earth is turned
 *   over beside it. SEARCH there finds it (`secret:artifact`). The finder is
 *   recorded: a deed that travels as news, a legend proven true, a feast day.
 * - Lost artifacts only lie in regions drawn at version 5 or later, so no
 *   place anyone saw before changes: if the place it was lost was seen
 *   earlier, it lies in the nearest region that wasn't.
 * - Works of art in towns (packs/artworks) are about real things: the nearest
 *   event of history, the patron god, the ruler, or a deed whose news has
 *   reached the town. Players make works (`compose`) and spoil them (`deface`);
 *   both are props on the room's `works:` id.
 * - Feast days come from history, the gods and what players have done; on a
 *   god's feast day prayer counts double.
 * - Titles (packs/titles) are what people call you from the news of your deeds
 *   that has reached them.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Artifact, ArtworkDef, TitleDef } from '../engine/lore.js';
import type { Deity } from '../engine/powers.js';
import type { CultureDef } from '../engine/society.js';
import type { Art4 } from '../engine/art/scene.js';
import { loreHooks, LORE_YEAR } from '../engine/lore.js';
import { v5 } from '../engine/powerplay.js';
import { deedsOf, recordDeed, rumoursAt } from '../engine/rumours.js';
import { barrierHere, fameHere, practise, recognised } from './identity.js';
import { like } from '../engine/opinion.js';
import { rulerNow, toppled } from './throne.js';
import { seasonOfDay, worldDay, WEATHER_BLOCK_MIN } from '../engine/calendar.js';
import { realMsFor, worldMinutes } from '../engine/clock.js';
import { checkPlayerText } from '../engine/moderation.js';
import { journalAdd } from '../engine/life.js';
import { practise as practiseSkill, skillLevel } from '../engine/body.js';
import { MASTER_SKILL, QUALITY_V, qualityOf } from '../engine/quality.js';
import { an, cap, compass, list } from '../engine/text.js';
import { call, offerToward, readyHooks, spare, type Offer } from '../engine/next.js';
import { localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import type { Actor, Thing } from '../engine/world.js';
import type { Entry } from '../engine/packs.js';
import { int, pick, stream } from '../engine/streams.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const today = (c: GameContext) => worldDay(c.clock.now());
const N = 16;
/** How far from the heart of its place an artifact may lie (cells), and how far its turned earth shows. */
export const REST_SPREAD = 4, NEAR = 1;

function here(c: GameContext) {
  const [x, y, z] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  return { x, y, z, rx, ry, R: c.world.regionOf(x, y), rm: c.world.room(x, y, z) };
}
/** Lore runs in version 5 games, on the ground, in regions drawn at version 5 or later. */
const loreHere = (c: GameContext) => { if (!v5(c)) return null; const h = here(c); return h.z === 0 && h.R.v >= 5 ? h : null; };

// ---------- where things lie ----------
/** The heart of a region: the nearest open ground to its middle. Reads rooms, so only call it for a region the player is in. */
export function heartOf(c: GameContext, rx: number, ry: number): [number, number] {
  const cx = rx * N + 8, cy = ry * N + 8;
  for (let rad = 0; rad < 8; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
    if (c.world.room(cx + dx, cy + dy, 0).exists) return [cx + dx, cy + dy];
  }
  return [cx, cy];
}
/**
 * The region an artifact lies in: the place it was lost, or, if that was seen
 * before version 5, the nearest region that wasn't (reads pins only; pins nothing).
 */
export function restRegion(c: GameContext, A: Artifact): [number, number] {
  const ok = (rx: number, ry: number) => { const v = c.store.pinned(rx + ',' + ry); return v === undefined || v >= 5; };
  const { rx, ry } = A.event;
  for (let rad = 0; rad <= 4; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) === rad && ok(rx + dx, ry + dy)) return [rx + dx, ry + dy];
  }
  return [rx, ry];
}
/** The secret cell where an artifact lies, or null without the server key. Only for the region the player is in. */
export function restCell(c: GameContext, A: Artifact): [number, number] | null {
  if (!c.secrets) return null;
  const [rx, ry] = restRegion(c, A), [hx, hy] = heartOf(c, rx, ry);
  const r = c.secrets.stream('artifact', A.id, 'where');
  for (let i = 0; i < 16; i++) {
    const dx = Math.floor(r() * (2 * REST_SPREAD + 1)) - REST_SPREAD, dy = Math.floor(r() * (2 * REST_SPREAD + 1)) - REST_SPREAD;
    if (!dx && !dy) continue;
    const x = hx + dx, y = hy + dy;
    if (Math.floor(x / N) !== rx || Math.floor(y / N) !== ry) continue;
    if (c.world.room(x, y, 0).exists) return [x, y];
  }
  return null;
}
const found = (c: GameContext, A: Artifact) => !!c.store.spawn(A.thing);
/** The artifacts whose place is this region (found or not). */
const artifactsLostIn = (c: GameContext, rx: number, ry: number) => c.world.lore.artifacts(c.version).filter((A) => { const [ax, ay] = restRegion(c, A); return ax === rx && ay === ry; });

/** Who has an artifact now, in words. */
export function holderOf(c: GameContext, A: Artifact): string {
  if (!found(c, A)) return 'Nobody knows where it lies now.';
  const at = c.store.locationOf(A.thing) ?? c.store.spawn(A.thing)!.at;
  if (at.startsWith('inv:')) { const who = at.slice(4); return who === c.player.id ? 'You carry it now.' : c.nameOfPlayer(who) + ' carries it now.'; }
  return at === c.key() ? 'It lies here.' : 'It was last seen near ' + c.world.regionOf(...(at.split(',').map(Number) as [number, number])).name + '.';
}

// ---------- the search ----------
/** SEARCH where an artifact lies finds it, once in the world. */
function searchArtifact(c: GameContext): Line[] | null {
  const h = loreHere(c);
  if (!h || !c.secrets) return null;
  for (const A of artifactsLostIn(c, h.rx, h.ry)) {
    if (found(c, A)) continue;
    const cell = restCell(c, A);
    if (!cell || cell[0] !== h.x || cell[1] !== h.y) continue;
    c.q('secret(artifact ' + A.id + ', where)');
    c.record({ op: 'spawn', id: A.thing, kind: A.def.kind, at: c.key(), v: c.version, source: 'secret:artifact' });
    c.record({ op: 'set', id: 'legend:' + A.id, prop: 'provenBy', value: c.player.id });
    // the realm keeps the day it was found as a feast
    const R = c.world.society.realmOf(h.rx, h.ry);
    c.record({ op: 'set', id: 'holidays:' + R.id, prop: 'found:' + A.id, value: { day: today(c) % LORE_YEAR, name: 'the Finding of ' + A.name } });
    recordDeed(c, 'unearth', A.name);
    const out: Line[] = [{ t: 'event', s: 'You dig where the earth was turned and uncover ' + A.name + '!' }, { t: 'text', s: c.world.lore.provenance(A) }];
    out.push(...journalAdd(c, 'artifact', 'Found ' + A.name + '.'));
    return out;
  }
  return null;
}

// ---------- present: clues, first finders, art and feasts ----------
function clue(c: GameContext, A: Artifact, which: string): void {
  const k = 'clue:' + c.player.id + ':' + which;
  if (!c.store.prop('mystery:' + A.id, k)) c.record({ op: 'set', id: 'mystery:' + A.id, prop: k, value: true });
}
/** Clues a player has found to one artifact. */
export const cluesFound = (c: GameContext, A: Artifact, pid = c.player.id) => c.store.propsOf('mystery:' + A.id).filter(([k]) => k.startsWith('clue:' + pid + ':')).length;

function clueLines(c: GameContext, h: NonNullable<ReturnType<typeof loreHere>>): Line[] {
  const out: Line[] = [];
  const lost = artifactsLostIn(c, h.rx, h.ry).filter((A) => !found(c, A));
  if (!lost.length) return out;
  const M = c.world.lore.mysteryFor(h.rm.genre);
  const [hx, hy] = heartOf(c, h.rx, h.ry);
  if (M && hx === h.x && hy === h.y) {
    out.push({ t: 'text', s: M.heart });
    for (const A of lost) {
      const cell = restCell(c, A);
      if (!cell) { out.push({ t: 'dim', s: M.worn }); continue; }
      c.q('secret(artifact ' + A.id + ', where)');
      out.push({ t: 'text', s: M.says.replace('{name}', cap(A.name)).replace('{dist}', String(Math.max(Math.abs(cell[0] - h.x), Math.abs(cell[1] - h.y)))).replace('{dir}', compass(cell[0] - h.x, cell[1] - h.y)) });
      clue(c, A, 'heart');
    }
  }
  if (M) for (const A of lost) {
    const cell = restCell(c, A);
    if (cell && Math.max(Math.abs(cell[0] - h.x), Math.abs(cell[1] - h.y)) <= NEAR) { out.push({ t: 'dim', s: M.near }); clue(c, A, 'near'); break; }
  }
  return out;
}

/** The first to stand at the heart of a place of deep history is recorded, and their deed is told. */
function firstFinder(c: GameContext, h: NonNullable<ReturnType<typeof loreHere>>): Line[] {
  const out: Line[] = [];
  for (const ev of c.world.places.history(c.version)) {
    if (ev.rx !== h.rx || ev.ry !== h.ry) continue;
    const [hx, hy] = heartOf(c, h.rx, h.ry);
    if (hx !== h.x || hy !== h.y) continue;
    const site = 'site:hist:' + ev.id;
    const first = c.store.prop(site, 'firstBy') as string | undefined;
    if (first) { if (first !== c.player.id) out.push({ t: 'dim', s: cap(c.nameOfPlayer(first)) + ' was the first in living memory to stand here.' }); continue; }
    c.record({ op: 'set', id: site, prop: 'firstBy', value: c.player.id });
    recordDeed(c, 'discover', ev.place);
    c.learn(['hist:' + ev.id]);
    out.push({ t: 'event', s: 'You are the first in living memory to stand where ' + ev.text + '.' });
    out.push(...journalAdd(c, 'discover', 'Stood where ' + ev.text + '.'));
  }
  return out;
}

/** A town's own work of art, from its culture's packs and something real. */
function townWork(c: GameContext, h: NonNullable<ReturnType<typeof loreHere>>): { id: string; line: string; form: string } | null {
  if (!h.rm.settlement?.square) return null;
  const genre = h.rm.genre ?? 'wild';
  const defs = c.registry.at<ArtworkDef>('artworks', 5).filter((a) => a.genres.includes(genre));
  if (!defs.length) return null;
  const D = pick(stream(c.world.S, 'artwork', h.rm.settlement.id, 'form'), defs);
  let about: string | null = null;
  if (D.about === 'history') about = c.world.lore.legendsAt(h.rx, h.ry, c.version)[0]?.text.replace(/^[^,]*, /, '').replace(/\.$/, '') ?? null;
  else if (D.about === 'god') { const g = c.world.powers.patronAt(h.rx, h.ry); about = g ? g.name + ', ' + c.world.powers.titleOf(g, genre) + ',' : null; }
  else if (D.about === 'ruler') {
    const R = c.world.society.realmOf(h.rx, h.ry), r = rulerNow(c, R), down = toppled(c, R);
    about = r.vacant ? r.vacant.fallen + ', who ruled until lately' : r.player === c.player.id ? 'you, who rule as ' + r.title : r.name + ', who rules as ' + r.title;
    if (down && !r.vacant) return { id: 'town', form: D.form, line: D.line.replace('{about}', about).replace(/,\s*(?=[.])/, '') + ' Beside it, the likeness of ' + down + ' has been torn down.' };
  }
  else if (D.about === 'deed') { const r = rumoursAt(c, h.rx, h.ry).find((x) => x.def.id !== 'plant' && !(c.version >= TALES_48 && harmless(c, x.deed))); about = r ? r.text.replace(/^They say /, '').replace(/\.$/, '') : c.world.lore.legendsAt(h.rx, h.ry, c.version)[0]?.text.replace(/^[^,]*, /, '').replace(/\.$/, '') ?? null; }
  if (!about) return null;
  return { id: 'town', form: D.form, line: D.line.replace('{about}', about).replace(/,\s*(?=[.])/, '') };
}
/** Version 48 (#258, as legends.ts weighs a song; TALES_V there, read here as a number since legends.ts imports lore.ts) */
const TALES_48 = 48;
/** Version 48 (#258, as legends.ts weighs a song): a kill of a harmless creature (danger 0) is no deed for a song. */
const harmless = (c: GameContext, d: { act: string; what: string }) => d.act === 'kill-creature' && (c.registry.all<{ id: string; word?: string; danger?: number }>('creatures').find((k) => k.word === d.what)?.danger ?? 1) <= 0;
interface Work { form: string; about: string; by: string; day: number; quality?: number; name?: string; made?: string; wv?: number }
/**
 * Version 47 (round 26, #222): the weather can spoil a work in the square. A mural, painting, garland or weaving that is
 * neither fine nor named, made in a game at v47 or later (`wv` on the work), is spoiled by the first harsh weather over
 * its region after the day it was made (a pure function of the seed's weather, the same for everyone who passes), and
 * its maker hears of it wherever they are (`player.works`, told once). A setback drawn from the world, never a fight.
 */
export const WEATHER_V = 47, SPOIL_DAYS = 20;
const WEATHERS = new Set(['mural', 'painting', 'garland', 'weaving']);
const HARSH = new Set(['storm', 'dust-storm', 'squall', 'acid-drizzle', 'ashfall', 'omen-storm', 'sorcerous-gale', 'static-storm', 'glowstorm']);
/** The weather that spoiled a work, and its day, if any has yet. */
export function spoiledBy(c: GameContext, roomKey: string, w: Work): { weather: string; day: number } | undefined {
  if (!w.wv || w.wv < WEATHER_V || w.name || (w.quality ?? 0) >= 2 || !WEATHERS.has(w.form)) return undefined;
  const [x, y] = roomKey.split(',').map(Number) as [number, number], [rx, ry] = c.world.regionCoords(x, y);
  const now = c.clock.now(), m0 = worldMinutes(now), last = Math.min(worldDay(now), w.day + SPOIL_DAYS);
  for (let d = w.day + 1; d <= last; d++) for (let b = 0; b < 4; b++) {
    const m = d * 1440 + b * WEATHER_BLOCK_MIN + 60;
    if (m > m0) return undefined;
    const W = c.calendar.weather(rx, ry, now + realMsFor(m - m0));
    if (W && HARSH.has(W.id)) return { weather: W.id.replace(/-/g, ' '), day: d };
  }
  return undefined;
}
const spoiled = (c: GameContext, roomKey: string, w: Work) => c.version >= WEATHER_V && !!spoiledBy(c, roomKey, w);
/** Works players made here (newest last). */
export const madeWorks = (c: GameContext, key: string) => c.store.propsOf('works:' + key).filter(([k]) => k.startsWith('w:')).map(([k, v]) => ({ id: k.slice(2), ...(v as Work) }));
const defaced = (c: GameContext, key: string, id: string) => !!c.store.prop('works:' + key, 'defaced:' + id);

/** The feast days a place keeps, as day-of-year → name and what people do. */
export function feastsAt(c: GameContext, rx: number, ry: number): { day: number; name: string; rite: string; god?: string }[] {
  const L = c.world.lore, out: { day: number; name: string; rite: string; god?: string }[] = [];
  const C = c.world.society.regionSociety(rx, ry).culture as CultureDef & { food: string[]; music: string };
  const food = C.food?.[0] ?? 'bread', many = c.version >= 30 && /[^s]s$/.test(food);
  const rite = 'There ' + (many ? 'are ' : 'is ') + food + ' for everyone, and ' + (C.music ?? 'music') + '.';
  for (const l of L.legendsAt(rx, ry, c.version).slice(0, 3)) out.push({ day: L.feastDay(l.event.id), name: 'the Remembrance of ' + l.place, rite });
  const g = c.world.powers.patronAt(rx, ry);
  if (g) out.push({ day: L.feastDay(g.id), name: g.name + "'s Day", rite: 'People leave gifts at the shrine of ' + g.name + '.', god: g.id });
  const R = c.world.society.realmOf(rx, ry);
  for (const [, v] of c.store.propsOf('holidays:' + R.id)) { const H = v as { day: number; name: string }; out.push({ day: H.day, name: H.name, rite }); }
  return out.sort((a, b) => a.day - b.day || (a.name < b.name ? -1 : 1));
}
/** Whether today is a god's feast day where the player is (prayer counts double then). */
export function isFeastOf(c: GameContext, g: Deity): boolean {
  const h = loreHere(c);
  if (!h) return false;
  return feastsAt(c, h.rx, h.ry).some((f) => f.god === g.id && f.day === today(c) % LORE_YEAR);
}

/** The star compass points to the nearest artifact still lost. */
function compassLine(c: GameContext, h: NonNullable<ReturnType<typeof loreHere>>): Line[] {
  const has = c.inventory().some((t) => t.tags.includes('compass'));
  if (!has) return [];
  let best: { d: number; dx: number; dy: number } | null = null;
  for (const A of c.world.lore.artifacts(c.version)) {
    if (found(c, A)) continue;
    const [rx, ry] = restRegion(c, A);
    const [tx, ty] = rx === h.rx && ry === h.ry ? (restCell(c, A) ?? heartOf(c, rx, ry)) : [rx * N + 8, ry * N + 8];
    const d = Math.max(Math.abs(tx - h.x), Math.abs(ty - h.y));
    if (!best || d < best.d) best = { d, dx: tx - h.x, dy: ty - h.y };
  }
  if (!best) return [{ t: 'dim', s: 'The compass needle spins idly. Nothing is lost any more.' }];
  return [{ t: 'dim', s: best.d === 0 ? 'The compass needle points straight down.' : 'The compass needle swings to the ' + compass(best.dx, best.dy) + '.' }];
}

function present(c: GameContext): Line[] {
  const h = loreHere(c);
  if (!h) return [];
  const out: Line[] = [...firstFinder(c, h), ...clueLines(c, h), ...compassLine(c, h)];
  if (h.rm.settlement?.square) {
    const w = townWork(c, h);
    if (w) out.push({ t: 'dim', s: defaced(c, h.rm.key, w.id) ? 'Someone has defaced the ' + w.form + ' here.' : w.line });
    const made = madeWorks(c, h.rm.key);
    // version 44: what a work was made with ("a mosaic set with a shell")
    const of = (m: Work) => (c.version >= WORKS_V && m.made ? ' ' + m.made : '');
    // version 51 (#432): a rough or a fine work shows it ("a rough mural", "a fine ballad")
    const kindOf = (m: Work) => (c.version >= RARE_V && !m.name && m.quality !== undefined && m.quality !== 1 ? (m.quality === 2 ? 'fine ' : 'rough ') : '') + m.form;
    // version 35: masterworks stay on show; other works, the newest two
    for (const m of [...made.filter((w) => w.name).slice(-3), ...made.filter((w) => !w.name).slice(-2)]) out.push({ t: 'dim', s: defaced(c, h.rm.key, m.id) ? 'Someone has spoiled a ' + m.form + ' here.' : spoiled(c, h.rm.key, m) ? (m.by === c.player.id ? 'The weather has spoiled the ' + m.form + ' you made here about ' + m.about + '.' : 'The weather has spoiled ' + c.nameOfPlayer(m.by) + '\'s ' + m.form + ' here.') : (c.version >= 38 && m.by === c.player.id ? (m.name ? 'Your masterwork stands here: ' + an(m.form + of(m)) + ' about ' + m.about + ', which people call ' + m.name + '.' : 'You made ' + an(kindOf(m) + of(m)) + ' here about ' + m.about + '.') : m.name ? cap(c.nameOfPlayer(m.by)) + '\'s masterwork stands here: ' + an(m.form + of(m)) + ' about ' + m.about + ', which people call ' + m.name + '.' : cap(c.nameOfPlayer(m.by)) + ' made ' + an(kindOf(m) + of(m)) + ' here about ' + m.about + '.') });
    for (const f of feastsAt(c, h.rx, h.ry)) if (f.day === today(c) % LORE_YEAR) out.push({ t: 'event', s: 'Today is ' + f.name + '. ' + f.rite });
  }
  return out;
}

function picture(c: GameContext, a: Art4): void {
  const h = loreHere(c);
  if (!h || c.lightHere() === 'dark') return;
  const lost = artifactsLostIn(c, h.rx, h.ry).filter((A) => !found(c, A));
  if (lost.length) {
    const [hx, hy] = heartOf(c, h.rx, h.ry);
    if (hx === h.x && hy === h.y) a.marks.push('lore:stone');
    if (lost.some((A) => { const cell = restCell(c, A); return cell && Math.max(Math.abs(cell[0] - h.x), Math.abs(cell[1] - h.y)) <= NEAR; })) a.marks.push('lore:earth');
  }
  if (h.rm.settlement?.square) {
    if (townWork(c, h) || madeWorks(c, h.rm.key).length) a.marks.push('art:work');
    if (feastsAt(c, h.rx, h.ry).some((f) => f.day === today(c) % LORE_YEAR)) a.marks.push('festival');
  }
}

// ---------- verbs ----------
function legends(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('Nobody here tells old stories.');
  const h = here(c);
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'about');
  const L = c.world.lore;
  // lore <artifact>: its story and who has it, if you have heard of it or hold it
  if (words.length) {
    const carried = new Set(c.inventory().map((t) => t.id));
    const A = L.artifacts(c.version).find((x) => (carried.has(x.thing) || c.player.known?.['hist:' + x.id] || c.store.prop('legend:' + x.id, 'provenBy')) && words.some((w) => x.def.words.includes(w) || x.name.toLowerCase().includes(w)));
    if (!A) return say('Nobody here knows a story by that name.');
    const [rx, ry] = restRegion(c, A);
    return [{ t: 'title', s: cap(A.name) }, { t: 'text', s: L.provenance(A) }, { t: 'text', s: found(c, A) ? holderOf(c, A) : 'They say it lies somewhere in ' + c.world.regionName(rx, ry) + '.' }, { t: 'dim', s: 'Clues you have found: ' + cluesFound(c, A) + ' of 2.' }];
  }
  const someone = c.actorHere();
  if (!someone && !h.rm.settlement) return say('There is nobody here to tell you old stories. Try a town.');
  const barrier = barrierHere(c);
  if (barrier) {
    const learned = practise(c, barrier);
    if (!learned.length) return [{ t: 'text', s: 'The old stories here are told in ' + barrier + '. You catch a name or two, no more.' }, { t: 'dim', s: 'Keep listening and you will pick it up, or carry something that translates.' }];
    return [...learned, ...legends(c, i)];
  }
  const out: Line[] = [{ t: 'title', s: 'What people tell here' }];
  const ls = L.legendsAt(h.rx, h.ry, c.version).slice(0, 3);
  for (const l of ls) {
    c.learn(['hist:' + l.event.id]);
    out.push({ t: 'text', s: l.text });
    const A = L.artifacts(c.version).find((x) => x.id === l.event.id);
    if (A) {
      const [rx, ry] = restRegion(c, A);
      out.push({ t: 'dim', s: 'They say ' + A.name + ' came out of it, and was lost in ' + c.world.regionName(rx, ry) + '.' });
      const by = c.store.prop('legend:' + A.id, 'provenBy') as string | undefined;
      if (by) out.push({ t: 'dim', s: l.place !== l.event.place ? 'But ' + cap(c.nameOfPlayer(by)) + ' found it, and showed it happened at ' + l.event.place + ', not ' + l.place + '.' : cap(c.nameOfPlayer(by)) + ' found it, so the story is true.' });
    }
    const first = c.store.prop('site:hist:' + l.event.id, 'firstBy') as string | undefined;
    if (first) out.push({ t: 'dim', s: cap(c.nameOfPlayer(first)) + ' was the first in our time to stand there.' });
  }
  if (!ls.length) out.push({ t: 'text', s: 'No old stories reach this far.' });
  const g = c.world.powers.patronAt(h.rx, h.ry);
  if (g) out.push({ t: 'text', s: 'Of the gods they say: ' + c.world.lore.mythOf(g) });
  return out;
}

function holidays(c: GameContext): Line[] {
  const h = loreHere(c);
  if (!h) return say('Nobody here keeps feast days that you know of.');
  const fs = feastsAt(c, h.rx, h.ry), d = today(c) % LORE_YEAR;
  if (!fs.length) return say('Nobody here keeps feast days.');
  const out: Line[] = [{ t: 'title', s: 'Feast days kept here' }];
  for (const f of fs) {
    const ahead = (f.day - d + LORE_YEAR) % LORE_YEAR;
    out.push({ t: 'text', s: cap(f.name) + ': ' + (ahead === 0 ? 'today. ' + f.rite : ahead === 1 ? 'tomorrow.' : 'in ' + ahead + ' days.') });
  }
  return out;
}

/** The titles people in a region call a player by, best first, from the news of their deeds that has reached them. */
export function titlesIn(c: GameContext, rx: number, ry: number, pid = c.player.id): TitleDef[] {
  if (!v5(c)) return [];
  const n: Record<string, number> = {};
  for (const r of rumoursAt(c, rx, ry)) if (r.deed.who === pid && (pid !== c.player.id || recognised(c, r.deed, rx, ry))) n[r.deed.act] = (n[r.deed.act] ?? 0) + 1;
  return c.registry.all<TitleDef>('titles').filter((t) => (n[t.act] ?? 0) >= t.min).sort((a, b) => b.rank - a.rank || (a.id < b.id ? -1 : 1));
}
function titles(c: GameContext): Line[] {
  if (!v5(c)) return say('Nobody calls you anything but your name.');
  const h = here(c);
  const ts = titlesIn(c, h.rx, h.ry);
  if (!ts.length) return say('Nobody here has heard enough of you to give you a title.');
  return [{ t: 'text', s: 'People here call you ' + c.nameOfPlayer(c.player.id).replace(/^you$/, 'by your name') + ' ' + ts[0]!.title + '. ' + ts[0]!.line }, ...(ts.length > 1 ? [{ t: 'dim' as const, s: 'Some also say ' + list(ts.slice(1, 3).map((t) => t.title)) + '.' }] : [])];
}

function spread(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('Nobody here would listen.');
  const h = here(c);
  if (!c.actorHere() && !h.rm.settlement) return say('There is nobody here to whisper it to. Try a town.');
  const raw = i.text.replace(/^(that|how)\s+/i, '').trim();
  if (!raw) return say('Spread a rumour that what?');
  const chk = checkPlayerText(raw, 'rumour', c.registry);
  if (!chk.ok) return say(chk.reason);
  recordDeed(c, 'plant', chk.text.replace(/[.!?]+$/, ''));
  c.player.turn += 1;
  return say('You let it slip, as if it were common knowledge. News travels; in a day or two others will be saying it.');
}

const FORMS = ['song', 'poem', 'mural', 'play', 'statue', 'painting', 'ballad', 'hymn'];

// version 44 (#109): forms of art come from the artforms pack, and a carried thing that suits the form goes into the
// work and makes it finer. A square takes one work of each form from each maker, and after a work that wasn't a
// masterwork the maker is told what would make the next one finer. Masterworks echo: townsfolk speak of them.
export const WORKS_V = 44, MATERIAL_BONUS = 1;
export interface ArtFormDef extends Entry { word: string; kinds?: string[]; tags?: string[]; made?: string; needs?: boolean }
export const artForms = (c: GameContext) => c.registry.all<ArtFormDef>('artforms').filter((f) => (f.since ?? 0) <= c.version);
const suits = (f: ArtFormDef, t: Thing) => (f.kinds ?? []).includes(t.kind) || (f.tags ?? []).some((g) => t.tags.includes(g));
/** A carried thing this form could be made with (never one a job waits for). */
/** Version 46 (round 18, #165): each work was one offered tap, the flask that carried the player's water went into one
 * mosaic after another, and armour into a mask. Now a bare `compose` in a square offers a choice of works (forms and
 * subjects), and what a player needs (food, drink, a cure, something to carry things in, a light, armour or a weapon) is
 * never picked to make one with, unless named; nor is money or something warm. */
export const CHOOSE_V = 46, CHOICES_ART = 3;
/** Version 48 (#259): a book of power not yet learned from is kept for study, never used as paper for a work. */
export const BOOK_KEPT_V = 48;
const needed = (c: GameContext, t: Thing) => { const K = c.world.kindDef(t.kind) as { armour?: unknown; weapon?: unknown; nourish?: unknown; container?: unknown; teaches?: string }; return !!K.armour || !!K.weapon || !!K.nourish || !!K.container || (c.version >= BOOK_KEPT_V && !!K.teaches && !c.store.prop(t.id, 'studied:' + c.player.id)) || ['vessel', 'container', 'light-source', 'torch', 'cure', 'food', 'drink', 'currency', 'warm'].some((g) => t.tags.includes(g)); };
export const materialFor = (c: GameContext, f: ArtFormDef): Thing | undefined => c.inventory().find((t) => suits(f, t) && spare(c, t) && !(c.version >= CHOOSE_V && needed(c, t)));
/** What a form could be made with, in words ("a shell, glass or stone"). */
const suitWords = (f: ArtFormDef) => { const ws = [...(f.kinds ?? []), ...(f.tags ?? [])].map((w, k) => k ? w : an(w)); return ws.length > 1 ? ws.slice(0, -1).join(', ') + ' or ' + ws[ws.length - 1] : ws[0] ?? ''; };
const artPhrase = (c: GameContext, id: string, fill: Record<string, string>) => Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '');
/** The forms of art this player hasn't yet made in this square. */
export const formsLeft = (c: GameContext, key: string) => { const made = new Set(madeWorks(c, key).filter((w) => w.by === c.player.id).map((w) => w.form)); return artForms(c).filter((f) => !made.has(f.word)); };

/** Version 44: the work to offer in this square, if any: a form that uses something carried (and not made here yet),
 * else (where the square has no work of the player's) a form in turn; the subject goes round the town, the season and
 * whoever is here. Reads only. */
/** Version 46: up to CHOICES_ART works that could be made here now, each a different form, the subjects going round. */
export function workChoices(c: GameContext): string[] {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (!rm.settlement?.square || c.player.composedOn === today(c)) return [];
  const left = formsLeft(c, rm.key), n = (c.player.tally?.art ?? 0) + (c.player.tally?.masterwork ?? 0);
  const season = seasonOfDay(c.registry, today(c), c.version)?.word, a = c.actorHere();
  const subjects = [rm.settlement.name, ...(season ? ['the ' + season + ' in ' + rm.settlement.name] : []), ...(a ? [a.name] : [])];
  // version 51 (#432): the last work done for someone is a subject too ("the rescue of Riatan")
  const job = c.version >= RARE_V ? jobSubject(c) : null;
  if (job) subjects.unshift(job);
  const out: string[] = [];
  const add = (f: ArtFormDef, t?: Thing) => { if (out.length < CHOICES_ART) out.push('compose ' + an(f.word) + ' about ' + subjects[(n + out.length) % subjects.length]! + (t ? ' with ' + call(c, t) : '')); };
  // one made with something carried, then plain forms, going round from the last made
  const withStuff = left.map((f) => ({ f, t: (f.kinds?.length || f.tags?.length) ? materialFor(c, f) : undefined })).find((x) => x.t);
  if (withStuff) add(withStuff.f, withStuff.t);
  const plain = left.filter((f) => !f.needs && f !== withStuff?.f);
  for (let i = 0; i < plain.length && out.length < CHOICES_ART; i++) add(plain[(n + i) % plain.length]!);
  return out;
}
export function workOffer(c: GameContext): { cmd: string; say: string } | null {
  if (c.version >= CHOOSE_V) {
    const [x, y, z] = c.pos(), rm = c.world.room(x, y, z), ch = workChoices(c);
    if (!ch.length || (madeWorks(c, rm.key).some((w) => w.by === c.player.id) && !ch.some((k) => / with /.test(k)))) return null;
    return { cmd: 'compose', say: artPhrase(c, 'art.room', {}) };
  }
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (!rm.settlement?.square || c.player.composedOn === today(c)) return null;
  const left = formsLeft(c, rm.key), n = (c.player.tally?.art ?? 0) + (c.player.tally?.masterwork ?? 0);
  const season = seasonOfDay(c.registry, today(c), c.version)?.word, a = c.actorHere();
  const subjects = [rm.settlement.name, ...(season ? ['the ' + season + ' in ' + rm.settlement.name] : []), ...(a ? [a.name] : [])];
  const subject = subjects[n % subjects.length]!;
  for (const f of [...left.filter((f) => f.needs), ...left.filter((f) => !f.needs)]) {
    const t = (f.kinds?.length || f.tags?.length) ? materialFor(c, f) : undefined;
    if (t) return { cmd: 'compose ' + an(f.word) + ' about ' + subject + ' with ' + call(c, t), say: 'You carry ' + an(t.name.replace(/^(the|a|an) /i, '')) + ' that would make ' + an(f.word) + ' finer.' };
  }
  if (madeWorks(c, rm.key).some((w) => w.by === c.player.id)) return null;
  const plain = left.filter((f) => !f.needs);
  const f = plain[n % Math.max(1, plain.length)];
  return f ? { cmd: 'compose ' + an(f.word) + ' about ' + subject, say: 'The square has room for ' + an(f.word) + '.' } : null;
}

/** Version 44: townsfolk speak of a masterwork in their square, now and then (one in three, by person and day). A talk
 * hook, registered in legends.ts (lore.ts is reached while core.ts loads, so it can't push to core's hooks). Reads only. */
export function masterworkTalk(c: GameContext, a: Actor): Line[] {
  if (c.version < WORKS_V) return [];
  const [x, y, z] = c.pos();
  if (z !== 0) return [];
  const sq = c.world.places.settlementAt(x, y)?.s.cells[0];
  if (!sq) return [];
  const m = madeWorks(c, sq + ',0').filter((w) => w.name && !defaced(c, sq + ',0', w.id)).pop();
  if (!m || int(stream(c.world.S, 'artecho', a.id + ':' + today(c), 'echo'), 0, 2) !== 0) return [];
  const k = 1 + int(stream(c.world.S, 'artecho', a.id + ':' + m.id, 'words'), 0, 2);
  return [{ t: 'npc', s: artPhrase(c, 'art.echo.' + k, { name: m.name!, by: m.by === c.player.id ? 'You' : cap(c.nameOfPlayer(m.by)) }) }];
}

function compose(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You hum a little tune.');
  const h = loreHere(c);
  if (!h || !h.rm.settlement?.square) return say('Make art where people will see it: in a town square.');
  const t = (i.verb === 'compose' ? i.raw : i.raw).toLowerCase();
  const w44 = c.version >= WORKS_V;
  // version 46: a bare compose is a choice of works
  if (c.version >= CHOOSE_V && !i.text.trim()) {
    if (c.player.composedOn === today(c)) return say('You have made a work today already. Rest your hands and come back tomorrow.');
    const ch = workChoices(c);
    if (ch.length) return [{ t: 'text', s: artPhrase(c, 'art.choose', {}) }, { t: 'suggest', s: 'You could try: ' + ch.join(', or ') + '.', opts: ch }];
  }
  const kinds = w44 ? artForms(c) : [];
  const named = w44 ? kinds.find((f) => new RegExp('\\b' + f.word + '\\b').test(t)) : undefined;
  const form = named?.word ?? FORMS.find((f) => t.includes(f)) ?? (/\bpaint/.test(t) ? 'painting' : /\bsculpt/.test(t) ? 'statue' : /\bperform/.test(t) ? 'play' : 'song');
  const F = w44 ? kinds.find((f) => f.word === form) : undefined;
  // version 44: "with <thing>" (or "using <thing>") names what to make it with; it ends the subject
  const rest = w44 ? i.text.replace(/\s+(?:with|using)\s+(.+)$/i, '') : i.text;
  const withWords = w44 ? /\s+(?:with|using)\s+(.+)$/i.exec(i.text)?.[1]?.toLowerCase().replace(/^(the|a|an|some|my)\s+/, '').trim() : undefined;
  const m = /\b(?:about|of|for)\s+(.+)$/.exec(rest);
  const about = (m?.[1] ?? 'your travels').trim();
  const chk = checkPlayerText(about, 'carve', c.registry);
  if (!chk.ok) return say(chk.reason);
  // version 35: a work takes the day, it has a quality, and a masterwork has a name
  const q35 = c.version >= QUALITY_V;
  if (q35 && c.player.composedOn === today(c)) return say('You have made a work today already. Rest your hands and come back tomorrow.');
  let stuff: Thing | undefined;
  if (F) {
    if (withWords) {
      const r = c.resolve(withWords.split(/\s+/), c.scope().filter((s) => s.where === 'inv'));
      if ('err' in r) return say('You carry no ' + withWords + '.');
      stuff = r.list[0]!.o;
      if (!suits(F, stuff)) return say(cap(an(F.word)) + ' can\'t be made with ' + stuff.name.replace(/^(the|a|an) /i, '') + '. It could be made with ' + suitWords(F) + '.');
      if (!spare(c, stuff)) return say('You are keeping ' + call(c, stuff) + ' for someone. Make it with something else.');
    } else stuff = materialFor(c, F);
    if (F.needs && !stuff) return say(artPhrase(c, 'art.needs', { form: F.word, things: suitWords(F) }));
  }
  const called = q35 ? /\bcalled\s+(.+?)(?=\s+(?:about|of|for)\s|$)/i.exec(rest)?.[1]?.trim() : undefined;
  const nameChk = called ? checkPlayerText(called, 'carve', c.registry) : null;
  if (nameChk && !nameChk.ok) return say(nameChk.reason);
  const n = madeWorks(c, h.rm.key).length;
  const key = 'w:' + c.player.id + ':' + n;
  const level = skillLevel(c.registry, c.player, 'craft');
  // version 47 (#260): a field study of the subject, worked up here, makes the work finer (and is used up)
  const study = c.version >= STUDY_V ? studyOf(c, chk.text) : -1;
  const q0 = q35 ? qualityOf(c.world.S, h.rm.key + ':' + key, level, (stuff ? MATERIAL_BONUS : 0) + (study >= 0 ? STUDY_BONUS : 0)) : undefined;
  // version 47 (#261): a masterwork is a project you can see coming: with all its plan holds, it is sure
  // (version 51: whether all a masterwork wants was in hand, before this work used any of it)
  const hadAll = c.version >= RARE_V && masterworkPlan(c).every((n) => n.met);
  const planned = c.version >= PLAN_V && q0 !== undefined && q0 < 3 && masterworkPlan(c, { stuff: !!stuff, study: study >= 0 }).every((n) => n.met);
  let q = planned ? 3 : q0, near = false;
  // version 51 (#432): a masterwork is rare: only with the plan met and a good day's hand (the roll); else at most fine
  if (c.version >= RARE_V && q0 !== undefined) {
    const all = masterworkPlan(c, { stuff: !!stuff, study: study >= 0 }).every((n) => n.met);
    const good = int(stream(c.world.S, 'quality', h.rm.key + ':' + key, 'roll'), 0, 5) >= RARE_ROLL;
    q = all && good ? 3 : Math.min(q0, 2) as typeof q0;
    near = all && !good;
  }
  // (a study is kept when the day's hand let a planned masterwork down: the next try needs only a new day)
  if (study >= 0 && !near) studies(c).splice(study, 1);
  const name = q === 3 ? (nameChk?.ok ? nameChk.text : c.version >= RARE_V ? styledName(c, form, chk.text, h.rm.key + ':' + key) : 'The ' + cap(chk.text.replace(/^(the|a|an)\s+/i, ''))) : undefined;
  // the thing goes into the work (it is moved, never destroyed: conservation holds)
  const what = stuff ? (stuff.mass ? 'some ' : '') + stuff.name.replace(/^(the|a|an) /i, '') : undefined;
  if (stuff) c.transfer(stuff.id, c.invKey, 'works:' + h.rm.key + ':' + key);
  const madeOf = F?.made && what ? F.made.replace('{thing}', stuff!.mass ? what : an(what)) : undefined;
  const wv = c.version >= WEATHER_V ? { wv: WEATHER_V } : {};
  c.record({ op: 'set', id: 'works:' + h.rm.key, prop: key, value: { form, about: chk.text, by: c.player.id, day: today(c), ...(q !== undefined ? { quality: q } : {}), ...(name ? { name } : {}), ...(madeOf ? { made: madeOf } : {}), ...wv } });
  // version 47: the maker keeps a note of where their works stand, to hear what the weather does to them
  if (c.version >= WEATHER_V && WEATHERS.has(form) && !name && (q ?? 0) < 2) { const pw = ((c.player as { works?: string[][] }).works ??= []); pw.push([h.rm.key, key]); if (pw.length > 12) pw.shift(); }
  c.player.turn += 1;
  if (!q35) {
    recordDeed(c, 'compose', 'a ' + form + ' about ' + chk.text);
    return [{ t: 'event', s: 'You make a ' + form + ' about ' + chk.text + ', and people stop to take it in.' }, ...journalAdd(c, 'art', 'Made a ' + form + ' about ' + chk.text + '.')];
  }
  c.player.composedOn = today(c);
  const rose = practiseSkill(c.registry, c.player, 'craft', 2);
  const whole = form + (madeOf ? ' ' + madeOf : '') + ' about ' + chk.text;
  if (q === 3) {
    recordDeed(c, 'masterwork', 'a ' + form + ' called ' + name);
    return [{ t: 'event', s: 'You make ' + an(whole) + ', and it is a masterwork. People come from the next street to see it, and they call it ' + name + '.' },
      ...journalAdd(c, 'masterwork', 'Made a masterwork ' + form + ', ' + name + ', in ' + h.rm.settlement!.name + '.')];
  }
  recordDeed(c, 'compose', 'a ' + form + ' about ' + chk.text);
  // version 44: what would make the next one finer (a surer hand, something to work with)
  const better: Line[] = [];
  // version 47 (#261): a work about someone here pleases its sitter (once each), and the plan is said in place of a hint
  const sat = c.version >= PLAN_V ? sitter(c, chk.text) : [];
  const plan: Line[] = c.version >= PLAN_V && !(c.player.tally?.masterwork ?? 0) ? [{ t: 'dim', s: planWords(c) }] : [];
  // version 51 (#432): all of it in hand, but not all of it in this work: say what this one lacked
  if (c.version >= RARE_V && plan.length && !near && hadAll) {
    const lacked = masterworkPlan(c, { stuff: !!stuff, study: study >= 0 }).filter((p) => !p.met);
    if (lacked.length) plan.splice(0, 1, { t: 'dim', s: artPhrase(c, 'art.lacked', { left: list(lacked.map((p) => p.word)) }) });
  }
  if (w44) {
    if (level < MASTER_SKILL) better.push({ t: 'dim', s: artPhrase(c, 'art.hand', { level: String(level), need: String(MASTER_SKILL) }) });
    if (!stuff) { const G = artForms(c).find((f) => f.word === form && (f.kinds?.length || f.tags?.length)); if (G) better.push({ t: 'dim', s: artPhrase(c, 'art.stuff', { form: G.word, things: suitWords(G) }) }); }
  }
  if (near) better.unshift({ t: 'dim', s: artPhrase(c, 'art.near', {}) });
  return [{ t: 'event', s: (w44 ? 'You make ' + an(whole) : 'You make a ' + form + ' about ' + chk.text) + '. ' + (q === 2 ? 'It is fine work, and people stop to take it in.' : q === 1 ? 'People stop to take it in.' : 'It is rough, but people are kind about it.') },
    ...(rose ? [{ t: 'dim' as const, s: 'Your hands are getting surer.' }] : []), ...(c.version >= PLAN_V ? sat : []), ...better.slice(0, 1), ...plan,
    ...journalAdd(c, 'art', 'Made a ' + (q === 2 ? 'fine ' : '') + form + ' about ' + chk.text + '.')];
}

/**
 * Version 47 (round 26, #225): craft brings commissions. Someone whose craft is COMMISSION_LEVEL or more, standing in a
 * town square, is asked by the townsfolk for a work: the form is drawn by town and day (the `lore` stream, the same for
 * everyone), and a work of that form made there that day is paid once (`faucet:commission`, more for a surer hand).
 */
export const COMMISSION_V = 47, COMMISSION_LEVEL = 3;
/** Version 48 (#260): commissions are artistry's backbone. Any hand from craft COMMISSION_LEVEL_48 is asked; the pay grows with
 * craft and with fame here (FAME_PAY a good deed heard of, up to FAME_PAY_MAX of them), and from AMBITION_FAME good deeds
 * heard of the town asks for a work made with something (a form that `needs` a material), for AMBITION_PAY more. */
export const COMMISSION_LEVEL_48 = 1, FAME_PAY = 1, FAME_PAY_MAX = 10, AMBITION_FAME = 4, AMBITION_PAY = 8;
export function commissionHere(c: GameContext, at?: string): { form: string; about: string; coin: number; cur: string; why: string; town: string; needs?: string } | null {
  if (c.version < COMMISSION_V) return null;
  const [x, y, z] = at ? (at.split(',').map(Number) as [number, number, number]) : c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement?.square || c.player.composedOn === today(c)) return null;
  const level = skillLevel(c.registry, c.player, 'craft');
  if (level < (c.version >= STUDY_V ? COMMISSION_LEVEL_48 : COMMISSION_LEVEL)) return null;
  const day = today(c), why = 'commission ' + rm.key + ' ' + day;
  if (c.store.paidOnce('faucet:commission', playerAccount(c.player.id), why)) return null;
  const fame = c.version >= STUDY_V ? fameHere(c) : 0;
  const grand = fame >= AMBITION_FAME ? artForms(c).filter((f) => f.needs && materialFor(c, f)) : [];
  const forms = grand.length ? grand : artForms(c).filter((f) => !f.needs);
  if (!forms.length) return null;
  const f = forms[int(stream(c.world.S, 'lore', rm.key, 'commission:' + day), 0, forms.length - 1)]!;
  const coin = 6 + 4 * level + FAME_PAY * Math.min(FAME_PAY_MAX, fame) + (grand.length ? AMBITION_PAY : 0);
  return { form: f.word, about: rm.settlement.name, coin, cur: localCurrency(c), why, town: rm.settlement.name, ...(grand.length ? { needs: suitWords(f) } : {}) };
}
/** compose, and the commission paid when the work made is the one asked for. */
function composeFor(c: GameContext, i: Intent): Line[] {
  const com = commissionHere(c), [x, y, z] = c.pos(), key = c.world.room(x, y, z).key, n = madeWorks(c, key).length;
  const out = compose(c, i);
  const w = com ? madeWorks(c, key) : [];
  if (com && w.length > n && w[w.length - 1]!.form === com.form && w[w.length - 1]!.by === c.player.id) {
    pay(c, 'faucet:commission', playerAccount(c.player.id), com.coin, com.cur, com.why, 'world');
    out.push({ t: 'event', s: artPhrase(c, 'art.paid', { town: com.town, coin: money(com.coin, com.cur) }) });
  }
  return out;
}
// in a square, a commission asked of a sure hand is offered
readyHooks.push((c) => {
  const com = commissionHere(c);
  if (!com) return c.version >= STUDY_V ? toCommission(c) : null;
  // version 47 (#260): a study kept is worked up into the work asked for (any subject meets a commission)
  const st = c.version >= STUDY_V ? studies(c)[studies(c).length - 1] : undefined, about = st?.about ?? com.about;
  // version 51 (#432): with all a masterwork wants in hand, the commission is made with it, or gives way to the masterwork
  let cmd = 'compose ' + an(com.form) + ' about ' + about;
  if (c.version >= RARE_V && masterworkPlan(c).every((n) => n.met)) {
    const F = artForms(c).find((f) => f.word === com.form), t = F && (F.kinds?.length || F.tags?.length) ? materialFor(c, F) : undefined;
    if (!t) return null;
    cmd += ' with ' + call(c, t);
  }
  return { cmd, keep: true, say: artPhrase(c, 'art.commission', { town: com.town, coin: money(com.coin, com.cur), form: an(com.form), about }) + ' You could try: ' + cmd + '.' };
});

/**
 * Version 47 (round 27, #260): artistry is practised often, not only in a square with room for a work.
 * - `sketch` outside towns, in daylight or by your own light, in a room not sketched in before (`player.sketched`, the last
 *   SKETCHED_KEPT), up to STUDIES_A_DAY a day: a quick study of what is here (a creature in view, the place's landmark or
 *   the land) practises craft by one and is kept (`player.studies`, the last STUDIES_KEPT). A work made in a square about a
 *   study's subject uses the study up for STUDY_BONUS on the quality roll.
 * - Anywhere in a town but its square, when a commission waits in the square, the way there is offered.
 * - An artistry seeker out of town is offered a sketch every STUDY_GAP turns at most; one in a square with a study is
 *   offered a work about it.
 */
export const STUDY_V = 48, STUDIES_A_DAY = 3, STUDIES_KEPT = 6, SKETCHED_KEPT = 40, STUDY_BONUS = 1, STUDY_GAP = 25;
interface Study { about: string; day: number }
const studies = (c: GameContext): Study[] => ((c.player as { studies?: Study[] }).studies ??= []);
/** The study whose subject a work's subject names, or -1. */
function studyOf(c: GameContext, about: string): number {
  const a = about.toLowerCase().replace(/^(the|a|an)\s+/, '');
  return studies(c).findIndex((st) => { const b = st.about.toLowerCase().replace(/^(the|a|an)\s+/, ''); return a.includes(b) || b.includes(a); });
}
/** What a sketch here would be of, or null where there is nothing to draw (in a town, below ground with no light, in the dark). */
function sketchSubject(c: GameContext): string | null {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (rm.settlement || !rm.exists) return null;
  const k = c.creatures.creaturesAt(x, y, z, c.clock.now()).find((k) => !c.store.prop(k.id, 'dead'));
  if (k) return 'the ' + k.def.word;
  if (rm.site) return rm.site.name.toLowerCase().startsWith('the ') ? rm.site.name : 'the ' + rm.site.name;
  if (z !== 0) return null;
  const b = c.registry.get<{ id: string; label: string }>('biomes', rm.biome);
  const [rx, ry] = c.world.regionCoords(x, y);
  return b ? 'the ' + b.label + ' near ' + c.world.regionName(rx, ry) : null;
}
function sketchWhyNot(c: GameContext): string | null {
  const p = c.player as { sketched?: string[]; sketchDay?: [number, number] };
  if (c.lightHere() === 'dark') return 'It is too dark to draw anything here.';
  if ((p.sketched ?? []).includes(c.key())) return 'You have made a study here already. Somewhere new will teach your hand more.';
  if (p.sketchDay?.[0] === today(c) && p.sketchDay[1] >= STUDIES_A_DAY) return 'Your hand is tired from the day\'s studies. Tomorrow.';
  return null;
}
function sketch(c: GameContext): Line[] {
  if (c.version < STUDY_V) return say('You trace a shape in the air with your finger.');
  const [x, y, z] = c.pos();
  if (c.world.room(x, y, z).settlement) return say(artPhrase(c, 'study.town', {}));
  const about = sketchSubject(c);
  if (!about) return say(artPhrase(c, 'study.none', {}));
  const no = sketchWhyNot(c);
  if (no) return say(no);
  const p = c.player as { sketched?: string[]; sketchDay?: [number, number] };
  p.sketched = [...(p.sketched ?? []).slice(-(SKETCHED_KEPT - 1)), c.key()];
  p.sketchDay = p.sketchDay?.[0] === today(c) ? [today(c), p.sketchDay[1] + 1] : [today(c), 1];
  const st = studies(c);
  if (studyOf(c, about) < 0) { st.push({ about, day: today(c) }); if (st.length > STUDIES_KEPT) st.shift(); }
  (c.player as { studiedTurn?: number }).studiedTurn = c.player.turn;
  const rose = practiseSkill(c.registry, c.player, 'craft', 1);
  c.player.turn += 1;
  return [{ t: 'event', s: artPhrase(c, 'study.made', { about }) },
    { t: 'dim', s: artPhrase(c, rose ? 'study.rose' : 'study.kept', { about, level: String(skillLevel(c.registry, c.player, 'craft')) }) }];
}
const aimsAtArt = (c: GameContext) => {
  const s = (c.player as { destiny?: { id?: string; road?: string; reached?: Record<string, number> } }).destiny;
  if (!s?.id) return false;
  return s.reached?.[s.id] === undefined ? s.id === 'artistry' : s.road === 'artistry' && s.reached?.artistry === undefined;
};
/** In a town, away from its square, a commission waiting there: the way to it. */
function toCommission(c: GameContext): Offer | null {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement || rm.settlement.square) return null;
  const st = c.world.places.settlementAt(x, y)?.s, sq = st?.cells[0];
  if (!st || !sq) return null;
  const com = commissionHere(c, sq + ',0');
  if (!com) return null;
  const [sx, sy] = sq.split(',').map(Number) as [number, number];
  return offerToward(c, { id: 'square:' + sq, name: 'the square of ' + st.name, x: sx, y: sy, type: 'settlement' }, artPhrase(c, 'study.commission', { town: st.name, coin: money(com.coin, com.cur), form: an(com.form) }));
}
readyHooks.push((c) => {
  if (c.version < STUDY_V || !aimsAtArt(c)) return null;
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  // in a square: a work about a study kept
  if (rm.settlement?.square) {
    const st = studies(c)[studies(c).length - 1];
    if (!st || c.player.composedOn === today(c) || commissionHere(c)) return null;
    const f = artForms(c).filter((f) => !f.needs)[studies(c).length % Math.max(1, artForms(c).filter((f) => !f.needs).length)];
    if (!f) return null;
    const cmd = 'compose ' + an(f.word) + ' about ' + st.about;
    return { cmd, say: artPhrase(c, 'study.work', { about: st.about }) + ' You could try: ' + cmd + '.' };
  }
  if (rm.settlement) return null;
  const last = (c.player as { studiedTurn?: number }).studiedTurn;
  if (last !== undefined && c.player.turn - last < STUDY_GAP) return null;
  const about = sketchSubject(c);
  if (!about || sketchWhyNot(c)) return null;
  return { cmd: 'sketch', say: artPhrase(c, 'study.offer', { about }) + ' You could try: sketch.' };
});

/**
 * Version 47 (round 27, #261): the masterwork is a project you can see coming, not a hidden roll. Its plan has four parts,
 * each the player can watch and work toward: a sure hand (craft PLAN_CRAFT), something carried to make it with, a field
 * study kept (systems/lore.ts `sketch`) and a town that knows your name (PLAN_FAME good deeds heard of here, `fameHere`).
 * A work made with all four is a masterwork; without, the quality roll stands as before. The plan is said after each
 * work, in `destiny` for artistry, and offered in a square once it is all there. A work about someone here pleases them
 * (PORTRAIT_LIKE, once each: `sat:<pid>` on the person).
 */
export const PLAN_V = 48, PLAN_CRAFT = 4, PLAN_FAME = 2, PORTRAIT_LIKE = 10;
export function masterworkPlan(c: GameContext, made?: { stuff: boolean; study: boolean }): { id: string; word: string; met: boolean }[] {
  const level = skillLevel(c.registry, c.player, 'craft'), fame = fameHere(c);
  const stuff = made ? made.stuff : artForms(c).some((f) => (f.kinds?.length || f.tags?.length) && !!materialFor(c, f));
  const study = made ? made.study : studies(c).length > 0;
  return [
    { id: 'hand', word: 'a sure hand (craft ' + PLAN_CRAFT + ', yours is ' + level + ')', met: level >= PLAN_CRAFT },
    { id: 'stuff', word: 'something fine to make it with', met: stuff },
    { id: 'study', word: 'a field study of its subject', met: study },
    { id: 'fame', word: 'a town that knows your name (' + Math.min(fame, PLAN_FAME) + ' of ' + PLAN_FAME + ' good deeds heard of here)', met: fame >= PLAN_FAME },
  ];
}
/** Version 51 (#432): a masterwork is rare and named. With every part of its plan met, a work is a masterwork only on a
 * good day's hand (its quality roll RARE_ROLL or more, five days in six); without the plan it is at most fine. Its name
 * is in its form's own style (`art.name.<form>`), drawn by the work. */
export const RARE_V = 51, RARE_ROLL = 1;
export function styledName(c: GameContext, form: string, about: string, key: string): string {
  const opts = c.registry.get<{ id: string; options: string[] } & import('../engine/packs.js').Entry>('phrases', 'art.name.' + form)?.options;
  const small = new Set(['of', 'in', 'near', 'the', 'a', 'an', 'and', 'on', 'at', 'to', 'by', 'for']);
  const subj = about.replace(/^(the|a|an)\s+/i, '').split(' ').map((w, i) => (i && small.has(w) ? w : cap(w))).join(' ');
  if (!opts?.length) return 'The ' + subj;
  return opts[int(stream(c.world.S, 'quality', key, 'name'), 0, opts.length - 1)]!.split('{about}').join(subj);
}
/** Version 51 (#432): what the last work the player did for someone could be a work about. */
const JOB_SUBJECT: Record<string, string> = { 'find-lost': 'the finding of {who}', rescue: 'the rescue of {who}', 'rescue-quiet': 'the rescue of {who}', 'rescue-ransom': 'the ransom of {who}', escort: 'the journey of {who}', 'keep-watch': "the watch at {who}'s house", 'look-watched': "the watch at {who}'s house", judge: "{who}'s quarrel", 'terms-talked': "{who}'s bargain", 'terms-bought': "{who}'s bargain" };
export function jobSubject(c: GameContext): string | null {
  const ds = deedsOf(c);
  for (let i = ds.length - 1; i >= 0; i--) {
    const d = ds[i]!;
    if (d.by !== c.player.id || d.act !== 'finish-need' || !d.what) continue;
    const who = d.what.split(/[ ,]/)[0]!;
    return (JOB_SUBJECT[d.form ?? ''] ?? "{who}'s trouble").split('{who}').join(who);
  }
  return null;
}
/** The plan in one sentence: what a masterwork needs, and what is still missing. */
export function planWords(c: GameContext): string {
  const P = masterworkPlan(c), left = P.filter((n) => !n.met);
  if (!left.length) return artPhrase(c, 'plan.ready', {});
  return artPhrase(c, 'plan.left', { have: String(P.length - left.length), all: String(P.length), left: list(left.map((n) => n.word)) });
}
/** A work about someone here pleases them, once. */
function sitter(c: GameContext, about: string): Line[] {
  const a = c.actorHere();
  if (!a?.person) return [];
  const first = a.name.split(/[ ,]/)[0]!.toLowerCase();
  if (!about.toLowerCase().split(/\W+/).includes(first) || c.store.prop(a.id, 'sat:' + c.player.id)) return [];
  c.record({ op: 'set', id: a.id, prop: 'sat:' + c.player.id, value: today(c) });
  like(c, a.id, PORTRAIT_LIKE);
  return [{ t: 'npc', s: artPhrase(c, 'plan.sitter', { who: cap(first) }) }];
}
// in a square, once all a masterwork needs is in hand, it is offered (kept): a form made with what is carried, about the study
readyHooks.push((c) => {
  if (c.version < PLAN_V || c.player.composedOn === today(c)) return null;
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement?.square || !masterworkPlan(c).every((n) => n.met)) return null;
  const st = studies(c)[studies(c).length - 1]!;
  for (const f of artForms(c)) {
    const t = (f.kinds?.length || f.tags?.length) ? materialFor(c, f) : undefined;
    if (!t) continue;
    const cmd = 'compose ' + an(f.word) + ' about ' + st.about + ' with ' + call(c, t);
    return { cmd, keep: true, say: artPhrase(c, 'plan.offer', { form: an(f.word), about: st.about }) + ' You could try: ' + cmd + '.' };
  }
  return null;
});

function deface(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('There is nothing here to deface.');
  const h = loreHere(c);
  if (!h || !h.rm.settlement?.square) return say('There is no work of art here.');
  const words = i.object;
  const w = townWork(c, h), mine = madeWorks(c, h.rm.key);
  const cands = [...(w ? [{ id: w.id, form: w.form }] : []), ...mine.map((m) => ({ id: m.id, form: m.form }))].filter((x) => !defaced(c, h.rm.key, x.id));
  const pickOne = cands.find((x) => !words.length || words.some((v) => x.form.startsWith(v) || v === 'art' || v === 'work')) ?? null;
  if (!pickOne) return say('There is no such work here to spoil.');
  c.record({ op: 'set', id: 'works:' + h.rm.key, prop: 'defaced:' + pickOne.id, value: c.player.id });
  recordDeed(c, 'deface', 'the ' + pickOne.form + ' of ' + h.rm.settlement.name);
  c.player.turn += 1;
  return say('You spoil the ' + pickOne.form + '. People look away, and then at you.');
}

/** What a person with lore says when asked about you, or about an artifact they have heard of. */
function askHook(c: GameContext, a: { name: string; homeRegion?: [number, number] }, words: string[]): Line[] | null {
  if (!v5(c)) return null;
  const reply = (s: string): Line[] => [{ t: 'npc', s: a.name + ' says, "' + s + '"' }];
  const h = here(c);
  if (words.some((w) => ['me', 'myself', 'title', 'titles', 'renown'].includes(w))) {
    const ts = titlesIn(c, h.rx, h.ry);
    return reply(ts.length ? 'I know who you are: ' + ts[0]!.title + '. ' + ts[0]!.line : 'I have not heard of you. Should I have?');
  }
  const [hx, hy] = a.homeRegion ?? [h.rx, h.ry];
  for (const A of c.world.lore.artifacts(c.version)) {
    if (!words.some((w) => A.def.words.includes(w) || A.name.toLowerCase().split(' ').includes(w))) continue;
    if (Math.max(Math.abs(A.event.rx - hx), Math.abs(A.event.ry - hy)) > 6) continue;
    const [rx, ry] = restRegion(c, A);
    c.learn(['hist:' + A.id]);
    return reply(found(c, A) ? 'They say ' + A.name + ' has been found. ' + holderOf(c, A) : 'They say ' + A.name + ' was lost in ' + c.world.regionName(rx, ry) + '. Look for the old mark at the heart of it.');
  }
  return null;
}

loreHooks.search = searchArtifact;
loreHooks.ask = askHook;
loreHooks.feast = isFeastOf;

export const loreSystem: System = {
  id: 'lore',
  description: 'Named artifacts and their mysteries, legends and myths, first finders, planted rumours, art, feast days and titles (stage 5).',
  actions: { legends, holidays: (c) => holidays(c), titles: (c) => titles(c), spread, compose: composeFor, deface, sketch: (c) => sketch(c) },
  present,
  picture,
  tick: weatherTick,
};
void int;

/** Version 47: word reaches the maker when the weather spoils a work of theirs (looked at every ten turns, told once). */
function weatherTick(c: GameContext): Line[] {
  const p = c.player as { works?: string[][] };
  if (c.version < WEATHER_V || !p.works?.length || c.player.turn % 10) return [];
  const out: Line[] = [];
  p.works = p.works.filter(([room, key]) => {
    const w = c.store.prop('works:' + room, key!) as Work | undefined;
    if (!w) return false;
    const by = spoiledBy(c, room!, w);
    if (!by) return worldDay(c.clock.now()) <= w.day + SPOIL_DAYS;
    const [x, y] = room!.split(',').map(Number) as [number, number], town = c.world.room(x, y, 0).settlement?.name ?? c.world.regionName(...c.world.regionCoords(x, y));
    const words = c.registry.get<{ id: string; options: string[] }>('phrases', 'art.spoiled')?.options[0] ?? '';
    out.push({ t: 'event', s: words.replace('{town}', town).replace('{weather}', by.weather).replace('{form}', w.form).replace('{about}', w.about) });
    return false;
  });
  return out;
}
