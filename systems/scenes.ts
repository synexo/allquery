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
 * Phase 3 (decks, systems/decks.ts): every destiny's acts are played as scenes too (each act's set piece when it opens, its
 * setback, the last act's costly choice), scenes come round with different people of the home country (a petition, a deal,
 * a dare, a critic, a cradle), the rival acts where the destiny fits (at the door of the one courted, under the market's
 * prices, beside a work in the square), and a traveller met on the road brings a problem of their own. A deck is played
 * once with each person; what came of it is shown the next time the player is back (the aftermath), so no scene comes
 * round with the same result.
 *
 * Nemesis rules hold: the rival is a townsperson, never a foe; nothing here reads or changes a creature, and nobody rises or
 * falls by a fight. Feelings change only through the opinion number (`like`), as anywhere.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor } from '../engine/world.js';
import { timelessTurn, walkHooks } from '../engine/game.js';
import { nextHooks, stayHooks } from '../engine/next.js';
import { seasonOf, worldDay } from '../engine/calendar.js';
import { realMsFor } from '../engine/clock.js';
const DAY_MIN = 24 * 60;
import { draw } from '../engine/streams.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { like, opinion } from '../engine/opinion.js';
import { recordDeed } from '../engine/rumours.js';
import { cap, fill, fillTold } from '../engine/text.js';
const orList = (w: string[]) => (w.length <= 1 ? w[0] ?? '' : w.slice(0, -1).join(', ') + ', or ' + w[w.length - 1]);
import { personNow } from '../engine/generations.js';
import { circuitDrawn as circuitOf, type Circuit } from './circuit.js';
import { grownHooks, soonerHooks, WOO_DAYS, type Household } from './household.js';
import { handInAble, handInAway, needOf, offeredNeed, takenHooks, takenWords, tiesOf, tieHooks, tieDone, tieVariant } from './quests.js';
import { aimOf, costlyOffer, type DestinyId } from './destiny.js';
import { practise, skillLevel } from '../engine/body.js';
import { held, led, nextHooks as nextOffers, readyHooks as readyOffers, parsesNow, towardHooks, type Offer, PARITY_V, lastVerb, waited } from '../engine/next.js';
import { awayNow, guestHere } from '../engine/game.js';
import { ROOM_MINUTES } from './quests.js';
import { actNow, ACTS, homeTonight, pieceHooks, pieceWords, standingFor } from './acts.js';
import { DECKS, deckOf, WANT_PAY, type Deck, type DOpt, type Eff } from './decks.js';
import { encounterHooks, resumeTravel } from './transport.js';
import { combatSystem } from './combat.js';
import { wordings, wordingOf, WORDS_V } from './cast.js';
import { arcChance, arcMod, arcResult, arcThing, arcVariant, noteCrisis, ARC_MORE_V, ARC_V, castTown, helpCast, waitingHooks, wantKind, wantRound, wantStage, STAGES } from './cast.js';
import { waitHooks } from './circuit.js';
import { sellFactorHooks } from './town.js';
import { isDrink } from './survival.js';
import { lets, noteBeat, storyOn, type Cls } from '../engine/story.js';

export const SCENES_V = 51;
/** Turns away from home before coming back is a homecoming (an evening home is one any day). */
export const AWAY_TURNS = 30;
/** Days a want chain brings the child sooner by, when it is done. */
export const WANT_SOONER = 2;
/** Phase 3: turns between two scenes from the decks, and before a town has another; turns before an aftermath is shown;
 * turns a scene waits half played; days between two of the rival's doings; turns a dear way waits once put off. */
export const BEAT_GAP = 3, TOWN_BEAT = 6, AFTER_TURNS = 8, ACTIVE_TURNS = 20, RIVAL_GAP = 2, COSTLY_GAP = 80;
/** Phase 3b: people come to the player who waits in a town of the home country, a visit every VISIT_GAP turns at most and
 * VISITS a stay; the place of a job has a scene of its own (SITE_TYPES: jobs whose place is not already a situation). */
export const VISIT_V = 51, VISIT_GAP = 1, VISITS = 8, VISIT_AGAIN = 40, SITE_V = 51;
/** Check 51d: one or two visitors a stay, from the town itself; a scene once a town. */
export const ONCE_TOWN_V = 51, VISITS_51D = 3, VISIT_AGAIN_51D = 20;
/** Joseph (Dec 25): visitors really travel. A visitor sets out from where they live when the player waits, takes ROOM_MINUTES a
 * room to come (nobody further than VISIT_FAR_MIN is asked), stays STAY_MIN at most, and walks home again; while away they
 * are not at home (`away`), and while with the player they are in the player's room (`guest`): engine/game.ts `actorIn`. */
/** Check 51f: someone on a long way to the player is waited for, with how far off they are. */
export const FAR_WAIT_V = 51;
export const TRAVEL_VISIT_V = 51, VISIT_FAR_MIN = 90, STAY_MIN = 60, COMING_WAIT_MIN = 30, WAIT_MIN = 10;
/** A wait is about WAIT_MIN minutes of waiting: someone on the way has come once the clock or the waits since they set out
 * cover the walk (a world whose clock stands still between commands still sees them come). */
export const PASSED_V = 51;
/** Fun across 5,000 turns, change 1 (variety that stays fresh): visitors arrive after a destiny's road is shown (#450);
 * a visitor's errand of a kind the last VARIETY_RUN visits brought gives way to another kind when there is one. */
export const ARRIVE_V = 51, VARIETY_V = 51, VARIETY_RUN = 3;
/** The storyteller (Part 3): fatigue an answer costs for each turn it takes. */
export const HELP_TIRE = 4;
const arrived = (c: GameContext, k: { at: number; m: number; waits?: number }) => c.clock.now() >= k.at || (k.waits ?? 0) * WAIT_MIN >= k.m;
const SITE_TYPES: Record<string, string> = { 'lost-animal': 'lost', 'lost-person': 'lost', escort: 'escort', recover: 'recover', retrieve: 'retrieve', repair: 'repair', cure: 'cure', cull: 'cull', smuggle: 'smuggle', deliver: 'deliver', fetch: 'any' };
/** Days sooner for lineage's child from scenes, at most. */
export const SCENE_SOONER = 3;

type Kind = 'home' | 'want' | 'rival' | 'rivaljob' | 'quarrel' | 'deck' | 'trav';
interface Pending { kind: Kind; at: string; who: string; day: number; opts: string[]; step?: number; other?: string; town?: string; inst?: string;
  /** The storyteller: what the beat is for the run's shape, and its kind (engine/story.ts). */
  cls?: Cls; bkind?: string; aim?: boolean;
  /** Check 51f: the turn it was last shown. */
  shown?: number }
interface Want { kind: string; step: number; towns: string[]; ally: string; done?: number }
/** A deck's scene, once begun: where, with whom, at which beat, and what came of it. */
interface Inst { deck: string; who: string; town: string; at: string; beat: string; v: number; turn: number; day: number; act?: string; other?: string;
  done?: { w: string; ok: boolean; turn: number; promise?: string; base?: number }; shown?: boolean; later?: number;
  /** Phase 3b: the one the scene is with came to the player (a visit); the job whose place this is (a site). */
  visit?: boolean; job?: string;
  /** Version 51: the visitor's walk in minutes, and whether they have set off home. */
  trip?: number; gone?: boolean }
interface Coming { waits?: number; id: string; deck: string; who: string; town: string; act?: string; job?: string; at: number; until: number; m: number; meet: string; room: string; from: string; court?: boolean; collect?: boolean }
interface Trav { at: string; turn: number; id: string; name: string; it: string; problem: string; onward: string; done?: boolean; dir?: string }
interface Word { from: string; to: string; town: string; turn: number }
interface SceneState {
  taken?: Record<string, number>; town?: Record<string, number>; pending?: Pending; played?: Record<string, number>; want?: Want; lastHome?: number; count?: number; rivalDay?: number;
  stay?: { town: string; turn: number; n: number }; visitAt?: number; /** Version 51: the kinds of errand the last visits brought, newest last. */ vkinds?: string[]; visited?: Record<string, number>; visitedT?: Record<string, number>; townUsed?: Record<string, string[]>;
  inst?: Record<string, Inst>; queue?: string[]; used?: Record<string, string[]>; last?: number; beatTown?: Record<string, number>; log?: [string, string, number][];
  trav?: Trav; met?: string[]; word?: Word[]; undercut?: { town: string; day: number; clear?: boolean }; actKey?: string; setbackKey?: string; costlyAt?: number;
  quarrels?: Record<string, string>; times?: Record<string, number>; sooner?: number; rivalAct?: Record<string, number>;
  coming?: Coming;
  /** Round 33: wants the rival took up in each town because the player held back. */
  rivalWon?: Record<string, number>;
}

const on = (c: GameContext) => c.version >= SCENES_V && !timelessTurn();
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const st = (c: GameContext): SceneState => ((c.player as { scenes?: SceneState }).scenes ??= {});
const hh = (c: GameContext) => (c.player as { household?: Household & { nights?: number[] } }).household;
const options = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options;
const has = (c: GameContext, id: string) => !!options(c, id);
/** A phrase, the n-th of its options (a scene that comes round is told a new way each time). */
/** The content round, step 9: a line said again and again, told a fresh way each time (its `.more` wordings too). */
const said = (c: GameContext, id: string, f: Record<string, string> = {}) => { const w = c.version >= WORDS_V && options(c, id + '.more') ? wordings(c, id) : undefined; return w ? cap((c.version >= TOLD_V ? fillTold : fill)(w[wordingOf(c, id, w.length)]!, f)) : phrase(c, id, f); };
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}, n = 0) => { const o0 = options(c, id), more = n > 0 ? options(c, id + '.more') : undefined; const o = o0 && more ? [...o0, ...more] : o0; return cap((c.version >= TOLD_V ? fillTold : fill)(o ? o[n % o.length]! : id, f)); };
/** Version 51 (round 41): what is put into a scene's words agrees with it (engine/text.ts `fillTold`). */
export const TOLD_V = 51;
const pickOf = (c: GameContext, key: string, id: string, n: number) => Math.floor(draw(c.world.S, 'scene', c.player.id, key + ':' + id) * n);
const firstName = (s: string) => s.split(/[ ,]/)[0]!;
const actorAt = (c: GameContext, id: string): Actor | null => {
  const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
  const a = c.world.room(at[0], at[1], 0).actor;
  return a && a.id === id ? (c.version >= 6 ? personNow(c, a) : a) : null;
};
const roomOf = (id: string) => id.slice('actor@'.length);
const nameOf = (c: GameContext, id: string | undefined, or = 'someone') => { const a = id ? actorAt(c, id) : null; return a ? firstName(a.name) : or; };
/** How many times a kind of scene has been played (its outcome is told by the next of its phrase's options). */
const timesOf = (c: GameContext, k: string) => st(c).times?.[k] ?? 0;
const bump = (c: GameContext, k: string) => { const t = (st(c).times ??= {}); t[k] = (t[k] ?? 0) + 1; };
/** A scene played, counted (and kept a while, for measuring runs). */
function noteScene(c: GameContext, id: string, word: string): void {
  const s = st(c);
  s.count = (s.count ?? 0) + 1;
  s.last = c.player.turn ?? 0;
  const lg = (s.log ??= []);
  lg.push([id, word, c.player.turn ?? 0]); if (lg.length > 120) lg.shift();
}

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
  if (!on(c) || !C?.rival || draw(c.world.S, 'rival', c.player.id, 'day:' + d) >= rivalDays(c, C.rival)) return null;
  const now = c.clock.now(), sp = hh(c)?.spouse?.actor;
  const cands = C.cast.filter((id) => {
    if (id === C.rival || id === sp) return false;
    const a = actorAt(c, id), n = a && needOf(c, a, now);
    return !!n && !n.met && !n.failed && now < n.ends && !(c.player.quests ?? []).some((q) => q.actor === id && q.state === 'open');
  });
  return cands.length ? { target: cands[Math.floor(draw(c.world.S, 'rival', c.player.id, 'who:' + d) * cands.length)]! } : null;
}
/** Round 33, consequences that land: the rival reads what they think of the player. A rival who has come to like you
 * leaves your neighbours to you more often; one you've crossed is about the home country more. Read only (a prop). */
export const CONSEQ_V = 51, RIVAL_FRIEND = 20, RIVAL_FOE = -10;
function rivalDays(c: GameContext, rival: string): number {
  if (c.version < CONSEQ_V) return RIVAL_DAYS;
  const o = opinion(c, rival);
  return o >= RIVAL_FRIEND ? RIVAL_DAYS * 0.5 : o <= RIVAL_FOE ? Math.min(0.85, RIVAL_DAYS * 1.4) : RIVAL_DAYS;
}
// (the rival's doing counts only where the player wasn't: a job is taken while they are away, and found on coming back)
const rivalTook = (c: GameContext, id: string) => on(c) && (st(c).taken?.[id] ?? -1e9) >= today(c) - 1;
const townOfId = (c: GameContext, id: string) => { const [x, y] = roomOf(id).split(',').map(Number) as [number, number]; return c.world.places.settlementAt(x, y)?.s.id; };
/** Whether the rival is about their own business today (the rival's deck for the destiny), from the seed and the day. */
const rivalActs = (c: GameContext, d: number) => draw(c.world.S, 'rival', c.player.id, 'acts:' + d) < 0.6;

/** Each turn: the rival's doings of today and yesterday, in towns the player isn't in, are what they find taken; the
 * act's set piece and setback are queued to be played; a dear way or a scene's real command taken finishes its scene. */
