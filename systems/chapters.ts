/**
 * Chapters after the destinies (generator v51, fun across 5,000 turns, change 3: goals that never run out).
 *
 * Once every destiny the world offers is reached, the story goes on in chapters: each a named aim drawn from what the
 * player has built on one of the destinies (more coin, more good turns people talk of, a surer hand in the trade kept,
 * more works, more matters settled at court, more nights at home), measured from where it stood when the chapter
 * opened, so it fits however far the player has come. Chapters go round the destinies in the order they were
 * fulfilled, each a little bigger than the last of its kind; one that hasn't come in CHAPTER_REST turns rests and the
 * next opens. A chapter only names and counts what the player does anyway: it offers nothing of its own, spends nothing
 * and changes nothing in the world. Nothing here touches a creature or ranks anyone (Nemesis rules).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { timelessTurn } from '../engine/game.js';
import { lastVerb, offerToward, poolHooks, type Offer } from '../engine/next.js';
import { cap, fill } from '../engine/text.js';
import { worldDay } from '../engine/calendar.js';
import { localCurrency, playerAccount, worthIn, money } from '../engine/economy.js';
import { journalAdd } from '../engine/life.js';
import { destinyState, keptTrade, DESTINIES, type DestinyId } from './destiny.js';
import { canPly } from './field.js';
import { madeWorks } from './lore.js';

export const CHAPTERS_V = 51;
/** Turns a chapter may stay open before it rests and the next opens. */
export const CHAPTER_REST = 700;

interface Chapter { d: DestinyId; k: number; at: number; base: number; need: number; skill?: string; half?: boolean }
interface ChapterState { now?: Chapter; tiers?: Partial<Record<DestinyId, number>>; done?: number; nights?: number; slept?: number }
const st = (c: GameContext): ChapterState => ((c.player as { chapters?: ChapterState }).chapters ??= {});
const phrase = (c: GameContext, id: string, f: Record<string, string>, k = 0) => { const o = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options ?? []; return o.length ? cap(fill(o[k % o.length]!, f)) : ''; };
const count = (c: GameContext, kinds: string[]) => (c.player.journal ?? []).filter((j) => kinds.includes(j.kind)).length;
const worth = (c: GameContext) => worthIn(c, playerAccount(c.player.id), localCurrency(c));

/** Where a destiny's measure stands now, and how much more a chapter of tier k asks. */
function measure(c: GameContext, d: DestinyId, skill?: string): number {
  switch (d) {
    case 'wealth': return worth(c);
    case 'renown': return count(c, ['quest']);
    case 'skill': return skill ? (c.player.skills?.[skill] ?? 0) : 0;
    case 'artistry': return count(c, ['art', 'masterwork']);
    case 'power': return count(c, ['rule', 'judge']);
    case 'lineage': return st(c).nights ?? 0;
  }
}
const NEED: Record<DestinyId, (k: number) => number> = {
  wealth: (k) => 200 + 100 * k, renown: (k) => 3 + k, skill: (k) => 5 + 2 * k, artistry: (k) => 2 + k, power: (k) => 3 + k, lineage: (k) => 2 + k,
};

/** The chapter's aim in words, and how far it has come. */
function words(c: GameContext, ch: Chapter): { title: string; aim: string; left: string } {
  const now = measure(c, ch.d, ch.skill), got = Math.max(0, now - ch.base), left = Math.max(0, ch.need - got);
  const sk = ch.skill ? c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('skills', ch.skill)?.word ?? ch.skill : '';
  const amount = ch.d === 'wealth' ? money(ch.need, localCurrency(c)) : String(ch.need);
  const f = { n: amount, skill: sk, left: ch.d === 'wealth' ? money(left, localCurrency(c)) : String(left) };
  return { title: phrase(c, 'chapter.title.' + ch.d, f, ch.k), aim: phrase(c, 'chapter.aim.' + ch.d, f), left: phrase(c, 'chapter.left', f) };
}

/** The next chapter: the next destiny round from the last, in the order they were fulfilled. */
function open(c: GameContext, t: number): Chapter | null {
  const s = st(c), r = destinyState(c).reached ?? {};
  const order = [...DESTINIES].filter((d) => r[d] !== undefined).sort((a, b) => r[a]! - r[b]!);
  if (!order.length) return null;
  const last = s.now?.d, from = last ? (order.indexOf(last) + 1) % order.length : 0;
  for (let i = 0; i < order.length; i++) {
    const d = order[(from + i) % order.length]!;
    const skill = d === 'skill' ? keptTrade(c) ?? undefined : undefined;
    if (d === 'skill' && !skill) continue;
    const k = s.tiers?.[d] ?? 0;
    return { d, k, at: t, base: measure(c, d, skill), need: NEED[d](k), ...(skill ? { skill } : {}) };
  }
  return null;
}

