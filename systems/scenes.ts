/**
 * Scenes (generator v51, phase 2 of the tap curator, docs/tap-curator.md).
 *
 * The first checks of the tap curator found its acts told in single sentences and lineage's household a count of nights:
 * nothing to play. A scene is something to play: a setup from parts the world already has (a person of the home country,
 * a place, a want), two or three ways to answer it, each a `choose <word>` tap, and an outcome that changes someone or
 * something (how a person feels, a night counted, a want carried forward, someone pointed to, a deed told). The game
 * shows a scene when the player stands where it is; it never acts by itself.
 *
 * Lineage first, as the reviewers asked:
 * - a homecoming: coming back to the spouse's house after a while away, or of an evening;
 * - the spouse's want: three steps in the home country (someone to win round in another town, the square at home, and the
 *   telling at home), each a scene of its own, and at its end the household's standing and a child sooner.
 * Then a rival's scene for every destiny, in the rival's town: the act's setback played, not told.
 *
 * Nemesis rules hold: the rival is a townsperson, never a foe; nothing here reads or changes a creature, and nobody rises or
 * falls by a fight. Feelings change only through the opinion number (`like`), as anywhere.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor } from '../engine/world.js';
import { timelessTurn, walkHooks } from '../engine/game.js';
import { nextHooks } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { recordDeed } from '../engine/rumours.js';
import { cap, fill } from '../engine/text.js';
import { personNow } from '../engine/generations.js';
import { circuitDrawn as circuitOf, type Circuit } from './circuit.js';
import { soonerHooks, type Household } from './household.js';
import { needOf, offeredNeed, takenHooks, takenWords, tiesOf } from './quests.js';
import { aimOf } from './destiny.js';

export const SCENES_V = 51;
/** Turns away from home before coming back is a homecoming (an evening home is one any day). */
export const AWAY_TURNS = 30;
/** Days a want chain brings the child sooner by, when it is done. */
export const WANT_SOONER = 2;

type Kind = 'home' | 'want' | 'rival' | 'rivaljob' | 'quarrel';
interface Pending { kind: Kind; at: string; who: string; day: number; opts: string[]; step?: number; other?: string; town?: string }
interface Want { kind: string; step: number; towns: string[]; ally: string; done?: number }
interface SceneState { taken?: Record<string, number>; town?: Record<string, number>; pending?: Pending; played?: Record<string, number>; want?: Want; lastHome?: number; count?: number; rivalDay?: number }

const on = (c: GameContext) => c.version >= SCENES_V && !timelessTurn();
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const st = (c: GameContext): SceneState => ((c.player as { scenes?: SceneState }).scenes ??= {});
const hh = (c: GameContext) => (c.player as { household?: Household & { nights?: number[] } }).household;
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}) => cap(fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? id, f));
const pickOf = (c: GameContext, key: string, id: string, n: number) => Math.floor(draw(c.world.S, 'scene', c.player.id, key + ':' + id) * n);
const firstName = (s: string) => s.split(/[ ,]/)[0]!;
const actorAt = (c: GameContext, id: string): Actor | null => {
  const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
  const a = c.world.room(at[0], at[1], 0).actor;
  return a && a.id === id ? (c.version >= 6 ? personNow(c, a) : a) : null;
};
const roomOf = (id: string) => id.slice('actor@'.length);

const WANTS = ['plots', 'feud', 'mill'];
/** Turns before a town of the home country has a scene again; the share of days the rival takes on someone's need. */
export const TOWN_GAP = 40, RIVAL_DAYS = 0.5;
/** The rival starts taking on the cast's needs once the player has been about the home country this long. */
export const RIVAL_FROM = 60;

/** The rival's doing on a day (phase 2, the cast acting): one of the cast's needs, in a town of the home country, taken on
 * by the rival about one day in two. Pure, from the seed, the day and the world's needs, so every reader agrees. */