function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  const s = st(c), d = today(c), [x, y] = c.pos(), here = c.world.places.settlementAt(x, y)?.s.id;
  if (circuitOf(c) && (c.player.turn ?? 0) >= RIVAL_FROM) {
    for (const k of [d - 1, d]) {
      const p = rivalPlan(c, k);
      if (p && s.taken?.[p.target] === undefined && townOfId(c, p.target) !== here) (s.taken ??= {})[p.target] = k;
    }
    for (const [id, k] of Object.entries(s.taken ?? {})) if (k < d - 2) delete s.taken![id];
  }
  // (a stay in a town of the home country: visits are counted from coming into it)
  if (c.version >= VISIT_V) { const C = circuitOf(c), sq = here && C?.towns.find((t) => t.id === here); if (!sq) delete s.stay; else if (s.stay?.town !== sq.id) s.stay = { town: sq.id, turn: c.player.turn ?? 0, n: 0 }; }
  // the act's set piece, its setback, and the last act's dear way, each a scene in a square of the home country
  const a = actNow(c);
  if (a && aimOf(c) === a.d) {
    const key = a.d + ':' + a.act.id, q = (s.queue ??= []);
    if (s.actKey !== key) { s.actKey = key; if (has(c, 'act.' + a.d + '.' + a.act.id + '.piece') && !q.includes('piece:' + key)) q.push('piece:' + key); }
    if (a.st.setback !== undefined && s.setbackKey !== key && has(c, 'act.' + a.d + '.' + a.act.id + '.setback')) { s.setbackKey = key; q.push('setback:' + key); }
    if (a.st.i === ACTS[a.d].length - 1 && !q.includes('costly:' + a.d) && !s.inst?.['costly:' + a.d]) q.push('costly:' + a.d);
    // (a queued piece of an act already over is dropped: the next act's comes)
    s.queue = q.filter((k) => !/^(?:piece|setback):/.test(k) || k.endsWith(':' + key) || k.split(':')[1] === a.d && k.split(':')[2] === a.act.id);
  }
  // a scene whose answer was a real command (a dear way, a woo, a boast) is done once the command is taken
  const last = (c.player.recent ?? []).slice(-1)[0] ?? '';
  for (const [id, I] of Object.entries(s.inst ?? {})) {
    if (I.done || I.at !== c.key() || !last) continue;
    const D = deckOf(I.deck), cmds = D ? realCmds(c, D, I) : [];
    if (cmds.includes(last) || (c.version >= PARITY_V && cmds.some((x) => sameAct(c, x, last)))) { I.done = { w: last.split(' ')[0]!, ok: true, turn: c.player.turn ?? 0 }; noteScene(c, id, last); (c.player.tally ??= {})['scene'] = ((c.player.tally ??= {})['scene'] ?? 0) + 1; }
  }
  // a half-played scene left too long is let go; the traveller has gone on
  // (fun across 5,000 turns: a scene shown last turn is answered before it lapses)
  const justShown = c.version >= ARRIVE_V && s.pending?.inst && (c.player.turn ?? 0) - (s.pending.shown ?? -1e9) <= 1 ? s.pending.inst : '';
  for (const [id, I] of Object.entries(s.inst ?? {})) if (!I.done && id !== justShown && (c.player.turn ?? 0) - I.turn > ACTIVE_TURNS) { if (I.deck.startsWith('costly')) delete s.inst![id]; else I.done = { w: 'left', ok: false, turn: c.player.turn ?? 0 }; I.shown = true; }
  if (s.trav && (c.player.turn ?? 0) - s.trav.turn > 3) delete s.trav;
  // (phase 3b: someone comes to the player who waited; the wait itself shows no room, so the visit is said here)
  if (c.version >= TRAVEL_VISIT_V) return comingTick(c);
  if (lastCmd(c) === 'wait' && c.version >= VISIT_V && on(c) && c.lightHere() !== 'dark' && !Object.values(s.inst ?? {}).some((I) => !I.done && I.at === c.key())) {
    const C = circuitOf(c), v = C ? visitorFor(c, C) : null;
    if (v && (!led(c) || (c.version >= ONCE_TOWN_V && v.id.startsWith('collect:')))) { const p: Pending = { kind: 'deck', at: c.key(), who: v.who, day: d, opts: [], inst: 'new:visit:' + v.id }; const id = started(c, p); const I = id ? s.inst?.[id] : undefined; if (id && I) { p.inst = id; s.pending = p; if (c.version >= SHOWN_V) p.shown = c.player.turn ?? 0; return deckLines(c, id, I); } }
  }
  return [];
}
takenHooks.push((c, a) => rivalTook(c, a.id));
takenWords.push((c, a) => {
  if (!rivalTook(c, a.id)) return undefined;
  const C = circuitOf(c), r = C?.rival ? actorAt(c, C.rival) : null;
  return phrase(c, 'scene.taken', { who: firstName(a.name), rival: r ? firstName(r.name) : 'someone' });
});
const squareOf = (c: GameContext, x: number, y: number) => { const s = c.world.places.settlementAt(x, y)?.s; return s ? { id: s.id, key: s.x + ',' + s.y + ',0', name: s.name } : null; };
/** A scene in the square of a town of the home country, from what happened there while the player was away. */
function townScene(c: GameContext, C: Circuit): Pending | null {
  const [x, y] = c.pos(), sq = squareOf(c, x, y);
  if (!sq || sq.key !== c.key() || !C.towns.some((t) => t.id === sq.id)) return null;
  const s = st(c), t = c.player.turn ?? 0, d = today(c);
  if (t - (s.town?.[sq.id] ?? -1e9) < TOWN_GAP) return null;
  const inTown = (id: string) => squareOf(c, ...(roomOf(id).split(',').map(Number) as [number, number]))?.id === sq.id;
  // the rival took on the need of someone of this town
  const took = Object.keys(s.taken ?? {}).find((id) => rivalTook(c, id) && inTown(id) && !s.inst?.['rivaljob:' + id + ':' + s.taken![id]]);
  if (took && actorAt(c, took)) return { kind: 'rivaljob', at: c.key(), who: took, day: d, opts: ['help', 'confront', 'leave'], town: sq.id };
  // two of the cast here at odds (their ties, drawn for the region): take a side or make peace, once for each pair
  for (const id of C.cast.filter(inTown)) {
    const a = actorAt(c, id);
    if (!a || id === C.rival) continue;
    const tie = tiesOf(c, a).find((x) => x.first && inTown(x.other) && x.other !== C.rival && actorAt(c, x.other) && !(c.version >= SCENES_V && s.quarrels?.[[id, x.other].sort().join('|')]));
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
/** The want's step was tried today and didn't go: it waits for tomorrow (round 31's third check went back to the door
 * twenty times to be told to come back another day). */
const wantWaits = (c: GameContext, w: Want) => (st(c).played?.['want' + w.step] ?? -1) === today(c);

// ------------------------------------------------------------------ decks (phase 3)

/** The one being courted (most days wooed), until married. */
function courtedOf(c: GameContext): { id: string; at: string; name: string } | null {
  const h = hh(c);
  if (!h || h.spouse || !h.wooed) return null;
  const best = Object.entries(h.wooed).filter(([, w]) => w.at).sort((a, b) => b[1].days - a[1].days)[0];
  if (!best) return null;
  const a = actorAt(c, best[0]);
  return a ? { id: best[0], at: roomOf(best[0]), name: firstName(a.name) } : null;
}
/** The words a deck's scene is told with. */
function wordsFor(c: GameContext, I: Inst): Record<string, string> {
  const C = circuitOf(c), sp = hh(c)?.spouse, co = courtedOf(c);
  const town = C?.towns.find((t) => t.id === I.town);
  const R = town ? c.world.society.realmOf(...c.world.regionCoords(town.x, town.y)) : undefined;
  const other = I.other ? actorAt(c, I.other) : null, ot = I.other && C ? castTown(c, C, I.other) : undefined;
  const k = (c.player as { trades?: Record<string, number> }).trades ?? {}, skill = Object.keys(k).sort((a, b) => (k[b] ?? 0) - (k[a] ?? 0))[0];
  // (an act's own words first: its realm's ruler, its towns; the scene's own then override them)
  const act = I.deck.startsWith('piece.') || I.deck.startsWith('setback.') || I.deck.startsWith('costly.') || I.deck.startsWith('climax.') ? pieceWords(c, aimOf(c) as DestinyId) : {};
  return {
    ...act,
    who: nameOf(c, I.who), rival: nameOf(c, C?.rival, 'your rival'), town: town?.name ?? 'town', home: (c.version >= ONCE_TOWN_V ? act.home ?? spouseTownName(c) : undefined) ?? C?.towns[0]?.name ?? 'home', realm: R?.name ?? 'the realm',
    spouse: sp ? firstName(sp.name) : co?.name ?? 'them', courted: co?.name ?? (sp ? firstName(sp.name) : 'them'), dear: sp ? firstName(sp.name) : co?.name ?? 'someone',
    other: other ? firstName(other.name) : 'someone', town2: ot?.name ?? 'another town', skill: skillWord(c, skill ?? 'trade'),
    here: c.world.places.settlementAt(...(c.pos().slice(0, 2) as [number, number]))?.s.name ?? town?.name ?? 'town',
    child: heirName(c) ?? 'your child', price: money(TIE_COIN, localCurrency(c)),
    // (the core loop, item 2: what a want is about, and how its ending looks as things stand)
    ...(I.deck.startsWith('expedition.') ? { kin: phrase(c, 'exp.kin.' + (I.act ?? '0')).toLowerCase() } : {}),
    ...(I.deck.startsWith('arc.') || I.deck === 'beat.any.want' ? { thing: arcThing(c, wantKind(c, I.who)), odds: said(c, 'arc.odds.' + oddsWord(arcChance(c, I.who))).replace(/^./, (x) => x.toLowerCase()) } : {}),
  };
}
const oddsWord = (p: number) => (p >= 0.7 ? 'good' : p >= 0.45 ? 'even' : 'poor');
/** Check 51d: home, once married, is the spouse's town. */
function spouseTownName(c: GameContext): string | undefined {
  const sp = hh(c)?.spouse;
  if (!sp) return undefined;
  const [x, y] = sp.at.split(',').map(Number) as [number, number];
  return c.world.places.settlementAt(x, y)?.s.name;
}
const skillWord = (c: GameContext, id: string) => (c.registry.get<{ id: string; name?: string }>('skills', id)?.name ?? id).toLowerCase();
/** The player's own trade (the job skill practised most), else trade. */
function tradeSkill(c: GameContext): string {
  const k = (c.player as { trades?: Record<string, number> }).trades ?? {};
  return Object.keys(k).sort((a, b) => (k[b] ?? 0) - (k[a] ?? 0))[0] ?? 'trade';
}
/** A real command a deck's scene offers (the dear way, a woo at the door, a boast), if it can be taken here now. */
function realCmds(c: GameContext, D: Deck, I: Inst): string[] {
  if (D.role === 'costly') {
    const d = D.d!;
    const o = d === 'skill' || d === 'lineage' || d === 'wealth' ? costlyOffer(c)?.cmd : d === 'power' ? 'pledge' : d === 'renown' ? 'give alms' : 'compose';
    return o && parsesNow(c, o) ? [o] : [];
  }
  if (D.id === 'rival.lineage' && c.actorHere()?.id === I.who && parsesNow(c, 'woo')) return ['woo'];
  // (check 51f: not once a tale has been told today, when boasting is refused; the same day as legends.ts counts it)
  if (D.id === 'rival.renown' && parsesNow(c, 'boast') && !(c.version >= SHOWN_V && (c.player as { boastedOn?: number }).boastedOn === Math.floor(c.clock.now() / realMsFor(24 * 60)))) return ['boast'];
  return [];
}
/** Decks that could be played with the player now (their destiny's, and any player's). */
function decksFor(c: GameContext, role: Deck['role']): Deck[] {
  const d = aimOf(c), h = hh(c), wed = !!h?.spouse, kids = (h?.children ?? []).length > 0;
  const season = seasonOf(c.registry, c.clock.now(), c.version)?.id;
  return DECKS.filter((D) => D.role === role && (!D.d || D.d === d) && !(D.married && !wed) && !(D.unmarried && wed) && !(D.childless && kids) && (!D.season || (c.version >= YEAR_V && !!season && D.season.includes(season))));
}
/** Check 51d: a scene that comes round plays once a town (a second person there gets another), a `once` deck once in all. */
function playedOut(c: GameContext, D: Deck, town: string): boolean {
  if (c.version < ONCE_TOWN_V) return false;
  const w = st(c).townUsed?.[D.id] ?? [];
  return D.once ? w.length > 0 || (st(c).used?.[D.id] ?? []).length > 0 : w.includes(town);
}
/** Someone of the cast living in a town (not the rival, not the spouse), not yet played with in a deck. */
function castIn(c: GameContext, C: Circuit, town: string, deck?: string): string[] {
  const used = deck ? st(c).used?.[deck] ?? [] : [], sp = hh(c)?.spouse?.actor;
  return C.cast.filter((id) => id !== C.rival && id !== sp && !used.includes(id) && castTown(c, C, id)?.id === town && actorAt(c, id));
}
function begin(c: GameContext, id: string, D: Deck, who: string, town: string, act?: string, other?: string): Inst {
  const s = st(c);
  const I: Inst = { deck: D.id, who, town, at: c.key(), beat: 'a', v: pickOf(c, 'v', id, 12), turn: c.player.turn ?? 0, day: today(c), ...(act ? { act } : {}), ...(other ? { other } : {}) };
  (s.inst ??= {})[id] = I;
  const u = ((s.used ??= {})[D.id] ??= []);
  if (!u.includes(who)) u.push(who);
  if (town) { const w = ((s.townUsed ??= {})[D.id] ??= []); if (!w.includes(town)) w.push(town); }
  return I;
}
/** A deck's scene to begin here, in a square of the home country: the act's queued scene first, then the rival's doing,
 * then one of the scenes that come round. Writes nothing: `present` begins it. */
function deckHere(c: GameContext, C: Circuit): { id: string; D: Deck; who: string; town: string; act?: string; other?: string } | null {
  const [x, y] = c.pos(), sq = squareOf(c, x, y);
  if (!sq || sq.key !== c.key()) return null;
  const town = C.towns.find((t) => t.id === sq.id);
  if (!town) return null;
  const s = st(c), t = c.player.turn ?? 0, d = today(c);
  const folk = (deck?: string) => castIn(c, C, town.id, deck);
  const anyone = (deck?: string) => { const f = folk(deck); return f.length ? f : C.cast.filter((id) => id !== C.rival && id !== hh(c)?.spouse?.actor && actorAt(c, id) && !(st(c).used?.[deck ?? ''] ?? []).includes(id)); };
  // the act's queued scene: its set piece, its setback, its dear way (when it can be taken here)
  for (const k of s.queue ?? []) {
    const [role, dd, act] = k.split(':') as [string, DestinyId, string?];
    const D = deckOf(role + '.' + dd);
    if (!D || s.inst?.[k]) continue;
    if (role === 'costly' && (t - (s.costlyAt ?? -1e9) < COSTLY_GAP || !realCmds(c, D, { deck: D.id } as Inst).length)) continue;
    const who = anyone()[pickOf(c, 'who', k, Math.max(1, anyone().length))];
    if (who) return { id: k, D, who, town: town.id, ...(act ? { act } : {}) };
  }
  // (check 51d: with each scene once a town, the square has its next sooner, so a stay isn't over at two visitors)
  if (t - (s.last ?? -1e9) < BEAT_GAP || t - (s.beatTown?.[town.id] ?? -1e9) < (c.version >= ONCE_TOWN_V ? BEAT_GAP : TOWN_BEAT)) return null;
  // the rival about their own business where the destiny fits, a day in two at most
  for (const D of decksFor(c, 'rival')) {
    if (!rivalActs(c, d) || d - (s.rivalAct?.[D.id] ?? -1e9) < RIVAL_GAP || !C.rival) continue;
    if (D.who === 'courted') continue;
    const f = folk();
    if (f.length) return { id: D.id + ':' + d, D, who: f[pickOf(c, 'rwho', D.id + d, f.length)]!, town: town.id };
  }
  // a scene that comes round, with someone of this town not yet played with in it (the deck played least first)
  const decks = decksFor(c, 'beat').filter((D) => folk(D.id).length && !playedOut(c, D, town.id) && (D.id !== 'beat.any.favour' || C.towns.length > 1))
    .sort((a, b) => (s.used?.[a.id]?.length ?? 0) - (s.used?.[b.id]?.length ?? 0) || pickOf(c, 'deck', a.id + t, 100) - pickOf(c, 'deck', b.id + t, 100));
  const D = decks[0];
  if (!D) return null;
  const f = folk(D.id), who = f[pickOf(c, 'bwho', D.id + t, f.length)]!;
  let other: string | undefined;
  if (D.id === 'beat.any.favour') { const far = C.cast.filter((id) => id !== C.rival && actorAt(c, id) && castTown(c, C, id) && castTown(c, C, id)!.id !== town.id); other = far[pickOf(c, 'far', who, Math.max(1, far.length))]; if (!other) return null; }
  return { id: D.id + ':' + who, D, who, town: town.id, ...(other ? { other } : {}) };
}
/** The setup and the ask of a deck's scene at its beat. */
function deckLines(c: GameContext, id: string, I: Inst): Line[] {
  const D = deckOf(I.deck)!, f = wordsFor(c, I);
  let setup: string;
  if (D.role === 'piece') setup = phrase(c, 'deck.piece.lead', f) + ' ' + phrase(c, 'act.' + D.d + '.' + I.act + '.piece', f);
  else if (D.role === 'climax') setup = phrase(c, 'act.' + D.d + '.' + I.act + '.climax', f);
  else if (D.role === 'setback') setup = phrase(c, 'act.' + D.d + '.' + I.act + '.setback', f);
  else if (D.role === 'costly') setup = phrase(c, 'deck.costly.' + D.d, f);
  else if (D.role === 'door' && I.beat === 'a' && D.id.startsWith('arc.')) setup = phrase(c, D.id + '.' + wantKind(c, I.who), f);
  else if (D.role === 'door' && I.beat === 'a') {
    // (the core loop, item 2: someone's next want follows from how their last ended)
    const r = wantRound(c, I.who), last = c.version >= ARC_V && I.act === '0' && r > 0 ? arcResult(c, I.who, r - 1) : undefined;
    setup = (last ? phrase(c, 'cast.arc.after.' + last, { ...f, last: arcThing(c, wantKind(c, I.who, r - 1)) }) + ' ' : '') + phrase(c, 'deck.want.' + wantKind(c, I.who) + '.' + I.act, f);
  }
  else if (D.role === 'site' && I.beat === 'a') setup = phrase(c, has(c, 'deck.site.' + I.act + '.a') ? 'deck.site.' + I.act + '.a' : 'deck.site.any.a', f, I.v);
  else setup = phrase(c, 'deck.' + D.id + '.' + I.beat, f, I.v);
  if (I.visit && I.beat === 'a') setup = (c.version >= WORDS_V ? said : phrase)(c, 'deck.visit.lead', { ...f, here: c.world.places.settlementAt(...(c.pos().slice(0, 2) as [number, number]))?.s.name ?? f.town! }, I.v) + ' ' + setup;
  const real = realCmds(c, D, I);
  const ways = I.deck === 'beat.any.want' && I.beat === 'a' && c.version >= WAYS_V;
  // (the core loop, item 2: an answer that costs coin is offered only when it can be paid, and last unless the purse is
  // comfortable; fetching a neighbour only when there is one to fetch)
  let words = D.beats[I.beat]!;
  if (c.version >= ARC_V && (D.id.startsWith('arc.') || D.role === 'holding' || D.role === 'expedition')) {
    const worth = worthIn(c, playerAccount(c.player.id), localCurrency(c));
    words = words.filter((o) => !(o.eff.coin && o.eff.coin < 0 && worth < -o.eff.coin) && !((o.w === 'fetch' || c.version >= ARC_MORE_V && o.eff.other !== undefined) && !I.other));
    const dear = (o: DOpt) => !!o.eff.coin && o.eff.coin < 0 && worth < -o.eff.coin * 4;
    words = [...words.filter((o) => !dear(o)), ...words.filter(dear)];
  }
  // (the content round, step 3: never a scene left with nothing to answer)
  if (c.version >= ARC_MORE_V && !words.length) { const free = D.beats[I.beat]!.filter((o) => !(o.eff.coin && o.eff.coin < 0)); words = free.length ? free : D.beats[I.beat]!; }
  const opts = [...real, ...(ways ? wantOrder(c, D.beats.a!.map((o) => o.w)) : drawn(c, id + ':' + I.beat, words.map((o) => 'choose ' + o.w)))];
  if (ways) f.price = money(WANT_PAY, localCurrency(c));
  const askId = 'deck.' + D.id + '.' + I.beat + '.ask' + (ways ? '.ways' : '');
  // (the core loop: where some answers are left out, the ask names only those offered, in the order offered)
  const clauses = words.map((o) => 'deck.' + D.id + '.' + I.beat + '.opt.' + o.w);
  const built = (words !== D.beats[I.beat] || c.version >= ARC_MORE_V && /^arc\.(?:turn|crisis)\.v/.test(D.id)) && clauses.length && clauses.every((k) => has(c, k))
    ? (has(c, askId + '.lead') ? phrase(c, askId + '.lead', f) + ' ' : '') + 'You could ' + orList(clauses.map((k) => fill(options(c, k)![0]!, f))) + '.' : '';
  const ask = built || phrase(c, has(c, askId) ? askId : D.role === 'climax' ? 'deck.climax.ask' : D.role === 'piece' ? 'deck.piece.' + D.d + '.ask' : D.role === 'setback' ? 'deck.setback.ask' : 'deck.costly.ask', { ...f, cmd: real[0] ?? '' });
  return [{ t: 'text', s: setup }, { t: 'suggest', s: ask, opts }];
}
/** The core loop, items 3 and 4: scenes another system places where the player stands (a holding's trouble, an expedition's
 * end), by a deck of systems/decks.ts; and what an answer's own effects do there (`hold`). Hooks must only read; an
 * effect hook writes only what its system owns. */
export const placeScenes: ((c: GameContext) => { id: string; deck: string; who: string; town: string; act?: string } | null)[] = [];
export const effHooks: ((c: GameContext, e: Eff, who: string, id: string) => void)[] = [];
/** Toward a 10 over 5,000 turns, item 2: told when an answer helped the one a scene is with at a cost of time, coin or
 * strength (systems/favours.ts remembers it, and the favour comes back days later). A hook must only note. */
export const helpedHooks: ((c: GameContext, who: string, name: string, town: string) => void)[] = [];
/** Toward a 10 over 5,000 turns, item 1: the ways to help with a want, the one that suits how the player stands first (tired:
 * pay if the purse allows, else keep your strength; flush: pay; rested: the whole day; else an hour), so a player who
 * only taps chooses differently as their day goes. */
export const WAYS_V = 51;
/** Second plan, item 6: decks of the year's own setups, played only in their season. */
export const YEAR_V = 51;
function wantOrder(c: GameContext, ws: string[]): string[] {
  const b = c.player.body, tired = (b?.fatigue ?? 0) >= 55, worth = worthIn(c, playerAccount(c.player.id), localCurrency(c));
  const t = c.player.turn ?? 0;
  const first = tired ? (worth >= WANT_PAY * 3 ? 'pay' : 'later') : worth >= WANT_PAY * 25 && t % 3 === 0 ? 'pay' : (b?.fatigue ?? 0) < 20 && c.phase() === 'day' && t % 4 === 0 ? 'day' : 'help';
  return [first, ...ws.filter((w) => w !== first)].filter((w) => w !== 'pay' || worth >= WANT_PAY).map((w) => 'choose ' + w);
}
/** Runs what an answer changes. Returns false when it couldn't be paid for. */
function run(c: GameContext, id: string, I: Inst, e: Eff, out: Line[]): boolean {
  const C = circuitOf(c), sp = hh(c)?.spouse, co = courtedOf(c), s = st(c);
  if (e.coin && e.coin < 0 && !pay(c, playerAccount(c.player.id), 'sink:scene', -e.coin, localCurrency(c), 'scene ' + id)) return false;
  if (e.coin && e.coin > 0 && !c.store.paidOnce('faucet:scene', playerAccount(c.player.id), 'scene ' + id)) pay(c, 'faucet:scene', playerAccount(c.player.id), e.coin, localCurrency(c), 'scene ' + id);
  if (e.later) I.later = e.later;
  // (the core loop, item 2: one answer moves a want on one stage at most, so its turning point and crisis are each met)
  if (e.like) { like(c, I.who, e.like); if (e.like >= 2 && !(c.version >= ARC_V && e.want)) helpCast(c, I.who, 'scene'); }
  if ((e.like ?? 0) >= 2 && (e.turns || (e.coin ?? 0) < 0 || e.tire) && deckOf(I.deck)?.who === 'cast') for (const h of helpedHooks) h(c, I.who, actorAt(c, I.who)?.name ?? 'a neighbour', I.town);
  if (e.want) for (let i = 0; i < e.want; i++) helpCast(c, I.who, 'scene');
  if (e.rival && C?.rival) like(c, C.rival, e.rival);
  // (round 33: the other of a pair the scene is about; the rival in where the player held back; the heir's road)
  if (e.other && I.other) like(c, I.other, e.other);
  if (e.arc) arcMod(c, I.who, e.arc);
  // (round 34: never when the rival is the one you married, who would hardly be your rival in this)
  if (e.rivalIn && C?.rival && c.version >= CONSEQ_V && C.rival !== sp?.actor) {
    (s.taken ??= {})[I.who] = today(c);
    if (I.town) { const w = (s.rivalWon ??= {}); w[I.town] = (w[I.town] ?? 0) + 1; }
  }
  for (const h of effHooks) h(c, e, I.who, id);
  if (e.path) { const h = hh(c) as (Household & { heirPath?: string }) | undefined; if (h) h.heirPath = e.path; }
  if (e.spouse && sp) like(c, sp.actor, e.spouse);
  if (e.courted && co && !sp) like(c, co.id, e.courted);
  if (e.practise) practise(c.registry, c.player, e.practise[0] === 'trade' ? tradeSkill(c) : e.practise[0], e.practise[1]);
  if (e.deed) recordDeed(c, e.deed, nameOf(c, I.who, 'a neighbour'));
  if (e.stand) {
    const h = standingFor(c);
    if (h) c.record({ op: 'set', id: 'throne:' + h.R.id, prop: h.key, value: { ...h.st, score: h.st.score + 1 } });
  }
  if (e.sooner) s.sooner = Math.min(SCENE_SOONER, (s.sooner ?? 0) + e.sooner);
  if (e.point && C) {
    const n = C.cast.map((x) => actorAt(c, x)).find((x) => x && x.id !== I.who && x.id !== C.rival && offeredNeed(c, x));
    if (n) { c.player.aim = { name: n.name, at: roomOf(n.id) } as typeof c.player.aim; out.push({ t: 'dim', s: phrase(c, 'deck.pointed', { them: firstName(n.name) }) }); }
  }
  if (e.self) { const a = actorAt(c, I.who); if (a) { c.player.aim = { name: a.name, at: roomOf(a.id) } as typeof c.player.aim; out.push({ t: 'dim', s: phrase(c, 'deck.pointed', { them: firstName(a.name) }) }); } }
  if (e.handin && I.job) { const q = (c.player.quests ?? []).find((x) => x.id === I.job); const r = q ? handInAway(c, q) : null; if (r) out.push(...r); }
  if (e.turns) c.player.turn += e.turns;
  if (e.learn) {
    const [x, y] = c.pos(), k = c.player.known ?? {};
    const e2 = c.world.places.near(x, y, 1).find((p) => (p.type === 'landmark' || p.type === 'settlement') && p.d > 2 && !k[p.id] && !c.player.seen[p.x + ',' + p.y + ',0']);
    if (e2) { c.learn([e2.id]); out.push({ t: 'dim', s: phrase(c, 'deck.learned', { place: e2.name }) }); }
  }
  if (e.study) {
    const town = C?.towns.find((t) => t.id === I.town);
    const studies = ((c.player as { studies?: { about: string; day: number }[] }).studies ??= []);
    if (town) { studies.push({ about: town.name, day: today(c) }); if (studies.length > 4) studies.shift(); }
  }
  if (e.woo && co) { const w = hh(c)?.wooed?.[co.id]; if (w && w.last !== today(c)) { w.days++; w.last = today(c); } }
  if (e.wooLoss && co) { const w = hh(c)?.wooed?.[co.id]; if (w && w.days > 0) w.days--; }
  if (e.carry && I.other && C) { const t = castTown(c, C, I.other); if (t) { const w = (s.word ??= []); w.push({ from: I.who, to: I.other, town: t.id, turn: c.player.turn ?? 0 }); if (w.length > 4) w.shift(); } }
  if (e.elsewhere && C) {
    const [x, y] = c.pos(), here = squareOf(c, x, y)?.id;
    const t = C.towns.filter((t) => t.id !== here).sort((a, b) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) - Math.max(Math.abs(b.x - x), Math.abs(b.y - y)))[0];
    if (t) { c.player.aim = { name: t.name, at: t.x + ',' + t.y + ',0' } as typeof c.player.aim; out.push({ t: 'dim', s: phrase(c, 'deck.elsewhere', { town2: t.name }) }); }
  }
  if (e.clear && s.undercut) s.undercut.clear = true;
  if (e.tire && c.player.body) c.player.body.fatigue = Math.max(0, Math.min(100, c.player.body.fatigue + e.tire));
  // (the storyteller, Part 3: an answer that takes time takes it out of you too, so helping is never free)
  if (e.turns && !e.tire && storyOn(c) && c.player.body) c.player.body.fatigue = Math.min(100, c.player.body.fatigue + HELP_TIRE * e.turns);
  return true;
}
/** Counts of what a promise is judged by. */
const promised = (c: GameContext, what: string) => what === 'job' ? (c.player.quests ?? []).filter((q) => q.state === 'done').length : (c.player.tally?.art ?? 0) + (c.player.tally?.masterwork ?? 0);
/** What came of scenes played in this town (or, for goods sold on, any other), shown once, a while after. */
function aftermaths(c: GameContext, C: Circuit): Line[] {
  const [x, y, z] = c.pos(), sq = z === 0 ? squareOf(c, x, y) : null;
  if (!sq || !C.towns.some((t) => t.id === sq.id)) return [];
  const s = st(c), t = c.player.turn ?? 0, out: Line[] = [];
  // word carried for someone, given where they live
  for (const w of [...(s.word ?? [])]) {
    if (w.town !== sq.id || out.length >= 2) continue;
    like(c, w.to, 3); like(c, w.from, 2); helpCast(c, w.to, 'scene'); helpCast(c, w.from, 'scene');
    out.push({ t: 'event', s: phrase(c, 'deck.beat.any.favour.after.carry', { who: nameOf(c, w.from), other: nameOf(c, w.to) }) });
    s.word = s.word!.filter((x) => x !== w);
  }
  for (const [id, I] of Object.entries(s.inst ?? {})) {
    if (out.length >= 2 || !I.done || I.shown || I.done.w === 'left' || t - I.done.turn < AFTER_TURNS) continue;
    const D = deckOf(I.deck);
    // (a quarrel settled, a job the rival took: what came of it, told in the same town)
    if (!D) {
      if (sq.id !== I.town) continue;
      I.shown = true;
      const pid = 'deck.' + I.deck + '.after.' + I.done.w + (I.done.ok ? '' : '.fail');
      if (has(c, pid)) out.push({ t: 'event', s: said(c, pid, wordsFor(c, I)) });
      continue;
    }
    if (D.role === 'costly' || D.id === 'beat.any.favour' && I.done.w === 'carry') { if (D.role === 'costly') I.shown = true; continue; }
    if (D.elsewhere ? sq.id === I.town : sq.id !== I.town) continue;
    I.shown = true;
    let v = I.done.ok ? '' : '.fail';
    if (I.done.promise) {
      const kept = promised(c, I.done.promise) > (I.done.base ?? 0);
      v = kept ? '.kept' : '.broken';
      like(c, I.who, kept ? 4 : -3);
    }
    // (round 33: a want held back from was taken up by the rival, and the aftermath says so)
    if (c.version >= CONSEQ_V && D.id === 'beat.any.want' && I.done.w === 'later' && C.rival && C.rival !== hh(c)?.spouse?.actor) v = '.rival';
    if (I.later && I.done.ok) pay(c, 'faucet:scene', playerAccount(c.player.id), I.later, localCurrency(c), 'scene later ' + id);
    const base = D.role === 'piece' || D.role === 'setback' ? 'deck.' + D.role + '.' + D.d + '.after.' + I.done.w : 'deck.' + D.id + '.after.' + I.done.w;
    const pid = has(c, base + v) ? base + v : has(c, base) ? base : D.role === 'piece' && has(c, 'deck.piece.after.' + I.done.w) ? 'deck.piece.after.' + I.done.w : D.role === 'setback' ? 'deck.setback.after.' + I.done.w : '';
    if (pid) out.push({ t: 'event', s: c.version >= WORDS_V && options(c, pid + '.more') ? said(c, pid, wordsFor(c, I)) : phrase(c, pid, wordsFor(c, I), I.v) });
  }
  if (out.length) (c.player.tally ??= {})['aftermath'] = ((c.player.tally ??= {})['aftermath'] ?? 0) + out.length;
  return out;
}

// ------------------------------------------------------------------ a traveller on the road (journeys, phase 3)

const PROBLEMS = ['lame', 'lost', 'thirst', 'news'];
/** A traveller on the road near the way, met on a journey: their problem is a scene (drawn by the traveller and their
 * trip, so the same for anyone who meets them). Lines to stop the journey on, or none. */
/** Content round, step 1 (generator v51): a traveller on the road within ROAD_MEET rooms comes your way and is met (within
 * two rooms, a 5,000-turn run met ten travellers and sixty-two beasts). */
export const ROAD_MEET_V = 51, ROAD_MEET = 8;
export function meetTraveller(c: GameContext, onward: string, place: string): Line[] {
  if (!on(c)) return [];
  const [x, y] = c.pos(), now = c.clock.now(), s = st(c);
  const near = c.travellers.near(x, y, now).filter(({ w }) => {
    if (w.phase !== 'out' && w.phase !== 'back' && w.phase !== 'robbed') return false;
    const [ax, ay] = w.at.split(',').map(Number) as [number, number];
    return Math.max(Math.abs(ax - x), Math.abs(ay - y)) <= (c.version >= ROAD_MEET_V ? ROAD_MEET : 2);
  }).filter(({ t, w }) => !(s.met ?? []).includes(t.id + ':' + w.journey.epoch));
  const m = near[0];
  if (!m) return [];
  const key = m.t.id + ':' + m.w.journey.epoch;
  const problem = m.w.phase === 'robbed' ? 'robbed' : PROBLEMS[Math.floor(draw(c.world.S, 'trip', key, 'problem') * PROBLEMS.length)]!;
  s.trav = { at: c.key(), turn: c.player.turn ?? 0, id: key, name: m.t.name, it: m.t.def.word, problem, onward };
  const met = (s.met ??= []); met.push(key); if (met.length > 20) met.shift();
  return travLines(c, s.trav, place);
}
function travLines(c: GameContext, T: Trav, place = ''): Line[] {
  const f = { who: T.name, it: T.it, place };
  const drink = c.inventory().find((o) => isDrink(c, o));
  const opt = T.problem === 'thirst' ? (drink ? 'share' : 'tell') : T.problem === 'robbed' ? 'give' : T.problem === 'lame' ? 'help' : T.problem === 'lost' ? 'tell' : 'listen';
  return [{ t: 'text', s: phrase(c, 'trav.' + T.problem, f) }, { t: 'suggest', s: phrase(c, 'trav.' + T.problem + '.ask', { ...f, cmd: T.onward }), opts: ['choose ' + opt, T.onward] }];
}
/** The journey a stop was made on, carried on (systems/transport.ts registers the walk). */
/** A creature beside the way, on a journey: hunt it (a step), or leave it be and go on in the same tap (choose leave). */
export function besideTheWay(c: GameContext, onward: string, it: string, kid: string, dir?: string): void {
  if (!on(c)) return;
  const s = st(c), key = 'beast:' + kid + ':' + today(c);
  s.trav = { at: c.key(), turn: c.player.turn ?? 0, id: key, name: it, it, problem: 'beast', onward, ...(dir ? { dir } : {}) };
  const met = (s.met ??= []); met.push(key); if (met.length > 20) met.shift();
}
/** Whether this creature was met beside the way today already (a journey isn't stopped for it again). */
export const metBeside = (c: GameContext, kid: string) => (st(c).met ?? []).includes('beast:' + kid + ':' + today(c));
function travChoose(c: GameContext, T: Trav, word: string): Line[] {
  const f = { who: T.name, it: T.it };
  const out: Line[] = [];
  const s = st(c);
  if (T.problem === 'beast' && word === 'hunt' && T.dir) {
    // the step toward it and the first blow
    delete s.trav;
    const went = c.move(T.dir);
    if (c.diedNow() || !c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => k.def.word === T.it && !c.store.prop(k.id, 'dead'))) return went;
    const i = c.parser.parse('attack ' + T.it).find((p) => !('error' in p) && p.verb === 'attack') as Intent | undefined;
    return i ? [...went, ...(combatSystem.actions!.attack!(c, i) ?? [])] : went;
  }
  if (T.problem === 'beast') {
    delete s.trav;
    out.push({ t: 'dim', s: phrase(c, 'trip.beast.left', f) });
    const on2 = resumeTravel(c, T.onward);
    return on2?.length ? [...out, ...on2] : [...out, { t: 'suggest', s: phrase(c, 'trav.on', { cmd: T.onward }), opts: [T.onward] }];
  }
  if (word === 'share') {
    const drink = c.inventory().find((o) => isDrink(c, o));
    if (!drink) return [{ t: 'text', s: phrase(c, 'trav.nodrink', f) }];
    c.transfer(drink.id, c.invKey, 'delivered');
    recordDeed(c, 'give', T.name);
    out.push({ t: 'text', s: phrase(c, 'trav.thirst.share', { ...f, drink: drink.name }) });
  } else if (word === 'give') {
    if (!pay(c, playerAccount(c.player.id), 'sink:gift', 2, localCurrency(c), 'traveller ' + T.id)) return [{ t: 'text', s: phrase(c, 'trav.poor', f) }];
    recordDeed(c, 'give', T.name);
    out.push({ t: 'text', s: phrase(c, 'trav.robbed.give', f) });
  } else if (word === 'help') {
    c.player.turn += 2;
    if (!c.store.paidOnce('faucet:scene', playerAccount(c.player.id), 'traveller ' + T.id)) pay(c, 'faucet:scene', playerAccount(c.player.id), 2, localCurrency(c), 'traveller ' + T.id);
    recordDeed(c, 'kindness', T.name);
    out.push({ t: 'text', s: phrase(c, 'trav.lame.help', f) });
  } else {
    recordDeed(c, 'kindness', T.name);
    out.push({ t: 'text', s: phrase(c, 'trav.' + T.problem + '.' + word, f) });
    if (word === 'listen') practise(c.registry, c.player, 'lore', 1);
  }
  // what they tell you in return: somewhere near you hadn't heard of
  const [x, y] = c.pos(), k = c.player.known ?? {};
  const e = c.world.places.near(x, y, 1).find((p) => (p.type === 'landmark' || p.type === 'settlement') && p.d > 2 && !k[p.id] && !c.player.seen[p.x + ',' + p.y + ',0']);
  if (e) { c.learn([e.id]); out.push({ t: 'dim', s: phrase(c, 'trav.told', { ...f, place: e.name }) }); }
  T.done = true;
  noteScene(c, 'trav:' + T.problem, word);
  delete s.trav;
  // (then on with the journey, in the same tap: the stop was the encounter, not a second trip)
  const on2 = resumeTravel(c, T.onward);
  out.push(...(on2?.length ? on2 : [{ t: 'suggest', s: phrase(c, 'trav.on', { cmd: T.onward }), opts: [T.onward] } as Line]));
  return out;
}

