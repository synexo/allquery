/**
 * Round 34, game fix 3: a late spine (generator v51).
 *
 * Late in a 5,000-turn run nothing grew: the chronicle had wars, plagues and fallen stars, and none of them reached the
 * home country as something that builds. The reviewers asked for one world event at a time that grows toward home, shaped
 * by earlier choices, political as well as physical, with somewhere to go about it ("a star fell to the west and no tap
 * goes there").
 *
 * From the first destiny fulfilled (or SPINE_START turns in), in a town of the home country, word comes of a threat with a
 * source: a dungeon not yet delved, in a region already walked or next to where the player stands (so nothing new is
 * pinned), further off than the last one. What the threat is (a sickness, a host mustering, what a fallen star woke) is a
 * pure draw on the `spine` stream by the dungeon. It grows by world days in stages told in the home country's towns, once
 * a stage a town: word, then the town nearest it troubled, then its people fleeing to the player's home, then home in
 * fear. Each telling comes with a choice as taps: rally the town (its lean, `leanOf` in systems/cast.ts, decides whether
 * it stands with you; a rank in its realm calls out the realm's wardens, more readily once a realm trouble was weathered),
 * take in those fleeing at home (coin by the purse, liked for it), or go to the source. Towns that stand with you hold the
 * threat back a while and see you off at its mouth. The source is handed to systems/delves.ts, which leads down and along
 * to the hoard; its guardian is the climax, fought as any creature. Reaching the hoard ends it with the towns' thanks and
 * a deed of service. Left alone it ends worse: a town is lost, the towns of home think less of you, and the next spine
 * comes after a rest from a dungeon further off.
 *
 * Like the realm's troubles, everything here is the player's own record (`player.spine`): nothing about the world, its
 * people or any creature changes for anyone else (Nemesis rules), and the threat is never a creature that remembers.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { timelessTurn } from '../engine/game.js';
import { readyHooks, carriesLight, foeHere, failed, type Offer } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { cap, compass, fill } from '../engine/text.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd, limits } from '../engine/life.js';
import { HOSTILE } from '../engine/creatures.js';
import { circuitDrawn, type Circuit, type CircuitTown } from './circuit.js';
import { castActor, castTown, leanOf } from './cast.js';
import { deepFor, deepRecord, deepRetry, deepSayHooks, jobFirst } from './delves.js';

export const SPINE_V = 51;
/** The turn a spine may begin without a destiny fulfilled, the turns between one and the next, and between tries to find one. */
export const SPINE_START = 1500, SPINE_REST = 300, SPINE_RETRY = 150, SPINE_AFTER = 60;
/** How many regions off (walked ones only) a source may lie. */
export const SPINE_NEAR = 1, SPINE_FAR = 5;
/** World days a stage takes, and the stage at which, left alone, it is lost. */
export const STAGE_DAYS = 1, LOST_STAGE = 4;
/** How the lean of the town nearest the source paces the threat (it holds out, or gives way). */
export const PACE_WARM = 0.75, PACE_COOL = 1.3;
/** Days a rallied town holds the threat back, and the realm's wardens (more once a realm trouble was weathered). */
export const RALLY_HOLD = 0.5, REALM_HOLD = 1, REALM_MORE = 0.5;
/** Turns a rally takes, the fatigue, and how much a town that stands with you is liked for it. */
export const RALLY_TURNS = 2, RALLY_TIRE = 4, RALLY_LIKE = 2;
/** Taking in those fleeing: the least it costs, the share of the purse, and how much it is liked. */
export const SHELTER_MIN = 12, SHELTER_SHARE = 0.08, SHELTER_LIKE = 5;
/** The end: thanks everywhere, more where they stood with you; lost, less where it was lost (halved if they were taken in). */
export const THANKS_LIKE = 4, ALLY_LIKE = 4, LOST_LIKE = 8;
/** Times the way to the source is pressed a stage, and the health to set out with (as a delve). */
export const PRESS = 4, FIT = 0.7;
/** The most reprieve one spine can have, in days; turns the way there is held back after the mouth was stood at and not
 * gone down; and turns between tellings of a stage in a town that is neither home nor the one in trouble. */
