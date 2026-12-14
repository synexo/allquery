/**
 * Player-written text (place names, carvings) ends up on maps, in legends and
 * in other players' scrolls, so it is checked before it becomes a delta.
 *
 * This is the first line only. Moderators can also hide or replace any text
 * after the fact with a `moderate` delta, players can REPORT what they see, and
 * history stores author ids, never names (see deltas.ts). Since stage 7 talk and
 * letters pass here too, and players can ignore each other (systems/talk.ts).
 *
 * Word lists live in packs (kind `moderation`), so they grow without code.
 */
import type { Registry } from './packs.js';

export interface ModerationDef { id: string; words: string[]; [k: string]: unknown }

export const LIMITS = { name: 40, carve: 60, report: 200, rumour: 100, say: 200, letter: 500 } as const;

export type TextCheck = { ok: true; text: string } | { ok: false; reason: string };

function normalise(s: string, keepSpaces = false): string {
  const t = s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't');
  return keepSpaces ? t.replace(/[^a-z]+/g, ' ').trim() : t.replace(/[^a-z]/g, '');
}

/** Endings that still count as the listed word (a match is a whole word, so "spicy" or "Scunthorpe" pass). */
const SUFFIXES = ['s', 'es', 'ed', 'er', 'ers', 'ing', 'in', 'z'];

export function checkPlayerText(raw: string, kind: keyof typeof LIMITS, reg: Registry): TextCheck {
  let spaced = false;
  // eslint-disable-next-line no-control-regex
  const text = raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > LIMITS[kind]) return { ok: false, reason: 'too long' };
  if (/https?:|www\.|\.(com|net|org|io|gg)\b/i.test(text)) return { ok: false, reason: 'links are not allowed' };
  // spaced-out spellings ("b a d") are joined back into one word before matching
  const words: string[] = [];
  for (const t of normalise(text, true).split(' ')) {
    if (t.length === 1 && words.length && /^[a-z]$/.test(words[words.length - 1]!.slice(-1)) && spaced) words[words.length - 1] += t;
    else words.push(t);
    spaced = t.length === 1;
  }
  for (const list of reg.all<ModerationDef>('moderation')) {
    for (const raw of list.words) {
      const w = normalise(raw);
      if (!w) continue;
      if (words.some((t) => t === w || SUFFIXES.some((x) => t === w + x))) return { ok: false, reason: 'not allowed' };
    }
  }
  return { ok: true, text };
}