const lastCmd = (c: GameContext) => (c.player.recent ?? []).slice(-1)[0] ?? '';
/** Phase 3b: an open job whose place this is, with a scene of its own not yet played (nothing that fights here). Reads only. */
function siteHere(c: GameContext): { id: string; actor: string } | null {
  if (c.version < SITE_V || c.pos()[2] !== 0) return null;
  const key = c.key(), s = st(c);
  const q = (c.player.quests ?? []).find((x) => x.state === 'open' && x.target === key && SITE_TYPES[x.type] !== undefined && !s.inst?.['site:' + x.id]);
  if (!q || !actorAt(c, q.actor)) return null;
  if (c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => ['predator', 'territorial'].includes(k.def.behaviour) && !c.store.prop(k.id, 'dead'))) return null;
  return { id: q.id, actor: q.actor };
}
/** The kind of errand a visit's deck is, for variety: the next stage of someone's want, or the deck itself. */
const kindOf = (D: Deck) => (D.id === 'beat.any.want' ? 'want' : D.id);
/** The core loop, item 2: the deck of someone's want at a stage (its turning point at the middle, its crisis at the last). */
const wantDeck = (c: GameContext, n: number, who?: string) => {
  const base = c.version >= ARC_V && n === 1 ? 'arc.turn' : c.version >= ARC_V && n === 2 ? 'arc.crisis' : 'beat.any.want';
  // (the content round, step 3: one of ten turning points and ten crises, drawn for this want)
  const C = who && c.version >= ARC_MORE_V ? circuitOf(c) : null;
  const v = C && who && base !== 'beat.any.want' ? arcVariant(c, who, wantRound(c, who), n, !!arcOther(c, C, who)) : '';
  return deckOf(base + v) ?? deckOf(base)!;
};
/** A want's crisis comes a while after its turning point (ARC_GAP turns), so the two are not played back to back. */
export const ARC_GAP = 12;
function wantReady(c: GameContext, who: string, n: number): boolean {
  if (c.version < ARC_V || n !== 2) return true;
  const I = st(c).inst?.['want:' + who + ':' + wantRound(c, who) + ':1'];
  return !I || (c.player.turn ?? 0) - I.turn >= ARC_GAP;
}
/** Someone else of the same town who knows the work (the turning point's `fetch`). */
function arcOther(c: GameContext, C: Circuit, who: string): string | undefined {
  const t = castTown(c, C, who)?.id, sp = hh(c)?.spouse?.actor;
  const f = C.cast.filter((id) => id !== who && id !== C.rival && id !== sp && castTown(c, C, id)?.id === t && actorAt(c, id));
  return f[pickOf(c, 'arcother', who + wantRound(c, who), Math.max(1, f.length))];
}
function noteKind(c: GameContext, D: Deck): void {
  if (c.version < VARIETY_V) return;
  const s = st(c);
  s.vkinds = [...(s.vkinds ?? []), kindOf(D)].slice(-VARIETY_RUN);
}
/** Variety: the last VARIETY_RUN visits all brought this kind of errand. */
const ranOut = (c: GameContext, kind: string) => { const v = st(c).vkinds ?? []; return c.version >= VARIETY_V && v.length >= VARIETY_RUN && v.every((k) => k === kind); };
/** Phase 3b: someone of the home country who would come to the player waiting in one of its towns, and what they bring:
 * the next stage of their want, a scene that comes round with them, work, trouble or news. This town's people first.
 * Reads only. */