const planned = new WeakMap<object, Map<string, { target: string } | null>>();
export function rivalPlan(c: GameContext, d: number): { target: string } | null {
  // (worked out once a turn and day: it is asked for every person a job is looked for)
  const m = planned.get(c.player) ?? new Map<string, { target: string } | null>(), k = (c.player.turn ?? 0) + ':' + d;
  if (!planned.has(c.player)) planned.set(c.player, m);
  if (m.has(k)) return m.get(k)!;
  if (m.size > 8) m.clear();
  const r = plan(c, d);
  m.set(k, r);
  return r;
}
function plan(c: GameContext, d: number): { target: string } | null {
  const C = circuitOf(c);
  if (!on(c) || !C?.rival || draw(c.world.S, 'rival', c.player.id, 'day:' + d) >= RIVAL_DAYS) return null;
  const now = c.clock.now(), sp = hh(c)?.spouse?.actor;
  const cands = C.cast.filter((id) => {
    if (id === C.rival || id === sp) return false;
    const a = actorAt(c, id), n = a && needOf(c, a, now);
    return !!n && !n.met && !n.failed && now < n.ends && !(c.player.quests ?? []).some((q) => q.actor === id && q.state === 'open');
  });
  return cands.length ? { target: cands[Math.floor(draw(c.world.S, 'rival', c.player.id, 'who:' + d) * cands.length)]! } : null;
}
// (the rival's doing counts only where the player wasn't: a job is taken while they are away, and found on coming back)
const rivalTook = (c: GameContext, id: string) => on(c) && (st(c).taken?.[id] ?? -1e9) >= today(c) - 1;
const townOfId = (c: GameContext, id: string) => { const [x, y] = roomOf(id).split(',').map(Number) as [number, number]; return c.world.places.settlementAt(x, y)?.s.id; };
/** Each turn: the rival's doings of today and yesterday, in towns the player isn't in, are what they find taken. */
function tick(c: GameContext): Line[] {
  if (!on(c) || !circuitOf(c) || (c.player.turn ?? 0) < RIVAL_FROM) return [];
  const s = st(c), d = today(c), [x, y] = c.pos(), here = c.world.places.settlementAt(x, y)?.s.id;
  for (const k of [d - 1, d]) {
    const p = rivalPlan(c, k);
    if (p && s.taken?.[p.target] === undefined && townOfId(c, p.target) !== here) (s.taken ??= {})[p.target] = k;
  }
  for (const [id, k] of Object.entries(s.taken ?? {})) if (k < d - 2) delete s.taken![id];
  return [];
}
takenHooks.push((c, a) => rivalTook(c, a.id));
takenWords.push((c, a) => {
  if (!rivalTook(c, a.id)) return undefined;
  const C = circuitOf(c), r = C?.rival ? actorAt(c, C.rival) : null;
  return phrase(c, 'scene.taken', { who: firstName(a.name), rival: r ? firstName(r.name) : 'someone' });
});
const squareOf = (c: GameContext, x: number, y: number) => { const s = c.world.places.settlementAt(x, y)?.s; return s ? { id: s.id, key: s.x + ',' + s.y + ',0' } : null; };
/** A scene in the square of a town of the home country, from what happened there while the player was away. */
function townScene(c: GameContext, C: Circuit): Pending | null {
  const [x, y] = c.pos(), sq = squareOf(c, x, y);
  if (!sq || sq.key !== c.key() || !C.towns.some((t) => t.id === sq.id)) return null;
  const s = st(c), t = c.player.turn ?? 0, d = today(c);
  if (t - (s.town?.[sq.id] ?? -1e9) < TOWN_GAP) return null;
  const inTown = (id: string) => squareOf(c, ...(roomOf(id).split(',').map(Number) as [number, number]))?.id === sq.id;
  // the rival took on the need of someone of this town
  const took = Object.keys(s.taken ?? {}).find((id) => rivalTook(c, id) && inTown(id));
  if (took && actorAt(c, took)) return { kind: 'rivaljob', at: c.key(), who: took, day: d, opts: ['help', 'confront', 'leave'], town: sq.id };
  // two of the cast here at odds (their ties, drawn for the region): take a side or make peace
  for (const id of C.cast.filter(inTown)) {
    const a = actorAt(c, id);
    if (!a || id === C.rival) continue;
    const tie = tiesOf(c, a).find((x) => x.first && inTown(x.other) && x.other !== C.rival && actorAt(c, x.other));
    if (!tie) continue;
    const b = actorAt(c, tie.other)!;
    const na = firstName(a.name).toLowerCase(), nb = firstName(b.name).toLowerCase();
    if (na === nb) continue;
    return { kind: 'quarrel', at: c.key(), who: id, other: tie.other, day: d, opts: [na, nb, 'peace'], town: sq.id, step: ['rival', 'debt', 'envy'].indexOf(tie.kind) };
  }
  return null;
}