export const HOLD_MAX = 2, MOUTH_REST = 150, SAY_GAP = 80;
/** Turns after the delve was given up before the source is opened again, once a spine. */
export const FAR_RETRY = 250;

export type SpineKind = 'blight' | 'host' | 'star';
const KINDS: SpineKind[] = ['blight', 'host', 'star'];

interface Spine {
  id: string; name: string; kind: SpineKind; x: number; y: number; rx: number; ry: number; depth: number; dist: number;
  /** The turn and the world day it began, the day it was last paced to, and its progress in stages. */
  turn: number; day: number; at: number; p: number;
  /** Days of reprieve still to come (rallies, the wardens). */
  hold: number;
  /** The town nearest the source (troubled at stage 1) and the home town. */
  town: string; townName: string;
  /** The stage told in each town, the towns rallied (and which stood with you), the realms called, taken in. */
  told: Record<string, number>; rallied: string[]; allies: string[]; called?: boolean; sheltered?: boolean; sentOff?: boolean;
  /** Presses of the way there, by stage, and the turn of the last. */
  pressed?: Record<string, number>; pressTurn?: number;
  /** Reprieve had so far; the turn the mouth was last stood at, and last gone down from; the last telling; told it is beyond reach. */
  held?: number; /** The hoard's room, once stood in. */ hoardAt?: string; mouthAt?: number; downAt?: number; saidAt?: number; far?: number; retried?: boolean;
}
interface After { id: string; name: string; kind: SpineKind; won: boolean; town: string; townName: string; turn: number; told: string[] }
interface SpineState { now?: Spine; after?: After; last?: number; tried?: number; done?: string[]; dist?: number; inTown?: string; count?: number }
const st = (c: GameContext): SpineState => ((c.player as { spine?: SpineState }).spine ??= {});
const on = (c: GameContext) => c.version >= SPINE_V && !timelessTurn();
const raw = (c: GameContext, id: string, f: Record<string, string> = {}) => { const o = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options; return o ? fill(o[0]!, f) : ''; };
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}) => cap(raw(c, id, f));
const days = (c: GameContext) => worldDay(c.clock.now());
const dist = (x: number, y: number, a: number, b: number) => Math.max(Math.abs(x - a), Math.abs(y - b));
const firstName = (s: string) => s.split(/[ ,]/)[0]!;
const list = (xs: string[]) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
const fit = (c: GameContext, share: number) => { const b = c.player.body; return !!b && b.hp >= share * limits(c).hp; };

/** The stage a spine stands at (0 word, 1 the nearest town troubled, 2 its people fleeing, 3 home in fear, 4 lost). */
export const stageOf = (S: { p: number }) => Math.min(LOST_STAGE, Math.floor(S.p));
/** The spine under way, if any (read only). */
export const spineNow = (c: GameContext): Readonly<Spine> | undefined => (c.version >= SPINE_V ? st(c).now : undefined);
/** What the threat out of a dungeon is: a pure draw by the dungeon's id. */
export const kindOf = (c: GameContext, id: string): SpineKind => KINDS[Math.floor(draw(c.world.S, 'spine', id, 'kind') * KINDS.length)]!;

const homeOf = (C: Circuit) => C.towns.find((t) => t.id === C.home) ?? C.towns[0]!;
function townHere(c: GameContext, C: Circuit): CircuitTown | undefined {
  const [x, y, z] = c.pos();
  if (z !== 0) return undefined;
  const s = c.world.places.settlementAt(x, y)?.s;
  return s ? C.towns.find((t) => t.id === s.id) : undefined;
}
/** Someone of the cast of a town, to give the news a face (never the rival). */
function voiceOf(c: GameContext, C: Circuit, town: string): string {
  for (const id of C.cast) if (id !== C.rival && castTown(c, C, id)?.id === town) { const a = castActor(c, id); if (a) return firstName(a.name); }
  return phrase(c, 'spine.someone');
}
const realmOf = (c: GameContext, x: number, y: number) => c.world.society.regionSociety(...c.world.regionCoords(x, y)).realm as unknown as { id: string; name: string };
const rankIn = (c: GameContext, realm: string) => c.player.rules === realm ? 4 : (c.player as { honours?: Record<string, number> }).honours?.[realm] ?? 0;
const fields = (c: GameContext, C: Circuit, S: Spine, here?: CircuitTown) => {
  const [x, y] = c.pos(), home = homeOf(C);
  return { name: S.name, depth: String(S.depth), dir: compass(S.x - x, S.y - y), town: S.townName, home: home.name, here: here?.name ?? home.name, who: voiceOf(c, C, here?.id ?? home.id), what: raw(c, 'spine.what.' + S.kind) };
};