function visitorFor(c: GameContext, C: Circuit, collectOnly = false): { id: string; D: Deck; who: string; town: string; act?: string; job?: string } | null {
  if (c.version < VISIT_V || c.pos()[2] !== 0) return null;
  const [x, y] = c.pos(), here = c.world.places.settlementAt(x, y)?.s.id, town = C.towns.find((t) => t.id === here);
  if (!town) return null;
  const s = st(c), t = c.player.turn ?? 0, d = today(c), sp = hh(c)?.spouse?.actor;
  // (version 51: one on the way at a time; someone away already, or further than a reasonable walk, isn't asked)
  if (c.version >= TRAVEL_VISIT_V && s.coming) return null;
  const reach = (id: string) => c.version < TRAVEL_VISIT_V || (!awayNow(c.store, id, c.clock.now()) && tripMin(c, id) <= VISIT_FAR_MIN);
  const most = c.version >= ONCE_TOWN_V ? VISITS_51D : VISITS, full = s.stay?.town === town.id && s.stay.n >= most;
  if (t - (s.visitAt ?? -1e9) < VISIT_GAP || (full && c.version < ONCE_TOWN_V)) return null;
  // (first, someone a job is done for, who lives in the home country: they come for it, and the walk back is saved)
  for (const q of c.player.quests ?? []) {
    if (!handInAble(c, q) || c.actorHere()?.id === q.actor || (s.visited?.[q.actor] ?? -1) === d || !actorAt(c, q.actor) || !reach(q.actor)) continue;
    const ht = squareOf(c, ...(q.home.split(',').map(Number) as [number, number]));
    const tw = ht && C.towns.find((w) => w.id === ht.id);
    if (tw) return { id: 'collect:' + q.id, D: deckOf('visit.collect')!, who: q.actor, town: tw.id, job: q.id };
  }
  if (collectOnly) return null;
  // (lineage: the one being courted comes into town to find you, a day of courting saved a walk; once a day, before the wedding)
  const cw = aimOf(c) === 'lineage' ? courtedOf(c) : null, cwd = cw ? hh(c)?.wooed?.[cw.id] : undefined;
  if (cw && cwd && cwd.last !== d && cwd.days < WOO_DAYS && (s.visited?.[cw.id] ?? -1) !== d && c.actorHere()?.id !== cw.id && !s.inst?.['visit.court:' + cw.id + ':' + d] && reach(cw.id)) {
    const ct = squareOf(c, ...(cw.at.split(',').map(Number) as [number, number]));
    if (ct && ct.id !== town.id) return { id: 'visit.court:' + cw.id + ':' + d, D: deckOf('visit.court')!, who: cw.id, town: ct.id };
  }
  if (full) return null;
  const near = (id: string) => { const w = castTown(c, C, id); return w ? Math.max(Math.abs(w.x - x), Math.abs(w.y - y)) : 1e9; };
  const co = courtedOf(c)?.id;
  // (check 51d: only the town's own people come by; someone from another town comes only with a reason, as above)
  const folk = C.cast.filter((id) => id !== C.rival && id !== sp && id !== co && actorAt(c, id) && castTown(c, C, id) && (c.version < ONCE_TOWN_V || castTown(c, C, id)!.id === town.id) && t - (s.visitedT?.[id] ?? -1e9) >= (c.version >= ONCE_TOWN_V ? VISIT_AGAIN_51D : VISIT_AGAIN) && c.actorHere()?.id !== id && reach(id))
    .sort((a, b) => near(a) - near(b) || pickOf(c, 'visit', a + t, 100) - pickOf(c, 'visit', b + t, 100));
  const used = (D: Deck, who: string) => (s.used?.[D.id] ?? []).includes(who);
  const errandOf = (who: string): { id: string; D: Deck; who: string; town: string; act?: string } | null => {
    const wt = castTown(c, C, who)!.id;
    const n = wantStage(c, who), k = 'want:' + who + ':' + wantRound(c, who) + ':' + n;
    // (variety: once the last visits were all wants, someone's beat or errand comes before their want's next stage)
    const wantFirst = !ranOut(c, 'want');
    if (wantFirst && n < STAGES && !s.inst?.[k] && wantReady(c, who, n)) return { id: k, D: wantDeck(c, n, who), who, town: wt, act: String(n) };
    const b = decksFor(c, 'beat').find((D) => D.id !== 'beat.any.favour' && !used(D, who) && !playedOut(c, D, town.id) && !ranOut(c, kindOf(D)));
    if (b) return { id: b.id + ':' + who, D: b, who, town: wt };
    const a = actorAt(c, who)!;
    const vs = decksFor(c, 'visit').filter((D) => D.id !== 'visit.collect' && D.id !== 'visit.court' && !s.inst?.[D.id + ':' + who + ':' + d] && (D.id === 'visit.ask' ? !!offeredNeed(c, a) : !playedOut(c, D, town.id)));
    const v = vs.find((D) => D.id === 'visit.ask' && !ranOut(c, D.id)) ?? vs.filter((D) => !ranOut(c, kindOf(D)))[pickOf(c, 'vdeck', who + d, Math.max(1, vs.filter((D) => !ranOut(c, kindOf(D))).length))] ?? vs[0];
    if (v) return { id: v.id + ':' + who + ':' + d, D: v, who, town: wt };
    if (!wantFirst && n < STAGES && !s.inst?.[k] && wantReady(c, who, n)) return { id: k, D: wantDeck(c, n, who), who, town: wt, act: String(n) };
    return null;
  };
  // (variety: an errand of the kind the last visits all brought comes only when nobody here brings another kind)
  if (c.version >= VARIETY_V) {
    const all = folk.map((who) => errandOf(who)).filter((e): e is NonNullable<typeof e> => !!e);
    return all.find((e) => !ranOut(c, kindOf(e.D))) ?? all[0] ?? null;
  }
  for (const who of folk) {
    const wt = castTown(c, C, who)!.id;
    const n = wantStage(c, who), k = 'want:' + who + ':' + wantRound(c, who) + ':' + n;
    if (n < STAGES && !s.inst?.[k]) return { id: k, D: deckOf('beat.any.want')!, who, town: wt, act: String(n) };
    const b = decksFor(c, 'beat').find((D) => D.id !== 'beat.any.favour' && !used(D, who) && !playedOut(c, D, town.id));
    if (b) return { id: b.id + ':' + who, D: b, who, town: wt };
    const a = actorAt(c, who)!;
    const vs = decksFor(c, 'visit').filter((D) => D.id !== 'visit.collect' && D.id !== 'visit.court' && !s.inst?.[D.id + ':' + who + ':' + d] && (D.id === 'visit.ask' ? !!offeredNeed(c, a) : !playedOut(c, D, town.id)));
    const v = vs.find((D) => D.id === 'visit.ask') ?? vs[pickOf(c, 'vdeck', who + d, Math.max(1, vs.length))];
    if (v) return { id: v.id + ':' + who + ':' + d, D: v, who, town: wt };
  }
  return null;
}