function tick(c: GameContext): Line[] {
  if (c.version < CHAPTERS_V || timelessTurn() || !c.player.body) return [];
  const ds = destinyState(c);
  if (DESTINIES.some((d) => ds.reached?.[d] === undefined)) return [];
  const s = st(c), t = c.player.turn ?? 0, out: Line[] = [];
  // nights slept at home count toward a household's chapter (the day the household last saw the player is today)
  const h = (c.player as { household?: { spouse?: { at: string } } }).household, day = Math.floor(worldDay(c.clock.now()));
  if (lastVerb(c) === 'sleep' && h?.spouse && c.key() === h.spouse.at && s.slept !== day) { s.slept = day; s.nights = (s.nights ?? 0) + 1; }
  // the last destiny's own fulfilment is its turn; the first chapter opens after it
  if (!s.now) {
    const last = Math.max(...Object.values(ds.reached ?? {}));
    if (t - last < 2) return [];
    const ch = open(c, t);
    if (!ch) return [];
    s.now = ch;
    const w = words(c, ch);
    out.push({ t: 'event', s: phrase(c, 'chapter.open', { title: w.title, aim: w.aim }) });
    return out;
  }
  const ch = s.now, got = measure(c, ch.d, ch.skill) - ch.base;
  if (got >= ch.need) {
    const w = words(c, ch);
    (s.tiers ??= {})[ch.d] = ch.k + 1;
    s.done = (s.done ?? 0) + 1;
    out.push({ t: 'event', s: phrase(c, 'chapter.close', { title: w.title }) }, ...journalAdd(c, 'chapter', 'A chapter closed: ' + w.title + '.'));
    const next = open(c, t);
    if (next) { s.now = next; const n = words(c, next); out.push({ t: 'event', s: phrase(c, 'chapter.open', { title: n.title, aim: n.aim }) }); }
    return out;
  }
  // halfway there, it is said once, with what is left
  if (!ch.half && got * 2 >= ch.need && got > 0) { ch.half = true; const w = words(c, ch); out.push({ t: 'event', s: phrase(c, 'chapter.half', { title: w.title, left: w.left }) }); }
  if (t - ch.at >= CHAPTER_REST) {
    const w = words(c, ch);
    const next = open(c, t);
    if (next && next.d !== ch.d) { s.now = next; const n = words(c, next); out.push({ t: 'dim', s: phrase(c, 'chapter.rest', { title: w.title }) }, { t: 'event', s: phrase(c, 'chapter.open', { title: n.title, aim: n.aim }) }); }
    else ch.at = t;
  }
  return out;
}

/** The chapter's own next step, where it can be taken here and now, offered among the other ways on (reads only): a night at home for a household, a work
 * for a square that has none of the player's, practice in the trade out in the country. Other chapters are served by
 * the offers their destinies already have (work, jobs, court). */
const SLEEPY = 40;
function chapterStep(c: GameContext): Offer | null {
  const ch = c.version >= CHAPTERS_V ? st(c).now : undefined;
  if (!ch || c.lightHere() === 'dark') return null;
  const [x, y, z] = c.pos(), w = words(c, ch);
  if (ch.d === 'lineage') {
    const sp = (c.player as { household?: { spouse?: { at: string; name: string } } }).household?.spouse;
    if (!sp || !(c.phase() === 'dusk' || c.phase() === 'night') || st(c).slept === Math.floor(worldDay(c.clock.now()))) return null;
    if (c.key() === sp.at) return (c.player.body?.fatigue ?? 0) >= SLEEPY ? { cmd: 'sleep', keep: true, say: w.title + ': ' + phrase(c, 'chapter.step.sleep', { who: sp.name.split(/[ ,]/)[0]! }) + ' You could try: sleep.' } : null;
    if (z !== 0) return null;
    const [hx, hy] = sp.at.split(',').map(Number) as [number, number];
    const o = offerToward(c, { id: 'home', name: 'home', x: hx, y: hy, type: 'home' }, w.title + ': ' + phrase(c, 'chapter.step.home', { who: sp.name.split(/[ ,]/)[0]! }));
    return o ? { ...o, keep: true } : null;
  }
  if (ch.d === 'artistry') {
    const sq = z === 0 ? c.world.places.settlementAt(x, y)?.s : undefined;
    if (!sq || sq.x !== x || sq.y !== y || madeWorks(c, c.key()).some((m) => m.by === c.player.id)) return null;
    return { cmd: 'compose', say: w.title + ': ' + phrase(c, 'chapter.step.compose', {}) + ' You could try: compose.' };
  }
  if (ch.d === 'skill' && canPly(c)) return { cmd: 'ply', say: w.title + ': ' + phrase(c, 'chapter.step.ply', {}) + ' You could try: ply.' };
  return null;
}
// (one of the other ways on, beside the turn's own offer: a chapter is the player's to follow or not)
poolHooks.push((c) => [chapterStep(c)]);

export const chaptersSystem: System = {
  id: 'chapters',
  description: 'Chapters after the destinies (version 51): once every destiny is reached, named aims drawn from what the player has built.',
  tick,
};