/** Whether a spine may begin now: late (a destiny fulfilled, or SPINE_START turns), rested since the last, in a town of home. */
function mayBegin(c: GameContext, s: SpineState): boolean {
  const t = c.player.turn ?? 0;
  // (a while after the first fulfilment, so the choice of the next road is the turn's own)
  const at = Object.values((c.player as { destiny?: { reached?: Record<string, number> } }).destiny?.reached ?? {});
  const reached = at.length > 0 && t - Math.min(...at) >= SPINE_AFTER;
  if (!reached && t < SPINE_START) return false;
  if (t - (s.last ?? -1e9) < SPINE_REST || t - (s.tried ?? -1e9) < SPINE_RETRY) return false;
  return foeHere(c) === null;
}
/** The source: the dungeon the delve has in hand, else the nearest one not delved, in a region walked (or next to here),
 * further from home than the last spine's. Reads only regions already seen, so nothing new is pinned. */
function sourceFor(c: GameContext, C: Circuit, s: SpineState): Omit<Spine, 'turn' | 'day' | 'at' | 'p' | 'hold' | 'town' | 'townName' | 'told' | 'rallied' | 'allies'> | null {
  const home = homeOf(C), R = deepRecord(c), done = new Set([...(s.done ?? []), ...R.reached, ...R.tried]);
  const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  const walked = new Set<string>();
  for (const k of Object.keys(c.player.seen ?? {})) { const [a, b] = k.split(',').map(Number) as [number, number]; walked.add(c.world.regionCoords(a, b).join(',')); }
  let best: ReturnType<typeof sourceFor> = null, bd = 1e9;
  for (let dx = -SPINE_FAR; dx <= SPINE_FAR; dx++) for (let dy = -SPINE_FAR; dy <= SPINE_FAR; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) > SPINE_NEAR && !walked.has((rx + dx) + ',' + (ry + dy))) continue;
    const D = c.world.dungeons.inRegion(rx + dx, ry + dy);
    if (!D || done.has(D.id)) continue;
    const d = dist(D.x, D.y, home.x, home.y);
    // (the next from further off: a spine after the first comes from beyond the last one's distance)
    if (s.dist !== undefined && d <= s.dist) continue;
    // (the delve already told of comes first: it is the same place the towns have been talking of)
    const rank = R.now === D.id ? -1 : d;
    if (rank < bd) { bd = rank; best = { id: D.id, name: D.name, kind: kindOf(c, D.id), x: D.x, y: D.y, rx: rx + dx, ry: ry + dy, depth: D.depth, dist: d }; }
  }
  return best;
}

function begin(c: GameContext, C: Circuit, s: SpineState, here: CircuitTown): Line[] {
  const src = sourceFor(c, C, s);
  if (!src) { s.tried = c.player.turn ?? 0; return []; }
  const near = C.towns.filter((t) => t.id !== C.home).sort((a, b) => dist(a.x, a.y, src.x, src.y) - dist(b.x, b.y, src.x, src.y))[0] ?? homeOf(C);
  const d = days(c);
  const S: Spine = { ...src, turn: c.player.turn ?? 0, day: d, at: d, p: 0, hold: 0, town: near.id, townName: near.name, told: { [here.id]: 0 }, rallied: [], allies: [] };
  s.now = S;
  s.count = (s.count ?? 0) + 1;
  delete s.after;
  deepFor(c, { id: S.id, name: S.name, rx: S.rx, ry: S.ry, x: S.x, y: S.y, depth: S.depth });
  const tl = (c.player.tally ??= {}); tl['spine'] = (tl['spine'] ?? 0) + 1;
  return [{ t: 'event', s: phrase(c, 'spine.begin.' + S.kind, fields(c, C, S, here)) }, ...choice(c, C, S, here)];
}