/** The want of the spouse, drawn once for the marriage: a kind and an ally in another town of the home country. */
function wantOf(c: GameContext, C: Circuit, spouse: string): Want | undefined {
  const s = st(c);
  if (s.want) return s.want;
  const home = roomOf(spouse);
  const allies = C.cast.filter((id) => id !== spouse && id !== C.rival && actorAt(c, id) && Math.max(...roomOf(id).split(',').slice(0, 2).map((v, i) => Math.abs(Number(v) - Number(home.split(',')[i])))) >= 3);
  if (!allies.length) return undefined;
  const ally = allies[pickOf(c, 'ally', spouse, allies.length)]!;
  return (s.want = { kind: WANTS[pickOf(c, 'want', spouse, WANTS.length)]!, step: 0, towns: [], ally });
}

/** Where the want's next step is played: the ally's door, the square of the spouse's town, then home. */
function wantPlace(c: GameContext, w: Want, spouse: { actor: string; at: string }): { at: string; who: string } | null {
  if (w.done !== undefined) return null;
  if (w.step === 0) return { at: roomOf(w.ally), who: w.ally };
  if (w.step === 1) {
    const [x, y] = spouse.at.split(',').map(Number) as [number, number];
    const sq = c.world.places.settlementAt(x, y)?.s;
    return sq ? { at: sq.x + ',' + sq.y + ',0', who: spouse.actor } : { at: spouse.at, who: spouse.actor };
  }
  return { at: spouse.at, who: spouse.actor };
}

/** The scene waiting where the player stands, if any (worked out each turn; nothing written). */
function sceneHere(c: GameContext): Pending | null {
  if (!on(c) || c.pos()[2] !== 0 || c.lightHere() === 'dark') return null;
  const s = st(c), key = c.key(), d = today(c), t = c.player.turn ?? 0;
  const h = hh(c), sp = h?.spouse, C = circuitOf(c);
  if (sp && C && aimOf(c) === 'lineage') {
    const w = wantOf(c, C, sp.actor);
    const wp = w && wantPlace(c, w, sp);
    if (w && wp && wp.at === key && (s.played?.['want' + w.step] ?? -1) !== d) {
      return { kind: 'want', at: key, who: wp.who, day: d, step: w.step, opts: w.step === 0 ? ['ask', 'trade'] : w.step === 1 ? ['plainly', 'stories', 'gift'] : ['tell', 'quiet'] };
    }
    if (key === sp.at && c.actorHere()?.id === sp.actor && (s.played?.home ?? -1) !== d) {
      const away = t - (s.lastHome ?? -1e9) >= AWAY_TURNS, evening = c.phase() === 'dusk' || c.phase() === 'night';
      if (away || evening) return { kind: 'home', at: key, who: sp.actor, day: d, opts: ['sit', 'listen', 'neighbours'] };
    }
  }
  if (C) { const tsn = townScene(c, C); if (tsn) return tsn; }
  // the rival, met in their own town on a day they are in: the act's setback, played (one a few days at most)
  if (C?.rival && c.actorHere()?.id === C.rival && d - (s.rivalDay ?? -1e9) >= 3) return { kind: 'rival', at: key, who: C.rival, day: d, opts: ['answer', 'shrug', 'outdo'] };
  return null;
}