/** Version 51: at home at night the spouse's want doesn't send the player out to its next door. */
export const HOME_NIGHT_V = 51;
/** Version 51: the minutes someone takes to walk from where they live to the player (ROOM_MINUTES a room, as a job's way). */
function tripMin(c: GameContext, id: string): number {
  const [ax, ay] = roomOf(id).split(',').map(Number) as [number, number], [x, y] = c.pos();
  return Math.max(Math.abs(ax - x), Math.abs(ay - y)) * ROOM_MINUTES;
}
const minWords = (c: GameContext, m: number) => (options(c, m <= 10 ? 'visit.time.moment' : m <= 20 ? 'visit.time.short' : m <= 45 ? 'visit.time.half' : m <= 75 ? 'visit.time.hour' : 'visit.time.more') ?? [''])[0]!;
/** Version 51 (typed play): a command done counts as the one a scene offered when it is the same act, however worded. */
function sameAct(c: GameContext, offered: string, done: string): boolean {
  const p = (x: string) => c.parser.parse(x).find((r) => !('error' in r)) as { verb?: string } | undefined;
  const a = p(offered)?.verb, b = p(done)?.verb;
  return !!a && a === b && (a !== 'give' || /\balms\b/.test(done) === /\balms\b/.test(offered));
}
/** The visitor's walk home: they are with the player no longer, and away from home until they are back. */
function leave(c: GameContext, I: Inst): void {
  const now = c.clock.now(), m = I.trip ?? 0;
  const g = c.store.prop(I.at, 'guest') as { id: string } | undefined;
  if (g?.id === I.who) c.record({ op: 'set', id: I.at, prop: 'guest', value: null });
  c.record({ op: 'set', id: I.who, prop: 'away', value: { from: now - 1, back: now + realMsFor(m) } });
  I.gone = true;
}
/** Version 51: visitors who really travel. A wait in a town of the home country asks someone (visitorFor); they set out, are
 * on the road for the minutes of the walk, find the player if they are still in the town, and walk home after the scene. */
/** The storyteller lets this visitor set out (off, always): a job collected and the one courted always, the rest as a
 * breather. Reads only. */
const visitLet = (c: GameContext, v: { id: string; D: Deck }) => v.id.startsWith('collect:') || v.D.id === 'visit.court' || v.D.id === 'visit.collect' || lets(c, 'release', 'visit', servesAim(c, v.D));
function comingTick(c: GameContext): Line[] {
  const s = st(c), C = circuitOf(c);
  if (!on(c) || !C) return [];
  const now = c.clock.now(), d = today(c), [x, y, z] = c.pos(), here = c.world.places.settlementAt(x, y)?.s;
  // a visit played out: the visitor walks home
  for (const I of Object.values(s.inst ?? {})) {
    if (!I.visit || I.trip === undefined || I.gone) continue;
    const g = c.store.prop(I.at, 'guest') as { id: string; until: number } | undefined;
    if (I.done || !g || g.id !== I.who || now >= g.until) leave(c, I);
  }
  // (a scene shown here this turn waits for its answer; one shown before and let pass with a wait is passed over, and
  // keeps nobody away)
  const busy = Object.values(s.inst ?? {}).some((I) => !I.done && I.at === c.key() && (c.version < PASSED_V || I.turn >= (c.player.turn ?? 0)));
  const k = s.coming;
  if (k) {
    // nobody found: they waited a while in the town, and have gone home
    if (now >= k.until) { const g = c.store.prop(k.room, 'guest') as { id: string } | undefined; if (g?.id === k.who) c.record({ op: 'set', id: k.room, prop: 'guest', value: null }); delete s.coming; return []; }
    // gone from the town they were coming to: they come all the same, find nobody, and walk home (their props say so)
    if (here?.id !== k.meet || z !== 0) { delete s.coming; return []; }
    if (waited(c)) k.waits = (k.waits ?? 0) + 1;
    if (!arrived(c, k) || busy || roadNow(c) || c.lightHere() === 'dark' || (led(c) && !k.collect)) return [];
    // they have come, and find the player where they are in the town
    if (k.room !== c.key()) c.record({ op: 'set', id: k.room, prop: 'guest', value: null });
    c.record({ op: 'set', id: c.key(), prop: 'guest', value: { id: k.who, from: Math.min(now, k.at) - 1, until: Math.max(k.until, now + realMsFor(STAY_MIN)) } });
    const D = deckOf(k.deck)!, C0 = c.version >= ARC_MORE_V && D.id.startsWith('arc.') ? circuitOf(c) : null;
    // (the content round, step 3: a visitor's turning point or crisis that brings in a neighbour has them named, as at the door)
    if (C0 && D.id.startsWith('arc.crisis.')) noteCrisis(c, k.who, wantRound(c, k.who), D.id.slice('arc.crisis'.length));
    const I = begin(c, k.id, D, k.who, k.town, k.act, C0 ? arcOther(c, C0, k.who) : undefined);
    I.visit = true; I.trip = k.m; I.at = c.key();
    if (k.job) I.job = k.job;
    s.visitAt = c.player.turn ?? 0;
    (s.visited ??= {})[k.who] = d;
    (s.visitedT ??= {})[k.who] = c.player.turn ?? 0;
    if (s.stay && !k.court && !k.collect) s.stay.n++;
    bump(c, 'visit');
    noteKind(c, D);
    if (D.role === 'beat') (s.beatTown ??= {})[k.town] = c.player.turn ?? 0;
    delete s.coming;
    noteBeat(c, 'visit', 'release');
    const p: Pending = { kind: 'deck', at: c.key(), who: k.who, day: d, opts: [], inst: k.id };
    s.pending = p;
    if (c.version >= SHOWN_V) p.shown = c.player.turn ?? 0;
    return deckLines(c, k.id, I);
  }
  if (!waited(c) || busy || c.lightHere() === 'dark' || z !== 0) return [];
  const v = visitorFor(c, C);
  if (!v || (led(c) && !v.id.startsWith('collect:'))) return [];
  // (the storyteller: someone with a reason of their own to come, a job to collect or the one courted, comes as before; the
  // others come when it lets a breather come)
  if (!visitLet(c, v)) return [];
  const m = tripMin(c, v.who), at = now + realMsFor(m), until = at + realMsFor(STAY_MIN);
  c.record({ op: 'set', id: v.who, prop: 'away', value: { from: now, back: until + realMsFor(m) } });
  c.record({ op: 'set', id: c.key(), prop: 'guest', value: { id: v.who, from: at, until } });
  const from = c.world.places.settlementAt(...(roomOf(v.who).split(',').map(Number) as [number, number]))?.s.name ?? '';
  s.coming = { id: v.id, deck: v.D.id, who: v.who, town: v.town, ...(v.act ? { act: v.act } : {}), ...(v.job ? { job: v.job } : {}), at, until, m, meet: here!.id, room: c.key(), from,
    ...(v.D.id === 'visit.court' ? { court: true } : {}), ...(v.id.startsWith('collect:') ? { collect: true } : {}) };
  const who = nameOf(c, v.who), same = from === here?.name;
  return [{ t: 'event', s: said(c, same ? 'visit.setout.near' : 'visit.setout', { who, here: here?.name ?? '', from, time: minWords(c, m) }) }];
}
/** Phase 3b: a job done for someone of the home country, and the player in one of its towns: waiting brings them for it,
 * before the way back to their door. */
nextOffers.unshift((c): Offer | null => {
  const C = circuitOf(c);
  if (!on(c) || !C || (led(c) && c.version < ONCE_TOWN_V) || c.lightHere() === 'dark') return null;
  const v = visitorFor(c, C, true);
  if (!v) return null;
  const town = c.world.places.settlementAt(...(c.pos().slice(0, 2) as [number, number]))?.s;
  return town ? { cmd: 'wait', keep: true, about: 'visit', say: phrase(c, 'visit.collect.wait', { who: nameOf(c, v.who), here: town.name }) + ' You could try: wait.' } : null;
});
/** Phase 3b: waiting in a town of the home country brings someone to the player: before a walk elsewhere (a trip to another
 * of its towns, work or a bounty further off), not before a job about to run out or one to hand in here. */
/** Check 51f: while someone is on their way to find the player in this town, no walk out of it is offered (a walk the
 * player's own work needs, kept, still is). Reads only. */