/** The threat's pace now: the town nearest it holds out when it leans toward you, gives way when it doesn't. */
function pace(c: GameContext, C: Circuit, S: Spine): number {
  const b = leanOf(c, C, S.town).band;
  return b === 'warm' ? PACE_WARM : b === 'cool' ? PACE_COOL : 1;
}
/** Paces the threat on to now (reprieve first), and gives the stage it reached. */
function advance(c: GameContext, C: Circuit, S: Spine): number {
  const d = days(c), dt = Math.max(0, d - S.at);
  S.at = d;
  // (a reprieve is capped, so rallying every town can't hold it off for good)
  S.hold = Math.max(0, Math.min(S.hold, HOLD_MAX - (S.held ?? 0)));
  const use = Math.min(S.hold, dt);
  S.held = (S.held ?? 0) + use;
  S.hold -= use;
  S.p += ((dt - use) / STAGE_DAYS) * pace(c, C, S);
  return stageOf(S);
}

/** The choice that comes with a telling: rally the town, take in those fleeing (at home, from stage 2), or go to the source. */
function choice(c: GameContext, C: Circuit, S: Spine, here: CircuitTown): Line[] {
  if (foeHere(c) === 'on') return [];
  const stage = stageOf(S), F = fields(c, C, S, here), opts: string[] = [], says: string[] = [];
  const add = (cmd: string, id: string, f: Record<string, string> = {}) => { if (!failed(c, cmd)) { opts.push(cmd); says.push(fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? cmd, { ...F, ...f })); } };
  const go = goOffer(c, S, true);
  const shelter = shelterPrice(c, C, S, here);
  // (what suits the stage comes first: a rally while there is time, the fleeing when they come, the source once home is afraid)
  if (stage >= 3 && go) add(go.cmd, 'spine.opt.go');
  if (shelter) add('shelter', 'spine.opt.shelter', { price: money(shelter, localCurrency(c)) });
  if (stage === 2 && go) add(go.cmd, 'spine.opt.go');
  // (a rally is asked first where it matters: home and the town in trouble, then every town once the trouble has come)
  if (!S.rallied.includes(here.id) && (stage > 0 || here.id === C.home || here.id === S.town)) add('rally', 'spine.opt.rally');
  if (stage < 2 && go) add(go.cmd, 'spine.opt.go');
  if (!opts.length) return [];
  return [{ t: 'suggest', s: phrase(c, 'spine.choose', { list: says.length < 2 ? says.join('') : says.slice(0, -1).join(', ') + ', or ' + says[says.length - 1] }), opts }];
}
function shelterPrice(c: GameContext, C: Circuit, S: Spine, here: CircuitTown): number | null {
  if (S.sheltered || here.id !== C.home || stageOf(S) < 2) return null;
  const cur = localCurrency(c), worth = worthIn(c, playerAccount(c.player.id), cur);
  const price = Math.max(SHELTER_MIN, Math.floor(worth * SHELTER_SHARE));
  return worth >= price ? price : null;
}
/** The way to the source, from the surface (`loose`: as one of a choice's taps, not pressed). */
function goOffer(c: GameContext, S: Spine, loose = false): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0 || (x === S.x && y === S.y) || !downReady(c, S) || held(c, S)) return null;
  if (!loose && c.phase() === 'night') return null;
  const cmd = 'travel to ' + S.name.toLowerCase();
  if (failed(c, cmd)) return null;
  return { cmd, about: 'dg:' + S.id, to: S.name };
}

/** Whether the delve would take the player down at the mouth now (so the way there is worth offering): a light, fit,
 * no job pulling elsewhere first, and the delve not given up. */
const downReady = (c: GameContext, S: Spine) => fit(c, FIT) && carriesLight(c) && !jobFirst(c) && !deepRecord(c).tried.includes(S.id);
/** The mouth was stood at lately and not gone down from: the way there is held back a while (it would only be walked back from). */
const held = (c: GameContext, S: Spine) => S.mouthAt !== undefined && (S.downAt ?? -1) < S.mouthAt && (c.player.turn ?? 0) - S.mouthAt < MOUTH_REST;