function present(c: GameContext): Line[] {
  const p = sceneHere(c);
  const s = st(c);
  if (!p) { delete s.pending; return []; }
  s.pending = p;
  const a = actorAt(c, p.who), who = a ? firstName(a.name) : 'them';
  const C = circuitOf(c), sp = hh(c)?.spouse;
  const f = { who, spouse: sp ? firstName(sp.name) : who, rival: C?.rival ? firstName(actorAt(c, C.rival)?.name ?? 'your rival') : 'your rival' };
  let setup: string, ask: string;
  if (p.kind === 'home') { setup = phrase(c, 'scene.home.' + pickOf(c, 'home', String(p.day), 3), f); ask = phrase(c, 'scene.home.ask', f); }
  else if (p.kind === 'want') { const w = st(c).want!; const ally = actorAt(c, w.ally); setup = phrase(c, 'scene.want.' + w.kind + '.' + p.step, { ...f, ally: ally ? firstName(ally.name) : 'someone' }); ask = phrase(c, 'scene.want.ask.' + p.step, f); }
  else if (p.kind === 'rivaljob') { setup = phrase(c, 'scene.rivaljob', f); ask = phrase(c, 'scene.rivaljob.ask', f); }
  else if (p.kind === 'quarrel') { const b = actorAt(c, p.other!); const g = { ...f, other: b ? firstName(b.name) : 'their neighbour' }; setup = phrase(c, 'scene.quarrel.' + (['rival', 'debt', 'envy'][p.step ?? 0] ?? 'rival'), g); ask = phrase(c, 'scene.quarrel.ask', g); }
  else { setup = phrase(c, 'scene.rival.' + (aimOf(c) ?? 'any'), f); ask = phrase(c, 'scene.rival.ask', f); }
  return [{ t: 'text', s: setup }, { t: 'suggest', s: ask, opts: p.opts.map((o) => 'choose ' + o) }];
}

const told = (c: GameContext, id: string, f: Record<string, string> = {}): Line => ({ t: 'text', s: phrase(c, id, f) });