stayHooks.push((c) => {
  const k = c.version >= FAR_WAIT_V && on(c) ? st(c).coming : undefined;
  if (!k || c.lightHere() === 'dark' || led(c)) return false;
  const [x, y, z] = c.pos();
  return z === 0 && c.world.places.settlementAt(x, y)?.s.id === k.meet;
});
const visitWait = (c: GameContext): Offer | null => {
  // (version 51: someone on the way and nearly here is waited for, in the town they are coming to)
  const k = on(c) ? st(c).coming : undefined;
  if (k) {
    const [kx, ky] = c.pos(), there = c.world.places.settlementAt(kx, ky)?.s;
    const left = Math.min(k.at - c.clock.now(), realMsFor(k.m - (k.waits ?? 0) * WAIT_MIN));
    // (check 51f: someone further off is waited for too, and told how far: Sawfa set out from Sabawbrook, more than an hour
    // on foot, and the next tap walked the player away to another town)
    const far = c.version >= FAR_WAIT_V && left > realMsFor(COMING_WAIT_MIN);
    if (there?.id !== k.meet || (left > realMsFor(COMING_WAIT_MIN) && !far) || c.lightHere() === 'dark') return null;
    // (one wait at a time: with an hour or more still to go, the hours pass at other things in the town, not in waits)
    if (far && waited(c)) return null;
    if (far) return { cmd: 'wait', keep: true, about: 'visit:' + k.who, say: phrase(c, 'visit.coming.far', { who: nameOf(c, k.who), from: k.from || 'their home', time: minWords(c, Math.ceil(left / realMsFor(1))) }) + ' You could try: wait.' };
    return { cmd: 'wait', keep: true, about: 'visit:' + k.who, say: said(c, 'visit.coming', { who: nameOf(c, k.who) }) + ' You could try: wait.' };
  }
  // (the core loop: while the day's place lies elsewhere, nobody new comes to a wait here)
  if (held(c, 'visit')) return null;
  const C = circuitOf(c), v0 = C && on(c) ? visitorFor(c, C) : null, v = v0 && visitLet(c, v0) ? v0 : null;
  // (check 51d: walking with someone found, the one waiting for them may come for them here: led, only that visitor)
  if (!on(c) || !C || !v || (led(c) && !(c.version >= ONCE_TOWN_V && v.id.startsWith('collect:'))) || c.lightHere() === 'dark') return null;
  // (check 51d: of an evening with a night at home to come, home comes first)
  if (c.version >= ONCE_TOWN_V && homeTonight(c)) return null;
  if ((c.player.quests ?? []).some((q) => q.state === 'open' && (q.until - c.clock.now() < realMsFor(DAY_MIN) || q.home === c.key()))) return null;
  const town = c.world.places.settlementAt(...(c.pos().slice(0, 2) as [number, number]))?.s;
  return town ? { cmd: 'wait', keep: true, about: 'visit', say: (c.version >= WORDS_V ? said(c, 'visit.wait', { here: town.name }) : phrase(c, 'visit.wait', { here: town.name }, pickOf(c, 'vw', String(c.player.turn ?? 0), 3))) + ' You could try: wait.' } : null;
};
nextOffers.splice(1, 0, visitWait);
/** A walk elsewhere that something earlier offers (a destiny's next town, an act's) waits for the visitor first (from check
 * 51d any walk, pressed or not: with two visitors a stay at most, the walk is only put off a turn or two). */
let ahead = false;
const beforeWalk = (c: GameContext): Offer | null => {
  if (ahead || !on(c)) return null;
  const v = visitWait(c);
  if (!v) return null;
  ahead = true;
  try {
    for (const h of [...readyOffers, ...nextOffers]) { if (h === visitWait) continue; const o = h(c, null); if (o) { const C = circuitOf(c), vid = C ? visitorFor(c, C)?.id ?? '' : '', court = vid.startsWith('visit.court:') || (c.version >= ONCE_TOWN_V && vid.startsWith('collect:')); return /^(travel|go |press on)/.test(o.cmd) && (!o.keep || court || c.version >= ONCE_TOWN_V) ? v : null; } }
    return null;
  } finally { ahead = false; }
};
readyOffers.unshift(beforeWalk);

/** The scene waiting where the player stands, if any (worked out each turn; nothing written). */
/** Check 51d: the one courted, met on a day not yet spent with them, is wooed before any scene with them: a want at their
 * door or the rival's doing took every visit to them, and the wedding came 130 turns later. */
function sceneHere(c: GameContext): Pending | null {
  const p = sceneHere0(c);
  if (!p || c.version < ONCE_TOWN_V || aimOf(c) !== 'lineage') return p;
  const co = courtedOf(c), w = co ? hh(c)?.wooed?.[co.id] : undefined;
  // (check 51f: a scene with them already begun is played out first: its next answer was offered and then refused)
  const begun = c.version >= SHOWN_V && p.kind === 'deck' && !!p.inst && (st(c).inst?.[p.inst]?.beat ?? 'a') !== 'a';
  return co && w && !begun && (p.who === co.id || p.other === co.id) && w.last !== today(c) && c.actorHere()?.id === co.id ? null : p;
}
/** The storyteller's class for a deck's scene (engine/story.ts): a set piece or a dear way is the act's own, a setback or
 * the rival's doing builds, a visit lets go, the rest are choices. */
/** The storyteller: one of a deck's answers brings the aim's next step nearer (a deed for renown or power's service,
 * coin for wealth, practice for skill, a study or practice for artistry, courting or the household for lineage). Reads only. */
export function servesAim(c: GameContext, D: Deck | undefined): boolean {
  const id = aimOf(c);
  if (!D || !id) return false;
  const want = (e: Eff | undefined): boolean => !!e && (id === 'renown' ? !!e.deed : id === 'power' ? !!(e.deed || e.stand || e.point)
    : id === 'wealth' ? (e.coin ?? 0) > 0 || (e.later ?? 0) > 0 : id === 'skill' ? !!e.practise || !!e.point
    : id === 'artistry' ? !!e.study || !!e.practise : id === 'lineage' ? !!(e.woo || e.sooner || e.spouse || e.courted) : false);
  return Object.values(D.beats).some((os) => os.some((o) => want(o.eff)));
}
function deckCls(D: Deck | undefined, id: string, c?: GameContext): { cls: Cls; aim: boolean } {
  const r = D?.role;
  if (c && storyOn(c) && r !== 'visit' && (r === 'beat' || r === undefined || !['piece', 'climax', 'setback', 'costly', 'rival'].includes(r)) && servesAim(c, D)) return { cls: 'choice', aim: true };
  // (a scene of the destiny aimed at serves it: its answers practise, point to work, woo or add to a stand)
  if (c && D?.d && D.d === aimOf(c) && (r === 'beat' || r === 'visit')) return { cls: 'choice', aim: true };
  if (r === 'piece' || r === 'climax' || id.startsWith('climax:')) return { cls: 'peak', aim: true };
  if (r === 'setback' || r === 'costly') return { cls: 'build', aim: true };
  if (r === 'rival') return { cls: 'build', aim: true };
  if (r === 'visit') return { cls: 'release', aim: false };
  return { cls: 'choice', aim: false };
}
/** Version 51, the storyteller: a scene not yet begun comes only when the storyteller lets it (off, always). One already
 * shown goes on. */
function gate(c: GameContext, p: Pending | null, cls: Cls, kind: string, aim = false): Pending | null {
  if (!p) return null;
  p.cls = cls; p.bkind = kind; p.aim = aim;
  if (!storyOn(c)) return p;
  const was = st(c).pending;
  if (was && was.kind === p.kind && was.at === p.at && was.who === p.who && (was.inst ?? '') === (p.inst ?? '')) return p;
  return lets(c, cls, kind, aim) ? p : null;
}
function sceneHere0(c: GameContext): Pending | null {
  if (!on(c) || c.pos()[2] !== 0) return null;
  const s = st(c), key = c.key(), d = today(c), t = c.player.turn ?? 0;
  let g: Pending | null;
  // (check 51f: a trip's stop is answered in the dark too, since it was shown there)
  if (c.version >= SHOWN_V && s.trav && s.trav.at === key && !s.trav.done) return { kind: 'trav', at: key, who: s.trav.id, day: d, opts: [] };
  if (c.lightHere() === 'dark') return null;
  if (s.trav && s.trav.at === key && !s.trav.done) return { kind: 'trav', at: key, who: s.trav.id, day: d, opts: [] };
  for (const [id, I] of Object.entries(s.inst ?? {})) if (!I.done && I.at === key) return { kind: 'deck', at: key, who: I.who, day: d, opts: [], inst: id };
  // (no new scene while someone walks with the player: the way on is theirs)
  if (led(c)) return null;
  const h = hh(c), sp = h?.spouse, C = circuitOf(c);
  if (sp && C && aimOf(c) === 'lineage') {
    const w = wantOf(c, C, sp.actor);
    const wp = w && wantPlace(c, w, sp);
    if (w && wp && wp.at === key && !wantWaits(c, w)) {
      if ((g = gate(c, { kind: 'want', at: key, who: wp.who, day: d, step: w.step, opts: w.step === 0 ? ['ask', 'trade'] : w.step === 1 ? ['plainly', 'stories', 'gift'] : ['tell', 'quiet'] }, 'choice', 'spouse-want', true))) return g;
    }
    if (key === sp.at && c.actorHere()?.id === sp.actor && (s.played?.home ?? -1) !== d) {
      const away = t - (s.lastHome ?? -1e9) >= AWAY_TURNS, evening = c.phase() === 'dusk' || c.phase() === 'night';
      if ((away || evening) && (g = gate(c, { kind: 'home', at: key, who: sp.actor, day: d, opts: ['sit', 'listen', 'neighbours'] }, 'release', 'home'))) return g;
    }
  }
  // someone of the cast at their own door, at work on what they want (once at each stage of it)
  const at = c.actorHere();
  if (C && at && C.cast.includes(at.id) && at.id !== C.rival && at.id !== sp?.actor && castTown(c, C, at.id)) {
    const n = wantStage(c, at.id), k = 'want:' + at.id + ':' + wantRound(c, at.id) + ':' + n;
    if (n < STAGES && !s.inst?.[k] && wantReady(c, at.id, n) && t - (s.last ?? -1e9) >= 1 && (g = gate(c, { kind: 'deck', at: key, who: at.id, day: d, opts: [], inst: 'new:' + k }, 'choice', 'door'))) return g;
  }
  // the rival at the door of the one being courted, a day in two
  const co = C?.rival && aimOf(c) === 'lineage' ? courtedOf(c) : null;
  if (co && key === co.at && rivalActs(c, d) && d - (s.rivalAct?.['rival.lineage'] ?? -1e9) >= RIVAL_GAP && (g = gate(c, { kind: 'deck', at: key, who: co.id, day: d, opts: [], inst: 'new:rival.lineage:' + d }, 'build', 'rival', true))) return g;
  // the core loop, items 3 and 4: a scene another system places here (a holding's trouble, an expedition's end)
  for (const h of placeScenes) {
    const ps = h(c);
    if (ps && !s.inst?.['place:' + ps.id] && (g = gate(c, { kind: 'deck', at: key, who: ps.who, day: d, opts: [], inst: 'new:place:' + ps.id }, 'choice', 'place'))) return g;
  }
  // the place of a job: something more to do there (once a job)
  const site = siteHere(c);
  if (site && (g = gate(c, { kind: 'deck', at: key, who: site.actor, day: d, opts: [], inst: 'new:site:' + site.id }, 'choice', 'site'))) return g;
  // someone who comes to the player waiting in a town of the home country
  if (C && lastCmd(c) === 'wait' && c.version < TRAVEL_VISIT_V) { const v = visitorFor(c, C); if (v) return { kind: 'deck', at: key, who: v.who, day: d, opts: [], inst: 'new:visit:' + v.id }; }
  if (C) {
    const dk = deckHere(c, C), dc = dk ? deckCls(dk.D, dk.id, c) : null;
    if (dk && dk.D.role !== 'beat' && dk.D.role !== 'rival' && (g = gate(c, { kind: 'deck', at: key, who: dk.who, day: d, opts: [], inst: 'new:' + dk.id }, dc!.cls, dk.D.role === 'climax' ? 'climax' : dk.D.id.split(':')[0]!, dc!.aim))) return g;
    const tsn = townScene(c, C); if (tsn && (g = gate(c, tsn, tsn.kind === 'rivaljob' ? 'build' : 'choice', tsn.kind, tsn.kind === 'rivaljob'))) return g;
    if (dk && (g = gate(c, { kind: 'deck', at: key, who: dk.who, day: d, opts: [], inst: 'new:' + dk.id }, dc!.cls, dk.D.id.split(':')[0]!, dc!.aim))) return g;
  }
  // the rival, met in their own town on a day they are in: the act's setback, played (one a few days at most)
  if (C?.rival && c.actorHere()?.id === C.rival && d - (s.rivalDay ?? -1e9) >= 3) return gate(c, { kind: 'rival', at: key, who: C.rival, day: d, opts: ['answer', 'shrug', 'outdo'] }, 'build', 'rival', true);
  return null;
}
/** Begins the deck's scene a pending `new:` names (once it is shown). */
function started(c: GameContext, p: Pending): string | null {
  if (!p.inst?.startsWith('new:')) return p.inst ?? null;
  const C = circuitOf(c)!, s = st(c);
  const id = p.inst.slice(4);
  if (id.startsWith('site:')) {
    const q = (c.player.quests ?? []).find((x) => 'site:' + x.id === id);
    if (!q) return null;
    const I = begin(c, id, deckOf('site.any')!, q.actor, castTown(c, C, q.actor)?.id ?? '', SITE_TYPES[q.type] ?? 'any');
    I.job = q.id;
    bump(c, 'site');
    return id;
  }
  if (id.startsWith('visit:')) {
    const v = visitorFor(c, C);
    if (!v || 'visit:' + v.id !== id) return null;
    if (v.D.id.startsWith('arc.crisis.')) noteCrisis(c, v.who, wantRound(c, v.who), v.D.id.slice('arc.crisis'.length));
    const I = begin(c, v.id, v.D, v.who, v.town, v.act, v.D.id === 'arc.turn' || c.version >= ARC_MORE_V && v.D.id.startsWith('arc.') ? arcOther(c, C, v.who) : undefined);
    I.visit = true;
    if (v.job) I.job = v.job;
    s.visitAt = c.player.turn ?? 0;
    (s.visited ??= {})[v.who] = today(c);
    (s.visitedT ??= {})[v.who] = c.player.turn ?? 0;
    // (check 51d: someone with a reason of their own to come, a job to collect or the one courted, is not one of the stay's visitors)
    if (s.stay && !(c.version >= ONCE_TOWN_V && (v.D.id === 'visit.collect' || v.D.id === 'visit.court'))) s.stay.n++;
    bump(c, 'visit');
    noteKind(c, v.D);
    if (v.D.role === 'beat') (s.beatTown ??= {})[v.town] = c.player.turn ?? 0;
    return v.id;
  }
  if (id.startsWith('place:')) {
    for (const h of placeScenes) { const ps = h(c); const D = ps && 'place:' + ps.id === id ? deckOf(ps.deck) : undefined; if (ps && D) { begin(c, id, D, ps.who, ps.town, ps.act); return id; } }
    return null;
  }
  if (id.startsWith('want:')) {
    const n = id.split(':').pop()!, D = wantDeck(c, Number(n), p.who);
    if (D.id.startsWith('arc.crisis.')) noteCrisis(c, p.who, wantRound(c, p.who), D.id.slice('arc.crisis'.length));
    begin(c, id, D, p.who, castTown(c, C, p.who)?.id ?? '', n, c.version >= ARC_V && (n === '1' || c.version >= ARC_MORE_V && n === '2') ? arcOther(c, C, p.who) : undefined); return id;
  }
  if (id.startsWith('rival.lineage:')) { begin(c, id, deckOf('rival.lineage')!, p.who, squareOf(c, ...(roomOf(p.who).split(',').map(Number) as [number, number]))?.id ?? '', undefined); (s.rivalAct ??= {})['rival.lineage'] = p.day; return id; }
  const dk = deckHere(c, C);
  if (!dk || dk.id !== id) return null;
  begin(c, id, dk.D, dk.who, dk.town, dk.act, dk.other);
  if (dk.D.role === 'rival') (s.rivalAct ??= {})[dk.D.id] = p.day;
  if (dk.D.id === 'rival.wealth') s.undercut = { town: dk.town, day: p.day };
  if (dk.D.role === 'beat' || dk.D.role === 'rival') (s.beatTown ??= {})[dk.town] = c.player.turn ?? 0;
  if (dk.D.role === 'costly') s.costlyAt = c.player.turn ?? 0;
  s.queue = (s.queue ?? []).filter((k) => k !== id);
  return id;
}

