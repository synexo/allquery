/**
 * Player legends (stage 6, version 6 games): a player's deeds turn into songs
 * and stories that drift over time.
 *
 * A deed that spreads (packs/deeds) becomes a song SONG_DAYS after it was done
 * where it was done, and the song travels: a region further every two days, and
 * further than news ever does (RUMOUR_RANGE plus a region for each year since).
 * Each region sings it in a form of its own (packs/songforms), and every year the
 * song changes a little in the telling (packs/drifts): the deed grows, the hero
 * becomes a stranger or goes by their title, the place moves, the time slips into
 * long ago. Who did it can be hidden the same way news hides it: a mask, or a
 * name gone by.
 *
 * All of this is a pure function of the deed (a delta), the place and the day,
 * on the `song` stream: the song a town sings is the same whoever hears it,
 * and it changes only as the years go by. The deeds are the saved legends.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Entry } from '../engine/packs.js';
import { deedsOf, wordsOf, RUMOUR_RANGE, type DeedDelta, type DeedDef } from '../engine/rumours.js';
import { draw, pickWeighted, stream } from '../engine/streams.js';
import { realMsFor } from '../engine/clock.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { REGION_SIZE } from '../engine/world.js';
import { cap, fill } from '../engine/text.js';
import { masterworkTalk, titlesIn } from './lore.js';
import { talkHooks } from './core.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { readyHooks, type Offer } from '../engine/next.js';

export const LEGENDS_V = 6;
/** World days from a deed to its song, days a song takes per region, the most a song outruns the news, the most songs told at once. */
export const SONG_DAYS = 4, SONG_HOP_DAYS = 2, SONG_REACH = 4, SONGS_TOLD = 3;

export interface SongFormDef extends Entry { word: string; weight: number; line: string }
export interface DriftDef extends Entry { field: 'what' | 'who' | 'where' | 'when'; weight: number; line: string }
export interface Song { deed: DeedDelta; form: string; text: string; years: number; hops: number }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= LEGENDS_V;
const DAY = () => realMsFor(24 * 60);
const regionOf = (k: string): [number, number] => { const [x, y] = k.split(',').map(Number) as [number, number]; return [Math.floor(x / REGION_SIZE), Math.floor(y / REGION_SIZE)]; };

/** One deed's song as sung in a region now, or null if it has no song there (yet, or ever). */
export function songAt(c: GameContext, d: DeedDelta, rx: number, ry: number, now = c.clock.now()): Song | null {
  const def = c.registry.get<DeedDef>('deeds', d.act);
  if (!def?.spreads || d.act === 'plant') return null;
  const [dx, dy] = regionOf(d.at);
  const hops = Math.max(Math.abs(rx - dx), Math.abs(ry - dy));
  const years = Math.floor((now - d.t) / (YEAR_DAYS * DAY()));
  if (c.version >= TALES_V) { if (now < songBegins(c, d, rx, ry, now)) return null; }
  else {
    if (hops > RUMOUR_RANGE + Math.min(SONG_REACH, years)) return null;
    if (now < d.t + (SONG_DAYS + hops * SONG_HOP_DAYS) * DAY()) return null;
  }
  const key = d.did + '@' + rx + ',' + ry;
  const forms = c.registry.all<SongFormDef>('songforms').filter((f) => (f.since ?? 0) <= c.version);
  const drifts = c.registry.all<DriftDef>('drifts').filter((f) => (f.since ?? 0) <= c.version);
  if (!forms.length) return null;
  const form = pickWeighted(stream(c.world.S, 'song', key, 'form'), forms);
  // the parts as it happened, then a year's drift at a time
  let who = d.mask ? 'someone in ' + (/^[aeiou]/.test(d.mask) ? 'an ' : 'a ') + d.mask : d.as ? d.as : c.nameOfPlayer(d.who);
  let size = 0, where = d.place, when = '';
  for (let y = 1; y <= Math.min(years, 8) && drifts.length; y++) {
    const D = pickWeighted(stream(c.world.S, 'song', key, 'year:' + y), drifts);
    if (D.field === 'what') size++;
    else if (D.field === 'who') {
      const t = !d.mask && !d.as ? titlesIn(c, rx, ry, d.who)[0] : undefined;
      who = D.id === 'titled' && t ? 'the one they call ' + t.title : D.id === 'titled' ? who : fill(D.line, { who });
    } else if (D.field === 'where') where = c.world.regionName(dx + (draw(c.world.S, 'song', key, 'wx:' + y) < 0.5 ? -1 : 1), dy + (draw(c.world.S, 'song', key, 'wy:' + y) < 0.5 ? -1 : 1));
    else if (D.field === 'when') when = D.line;
  }
  // version 44: in its form's words, if it has one (a rescue, a watch kept)
  const W = wordsOf(c, d, def);
  const v = W.verbs[Math.min(size, W.verbs.length - 1)]!;
  const placeVerb = / (in|of|through)$/.test(v);
  const what = W.sizes[Math.min(size, W.sizes.length - 1)]!.replace('{what}', placeVerb ? where : d.what);
  // a song that has grown past the biggest telling adds on
  const grown = size >= W.sizes.length ? drifts.find((x) => x.field === 'what')?.line ?? '' : '';
  const deed = who + ' ' + v + ' ' + what + grown + (placeVerb ? '' : ' near ' + where);
  const text = fill(form.line, { deed, when: when ? when + ', ' : '' });
  return { deed: d, form: form.word, text: cap(text.replace(/\s+/g, ' ').trim()), years, hops };
}