/** Plays the answer chosen. */
function choose(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return [{ t: 'text', s: 'There is nothing to choose here.' }];
  const s = st(c), p = sceneHere(c);
  const word = i.text.toLowerCase().replace(/^to\s+/, '').trim().split(/\s+/)[0] ?? '';
  if (!p) return [{ t: 'text', s: 'There is nothing to choose here.' }];
  if (!p.opts.includes(word)) return [{ t: 'suggest', s: phrase(c, 'scene.which', { list: p.opts.join(', ') }), opts: p.opts.map((o) => 'choose ' + o) }];
  const a = actorAt(c, p.who), who = a ? firstName(a.name) : 'them';
  const C = circuitOf(c), sp = hh(c)?.spouse, h = hh(c);
  const f = { who, spouse: sp ? firstName(sp.name) : who };
  (s.played ??= {});
  s.count = (s.count ?? 0) + 1;
  const out: Line[] = [];
  if (p.kind === 'home') {
    s.played.home = p.day; s.lastHome = c.player.turn ?? 0;
    if (word === 'sit') {
      like(c, p.who, 4);
      // (of an evening, the night is counted as one spent at home, as sleeping there would)
      if (h && (c.phase() === 'dusk' || c.phase() === 'night')) { const n = (h.nights ??= []); if (!n.includes(p.day) && n.length < 3) n.push(p.day); }
      out.push(told(c, 'scene.home.sit', f));
    } else if (word === 'listen') {
      like(c, p.who, 2);
      const w = C && sp ? wantOf(c, C, sp.actor) : undefined;
      const ally = w && actorAt(c, w.ally);
      out.push(told(c, w && ally && w.done === undefined ? 'scene.home.listen.' + w.kind : 'scene.home.listen', { ...f, ally: ally ? firstName(ally.name) : '' }));
    } else {
      // a neighbour with work, pointed to (the way is shown as any person's is)
      const n = C?.cast.map((id) => actorAt(c, id)).find((x) => x && x.id !== p.who && offeredNeed(c, x));
      if (n) { c.player.aim = { name: n.name, at: roomOf(n.id) } as typeof c.player.aim; out.push(told(c, 'scene.home.neighbour', { ...f, them: firstName(n.name) })); }
      else out.push(told(c, 'scene.home.quiet', f));
      like(c, p.who, 1);
    }
  } else if (p.kind === 'want') {
    const w = s.want!;
    s.played['want' + w.step] = p.day;
    const ally = actorAt(c, w.ally), g = { ...f, ally: ally ? firstName(ally.name) : who };
    const pass = (by: number) => { w.step++; out.push(told(c, 'scene.want.' + word, g)); like(c, p.who, by); };
    if (w.step === 0) {
      // the ally's word: asked for (a draw, kinder the better they think of you) or traded for a promise of help
      if (word === 'ask' && draw(c.world.S, 'scene', c.player.id, 'askally:' + p.day) < 0.65) pass(3);
      else if (word === 'trade') { pass(1); const n = ally && offeredNeed(c, ally); if (n) out.push(told(c, 'scene.want.owe', g)); }
      else out.push(told(c, 'scene.want.no', g));
    } else if (w.step === 1) {
      if (word === 'gift' && pay(c, playerAccount(c.player.id), 'sink:gift', 5, localCurrency(c), 'square gift ' + p.day)) pass(2);
      else if (word === 'gift') out.push(told(c, 'scene.want.poor', g));
      else if (word === 'plainly' || draw(c.world.S, 'scene', c.player.id, 'square:' + p.day) < 0.6) pass(2);
      else out.push(told(c, 'scene.want.lost', g));
    } else {
      w.done = p.day;
      like(c, p.who, word === 'tell' ? 8 : 5);
      out.push(told(c, 'scene.want.' + word, g), told(c, 'scene.want.done', g));
      recordDeed(c, 'kin', sp ? sp.name : who);
    }
  } else if (p.kind === 'rivaljob' || p.kind === 'quarrel') {
    (s.town ??= {})[p.town!] = c.player.turn ?? 0;
    const C2 = circuitOf(c), r = C2?.rival ? actorAt(c, C2.rival) : null, b = p.other ? actorAt(c, p.other) : null;
    const g = { ...f, rival: r ? firstName(r.name) : 'your rival', other: b ? firstName(b.name) : '' };
    if (p.kind === 'rivaljob') {
      if (word === 'help') { like(c, p.who, 4); out.push(told(c, 'scene.rivaljob.help', g)); }
      else if (word === 'confront') { like(c, p.who, 2); if (C2?.rival) like(c, C2.rival, -3); out.push(told(c, 'scene.rivaljob.confront', g)); }
      else out.push(told(c, 'scene.rivaljob.leave', g));
    } else {
      const na = firstName(a?.name ?? '').toLowerCase();
      if (word === 'peace') {
        const ok = draw(c.world.S, 'scene', c.player.id, 'peace:' + p.day + ':' + p.who) < 0.55;
        like(c, p.who, ok ? 3 : -1); if (p.other) like(c, p.other, ok ? 3 : -1);
        out.push(told(c, ok ? 'scene.quarrel.mended' : 'scene.quarrel.worse', g));
      } else {
        const side = word === na ? p.who : p.other!, against = side === p.who ? p.other! : p.who;
        like(c, side, 4); like(c, against, -2);
        const sa = actorAt(c, side), sb = actorAt(c, against);
        out.push(told(c, 'scene.quarrel.side', { who: sa ? firstName(sa.name) : '', other: sb ? firstName(sb.name) : '' }));
      }
    }
  } else {
    s.rivalDay = p.day;
    const r = actorAt(c, p.who);
    if (word === 'answer') {
      // words in the square: the townsfolk who hear it think better of you, the rival worse
      like(c, p.who, -3);
      const C2 = circuitOf(c), here = c.key();
      for (const id of C2?.cast ?? []) { const x = actorAt(c, id); if (x && id !== p.who && roomOf(id).split(',').slice(0, 2).join(',') !== here && Math.abs(Number(roomOf(id).split(',')[0]) - c.pos()[0]) <= 3) like(c, id, 2); }
      out.push(told(c, 'scene.rival.answered', { who: r ? firstName(r.name) : who }));
    } else if (word === 'outdo') out.push(told(c, 'scene.rival.outdo.' + (aimOf(c) ?? 'any'), { who: r ? firstName(r.name) : who }));
    else out.push(told(c, 'scene.rival.shrugged', { who: r ? firstName(r.name) : who }));
  }
  delete s.pending;
  return out;
}