/** The end: the hoard reached and nothing left to fight in it, or the player back out of the dungeon once it was reached. */
function won(c: GameContext, C: Circuit, s: SpineState, S: Spine): Line[] {
  const F = fields(c, C, S), allies = S.allies.map((id) => C.towns.find((t) => t.id === id)?.name).filter((n): n is string => !!n);
  for (const id of C.cast) {
    if (id === C.rival) continue;
    const t = castTown(c, C, id)?.id;
    like(c, id, THANKS_LIKE + (t && S.allies.includes(t) ? ALLY_LIKE : 0));
  }
  recordDeed(c, 'finish-need', phrase(c, 'spine.deed.' + S.kind, F).replace(/\.$/, ''), undefined, 'steward');
  end(c, s, S, true);
  const tl = (c.player.tally ??= {}); tl['spine-won'] = (tl['spine-won'] ?? 0) + 1;
  return [{ t: 'event', s: phrase(c, 'spine.won.' + S.kind, F) }, { t: 'event', s: allies.length ? phrase(c, 'spine.stood', { ...F, towns: list(allies) }) : phrase(c, 'spine.alone', F) },
    ...journalAdd(c, 'spine', phrase(c, 'spine.journal.won', F))];
}
function lost(c: GameContext, C: Circuit, s: SpineState, S: Spine): Line[] {
  const F = fields(c, C, S), cut = S.sheltered ? 2 : 1;
  for (const id of C.cast) {
    if (id === C.rival) continue;
    const t = castTown(c, C, id)?.id;
    if (t === S.town || t === C.home) like(c, id, -Math.round(LOST_LIKE / cut));
  }
  recordDeed(c, 'neglect', phrase(c, 'spine.deed.' + S.kind, F).replace(/\.$/, ''));
  end(c, s, S, false);
  const tl = (c.player.tally ??= {}); tl['spine-lost'] = (tl['spine-lost'] ?? 0) + 1;
  return [{ t: 'event', s: phrase(c, 'spine.lost.' + S.kind, F) + (S.sheltered ? ' ' + phrase(c, 'spine.lost.sheltered', F) : '') }, ...journalAdd(c, 'spine', phrase(c, 'spine.journal.lost', F))];
}
function end(c: GameContext, s: SpineState, S: Spine, win: boolean): void {
  const t = c.player.turn ?? 0;
  (s.done ??= []).push(S.id);
  s.dist = Math.max(s.dist ?? 0, S.dist);
  s.last = t;
  s.after = { id: S.id, name: S.name, kind: S.kind, won: win, town: S.town, townName: S.townName, turn: t, told: [] };
  delete s.now;
}