/**
 * Version 47 (#258): songs weigh a deed by its size, can be seen on their way, and can be spread on purpose.
 * - A kill of a harmless creature (danger 0: a hare, a deer) is never sung; a kill of something dangerous (danger
 *   GREAT_DANGER or more) or a lair's guardian is a great deed, sung after GREAT_DAYS and going a region a day.
 * - `boast` in a town, to someone there, for TALE_COIN (a round for the house, `sink:tales`), tells the newest deed
 *   not sung there yet: its song begins there the next day and goes out from there as from where it was done. The
 *   telling is a `told` prop on `tale:<deed>` (one telling a deed), so the song is still a pure function of the log.
 * - The songs a town sings come with the tales of yours still on their way there, and when they will arrive.
 */
export const TALES_V = 48, GREAT_DANGER = 3, GREAT_DAYS = 2, TALE_COIN = 5;
let dangerMemo: { reg: unknown; m: Map<string, number> } | null = null;
/** How big a deed is for a song: 0 never sung, 1 as any deed, 2 a great deed. */
export function deedSize(c: GameContext, d: DeedDelta): 0 | 1 | 2 {
  if (c.version < TALES_V) return 1;
  if (d.act === 'slay-boss') return 2;
  if (d.act !== 'kill-creature') return 1;
  if (!dangerMemo || dangerMemo.reg !== c.registry) {
    const m = new Map<string, number>();
    for (const k of c.registry.all<Entry & { word?: string; danger?: number }>('creatures')) if (k.word) m.set(k.word, k.danger ?? 1);
    dangerMemo = { reg: c.registry, m };
  }
  const danger = dangerMemo.m.get(d.what) ?? 1;
  return danger <= 0 ? 0 : danger >= GREAT_DANGER ? 2 : 1;
}
/** Version 47: a deed's song is sung where it can be (it may be told elsewhere, see `boast`). */
export const singable = (c: GameContext, d: DeedDelta) => !!c.registry.get<DeedDef>('deeds', d.act)?.spreads && d.act !== 'plant' && deedSize(c, d) > 0;
/** Version 47: when a deed's song begins in a region (clock ms), or Infinity if it never will. */
export function songBegins(c: GameContext, d: DeedDelta, rx: number, ry: number, now = c.clock.now()): number {
  if (!singable(c, d)) return Infinity;
  const great = deedSize(c, d) === 2, first = great ? GREAT_DAYS : SONG_DAYS, hop = great ? 1 : SONG_HOP_DAYS;
  const reach = RUMOUR_RANGE + Math.min(SONG_REACH, Math.max(0, Math.floor((now - d.t) / (YEAR_DAYS * DAY()))));
  const [dx, dy] = regionOf(d.at), h = Math.max(Math.abs(rx - dx), Math.abs(ry - dy));
  let at = h <= reach ? d.t + (first + h * hop) * DAY() : Infinity;
  const told = c.store.prop('tale:' + d.did, 'told') as { rx: number; ry: number; t: number } | undefined;
  if (told) {
    const ht = Math.max(Math.abs(rx - told.rx), Math.abs(ry - told.ry));
    if (ht <= reach) at = Math.min(at, told.t + (1 + ht * hop) * DAY());
  }
  return at;
}
/** A deed of the player's in a few words, as a song first tells it ("killed a wolf", "rescued Belo"). */
function tellOf(c: GameContext, d: DeedDelta): string {
  const D = c.registry.get<DeedDef>('deeds', d.act);
  if (!D) return d.act;
  const W = wordsOf(c, d, D), v = W.verbs[0]!, place = / (in|of|through)$/.test(v);
  return v + ' ' + W.sizes[0]!.replace('{what}', place ? d.place : d.what);
}
const inDays = (ms: number) => { const n = Math.ceil(ms / DAY()); return n <= 0 ? 'later today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'; };
const mine = (c: GameContext) => deedsOf(c).filter((d) => d.who === c.player.id && singable(c, d) && !UNTOLD.has(d.act)).sort((a, b) => b.t - a.t);
/** Deeds nobody boasts of (a law broken unawares is talked of, never told as a tale). */
const UNTOLD = new Set(['break-law']);
const kindOf = (d: DeedDelta) => d.form ?? d.act;
/** A tale worth telling here: told nowhere yet, not sung here within the day, and (for an offer) of a kind not sung of yet. */
function toTell(c: GameContext, rx: number, ry: number, now: number, fresh: boolean): DeedDelta | undefined {
  const all = mine(c), sung = new Set(all.filter((e) => songBegins(c, e, ...regionOf(e.at), now) <= now).map(kindOf));
  return all.find((e) => !c.store.prop('tale:' + e.did, 'told') && songBegins(c, e, rx, ry, now) > now + DAY() && (!fresh || !sung.has(kindOf(e))));
}
const dayOf = (c: GameContext) => Math.floor(c.clock.now() / DAY());
/** Version 47: the player's tales still on their way to this region, newest first, one line each. */
export function talesOnWay(c: GameContext, rx: number, ry: number, now = c.clock.now()): string[] {
  if (c.version < TALES_V) return [];
  const out: string[] = [];
  for (const d of mine(c)) {
    if (out.length >= SONGS_TOLD) break;
    const here = songBegins(c, d, rx, ry, now);
    if (here <= now) continue;
    const [dx, dy] = regionOf(d.at), there = songBegins(c, d, dx, dy, now), origin = d.place;
    const head = 'How you ' + tellOf(c, d) + ': ';
    if (here === Infinity) out.push(head + 'sung in ' + origin + (there <= now ? '' : ' ' + inDays(there - now)) + ', but it won\'t carry this far.');
    else if (there > now && !(dx === rx && dy === ry)) out.push(head + 'sung in ' + origin + ' ' + inDays(there - now) + ', and here ' + inDays(here - now) + '.');
    else out.push(head + 'sung here ' + inDays(here - now) + '.');
  }
  return out;
}
/** Version 47: in a town with someone to listen, tell the newest tale of yours not sung here yet, for a round of drinks. */
function boast(c: GameContext): Line[] {
  if (c.version < TALES_V) return say('Nobody here cares to hear it.');
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement) return say('There is nobody here to tell. Tales are told in towns, where people gather to listen.');
  const a = c.actorHere();
  if (!a?.person) return say('There is nobody here to listen. Tell your tale where someone is about.');
  const [rx, ry] = c.world.regionCoords(x, y), now = c.clock.now();
  const p = c.player as { boastedOn?: number };
  if (p.boastedOn === dayOf(c)) return say('You have told one tale today already; tell another tomorrow, or they will stop listening.');
  // version 51 (#408, #310): the tale offered is the tale told, one of a kind not sung of yet when there is one (round 29
  // offered the rescue of Wirlera and told the mural just made)
  const d = (c.version >= FRESH_TALE_V ? toTell(c, rx, ry, now, true) : undefined) ?? toTell(c, rx, ry, now, false);
  if (!d) return say(mine(c).length ? 'All you have done that is worth a song is sung here already, or soon will be.' : 'You have done nothing yet that a song would tell of.');
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), 'sink:tales', TALE_COIN, cur, 'tale ' + d.did)) return say('A round for the house costs ' + money(TALE_COIN, cur) + ', and you have less.');
  c.record({ op: 'set', id: 'tale:' + d.did, prop: 'told', value: { rx, ry, t: now } });
  p.boastedOn = dayOf(c);
  c.player.turn += 1;
  const who = cap(a.name.split(/[ ,]/)[0]!);
  return [{ t: 'event', s: phrase(c, 'tale.told', { coin: money(TALE_COIN, cur), deed: tellOf(c, d), who, town: rm.settlement.name }) },
    { t: 'dim', s: phrase(c, 'tale.after', { town: rm.settlement.name }) }];
}
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
/** The renown destiny is what the game points the player toward (chosen and not reached, or the road it opened). */
function aimsAtRenown(c: GameContext): boolean {
  const s = (c.player as { destiny?: { id?: string; road?: string; reached?: Record<string, number> } }).destiny;
  if (!s?.id) return false;
  if (s.reached?.[s.id] === undefined) return s.id === 'renown';
  return s.road === 'renown' && s.reached?.renown === undefined;
}
/** Version 47: once a deed worth a song is done, say where and when it will first be sung (a kind of deed once, a great deed always). */
function tellOnWay(c: GameContext): Line[] {
  if (c.version < TALES_V || !aimsAtRenown(c)) return [];
  const p = c.player as { tales?: { said: string[]; kinds: string[] } }, T = (p.tales ??= { said: [], kinds: [] }), now = c.clock.now();
  const d = mine(c)[0];
  if (!d || T.said.includes(d.did) || now - d.t > DAY()) return [];
  T.said = [...T.said.slice(-19), d.did];
  const kind = kindOf(d);
  if (T.kinds.includes(kind) && deedSize(c, d) < 2) return [];
  if (!T.kinds.includes(kind)) T.kinds.push(kind);
  const [dx, dy] = regionOf(d.at);
  return [{ t: 'dim', s: phrase(c, deedSize(c, d) === 2 ? 'tale.great' : 'tale.coming', { deed: tellOf(c, d), region: d.place, when: inDays(songBegins(c, d, dx, dy, now) - now) }) }];
}
/** Version 51 (#408): a boast tells a tale of a kind not sung of yet before any other. */
export const FRESH_TALE_V = 51;
/** Version 51 (#408): a tale of a kind not sung of yet that could be told in this region today (nothing told today, and
 * the purse for a round three times over), in a few words; else null. Reads only. */