// the want's next place is a place to travel to, and shown as an aim while lineage is the road
walkHooks.push((c) => {
  if (!on(c) || aimOf(c) !== 'lineage') return [];
  const sp = hh(c)?.spouse, C = circuitOf(c), w = st(c).want;
  if (!sp || !C || !w) return [];
  const wp = wantPlace(c, w, sp);
  if (!wp || wp.at === c.key()) return [];
  const a = actorAt(c, wp.who);
  return a ? [{ name: w.step === 1 ? 'the square of home' : firstName(a.name) + "'s door", at: wp.at }] : [];
});
nextHooks.unshift((c) => {
  if (!on(c) || aimOf(c) !== 'lineage' || c.pos()[2] !== 0) return null;
  const sp = hh(c)?.spouse, w = st(c).want;
  if (!sp || !w || w.done !== undefined) return null;
  const wp = wantPlace(c, w, sp);
  if (!wp || wp.at === c.key()) return null;
  const a = actorAt(c, wp.who);
  const name = w.step === 1 ? 'the square of home' : a ? firstName(a.name) + "'s door" : '';
  if (!name) return null;
  const cmd = 'travel to ' + name.toLowerCase();
  return c.parser.parse(cmd).some((x) => !('error' in x) && x.verb === 'travel') ? { cmd, keep: true, about: 'person:' + wp.who, to: name, say: phrase(c, 'scene.want.way.' + w.step, { spouse: firstName(sp.name), who: a ? firstName(a.name) : '' }) + ' You could try: ' + cmd + '.' } : null;
});
/** Phase 2: the one being courted (the most days wooed), until married: their door is a place to travel to, offered once a
 * day, so a courtship isn't lost in the town's square (round 31's second check wooed three times in 360 turns). */
function courted(c: GameContext): { id: string; at: string; name: string } | null {
  const h = hh(c);
  if (!on(c) || aimOf(c) !== 'lineage' || !h || h.spouse || !h.wooed) return null;
  const best = Object.entries(h.wooed).filter(([, w]) => w.at).sort((a, b) => b[1].days - a[1].days)[0];
  if (!best || best[1].last === today(c)) return null;
  const a = actorAt(c, best[0]);
  return a ? { id: best[0], at: roomOf(best[0]), name: firstName(a.name) } : null;
}
walkHooks.push((c) => { const w = courted(c); return w && w.at !== c.key() ? [{ name: w.name + "'s door", at: w.at }] : []; });
nextHooks.unshift((c) => {
  const w = courted(c);
  if (!w || w.at === c.key() || c.pos()[2] !== 0 || c.phase() === 'night') return null;
  const cmd = 'travel to ' + w.name.toLowerCase() + "'s door";
  return c.parser.parse(cmd).some((x) => !('error' in x) && x.verb === 'travel') ? { cmd, keep: true, about: 'person:' + w.id, to: w.name, say: phrase(c, 'scene.court.way', { who: w.name }) + ' You could try: ' + cmd + '.' } : null;
});
// a want done brings the child sooner
soonerHooks.push((c) => (on(c) && st(c).want?.done !== undefined ? WANT_SOONER : 0));

/** How many scenes this player has played (for measuring a run). */
export const scenesPlayed = (c: GameContext) => st(c).count ?? 0;

export const scenesSystem: System = {
  id: 'scenes',
  description: 'Scenes (version 51): homecomings, the spouse\'s want and the rival met, each with ways to answer and outcomes.',
  actions: { choose: (c, i) => choose(c, i) },
  present: (c) => present(c),
  tick: (c) => tick(c),
};