function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  const C = circuitDrawn(c);
  if (!C || !c.player.pos) return [];
  const s = st(c), [x, y, z] = c.pos(), here = townHere(c, C);
  const arrived = !!here && s.inTown !== here.id;
  s.inTown = here?.id;
  const S = s.now;
  if (!S) {
    // the towns' thanks (or their grief), once a town, for a while after
    const A = s.after;
    if (A && here && arrived && !A.told.includes(here.id) && (c.player.turn ?? 0) - A.turn < SPINE_REST) {
      A.told.push(here.id);
      const F = { name: A.name, town: A.townName, here: here.name, who: voiceOf(c, C, here.id), what: raw(c, 'spine.what.' + A.kind) };
      return [{ t: 'event', s: phrase(c, (A.won ? 'spine.thanks' : 'spine.mourn') + (here.id === A.town ? '.here' : ''), F) }];
    }
    if (!here || !mayBegin(c, s)) return [];
    return begin(c, C, s, here);
  }
  const was = stageOf(S), stage = advance(c, C, S);
  // reached: the climax is the hoard's guardian, fought as any creature; the end comes once nothing hostile is left
  // standing in the hoard's room (a flight from it ends nothing: the delve leads back while the guardian stands)
  const rm = c.world.room(x, y, z);
  if (rm.dungeon?.hoard && rm.dungeon.id === S.id) S.hoardAt = c.key();
  if (S.hoardAt) {
    const [hx, hy, hz] = S.hoardAt.split(',').map(Number) as [number, number, number];
    const guarded = c.creatures.creaturesAt(hx, hy, hz, c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour));
    if (!guarded && foeHere(c) !== 'on') return won(c, C, s, S);
    if (!guarded) return [];
    if (deepRecord(c).now !== S.id && !(z < 0 && rm.dungeon?.id === S.id)) deepFor(c, { id: S.id, name: S.name, rx: S.rx, ry: S.ry, x: S.x, y: S.y, depth: S.depth });
  }
  const out: Line[] = [];
  // the mouth stood at, and the way down taken from it (below in the source)
  if (z === 0 && x === S.x && y === S.y) S.mouthAt = c.player.turn ?? 0;
  if (z < 0 && c.world.room(x, y, z).dungeon?.id === S.id) S.downAt = c.player.turn ?? 0;
  // the delve given up (something in it too strong for now): said once; the threat goes on in the towns
  const gaveUp = deepRecord(c).tried.includes(S.id), t = c.player.turn ?? 0;
  if (S.far === undefined && gaveUp) { S.far = t; out.push({ t: 'event', s: phrase(c, 'spine.far', fields(c, C, S)) }); }
  // (once, a while later and in a town, the source is opened again: the player may be stronger, and the towns still ask)
  else if (S.far !== undefined && gaveUp && !S.retried && here && t - S.far >= FAR_RETRY && fit(c, FIT) && foeHere(c) === null) {
    S.retried = true; delete S.far;
    deepRetry(c, S.id);
    deepFor(c, { id: S.id, name: S.name, rx: S.rx, ry: S.ry, x: S.x, y: S.y, depth: S.depth });
    out.push({ t: 'event', s: phrase(c, 'spine.again', fields(c, C, S, here)) });
  }
  // at its mouth, those who stood with you see you off
  if (z === 0 && x === S.x && y === S.y && S.allies.length && !S.sentOff) {
    S.sentOff = true;
    const b = c.player.body;
    if (b) { b.hp = Math.max(b.hp, limits(c).hp); b.fatigue = Math.max(0, b.fatigue - 20); b.hunger = Math.max(0, b.hunger - 20); b.thirst = Math.max(0, b.thirst - 20); }
    const names = S.allies.map((id) => C.towns.find((t) => t.id === id)?.name).filter((n): n is string => !!n);
    out.push({ t: 'event', s: phrase(c, 'spine.sendoff', { ...fields(c, C, S), towns: list(names) }) });
  }
  // left alone, it is lost (unless the player is down in it now)
  if (stage >= LOST_STAGE) {
    const below = z < 0 && c.world.room(x, y, z).dungeon?.id === S.id;
    if (!below) return [...out, ...lost(c, C, s, S)];
    return out;
  }
  // a stage told once a town: on coming in, or as it comes while the player is there
  if (here && (arrived || stage > was) && (S.told[here.id] ?? -1) < stage) {
    S.told[here.id] = stage;
    // (a town that is neither home nor the one in trouble hears a stage only now and then, so it isn't said in every square)
    const side = here.id !== C.home && here.id !== S.town;
    if (side && stage > 0 && (c.player.turn ?? 0) - (S.saidAt ?? -1e9) < SAY_GAP) return out;
    S.saidAt = c.player.turn ?? 0;
    const F = fields(c, C, S, here);
    const line = stage === 0 ? phrase(c, 'spine.begin.' + S.kind, F) : stage === 1 ? phrase(c, 'spine.stage1.' + S.kind, F) : phrase(c, 'spine.stage' + stage, F);
    out.push({ t: 'event', s: line }, ...choice(c, C, S, here));
  }
  return out;
}