export function freshTale(c: GameContext, rx: number, ry: number): string | null {
  if (c.version < FRESH_TALE_V || !aimsAtRenown(c) || (c.player as { boastedOn?: number }).boastedOn === dayOf(c)) return null;
  if (worthIn(c, playerAccount(c.player.id), localCurrency(c)) < TALE_COIN * 3) return null;
  const d = toTell(c, rx, ry, c.clock.now(), true);
  return d ? tellOf(c, d) : null;
}
/** Version 47: in a town with someone about, a renown seeker with a tale not sung here yet is offered to tell it. */
function boastOffer(c: GameContext): Offer | null {
  if (c.version < TALES_V || !aimsAtRenown(c)) return null;
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement || !c.actorHere()?.person) return null;
  const [rx, ry] = c.world.regionCoords(x, y), now = c.clock.now();
  if ((c.player as { boastedOn?: number }).boastedOn === dayOf(c)) return null;
  const d = toTell(c, rx, ry, now, true);
  if (!d || worthIn(c, playerAccount(c.player.id), localCurrency(c)) < TALE_COIN * 3) return null;
  return { cmd: 'boast', keep: true, say: phrase(c, 'tale.offer', { deed: tellOf(c, d), town: rm.settlement.name }) + ' You could try: boast.' };
}

