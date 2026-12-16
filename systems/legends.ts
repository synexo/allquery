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
  if (hops > RUMOUR_RANGE + Math.min(SONG_REACH, years)) return null;
  if (now < d.t + (SONG_DAYS + hops * SONG_HOP_DAYS) * DAY()) return null;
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
  if (!all.length) return say('Nobody here sings of the deeds of anyone you know. Not yet.');
  const out: Line[] = [{ t: 'title', s: 'What they sing here' }];
  for (const s of all.slice(0, SONGS_TOLD)) out.push({ t: 'text', s: s.text });
  if (all.length > SONGS_TOLD) out.push({ t: 'dim', s: 'And ' + (all.length - SONGS_TOLD) + ' more, if you stay for the late songs.' });
  return out;
}

export const legendsSystem: System = {
  id: 'legends',
  description: 'Player legends: deeds become songs that travel and drift over the years (stage 6).',
  actions: { songs: (c) => songs(c) },
};

// version 44 (#109): a masterwork in the square is talked of, as a song is
talkHooks.push(masterworkTalk);