function rally(c: GameContext): Line[] {
  const C = circuitDrawn(c), S = st(c).now;
  if (!on(c) || !C || !S) return [{ t: 'text', s: phrase(c, 'spine.none') || 'There is nothing here to rally against.' }];
  const here = townHere(c, C);
  if (!here) return [{ t: 'text', s: phrase(c, 'spine.rally.where', fields(c, C, S)) }];
  const F = fields(c, C, S, here);
  if (S.rallied.includes(here.id)) return [{ t: 'text', s: phrase(c, 'spine.rally.done', F) }];
  S.rallied.push(here.id);
  c.player.turn += RALLY_TURNS;
  const b = c.player.body;
  if (b) b.fatigue = Math.min(100, b.fatigue + RALLY_TIRE);
  const R = realmOf(c, here.x, here.y), stand = () => { S.allies.push(here.id); for (const id of C.cast) if (id !== C.rival && castTown(c, C, id)?.id === here.id) like(c, id, RALLY_LIKE); };
  // a rank in the realm calls out its wardens, once a spine (more readily once a realm trouble was weathered)
  if (!S.called && rankIn(c, R.id) > 0) {
    S.called = true;
    const more = ((c.player as { realmState?: { weathered?: number } }).realmState?.weathered ?? 0) > 0;
    S.hold += REALM_HOLD + (more ? REALM_MORE : 0);
    stand();
    return [{ t: 'event', s: phrase(c, 'spine.rally.realm', { ...F, realm: R.name }) + (more ? ' ' + phrase(c, 'spine.rally.remember', { ...F, realm: R.name }) : '') }];
  }
  const band = leanOf(c, C, here.id).band;
  const ok = band === 'warm' || (band === 'mixed' && draw(c.world.S, 'spine', S.id, 'rally:' + here.id) < 0.5);
  if (!ok) return [{ t: 'event', s: phrase(c, band === 'cool' ? 'spine.rally.cool' : 'spine.rally.no', F) }];
  S.hold += RALLY_HOLD;
  stand();
  return [{ t: 'event', s: phrase(c, band === 'warm' ? 'spine.rally.warm' : 'spine.rally.mixed', F) }];
}
function shelter(c: GameContext): Line[] {
  const C = circuitDrawn(c), S = st(c).now;
  if (!on(c) || !C || !S || stageOf(S) < 2) return [{ t: 'text', s: phrase(c, 'spine.shelter.none') || 'Nobody here needs taking in.' }];
  const here = townHere(c, C), F = fields(c, C, S, here);
  if (S.sheltered) return [{ t: 'text', s: phrase(c, 'spine.shelter.done', F) }];
  if (!here || here.id !== C.home) return [{ t: 'text', s: phrase(c, 'spine.shelter.where', F) }];
  const cur = localCurrency(c), worth = worthIn(c, playerAccount(c.player.id), cur), price = Math.max(SHELTER_MIN, Math.floor(worth * SHELTER_SHARE));
  if (worth < price || !pay(c, playerAccount(c.player.id), 'sink:largesse', price, cur, 'shelter ' + S.id)) return [{ t: 'text', s: phrase(c, 'spine.shelter.short', { ...F, price: money(price, cur) }) }];
  S.sheltered = true;
  for (const id of C.cast) { const t = castTown(c, C, id)?.id; if (id !== C.rival && (t === C.home || t === S.town)) like(c, id, SHELTER_LIKE); }
  recordDeed(c, 'give', phrase(c, 'spine.deed.shelter', F).replace(/\.$/, ''), undefined, 'relief');
  c.player.turn += 1;
  return [{ t: 'event', s: phrase(c, 'spine.shelter.ok', { ...F, price: money(price, cur) }) }];
}

// from the second stage, above ground, by day, fit and with a light: the way to the source, a few times a stage
readyHooks.push((c): Offer | null => {
  const S = spineNow(c);
  if (!S || !on(c) || foeHere(c)) return null;
  const stage = stageOf(S);
  if (stage < 2) return null;
  const o = goOffer(c, S);
  if (!o) return null;
  const k = String(stage), p = (S as Spine).pressed ??= {};
  if ((p[k] ?? 0) >= PRESS) return null;
  if ((S as Spine).pressTurn !== c.player.turn) { (S as Spine).pressTurn = c.player.turn; p[k] = (p[k] ?? 0) + 1; }
  const C = circuitDrawn(c);
  return { ...o, say: phrase(c, 'spine.offer.go', C ? fields(c, C, S as Spine) : { name: S.name }) + ' You could try: ' + o.cmd + '.' };
});
// the delve's way there and down, in the spine's words
deepSayHooks.push((c, id, at) => {
  const S = spineNow(c), C = circuitDrawn(c);
  if (!S || !C || S.id !== id) return null;
  if (at === 'way' && (held(c, S as Spine) || !downReady(c, S as Spine))) return false;
  return phrase(c, at === 'way' ? 'spine.way' : 'spine.down', fields(c, C, S as Spine));
});

export const spineSystem: System = {
  id: 'spine',
  description: 'A late spine (version 51): a threat out of a dungeon not yet delved grows toward the home country, told town by town, until it is ended at its heart or lost.',
  actions: { rally: (c) => rally(c), shelter: (c) => shelter(c) },
  tick: (c) => tick(c),
};