/** The songs sung in a region now, newest first. */
export function songsAt(c: GameContext, rx: number, ry: number, now = c.clock.now()): Song[] {
  if (!on(c)) return [];
  const out: Song[] = [];
  for (const d of deedsOf(c)) { const s = songAt(c, d, rx, ry, now); if (s) out.push(s); }
  return out.sort((a, b) => b.deed.t - a.deed.t || (a.deed.did < b.deed.did ? -1 : 1));
}

function songs(c: GameContext): Line[] {
  if (!on(c)) return say('Nobody here sings of anyone you know.');
  const [x, y] = c.pos(), rm = c.world.room(x, y, 0);
  if (!rm.settlement && !c.actorHere()) return say('There is nobody here to sing. Songs are sung in towns.');
  const [rx, ry] = c.world.regionCoords(x, y);
  const all = songsAt(c, rx, ry);
  const way = talesOnWay(c, rx, ry).map((s): Line => ({ t: 'dim', s }));
  if (!all.length) return [...say('Nobody here sings of the deeds of anyone you know. Not yet.'), ...way];
  const out: Line[] = [{ t: 'title', s: 'What they sing here' }];
  for (const s of all.slice(0, SONGS_TOLD)) out.push({ t: 'text', s: s.text });
  if (all.length > SONGS_TOLD) out.push({ t: 'dim', s: 'And ' + (all.length - SONGS_TOLD) + ' more, if you stay for the late songs.' });
  return [...out, ...way];
}

export const legendsSystem: System = {
  id: 'legends',
  description: 'Player legends: deeds become songs that travel and drift over the years (stage 6).',
  actions: { songs: (c) => songs(c), boast: (c) => boast(c) },
  tick: (c) => tellOnWay(c),
};
readyHooks.push((c) => boastOffer(c));

// version 44 (#109): a masterwork in the square is talked of, as a song is
talkHooks.push(masterworkTalk);