/** A destiny just fulfilled: the choice of the next road is the turn's, so a visitor on the way waits a turn. */
function roadNow(c: GameContext): boolean {
  const d = (c.player as { destiny?: { id?: string; reached?: Record<string, number> } }).destiny;
  const a = (c.player as { acts?: { road?: number } }).acts;
  // (#450: the choice of the next road waits only on the turn it is shown, or the one after; before, a road the player
  // never typed kept every visitor from arriving for the rest of the run, since the chosen destiny stays reached)
  if (c.version >= ARRIVE_V) { const r = d?.id ? d.reached?.[d.id] : undefined, t = c.player.turn ?? 0; return r !== undefined && (t - r <= 1 || a?.road === t); }
  return !!d?.id && d.reached?.[d.id] !== undefined && (a?.road === undefined || a.road === (c.player.turn ?? 0));
}
/** Version 51: someone come to see the player is in the room with them, and said to be. */
function guestLine(c: GameContext): Line[] {
  if (c.version < TRAVEL_VISIT_V || !on(c)) return [];
  const id = guestHere(c.store, c.key(), c.clock.now());
  if (!id || c.actorHere()?.id === id) return [];
  const town = c.world.places.settlementAt(...(roomOf(id).split(',').map(Number) as [number, number]))?.s.name ?? '';
  return [{ t: 'npc', s: phrase(c, 'visit.here', { who: nameOf(c, id), from: town }) }];
}
function present(c: GameContext): Line[] {
  const C = circuitOf(c), s = st(c);
  const after = on(c) && C ? aftermaths(c, C) : [];
  // (fun across 5,000 turns: a visitor who came this turn is the scene answered next; another scene standing here, a
  // quarrel in the square, waits, or its lines would take the visitor's answer)
  const cameNow = c.version >= ARRIVE_V && s.pending?.shown === (c.player.turn ?? 0) && s.pending.kind === 'deck' && !!s.pending.inst && !!s.inst?.[s.pending.inst]?.visit && !s.inst[s.pending.inst]!.done;
  if (cameNow) return after;
  const p = sceneHere(c);
  if (!p) { delete s.pending; return after; }
  const was = s.pending, fresh = !was || was.kind !== p.kind || was.at !== p.at || was.who !== p.who || (was.inst ?? '') !== (p.inst ?? '');
  s.pending = p;
  if (c.version >= SHOWN_V) p.shown = c.player.turn ?? 0;
  // (the storyteller: a scene begun is a beat; a deck's scene is noted as it begins, below)
  if (fresh && p.kind !== 'deck' && p.kind !== 'trav' && p.cls) noteBeat(c, p.bkind ?? p.kind, p.cls, p.aim ? actNow(c)?.act.id : undefined);
  if (p.kind === 'trav') return s.trav!.problem === 'beast' ? (s.trav!.turn === (c.player.turn ?? 0) ? after : [...after, { t: 'suggest', s: phrase(c, 'trip.beast.still', { it: s.trav!.it }), opts: ['choose leave'] }]) : [...after, ...travLines(c, s.trav!)];
  if (p.kind === 'deck') {
    const isNew = !!p.inst?.startsWith('new:');
    const id = started(c, p);
    const I = id ? s.inst?.[id] : undefined;
    if (!id || !I) { delete s.pending; return after; }
    if (isNew && p.cls) noteBeat(c, p.bkind ?? I.deck, p.cls, deckOf(I.deck)?.role === 'climax' ? I.act : p.aim ? actNow(c)?.act.id : undefined);
    p.inst = id;
    return [...after, ...deckLines(c, id, I)];
  }
  const a = actorAt(c, p.who), who = a ? firstName(a.name) : 'them';
  const sp = hh(c)?.spouse;
  const f = { who, spouse: sp ? firstName(sp.name) : who, rival: C?.rival ? firstName(actorAt(c, C.rival)?.name ?? 'your rival') : 'your rival' };
  let setup: string, ask: string;
  if (p.kind === 'home') { setup = phrase(c, 'scene.home.' + pickOf(c, 'home', String(p.day), 3), f); ask = phrase(c, 'scene.home.ask', f); }
  else if (p.kind === 'want') { const w = st(c).want!; const ally = actorAt(c, w.ally); setup = phrase(c, 'scene.want.' + w.kind + '.' + p.step, { ...f, ally: ally ? firstName(ally.name) : 'someone' }); ask = phrase(c, 'scene.want.ask.' + p.step, f); }
  else if (p.kind === 'rivaljob') { setup = phrase(c, 'scene.rivaljob', f); ask = phrase(c, 'scene.rivaljob.ask', f); }
  else if (p.kind === 'quarrel') { const b = actorAt(c, p.other!); const g = { ...f, other: b ? firstName(b.name) : 'their neighbour' }; { const qk = 'scene.quarrel.' + (['rival', 'debt', 'envy'][p.step ?? 0] ?? 'rival'); setup = phrase(c, c.version >= ONCE_TOWN_V && has(c, qk + '.first') ? qk + '.first' : qk, g); } ask = phrase(c, 'scene.quarrel.ask', g); }
  else { setup = phrase(c, 'scene.rival.' + (aimOf(c) ?? 'any'), f, timesOf(c, 'rival')); ask = phrase(c, 'scene.rival.ask', f); }
  return [...after, { t: 'text', s: setup }, { t: 'suggest', s: ask, opts: drawn(c, p.kind + ':' + p.who + ':' + p.day, p.opts.map((o) => 'choose ' + o)) }];
}
/** Version 51, the storyteller (Part 3): a scene's answers are shown in an order drawn for the scene, so the same answer is
 * not always the first (the order is all that changes: every answer and what it does stay as they are). Off, as they are. */
function drawn(c: GameContext, key: string, opts: string[]): string[] {
  if (!storyOn(c) || opts.length < 2) return opts;
  return opts.map((o, i) => ({ o, k: draw(c.world.S, 'story', c.player.id, 'order:' + key + ':' + o) + (o.startsWith('choose ') ? 0 : -1 - i) })).sort((a, b) => a.k - b.k).map((x) => x.o);
}

const told = (c: GameContext, id: string, f: Record<string, string> = {}, n = 0): Line => ({ t: 'text', s: phrase(c, id, f, n) });

/** Plays the answer chosen in a deck's scene. */
function deckChoose(c: GameContext, id: string, word: string): Line[] {
  const s = st(c), I = s.inst![id]!, D = deckOf(I.deck)!;
  const opt: DOpt | undefined = D.beats[I.beat]!.find((o) => o.w === word);
  if (!opt) { const ws = D.beats[I.beat]!.map((o) => o.w); return [{ t: 'suggest', s: phrase(c, 'scene.which', { list: ws.join(', ') }), opts: ws.map((o) => 'choose ' + o) }]; }
  const chance = c.version >= CONSEQ_V && I.deck === 'beat.any.want' && word === 'help' ? helpChance(c) : opt.chance;
  const ok = chance === undefined || draw(c.world.S, 'scene', c.player.id, 'chance:' + id + ':' + word) < chance;
  const out: Line[] = [], f = wordsFor(c, I);
  const mid: Line[] = [];
  // (second plan: the want's kind as the scene showed it, before the help moves it on to the next want)
  const kind0 = I.deck === 'beat.any.want' ? wantKind(c, I.who) : '';
  if (!run(c, id, I, ok ? opt.eff : opt.fail ?? {}, mid)) return [{ t: 'text', s: phrase(c, 'deck.poor', f) }];
  const pid = D.role === 'piece' ? (has(c, 'deck.piece.' + D.d + '.' + I.act + '.' + word) ? 'deck.piece.' + D.d + '.' + I.act + '.' + word : 'deck.piece.' + D.d + '.' + word)
    : D.role === 'setback' ? (has(c, 'deck.setback.' + D.d + '.' + I.act + '.' + word) ? 'deck.setback.' + D.d + '.' + I.act + '.' + word : 'deck.setback.' + D.d + '.' + word)
    : D.role === 'costly' ? 'deck.costly.wait' : D.role === 'climax' ? (has(c, 'deck.climax.' + D.d + '.' + word) ? 'deck.climax.' + D.d + '.' + word : 'deck.climax.' + word) : 'deck.' + D.id + '.' + I.beat + '.' + word + (ok ? '' : '.fail');
  // (check 51d: once there is a child, words that look forward to one have words of their own)
  const kid = c.version >= ONCE_TOWN_V && (hh(c)?.children ?? []).length > 0 && has(c, pid + '.kids');
  // (version 51: help with a want is told as that work, which the scene just named, in words that change from one time to the next)
  const work = !kid && c.version >= PASSED_V && I.deck === 'beat.any.want' && (word === 'help' || (c.version >= WAYS_V && word === 'day')) && ok ? 'deck.' + D.id + '.' + I.beat + '.help.' + (c.version >= WAYS_V ? kind0 : wantKind(c, I.who)) + '.' + (I.act ?? '0') : '';
  const paid = c.version >= WAYS_V && I.deck === 'beat.any.want' && word === 'pay' ? 'fund.done.' + kind0 : '';
  out.push({ t: 'text', s: paid && has(c, paid) ? phrase(c, paid, { ...f, price: money(WANT_PAY, localCurrency(c)) }) : work && has(c, work) ? phrase(c, work, f, I.v + (c.player.turn ?? 0)) + (word === 'day' ? ' ' + phrase(c, 'deck.beat.any.want.a.day', f) : '') : phrase(c, kid ? pid + '.kids' : pid, f, I.v) }, ...mid);
  noteScene(c, id, word);
  // (a want's last stage helped through ends on what they offer for it; the stages before go on as before)
  const ends = opt.next === 'c' && I.deck === 'beat.any.want' && id.startsWith('want:') && wantStage(c, I.who) < STAGES && String(wantRound(c, I.who)) === id.split(':')[2];
  if (opt.next && !ends) { I.beat = opt.next; I.turn = c.player.turn ?? 0; out.push(...deckLines(c, id, I)); return out; }
  I.done = { w: word, ok, turn: c.player.turn ?? 0, ...(opt.eff.promise && ok ? { promise: opt.eff.promise, base: promised(c, opt.eff.promise) } : {}) };
  if (D.role === 'costly') delete s.inst![id];
  // (the one the scene was with, standing here: a word with them comes next, since they may have work)
  const a = c.actorHere();
  if (a && a.id === I.who && !(circuitOf(c)?.met?.[a.id] === today(c)) && parsesNow(c, 'talk to ' + firstName(a.name).toLowerCase())) out.push({ t: 'suggest', s: phrase(c, 'deck.then.talk', { who: firstName(a.name) }), opts: ['talk to ' + firstName(a.name).toLowerCase()] });
  return out;
}

/** Round 33: the hour's help with a want can go wrong; the better the player's craft, the likelier it holds. */
export const HELP_BASE = 0.7, HELP_SKILL = 0.05, HELP_MAX = 0.95;
function helpChance(c: GameContext): number {
  return Math.min(HELP_MAX, HELP_BASE + HELP_SKILL * skillLevel(c.registry, c.player, 'craft'));
}
/** What settling a debt between two of the cast costs (tie.debt's `settle`, its `coin`). */
const TIE_COIN = 12;
/** The grown child the heir's question is about: the heir, else the eldest grown. */
function heirName(c: GameContext): string | undefined {
  const h = hh(c), ks = (h?.children ?? []).filter((k) => k.grown);
  return (ks.find((k) => k.name === h?.heir) ?? ks.sort((a, b) => a.born - b.born)[0])?.name.split(' ')[0];
}
/** Wants the rival took up in a town because the player held back (read by systems/sway.ts). */
export const rivalWonIn = (c: GameContext, town: string) => st(c).rivalWon?.[town] ?? 0;
const pairOf = (a: string, b: string) => 'tie:' + [a, b].sort().join('|');
/** Round 33, people who remember: a tie between two of the cast, just spoken of, is a scene to step into (unless the one
 * speaking has a need of their own to put, which comes first). Once chosen, the tie is told as settled. */
function tieScene(c: GameContext, a: Actor, T: { other: string; kind: string }): Line[] {
  if (!on(c) || c.version < CONSEQ_V || !circuitOf(c) || offeredNeed(c, a)) return [];
  const D = deckOf('tie.' + T.kind + tieVariant(c, a.id, T.other, T.kind)) ?? deckOf('tie.' + T.kind);
  if (!D) return [];
  const s = st(c), id = pairOf(a.id, T.other), was = s.inst?.[id];
  if (was && !(was.done?.w === 'left' && was.day !== today(c))) return [];
  const I = begin(c, id, D, a.id, townOfId(c, a.id) ?? '', undefined, T.other);
  s.pending = { kind: 'deck', at: c.key(), who: a.id, day: today(c), opts: [], inst: id, shown: c.player.turn ?? 0 };
  return deckLines(c, id, I);
}
tieHooks.push(tieScene);
// (told by either of the pair: a side taken is the other side from where the other stands)
const FLIP: Record<string, string> = { back: 'other', other: 'back', praise: 'warn', warn: 'praise' };
tieDone.push((c, a, other) => {
  const I = st(c).inst?.[pairOf(a, other)];
  if (!I?.done || I.done.w === 'left') return undefined;
  return (I.who === a ? I.done.w : FLIP[I.done.w] ?? I.done.w) + (I.done.ok ? '' : '.fail');
});
/** Round 33: the grown child's question at the door, with answers (the heir's road, read by systems/kin.ts). */
grownHooks.push((c) => {
  const sp = hh(c)?.spouse, D = deckOf('home.heir');
  if (!on(c) || c.version < CONSEQ_V || !sp || !D || st(c).inst?.['home.heir']) return [];
  const s = st(c), I = begin(c, 'home.heir', D, sp.actor, '');
  s.pending = { kind: 'deck', at: c.key(), who: sp.actor, day: today(c), opts: [], inst: 'home.heir', shown: c.player.turn ?? 0 };
  return deckLines(c, 'home.heir', I);
});

/** Check 51f: a scene shown on the turn before is still answered, though the hour or the day has turned since (a want
 * shown at the courted one's door just before midnight, a trip's stop as dark comes on). Reads only. */
export const SHOWN_V = 51;
function shownLast(c: GameContext): Pending | null {
  const s = st(c), p = s.pending;
  if (!(c.version >= SHOWN_V && p && p.at === c.key() && p.shown !== undefined && (c.player.turn ?? 0) - p.shown <= 1)) return null;
  // (only while what it shows is still there to answer: a trip's stop not yet met, a deck's scene not yet played out)
  if (p.kind === 'trav') return s.trav && s.trav.at === p.at && !s.trav.done ? p : null;
  if (p.kind === 'deck') return p.inst && (s.inst?.[p.inst] ? !s.inst[p.inst]!.done : p.inst.startsWith('new:')) ? p : null;
  return p;
}
/** Plays the answer chosen. */
function choose(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return [{ t: 'text', s: 'There is nothing to choose here.' }];
  // (check 51f: the scene shown last is the one answered: a visitor who came over while a door scene stood here had their
  // answer taken for the door's, "Choose one: help, how, later")
  const s = st(c), p = (c.version >= SHOWN_V ? shownLast(c) : null) ?? sceneHere(c) ?? shownLast(c);
  const word = i.text.toLowerCase().replace(/^to\s+/, '').trim().split(/\s+/)[0] ?? '';
  if (!p) return [{ t: 'text', s: 'There is nothing to choose here.' }];
  if (p.kind !== 'trav' || s.trav?.problem !== 'beast') (c.player.tally ??= {})['scene'] = ((c.player.tally ??= {})['scene'] ?? 0) + 1;
  if (p.kind === 'trav') return travChoose(c, s.trav!, word);
  if (p.kind === 'deck') {
    const id = started(c, p);
    if (!id || !s.inst?.[id]) return [{ t: 'text', s: 'There is nothing to choose here.' }];
    const out = deckChoose(c, id, word);
    // (check 51f: the next beat it shows is answered next turn, as any scene shown is)
    if (c.version >= SHOWN_V && !s.inst[id]?.done) { s.pending = { ...p, inst: id }; s.pending.shown = c.player.turn ?? 0; }
    return out;
  }
  if (!p.opts.includes(word)) return [{ t: 'suggest', s: phrase(c, 'scene.which', { list: p.opts.join(', ') }), opts: p.opts.map((o) => 'choose ' + o) }];
  const a = actorAt(c, p.who), who = a ? firstName(a.name) : 'them';
  const C = circuitOf(c), sp = hh(c)?.spouse, h = hh(c);
  const f = { who, spouse: sp ? firstName(sp.name) : who };
  (s.played ??= {});
  noteScene(c, p.kind, word);
  const out: Line[] = [];
  if (p.kind === 'home') {
    s.played.home = p.day; s.lastHome = c.player.turn ?? 0;
    const n = timesOf(c, 'home.' + word); bump(c, 'home.' + word);
    if (word === 'sit') {
      like(c, p.who, 4);
      // (of an evening, the night is counted as one spent at home, as sleeping there would)
      if (h && (c.phase() === 'dusk' || c.phase() === 'night')) { const ns = (h.nights ??= []); if (!ns.includes(p.day) && ns.length < 3) ns.push(p.day); }
      out.push(told(c, 'scene.home.sit', f, n));
    } else if (word === 'listen') {
      like(c, p.who, 2);
      const w = C && sp ? wantOf(c, C, sp.actor) : undefined;
      const ally = w && actorAt(c, w.ally);
      out.push(told(c, w && ally && w.done === undefined ? 'scene.home.listen.' + w.kind : 'scene.home.listen', { ...f, ally: ally ? firstName(ally.name) : '' }, n));
    } else {
      // a neighbour with work, pointed to (the way is shown as any person's is)
      const nb = C?.cast.map((id) => actorAt(c, id)).find((x) => x && x.id !== p.who && offeredNeed(c, x));
      if (nb) { c.player.aim = { name: nb.name, at: roomOf(nb.id) } as typeof c.player.aim; out.push(told(c, 'scene.home.neighbour', { ...f, them: firstName(nb.name) }, n)); }
      else out.push(told(c, 'scene.home.quiet', f, n));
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
      out.push(told(c, 'scene.want.' + word, g), told(c, c.version >= ONCE_TOWN_V && (hh(c)?.children ?? []).length && has(c, 'scene.want.done.kids') ? 'scene.want.done.kids' : 'scene.want.done', g));
      recordDeed(c, 'kin', sp ? sp.name : who);
    }
    // (a step that didn't go today waits for tomorrow: home and a night's sleep are what is offered meanwhile)
    if (w.done === undefined && s.played['want' + w.step] === p.day && sp) out.push({ t: 'dim', s: phrase(c, 'scene.want.tomorrow', { spouse: firstName(sp.name) }) });
  } else if (p.kind === 'rivaljob' || p.kind === 'quarrel') {
    (s.town ??= {})[p.town!] = c.player.turn ?? 0;
    const C2 = circuitOf(c), r = C2?.rival ? actorAt(c, C2.rival) : null, b = p.other ? actorAt(c, p.other) : null;
    const g = { ...f, rival: r ? firstName(r.name) : 'your rival', other: b ? firstName(b.name) : '' };
    if (p.kind === 'rivaljob') {
      // (kept as a played scene, so the same doing isn't played twice and what came of it is told on coming back)
      const k = 'rivaljob:' + p.who + ':' + (s.taken?.[p.who] ?? p.day);
      (s.inst ??= {})[k] = { deck: 'rivaljob', who: p.who, town: p.town!, at: p.at, beat: 'a', v: 0, turn: c.player.turn ?? 0, day: p.day, done: { w: word, ok: true, turn: c.player.turn ?? 0 } };
      if (word === 'help') { like(c, p.who, 4); helpCast(c, p.who, 'scene'); out.push(told(c, 'scene.rivaljob.help', g)); }
      else if (word === 'confront') { like(c, p.who, 2); if (C2?.rival) like(c, C2.rival, -3); out.push(told(c, 'scene.rivaljob.confront', g)); }
      else { like(c, p.who, -1); out.push(told(c, 'scene.rivaljob.leave', g)); }
    } else {
      const na = firstName(a?.name ?? '').toLowerCase();
      (s.quarrels ??= {})[[p.who, p.other!].sort().join('|')] = word;
      if (word === 'peace') {
        const ok = draw(c.world.S, 'scene', c.player.id, 'peace:' + p.day + ':' + p.who) < 0.55;
        like(c, p.who, ok ? 3 : -1); if (p.other) like(c, p.other, ok ? 3 : -1);
        out.push(told(c, ok ? 'scene.quarrel.mended' : 'scene.quarrel.worse', g));
        (s.inst ??= {})['quarrel:' + p.who + ':' + p.other] = { deck: 'quarrel', who: p.who, other: p.other, town: p.town!, at: p.at, beat: 'a', v: 0, turn: c.player.turn ?? 0, day: p.day, done: { w: 'peace', ok, turn: c.player.turn ?? 0 } };
      } else {
        const side = word === na ? p.who : p.other!, against = side === p.who ? p.other! : p.who;
        like(c, side, 4); like(c, against, -2); helpCast(c, side, 'scene');
        const sa = actorAt(c, side), sb = actorAt(c, against);
        out.push(told(c, 'scene.quarrel.side', { who: sa ? firstName(sa.name) : '', other: sb ? firstName(sb.name) : '' }));
        // (check 51d: siding with or against your own spouse, or the one you court, is felt at home)
        const dear = c.version >= ONCE_TOWN_V ? hh(c)?.spouse?.actor ?? courtedOf(c)?.id : undefined;
        if (dear && (dear === side || dear === against)) {
          like(c, dear, dear === against ? -3 : 2);
          out.push(told(c, dear === against ? 'scene.quarrel.dear.against' : 'scene.quarrel.dear.with', { dear: nameOf(c, dear), other: nameOf(c, dear === against ? side : against) }));
        }
        (s.inst ??= {})['quarrel:' + p.who + ':' + p.other] = { deck: 'quarrel', who: side, other: against, town: p.town!, at: p.at, beat: 'a', v: 0, turn: c.player.turn ?? 0, day: p.day, done: { w: 'side', ok: true, turn: c.player.turn ?? 0 } };
      }
    }
  } else {
    s.rivalDay = p.day;
    const r = actorAt(c, p.who), n = timesOf(c, 'rival.' + word);
    bump(c, 'rival'); bump(c, 'rival.' + word);
    if (word === 'answer') {
      // words in the square: the townsfolk who hear it think better of you, the rival worse
      like(c, p.who, -3);
      const C2 = circuitOf(c), here = c.key();
      for (const id of C2?.cast ?? []) { const x = actorAt(c, id); if (x && id !== p.who && roomOf(id).split(',').slice(0, 2).join(',') !== here && Math.abs(Number(roomOf(id).split(',')[0]) - c.pos()[0]) <= 3) like(c, id, 2); }
      out.push(told(c, 'scene.rival.answered', { who: r ? firstName(r.name) : who }, n));
    } else if (word === 'outdo') {
      out.push(told(c, 'scene.rival.outdo.' + (aimOf(c) ?? 'any'), { who: r ? firstName(r.name) : who }, n));
      // (and someone of the home country with work is pointed to: proving it starts somewhere)
      const nb = C?.cast.map((id) => actorAt(c, id)).find((x) => x && x.id !== p.who && offeredNeed(c, x));
      if (nb) { c.player.aim = { name: nb.name, at: roomOf(nb.id) } as typeof c.player.aim; out.push({ t: 'dim', s: phrase(c, 'deck.pointed', { them: firstName(nb.name) }) }); }
    } else { like(c, p.who, 1); out.push(told(c, 'scene.rival.shrugged', { who: r ? firstName(r.name) : who }, n)); }
  }
  delete s.pending;
  return out;
}

// the want's next place is a place to travel to, and shown as an aim while lineage is the road
walkHooks.push((c) => {
  if (!on(c) || aimOf(c) !== 'lineage') return [];
  const sp = hh(c)?.spouse, C = circuitOf(c), w = st(c).want;
  if (!sp || !C || !w || wantWaits(c, w)) return [];
  const wp = wantPlace(c, w, sp);
  if (!wp || wp.at === c.key()) return [];
  const a = actorAt(c, wp.who);
  return a ? [{ name: w.step === 1 ? 'the square of home' : firstName(a.name) + "'s door", at: wp.at }] : [];
});
nextHooks.unshift((c) => {
  if (!on(c) || aimOf(c) !== 'lineage' || c.pos()[2] !== 0) return null;
  const sp = hh(c)?.spouse, w = st(c).want;
  if (!sp || !w || w.done !== undefined || wantWaits(c, w)) return null;
  const wp = wantPlace(c, w, sp);
  if (!wp || wp.at === c.key()) return null;
  // (the core loop's check: at home at night, the night is for home, not for the want's next door)
  if (c.version >= HOME_NIGHT_V && c.phase() === 'night' && c.key() === sp.at) return null;
  const a = actorAt(c, wp.who);
  const name = w.step === 1 ? 'the square of home' : a ? firstName(a.name) + "'s door" : '';
  if (!name) return null;
  const cmd = 'travel to ' + name.toLowerCase();
  return c.parser.parse(cmd).some((x) => !('error' in x) && x.verb === 'travel') ? { cmd, keep: true, about: 'person:' + wp.who, to: name, say: phrase(c, 'scene.want.way.' + w.step, { spouse: firstName(sp.name), who: c.version >= ONCE_TOWN_V && w.step > 0 ? nameOf(c, w.ally) : a ? firstName(a.name) : '' }) + ' You could try: ' + cmd + '.' } : null;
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
// a want done, and the household's scenes, bring the child sooner
soonerHooks.push((c) => (on(c) && st(c).want?.done !== undefined ? WANT_SOONER : 0));
soonerHooks.push((c) => (on(c) ? st(c).sooner ?? 0 : 0));
// the act's set piece and setback are played as scenes, not told (systems/acts.ts)
pieceHooks.push((c) => on(c));
// the rival's undercut: the keepers of that town pay less today, unless talked round
sellFactorHooks.push((c) => {
  const u = on(c) ? st(c).undercut : undefined;
  if (!u || u.clear || u.day !== today(c)) return 1;
  const [x, y] = c.pos();
  return c.world.places.settlementAt(x, y)?.s.id === u.town ? 0.8 : 1;
});
/** Something waits for the player in a town of the home country: an aftermath, word to give, a scene with someone. */
function waitsFor(c: GameContext, town: string): string | null {
  const C = circuitOf(c), s = st(c), t = c.player.turn ?? 0;
  if (!on(c) || !C) return null;
  const w = (s.word ?? []).find((x) => x.town === town);
  if (w) return nameOf(c, w.to);
  for (const I of Object.values(s.inst ?? {})) {
    if (!I.done || I.shown || I.done.w === 'left' || t - I.done.turn < AFTER_TURNS || I.deck === 'beat.any.favour' && I.done.w === 'carry') continue;
    const D = deckOf(I.deck);
    if (D && D.role !== 'costly' && (D.elsewhere ? I.town !== town : I.town === town)) return nameOf(c, I.who);
  }
  // someone of the cast at work on a want, at a stage not yet seen
  const sp = hh(c)?.spouse?.actor;
  for (const id of C.cast) if (id !== C.rival && id !== sp && castTown(c, C, id)?.id === town) { const n = wantStage(c, id); if (n < STAGES && !s.inst?.['want:' + id + ':' + wantRound(c, id) + ':' + n]) return nameOf(c, id); }
  const f = decksFor(c, 'beat').map((D) => castIn(c, C, town, D.id)).find((x) => x.length);
  return f && t - (s.beatTown?.[town] ?? -1e9) >= TOWN_BEAT ? nameOf(c, f[0]) : null;
}
waitingHooks.push((c, t) => !!waitsFor(c, t.id));
waitHooks.push((c, t) => waitsFor(c, t.id));

/** How many scenes this player has played (for measuring a run). */
export const scenesPlayed = (c: GameContext) => st(c).count ?? 0;
/** The scenes played lately: id, answer and turn (for measuring a run). */
export const scenesLog = (c: GameContext) => st(c).log ?? [];

export const scenesSystem: System = {
  id: 'scenes',
  description: 'Scenes (version 51): homecomings, the spouse\'s want, the acts of every destiny, scenes that come round with the home country\'s people, the rival\'s doings and travellers on the road, each with ways to answer and outcomes.',
  actions: { choose: (c, i) => choose(c, i) },
  present: (c) => [...guestLine(c), ...present(c)],
  tick: (c) => tick(c),
};
encounterHooks.beside = besideTheWay;
encounterHooks.meet = meetTraveller;
encounterHooks.met = metBeside;
