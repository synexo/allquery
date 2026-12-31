/**
 * Ways to earn (stage 10, version 9 games).
 *
 * Wages were the only income before; now there are four more, each with a
 * named faucet so the ledger still balances:
 *
 * - Bounties (packs/bounties): each world week a settlement's elder or keeper
 *   of the peace pays for one hostile lair near it to be dealt with. Which lair
 *   is a pure function of the seed, the settlement and the week (the `bounty`
 *   stream over the lairs within BOUNTY_RANGE of the square), so everyone in
 *   the town is told the same. Killing any creature of that lair that week, and
 *   coming back, pays `faucet:bounty` once per player per bounty. The kill is
 *   noted on the player (their own record of what they did), never on a
 *   creature or a lair: nothing about any other creature changes (the Nemesis
 *   rules in CLAUDE.md).
 * - Dealers (packs/dealers): shopkeepers who also buy what nobody else in their
 *   town would (a cleric buys wyvern scales), at a poorer price, so every
 *   trophy and every find has a buyer somewhere in its genre.
 * - Found coin: a coin, chit or token picked up in the world is changed into
 *   money at any shop at its worth (`faucet:found`, once per thing).
 * - Forage: a search outdoors that finds nothing hidden may turn up something
 *   worth carrying (packs/forage, by biome and genre), once a day per player in
 *   each region, likelier with survival skill. Drawn on the `forage` stream for
 *   the player, the region and the day; spawned once by key.
 */
import { beset, drinkHooks, isWounded, SIP_V } from './survival.js';
import { gatherAt, gatherHere } from './wild.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { walkHooks, wayFor } from '../engine/game.js';
import type { Entry, Resolved } from '../engine/packs.js';
import type { CreatureDef, GenreDef, KindDef } from '../engine/types.js';
import type { Actor, Thing } from '../engine/world.js';
import type { Settlement } from '../engine/places.js';
import type { Creature } from '../engine/creatures.js';
import { HOSTILE, ROAM_MAX } from '../engine/creatures.js';
import { worldDay } from '../engine/calendar.js';
import { draw, pick, pickWeighted, stream } from '../engine/streams.js';
import { localCurrency, money, pay, playerAccount, worth } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { practise, skillLevel } from '../engine/body.js';
import { ensureLife, journalAdd, limits } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { routeStep } from '../engine/route.js';
import { an, compass, distWord, fill, theWord, things } from '../engine/text.js';
import { killHooks, odds, oddsNote, shareHooks } from './combat.js';
import { findHooks } from './core.js';
import { cashHooks, wantHooks, shopOf, stock, tenderFor } from './town.js';
import { backWay, call, dangerHooks, dire, DIRE_V, nextHooks, offerToward, readyHooks, spare, TIDY_V, type Offer } from '../engine/next.js';
import { cures, finesOwed, playerIllness } from './society.js';
import { owedHooks, timeLeft } from './quests.js';
import { NEED_MAX } from '../engine/body.js';
import { isIn, whereabouts } from '../engine/schedule.js';
import { opinion } from '../engine/opinion.js';

export const EARN_V = 9;
/** How far from a settlement's square a bounty's lair may be (rooms). */
export const BOUNTY_RANGE = 10;
/** What a bounty pays: a base and more for each step of danger. */
export const BOUNTY_BASE = 6, BOUNTY_PER_DANGER = 8;
/** The chance a day's foraging in a region turns something up: a base, more per survival level, a cap. */
export const FORAGE_BASE = 0.3, FORAGE_PER_SKILL = 0.06, FORAGE_MAX = 0.75;
/** How many kills a player keeps note of for bounties (oldest dropped first). */
const SLEW_LIMIT = 30;

export interface BountyDef extends Entry { genres: string[]; people: string[]; word: string; notice: string; none: string; paid: string }
export interface DealerDef extends Entry { genres: string[]; people: string[]; buys: string[]; margin: number }
export interface ForageDef extends Entry { biomes?: string[]; genres?: string[]; finds: { kind: string; weight: number }[]; line: string }
export interface Bounty { settlement: string; week: number; lair: string; creature: Resolved<CreatureDef>; x: number; y: number; reward: number; /** Round 34: the harder of a week's two. */ hard?: boolean }

const on = (c: GameContext) => c.version >= EARN_V;
const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const today = (c: GameContext) => worldDay(c.clock.now());
type Slayer = GameContext['player'] & { slew?: Record<string, number> };

const memo = new WeakMap<object, Map<string, Bounty | null>>();

/**
 * This week's bounty of a settlement: one hostile lair within BOUNTY_RANGE of its
 * square, picked on the `bounty` stream. Null when nothing near needs killing.
 */
export function bountyOf(c: GameContext, s: Settlement, week: number): Bounty | null {
  let m = memo.get(c.world);
  if (!m) memo.set(c.world, (m = new Map()));
  // version 44 (round 17, #80): a town drawn at 44 or later picks a kind of quarry first, then one of its lairs, so a
  // common beast doesn't take nearly every week. The town's version, not the player's, so everyone is told the same.
  const kinds = c.world.regionOf(s.x, s.y).v >= QUARRY_V;
  const key = s.id + '@' + week + (kinds ? '#k' : '');
  if (m.has(key)) return m.get(key)!;
  const found: { lair: string; def: Resolved<CreatureDef>; x: number; y: number }[] = [];
  for (let dy = -BOUNTY_RANGE; dy <= BOUNTY_RANGE; dy++) for (let dx = -BOUNTY_RANGE; dx <= BOUNTY_RANGE; dx++) {
    const x = s.x + dx, y = s.y + dy;
    if (!c.world.room(x, y, 0).exists) continue;
    for (const L of c.creatures.lairsAt(x, y, 0)) {
      if (!HOSTILE.has(L.def.behaviour) || L.def.danger < 1 || L.id.endsWith('!eco')) continue;
      found.push({ lair: L.id, def: L.def, x, y });
    }
  }
  const b = found.length ? (() => {
    const r = stream(c.world.S, 'bounty', s.id, 'week:' + week);
    const f = kinds ? (() => { const k = pick(r, [...new Set(found.map((o) => o.def.id))].sort()); return pick(r, found.filter((o) => o.def.id === k)); })() : pick(r, found);
    return { settlement: s.id, week, lair: f.lair, creature: f.def, x: f.x, y: f.y, reward: BOUNTY_BASE + BOUNTY_PER_DANGER * f.def.danger };
  })() : null;
  m.set(key, b);
  return b;
}

/** Round 34 (generator v51), danger with teeth: a town whose lairs near hold a kind more dangerous than this week's
 * quarry posts a second, harder bounty on it (drawn on the `bounty` stream with its own purpose, so the first is
 * unchanged), paying HARD_PER_DANGER more a step of the kind's danger. A player is told of the one they would beat at
 * about even odds or better (FAIR_LOW to FAIR_HIGH) before a sure one. The harder quarry may lie further off (HARD_RANGE). The odds read only the player and the kind. */
export const TEETH_V = 51, HARD_PER_DANGER = 6, HARD_RANGE = 2 * BOUNTY_RANGE, FAIR_LOW = 0.55, FAIR_HIGH = 0.8;
const hardMemo = new WeakMap<object, Map<string, Bounty | null>>();
export function hardBountyOf(c: GameContext, s: Settlement, week: number): Bounty | null {
  const b = bountyOf(c, s, week);
  if (!b) return null;
  let m = hardMemo.get(c.world);
  if (!m) hardMemo.set(c.world, (m = new Map()));
  const key = s.id + '@' + week;
  if (m.has(key)) return m.get(key)!;
  const found: { lair: string; def: Resolved<CreatureDef>; x: number; y: number }[] = [];
  for (let dy = -HARD_RANGE; dy <= HARD_RANGE; dy++) for (let dx = -HARD_RANGE; dx <= HARD_RANGE; dx++) {
    const x = s.x + dx, y = s.y + dy;
    if (!c.world.room(x, y, 0).exists) continue;
    for (const L of c.creatures.lairsAt(x, y, 0)) {
      if (!HOSTILE.has(L.def.behaviour) || L.def.danger <= b.creature.danger || L.id.endsWith('!eco')) continue;
      found.push({ lair: L.id, def: L.def, x, y });
    }
  }
  const h = found.length ? (() => {
    const r = stream(c.world.S, 'bounty', s.id, 'hard:' + week);
    const k = pick(r, [...new Set(found.map((o) => o.def.id))].sort());
    const f = pick(r, found.filter((o) => o.def.id === k));
    return { settlement: s.id, week, lair: f.lair, creature: f.def, x: f.x, y: f.y, reward: BOUNTY_BASE + (BOUNTY_PER_DANGER + HARD_PER_DANGER) * f.def.danger, hard: true };
  })() : null;
  m.set(key, h);
  return h;
}
/** The chance the player as they are would beat a kind (read from the kind alone, never a creature's past). */
const kindOdds = (c: GameContext, def: Resolved<CreatureDef>) => odds(c, { id: 'kind:' + def.id, def, hp: def.hp } as unknown as Creature) ?? 1;
/** The week's bounties at a settlement: the first, then the harder one when there is one (round 34). */
export function bountiesOf(c: GameContext, s: Settlement, week: number): Bounty[] {
  const b = bountyOf(c, s, week);
  if (!b) return [];
  const h = c.version >= TEETH_V ? hardBountyOf(c, s, week) : null;
  return h ? [b, h] : [b];
}
/** The bounty to tell this player of (round 34): one they would win at about even odds or better and not surely, the
 * harder first; else one they would surely win; else the first, as before. */
export function bountyFor(c: GameContext, s: Settlement, week: number): Bounty | null {
  const all = bountiesOf(c, s, week);
  if (all.length < 2) return all[0] ?? null;
  const w = all.map((b) => kindOdds(c, b.creature));
  const fair = [1, 0].find((i) => w[i]! >= FAIR_LOW && w[i]! <= FAIR_HIGH);
  if (fair !== undefined) return all[fair]!;
  const sure = [0, 1].find((i) => w[i]! > FAIR_HIGH);
  return all[sure ?? 0]!;
}
/** A bounty by whether it is the harder one. */
const bountyAs = (c: GameContext, s: Settlement, week: number, hard?: boolean) => (hard && c.version >= TEETH_V ? hardBountyOf(c, s, week) : bountyOf(c, s, week));

/** Version 44 (round 17, #80): a bounty is met by any of the named kind killed near its lair (within twice a creature's
 * roam), on or after the bounty's week. Kills are kept on the player (`slain`), and the one that pays is used up. */
export const QUARRY_V = 44, QUARRY_NEAR = 2 * ROAM_MAX;
/** Check 51f: the bounty's tip names no command to type, so it isn't a tap to collect what isn't earned yet. */
export const BOUNTY_TIP_V = 51;
type Kill = [kind: string, x: number, y: number, day: number];
type Slain = GameContext['player'] & { slain?: Kill[] };
/** The kill that meets a bounty, as an index into `slain`, or -1. */
function killFor(c: GameContext, b: Bounty): number {
  return ((c.player as Slain).slain ?? []).findIndex(([k, x, y, d]) => k === b.creature.id && d >= b.week * 7 && Math.max(Math.abs(x - b.x), Math.abs(y - b.y)) <= QUARRY_NEAR);
}

/** Version 36: the bounty a player was last told of, noted on them: its lair, and who pays it and where. */
export const HUNT_V = 36;
export interface Hunt { s: string; week: number; lair: string; word: string; x: number; y: number; at: string; who: string; hard?: boolean }
type Hunter = GameContext['player'] & { hunt?: Hunt };

/** The bounty you were told of, while it can still be paid (this week or last): whether its quarry is dead, and
 * whether it was paid. Reads only. */
export function huntNow(c: GameContext): { h: Hunt; b: Bounty; killed: boolean; paid: boolean; alive: Creature[] } | null {
  const h = (c.player as Hunter).hunt;
  if (!h || c.version < HUNT_V || h.week < Math.floor(today(c) / 7) - 1) return null;
  const S = c.world.places.settlement(...c.world.regionCoords(...(h.at.split(',').map(Number) as [number, number])));
  const b = S && S.id === h.s ? bountyAs(c, S, h.week, h.hard) : null;
  if (!b) return null;
  return { h, b, killed: killedFor(c, b), paid: !!c.store.paidOnce('faucet:bounty', playerAccount(c.player.id), whyOf(b)), alive: quarry(c, b) };
}

/** Version 36: a bounty poster here and this week's bounty: whether it is still open to you. Reads only. */
export function bountyHere(c: GameContext): { b: Bounty; killed: boolean; paid: boolean; alive: Creature[]; told: boolean } | null {
  if (c.version < HUNT_V) return null;
  const P = poster(c);
  if (!P) return null;
  const week = Math.floor(today(c) / 7);
  for (const w of [week, week - 1]) {
    if (w < 0) continue;
    const h0 = (c.player as Hunter).hunt;
    const b = c.version >= TEETH_V ? (h0 && h0.s === P.s.id && h0.week === w ? bountyAs(c, P.s, w, h0.hard) : bountyFor(c, P.s, w)) : bountyOf(c, P.s, w);
    if (!b) continue;
    const paid = !!c.store.paidOnce('faucet:bounty', playerAccount(c.player.id), whyOf(b)), killed = killedFor(c, b);
    if (w !== week && (paid || !killed)) continue;
    const h = (c.player as Hunter).hunt;
    return { b, killed, paid, alive: quarry(c, b), told: !!h && h.s === P.s.id && h.week === w };
  }
  return null;
}

/** Version 36: very hungry: something carried to eat; below ground, the way up; else food a shop here sells that you
 * can pay for, a forage in this country (once a day), or the nearest town you know, where food is sold. */
export const HUNGER_AT = 70;
/** Version 41: the fine owed to the realm at (x, y) that bars its traders (0 when none, or before version 41). */
function barred(c: GameContext, x: number, y: number): number {
  if (c.version < TIDY_V || c.world.regionOf(x, y).v < 4) return 0;
  return finesOwed(c, c.world.society.realmOf(...c.world.regionCoords(x, y)).faction);
}
/** Version 41: in a town of a realm you owe a fine to, with the coin for it: pay it, since no trader there will deal with
 * you until you do (round 16: two runs starved in front of shops, offered `buy` hundreds of times and never `pay fine`). */
function payFine(c: GameContext, why: string): Offer | null {
  const [x, y, z] = c.pos(), owed = barred(c, x, y);
  if (!owed || z !== 0 || !c.world.room(x, y, z).settlement) return null;
  const cur = localCurrency(c);
  if (!tenderFor(c, owed, cur)) return null;
  return { cmd: 'pay fine', keep: true, note: 'it costs ' + money(owed, cur), say: why + ' You owe ' + money(owed, cur) + ' in fines here, and no trader will deal with you until it is paid. You could try: pay fine.' };
}
readyHooks.push((c) => payFine(c, 'You have a fine to settle.'));

function hungerStep(c: GameContext): Offer | null {
  const isFood = (K: KindDef, tags: string[]) => !!K.nourish?.hunger || tags.includes('food');
  // (version 43: never what a job is waiting for, the meat asked for or an heirloom brought back: systems/quests.ts)
  const food = c.inventory().find((o) => isFood(c.world.kindDef(o.kind), o.tags) && spare(c, o));
  if (food) return { cmd: 'eat ' + call(c, food), keep: true };
  const [x, y, z] = c.pos();
  // version 44 (round 17, #79): food lying here, out in the wild (a kill's meat, a mushroom), is eaten where it lies
  if (c.version >= FEED_V && z <= 0 && !c.world.room(x, y, z).settlement) {
    const lying = c.roomThings(c.key()).find((o) => o.portable && !o.tags.includes('brew') && isFood(c.world.kindDef(o.kind), o.tags));
    if (lying) return { cmd: 'eat ' + call(c, lying), keep: true, say: fill(phraseOf(c, 'hunger.lying') ?? '{hungry}, and there is {it} here. You could try: {cmd}.', { hungry: hungerWord(c), it: an(lying.name), cmd: 'eat ' + call(c, lying) }) };
    // gathering finds only food, so it comes before a search of the ground
    if (z === 0 && gatherHere(c).length) {
      const [rx, ry] = c.world.regionCoords(x, y);
      if (c.store.prop('region:' + rx + ',' + ry, 'gathered:' + c.player.id) !== today(c)) return { cmd: 'gather', keep: true, say: fill(phraseOf(c, 'hunger.gather') ?? '{hungry}. You could try: gather.', { hungry: hungerWord(c) }) };
    }
  }
  if (z < 0) { const up = backWay(c); return up ? { ...up, keep: true, say: undefined } : null; }
  // version 41: a fine here bars every trader: pay it first, or look elsewhere
  if (barred(c, x, y)) { const f = payFine(c, 'You are starving.'); if (f) return f; }
  const a = barred(c, x, y) ? null : c.actorHere(), S = a && shopOf(c, a);
  if (a && S && whereabouts(c.registry, a.person, c.phase()) === 'work' && opinion(c, a.id) > -40) {
    const cur = localCurrency(c, a.genre);
    const o = stock(c, a, S).filter((f) => isFood(f.K, f.tags) && !!tenderFor(c, f.price, cur)).sort((p, q) => p.price - q.price)[0];
    if (o) { const cmd = 'buy ' + o.name.replace(/^(?:an?|some) /, ''); return { cmd, keep: true, say: 'You are starving, and ' + a.name.split(/[ ,]/)[0] + ' sells ' + o.name + ' for ' + money(o.price, cur) + '. You could try: ' + cmd + '.' }; }
  }
  if (forageHere(c).length) {
    const [rx, ry] = c.world.regionCoords(x, y);
    if (c.store.prop('region:' + rx + ',' + ry, 'foraged:' + c.player.id) !== today(c)) return { cmd: 'search', keep: true, say: 'You are starving. The country here might give you something to eat. You could try: search.' };
  }
  // in town: the nearest shop at work here that sells food you can pay for
  if (c.world.room(x, y, z).settlement && !barred(c, x, y)) {
    const st = c.world.places.settlementAt(x, y)?.s;
    let best: { a: Actor; d: number; cx: number; cy: number } | null = null;
    for (const cell of st?.cells ?? []) {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      const d = Math.abs(cx - x) + Math.abs(cy - y), rm = c.world.room(cx, cy, 0), p = rm.actor;
      if (!p?.person || d === 0 || (best && d >= best.d) || !isIn(c.registry, p, c.phase(), rm.v, c.version)) continue;
      const P = shopOf(c, p);
      if (!P || whereabouts(c.registry, p.person, c.phase()) !== 'work' || opinion(c, p.id) <= -40) continue;
      const cur = localCurrency(c, p.genre);
      if (stock(c, p, P).some((f) => isFood(f.K, f.tags) && !!tenderFor(c, f.price, cur))) best = { a: p, d, cx, cy };
    }
    return best ? offerToward(c, { id: 'person:' + best.a.id, name: best.a.name, x: best.cx, y: best.cy, type: 'person' }, 'You are starving, and ' + best.a.name.split(/[ ,]/)[0] + ' sells food.') : null;
  }
  const e = c.world.places.near(x, y, 1).find((p) => p.type === 'settlement' && p.d > 0 && p.d <= 24 && (c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0']) && c.world.room(p.x, p.y, 0).exists && (c.version < DIRE_V || feedsNow(c, p.x, p.y)));
  return e ? offerToward(c, e, 'You are starving, and food is sold in ' + e.name + '.') : null;
}
/** Version 38: someone in the town at (x, y) sells food you can pay for, and is at work now. */
function feedsNow(c: GameContext, x: number, y: number): boolean {
  // version 41: not a town whose traders a fine bars you from, unless you could pay it there
  const owed = barred(c, x, y);
  if (owed && !tenderFor(c, owed, localCurrency(c))) return false;
  const st = c.world.places.settlementAt(x, y)?.s;
  const isFood = (K: KindDef, tags: string[]) => !!K.nourish?.hunger || tags.includes('food');
  for (const cell of st?.cells ?? []) {
    const [cx, cy] = cell.split(',').map(Number) as [number, number];
    const rm = c.world.room(cx, cy, 0), p = rm.actor;
    if (!p?.person || !isIn(c.registry, p, c.phase(), rm.v, c.version)) continue;
    const P = shopOf(c, p);
    if (!P || whereabouts(c.registry, p.person, c.phase()) !== 'work' || opinion(c, p.id) <= -40) continue;
    const cur = localCurrency(c, p.genre);
    if (stock(c, p, P).some((f) => isFood(f.K, f.tags) && !!tenderFor(c, f.price, cur))) return true;
  }
  return false;
}

/** Version 44 (round 17, #79): food lying here is eaten, gathering comes before a search, a shut shop is waited for
 * `FOOD_WAIT` turns at most, and hungry is said as hungry until `STARVING`. */
export const FEED_V = 44, FOOD_WAIT = 6, STARVING = 90;
const phraseOf = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0];
const hungerWord = (c: GameContext) => ((c.player.body?.hunger ?? 0) >= STARVING ? 'You are starving' : 'You are hungry');
/** Version 44: the turns spent waiting for a shop here to open, kept on the player by town and day. */
function waitedForFood(c: GameContext, town: string): boolean {
  const P = c.player as { foodWait?: [string, number] }, k = town + ':' + today(c);
  if (!P.foodWait || P.foodWait[0] !== k) P.foodWait = [k, c.player.turn ?? 0];
  return (c.player.turn ?? 0) - P.foodWait[1] >= FOOD_WAIT;
}

/** Version 38: hungry enough to be dire until eaten back down to this. */
export const FED_AT = 30;
/** Version 38: what a starving player can still do when nothing here sells them food now: rest until a shop in this
 * town opens, forage in wild country not foraged today, or walk to another town that sells food now. Otherwise nothing,
 * so the usual next steps can earn the price of a meal. */
function hungerElse(c: GameContext): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const b = c.player.body!, rest = b.fatigue >= 25 ? 'sleep' : 'rest';
  const rm = c.world.room(x, y, z), st = rm.settlement ? c.world.places.settlementAt(x, y)?.s : undefined;
  if (st) {
    // someone here sells food, but not at this hour: rest until they open
    for (const cell of st.cells) {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      const p = c.world.room(cx, cy, 0).actor, P = p?.person ? shopOf(c, p) : null;
      if (!p || !P || whereabouts(c.registry, p.person, c.phase()) === 'work' || opinion(c, p.id) <= -40) continue;
      if (stock(c, p, P).some((f) => !!f.K.nourish?.hunger || f.tags.includes('food'))) {
        // version 44 (round 17, #79: 41 rests in a row): waited for a few turns at most, then the other ways to eat
        if (c.version >= FEED_V && waitedForFood(c, st.name)) break;
        return { cmd: rest, keep: true, say: 'You are starving, and nobody in ' + st.name + ' sells food at this hour; ' + p.name.split(/[ ,]/)[0] + ' will, later. You could try: ' + rest + '.' };
      }
    }
  }
  // wild country not foraged today, within a short walk (the one aimed for, while it is still worth the walk)
  const day = today(c);
  const P = c.player as { forageAim?: [number, number, number] };
  let best: { x: number; y: number; d: number } | null = null;
  const aim = P.forageAim;
  if (aim && (c.player.turn ?? 0) - aim[2] < 40 && (aim[0] !== x || aim[1] !== y)) {
    const [rx, ry] = c.world.regionCoords(aim[0], aim[1]), rid = 'region:' + rx + ',' + ry;
    if (c.store.prop(rid, 'foraged:' + c.player.id) !== day || (c.version >= FEED_V && !!gatherAt(c, aim[0], aim[1], 0).length && c.store.prop(rid, 'gathered:' + c.player.id) !== day)) best = { x: aim[0], y: aim[1], d: Math.abs(aim[0] - x) + Math.abs(aim[1] - y) };
  }
  for (let r = 1; r <= 8 && !best; r++) {
    for (let dx = -r; dx <= r; dx++) for (const dy of Math.abs(dx) === r ? [...Array(2 * r + 1).keys()].map((k) => k - r) : [-r, r]) {
      const tx = x + dx, ty = y + dy, t = c.world.room(tx, ty, 0);
      if (!t.exists || t.settlement || t.dungeon || c.calendar.hazardAt(tx, ty, 0)) continue;
      const [rx, ry] = c.world.regionCoords(tx, ty), rid = 'region:' + rx + ',' + ry;
      // version 44: country still to gather in counts too (gathering finds only food)
      const forage = !!forageAt(c, tx, ty, 0).length && c.store.prop(rid, 'foraged:' + c.player.id) !== day;
      const gather = c.version >= FEED_V && !!gatherAt(c, tx, ty, 0).length && c.store.prop(rid, 'gathered:' + c.player.id) !== day;
      if (!forage && !gather) continue;
      const d = Math.abs(dx) + Math.abs(dy);
      if (!best || d < best.d) best = { x: tx, y: ty, d };
    }
  }
  if (best) {
    if (!P.forageAim || P.forageAim[0] !== best.x || P.forageAim[1] !== best.y) P.forageAim = [best.x, best.y, c.player.turn ?? 0];
    const d = wayFor(c.version, c.world, x, y, z, best.x, best.y, undefined, (to) => !!c.calendar.hazardAt(to[0], to[1], to[2]));
    const dir = d ? ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d] : undefined;
    if (dir) return { cmd: 'go ' + dir, keep: true, say: 'You are starving. The wild country to the ' + compass(best.x - x, best.y - y) + ' might give you something to eat. You could try: go ' + dir + '.' };
  }
  // another town you know
  const here = st?.name;
  const e = c.world.places.near(x, y, 1).find((p) => p.type === 'settlement' && p.d > 0 && p.d <= 24 && p.name !== here && (c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0']) && c.world.room(p.x, p.y, 0).exists && feedsNow(c, p.x, p.y));
  const o = e ? offerToward(c, e, 'You are starving, and food is sold in ' + e.name + '.') : null;
  // nothing to buy, gather or walk to: no danger offer, so the usual next steps (work, a need, a trade) can earn the
  // price of a meal (round 14: resting here instead took 37% of all turns)
  return o ? { ...o, keep: true } : null;
}

dangerHooks.push((c) => {
  const b = c.player.body;
  if (c.version < HUNT_V || !b || c.player.ended) return null;
  // version 38: dire from HUNGER_AT until fed back below FED_AT
  if (!dire(c, 'hunger', b.hunger, HUNGER_AT, FED_AT)) return null;
  // version 37: not with something at you (the fight, or getting away, comes first)
  if (c.version >= SIP_V && beset(c)) return null;
  const o0 = hungerStep(c) ?? (c.version >= DIRE_V ? hungerElse(c) : null);
  // version 44: hungry is said as hungry until it is starving (the body's own words, 70 and 90)
  const o = o0 && c.version >= FEED_V && o0.say && b.hunger < STARVING ? { ...o0, say: o0.say.replace(/\bYou are starving\b/g, 'You are hungry') } : o0;
  return o && c.version >= DIRE_V ? { ...o, soon: (NEED_MAX - b.hunger) * 8 + b.hp * 3 } : o;
});

/** A bounty's quarry alive now, where each is this hour (it may roam from its lair). */
function quarry(c: GameContext, b: Bounty): Creature[] {
  const now = c.clock.now(), lk = b.x + ',' + b.y + ',0';
  return c.creatures.individuals(b.lair, b.creature, now).map((id) => ({ id, lair: b.lair, def: b.creature, hp: (c.store.prop(id, 'hp') as number | undefined) ?? b.creature.hp, at: c.creatures.positionOf(id, lk, b.creature, now) }));
}

// version 47 (#215): a bounty earned and not yet collected comes before another job's way
/** Version 50 (#349): a quarry that would surely kill you (odds under 0.3) is told of, not walked to. */
export const QUARRY_FAIR_V = 50;
/** Version 51 (#299): of the fair quarry, the nearest is gone to, so one here is fought. */
export const NEAREST_QUARRY_V = 51;
owedHooks.push((c) => { const n = huntNow(c); return !!n && n.killed && !n.paid; });

walkHooks.push((c) => {
  const n = huntNow(c);
  if (!n || n.paid) return [];
  if (n.killed) return [{ name: n.h.who, at: n.h.at }];
  // version 50 (#349): a quarry that would surely kill you is told of, not walked to (round 29 was led to a drowned sailor
  // that "would surely kill you", and its step flipped west and east)
  const k = c.version >= QUARRY_FAIR_V ? n.alive.find((k) => (odds(c, k) ?? 1) >= 0.3) : n.alive[0];
  return k ? [{ name: 'the ' + n.h.word, at: k.at }] : [];
});

/** Version 51 (#403): beside a beast that would meet the bounty (of its kind, near its lair), in a fight you should win,
 * the attack is the offer, said as the bounty's (round 30 stood beside the boar with 'travel to laehen' as the tap). */
export const QUARRY_TAP_V = 51, QUARRY_WIN = 0.6;
nextHooks.unshift((c) => {
  if (c.version < QUARRY_TAP_V) return null;
  const n = huntNow(c);
  if (!n || n.paid || n.killed) return null;
  const k = c.creatures.creaturesAt(...c.pos(), c.clock.now()).find((x) => x.def.id === n.b.creature.id && !c.store.prop(x.id, 'dead')
    && Math.max(Math.abs(c.pos()[0] - n.b.x), Math.abs(c.pos()[1] - n.b.y)) <= QUARRY_NEAR);
  const w = k ? odds(c, k) : null;
  if (!k || w === null || w < QUARRY_WIN) return null;
  const cmd = 'attack ' + k.def.word;
  return { cmd, about: 'bounty', keep: true, note: oddsNote(c, w), say: fill(phraseOf(c, 'bounty.here') ?? 'This {it} would meet the bounty. You could try: {cmd}.', { it: k.def.word, cmd: cmd + ' (' + oddsNote(c, w) + ')' }) };
});

/** The person here who posts bounties, their kind of bounty and their settlement. */
function poster(c: GameContext): { a: Actor; B: Resolved<BountyDef>; s: Settlement } | null {
  const a = c.actorHere();
  if (!a?.person) return null;
  const B = c.registry.all<BountyDef>('bounties').find((b) => b.people.includes(a.person!) && b.genres.includes(a.genre ?? ''));
  const [x, y] = c.pos();
  const s = c.world.places.settlement(...c.world.regionCoords(x, y));
  return B && s ? { a, B, s } : null;
}

const whyOf = (b: Bounty) => 'bounty ' + b.settlement + ' week ' + b.week + (b.hard ? ' hard' : '');
const killedFor = (c: GameContext, b: Bounty) => c.version >= QUARRY_V ? killFor(c, b) >= 0 : ((c.player as Slayer).slew?.[b.lair] ?? -Infinity) >= b.week * 7;

function bounties(c: GameContext): Line[] {
  if (!on(c)) return say('Nobody here is offering bounties.');
  const P = poster(c);
  if (!P) return say(c.actorHere()
    ? c.actorHere()!.name + ' doesn\'t pay bounties. Ask the elder of a settlement, or whoever keeps the peace there.'
    : 'There is nobody here who pays bounties. Ask the elder of a settlement, or whoever keeps the peace there.');
  const { a, B, s } = P;
  const week = Math.floor(today(c) / 7);
  const b = c.version >= TEETH_V ? bountyFor(c, s, week) : bountyOf(c, s, week);
  if (!b) return [{ t: 'npc', s: fill(B.none, { name: a.name }) }];
  const cur = localCurrency(c, a.genre);
  if (c.store.paidOnce('faucet:bounty', playerAccount(c.player.id), whyOf(b))) return [{ t: 'npc', s: a.name + ' says, "You\'ve had this week\'s ' + B.word + '. Come back next week."' }];
  const [px, py] = c.pos();
  const d = Math.max(Math.abs(b.x - px), Math.abs(b.y - py));
  const where = d === 0 ? 'right here' : distWord(d) + ' to the ' + compass(b.x - px, b.y - py);
  const out: Line[] = [{ t: 'npc', s: fill(B.notice, { name: a.name, quarry: an(b.creature.word), where, reward: money(b.reward, cur) }) }];
  if (b.hard) out.push({ t: 'dim', s: phraseOf(c, 'bounty.hard') ?? 'It is the harder of this week\'s two bounties here.' });
  if (killedFor(c, b)) out.push({ t: 'dim', s: 'You have already killed it. Type collect bounty.' });
  else if (!c.creatures.individuals(b.lair, b.creature, c.clock.now()).length) out.push({ t: 'dim', s: 'It seems someone has already dealt with it. There will be another next week.' });
  else {
    out.push({ t: 'dim', s: c.version >= QUARRY_V ? fill(phraseOf(c, c.version >= BOUNTY_TIP_V ? 'bounty.any.51' : 'bounty.any') ?? 'Kill it, come back here and type collect bounty.', { creature: b.creature.word }) : 'Kill it, come back here and type collect bounty.' });
    // version 36: what you were told is noted on you, so travel can take you to the lair and back again
    if (c.version >= HUNT_V) (c.player as Hunter).hunt = { s: s.id, week, lair: b.lair, word: b.creature.word, x: b.x, y: b.y, at: c.key(), who: a.name, ...(b.hard ? { hard: true } : {}) };
  }
  return out;
}

function collect(c: GameContext): Line[] {
  if (!on(c)) return say('There is nothing here to collect.');
  const P = poster(c);
  if (!P) return say('Bounties are paid by the elder of a settlement, or whoever keeps the peace there.');
  const { a, B, s } = P;
  const week = Math.floor(today(c) / 7), acct = playerAccount(c.player.id), cur = localCurrency(c, a.genre);
  let open: Bounty | null = null;
  for (const w of [week, week - 1].filter((w) => w >= 0)) for (const b of c.version >= TEETH_V ? bountiesOf(c, s, w) : [bountyOf(c, s, w)]) {
    if (!b || c.store.paidOnce('faucet:bounty', acct, whyOf(b))) continue;
    if (!killedFor(c, b)) { if (w === week && !!b.hard === !!(c.player as Hunter).hunt?.hard) open = b; continue; }
    ensureLife(c);
    if (c.version >= QUARRY_V) (c.player as Slain).slain!.splice(killFor(c, b), 1);
    pay(c, 'faucet:bounty', acct, b.reward, cur, whyOf(b), 'world');
    like(c, a.id, 3);
    recordDeed(c, 'bounty', b.creature.word);
    return [{ t: 'npc', s: fill(B.paid, { name: a.name, creature: b.creature.word, reward: money(b.reward, cur) }) },
      ...journalAdd(c, 'bounty', 'Collected the ' + B.word + ' on ' + an(b.creature.word) + '.', b.creature.danger)];
  }
  if (open) return [{ t: 'npc', s: a.name + ' says, "The ' + B.word + ' is for ' + an(open.creature.word) + ', and it isn\'t dead yet."' }];
  return [{ t: 'npc', s: a.name + ' says, "There\'s nothing owed to you."' }];
}

/** A kill is noted on the player, for bounties: which lair, which day. */
/** A kill counts for a bounty: whoever struck the last blow, and (stage 12) a party member who fought it too. */
function slewIt(c: GameContext, k: Creature): Line[] {
  if (!on(c)) return [];
  const p = c.player as Slayer;
  const slew = (p.slew ??= {});
  delete slew[k.lair];
  slew[k.lair] = today(c);
  const keys = Object.keys(slew);
  if (keys.length > SLEW_LIMIT) for (const old of keys.slice(0, keys.length - SLEW_LIMIT)) delete slew[old];
  if (c.version >= QUARRY_V && k.at) {
    const [x, y] = k.at.split(',').map(Number) as [number, number];
    const slain = ((p as Slain).slain ??= []);
    slain.push([k.def.id, x, y, today(c)]);
    if (slain.length > SLEW_LIMIT) slain.splice(0, slain.length - SLEW_LIMIT);
  }
  return [];
}
killHooks.push(slewIt);
shareHooks.push(slewIt);

/** Dealers: a shopkeeper who also buys these tags, at their margin. */
wantHooks.push((c, a, o) => {
  if (!a.person) return null;
  const D = c.registry.all<DealerDef>('dealers').find((d) => d.people.includes(a.person!) && d.genres.includes(a.genre ?? '') && o.tags.some((t) => d.buys.includes(t)));
  return D ? D.margin : null;
});

/** Found coin is changed into money at its worth, once (it leaves the world for the shopkeeper's purse). */
cashHooks.push((c, a, o) => {
  if (!o.tags.includes('currency')) return null;
  const acct = playerAccount(c.player.id), why = 'found ' + o.id;
  if (c.store.paidOnce('faucet:found', acct, why)) return null;
  const n = worth(c.registry, c.world.kindDef(o.kind), o.tags), cur = localCurrency(c, a.genre);
  if (!c.transfer(o.id, c.invKey, 'purse:' + a.id)) return say('It is gone.');
  pay(c, 'faucet:found', acct, n, cur, why, 'world');
  return say(a.name + ' looks the ' + o.name + ' over and gives you ' + money(n, cur) + ' for it.');
});

/** What a search outdoors may turn up here: the forage entries for this biome and genre, less what the genre shuns. */
export function forageHere(c: GameContext): { E: Resolved<ForageDef>; kind: string; weight: number }[] {
  return forageAt(c, ...c.pos());
}
/** What the country at a place could give a forager (version 38 reads it for places nearby). */
export function forageAt(c: GameContext, x: number, y: number, z: number): { E: Resolved<ForageDef>; kind: string; weight: number }[] {
  const rm = c.world.room(x, y, z);
  if (z > 0 || !rm.exists || rm.settlement || rm.dungeon) return [];
  const shuns = c.registry.get<GenreDef>('genres', rm.genre ?? '')?.shuns ?? [];
  const out: { E: Resolved<ForageDef>; kind: string; weight: number }[] = [];
  for (const E of c.registry.all<ForageDef>('forage')) {
    if (E.biomes && !E.biomes.includes(rm.biome)) continue;
    if (E.genres && !E.genres.includes(rm.genre ?? '')) continue;
    for (const f of E.finds) {
      const K = c.registry.get<KindDef>('kinds', f.kind);
      if (K && !(K.tags ?? []).some((t) => shuns.includes(t))) out.push({ E, kind: f.kind, weight: f.weight });
    }
  }
  return out;
}

findHooks.push((c, again) => {
  if (!on(c)) return null;
  const pool = forageHere(c);
  if (!pool.length) return null;
  const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y), region = rx + ',' + ry, day = today(c);
  const rid = 'region:' + region, flag = 'foraged:' + c.player.id;
  if (c.store.prop(rid, flag) === day) return again ? null : say('You find nothing hidden here. You have already foraged in this country today, so try again tomorrow, or somewhere else.');
  c.record({ op: 'set', id: rid, prop: flag, value: day });
  ensureLife(c);
  practise(c.registry, c.player, 'survival');
  const p = Math.min(FORAGE_MAX, FORAGE_BASE + FORAGE_PER_SKILL * skillLevel(c.registry, c.player, 'survival'));
  // version 44 (round 17, #79): a fresh look over the country that finds nothing says so, even in a room searched before
  // (it read "You have already searched here thoroughly", as if the search had not been made)
  if (draw(c.world.S, 'forage', c.player.id, region + ':' + day) >= p) return again && c.version < FEED_V ? null : say('You search the ground but find nothing hidden here, and nothing worth carrying.');
  const f = pickWeighted(stream(c.world.S, 'forage', c.player.id, region + ':' + day + ':kind'), pool);
  const id = 'forage:' + c.player.id + ':' + region + ':' + day;
  if (!c.store.spawn(id)) c.record({ op: 'spawn', id, kind: f.kind, at: c.key(), v: c.version, source: 'forage' });
  const thing = c.world.object(id) as Thing | null;
  const name = thing ? things([thing]) : an(f.kind);
  if (thing && c.transfer(id, c.key(), c.invKey)) return say(fill(f.E.line, { thing: name }) + ' You put it in your pack.');
  return say(fill(f.E.line, { thing: name }));
});

export const earnSystem: System = {
  id: 'earn',
  description: 'Ways to earn: bounties, dealers, found coin and foraging (stage 10).',
  actions: { bounties: (c) => bounties(c), collect: (c) => collect(c) },
};

/** Version 38 (round 14): provisions. Nobody heads into the wild with nothing to eat or drink: at a shop at work that
 * sells them, a player carrying fewer than PROVISIONS drinks (or foods) buys one, when they can pay for it twice
 * over. Round 14's players passed waterskins in 13 shops in four runs and bought none, then died of thirst outside. */
export const PROVISIONS = 2;
function shopWares(c: GameContext): { a: Actor; cur: string; wares: { name: string; price: number; K: KindDef; tags: string[] }[] } | null {
  const a = c.actorHere(), S = a && shopOf(c, a);
  if (!a || !S || whereabouts(c.registry, a.person, c.phase()) !== 'work' || opinion(c, a.id) <= -40) return null;
  const cur = localCurrency(c, a.genre);
  return { a, cur, wares: stock(c, a, S) };
}
const isFood = (K: KindDef, tags: string[]) => !!K.nourish?.hunger || tags.includes('food');
const isDrinkKind = (K: KindDef, tags: string[]) => !!K.nourish?.thirst && !isFood(K, tags);
function provision(c: GameContext, want: (K: KindDef, tags: string[]) => boolean, spare: number, say: string): Offer | null {
  const sh = shopWares(c);
  if (!sh) return null;
  const o = sh.wares.filter((f) => want(f.K, f.tags) && !!tenderFor(c, f.price * spare, sh.cur)).sort((p, q) => p.price - q.price)[0];
  if (!o) return null;
  const cmd = 'buy ' + o.name.replace(/^(?:an?|some) /, '');
  return { cmd, say: fill(say, { who: sh.a.name.split(/[ ,]/)[0]!, it: o.name, price: money(o.price, sh.cur), cmd }) };
}
/** Version 44 (round 17, #98): sick, with a cure carried or sold here: take it (rest was the only advice for weeks of
 * fever). Offered behind anything that would kill sooner. */
export const CURE_V = 44;
/** Version 47 (#217): shops seen selling a cure are remembered (`cureShops`, at most CURE_SHOPS), and sick with no cure
 * carried or sold here, the way to the nearest that sells one for this sickness is offered. */
/** Version 48 (#254): a shop is remembered for what it sells that would be offered for a sickness, and the steps to it
 * keep to one route. */
export const CURE_KEPT_V = 48;
export const CURE_WAY_V = 47, CURE_SHOPS = 6, CURE_REACH = 16, CURE_TRY = 30, CURE_REST = 144;
function noteCureShop(c: GameContext): void {
  const sh = shopWares(c), rm = c.world.room(...c.pos()), town = rm.settlement?.name ?? '';
  if (!sh) return;
  // (from CURE_KEPT_V only what would be offered to take for it: something to eat or tagged a cure; round 27 was sent
  // back to a shop whose only medicine was a bandage)
  const kept = (w: { K: KindDef; tags: string[] }) => (w.tags.includes('cure') || w.tags.includes('medicine')) && (c.version < CURE_KEPT_V || isFood(w.K, w.tags) || w.tags.includes('cure'));
  const tags = [...new Set(sh.wares.flatMap((w) => (kept(w) ? w.tags : [])))];
  const list = (c.player.cureShops ??= []), at = c.key(), i = list.findIndex((e) => e.at === at);
  if (i >= 0) list.splice(i, 1);
  if (tags.length) { list.push({ at, town, who: sh.a.name.split(/[ ,]/)[0]!, tags }); if (list.length > CURE_SHOPS) list.shift(); }
}
// version 50 (#306): sick with no cure in reach, once a day it is said when the sickness should pass, with rest to ease
// it (the cure offers above come first when they can be taken: they are sooner)
dangerHooks.push((c) => {
  if (c.version < SICK_PASS_V || !c.player.body || beset(c)) return null;
  const D = playerIllness(c), s = c.player.sick;
  if (!D || !s) return null;
  const p = c.player as typeof c.player & { sickTold?: number }, now = c.player.turn ?? 0;
  if (p.sickTold !== undefined && now - p.sickTold < SICK_TELL) return null;
  p.sickTold = now;
  const cmd = 'rest';
  return { cmd, keep: true, soon: 100_000, say: fill(phraseOf(c, 'sick.pass') ?? 'You are sick with {ill}. It should pass on its own in {left}. You could try: {cmd}.', { ill: theWord(D.word), left: timeLeft(c, s.until), cmd }) };
});
// round 34 (danger with teeth): a wound still open, with no medicine carried, at a keeper who sells some you can pay for:
// buy it (a healer's care for coin); systems/survival.ts then offers to use it
readyHooks.push((c) => {
  if (!isWounded(c) || !c.player.body || beset(c) || c.player.body.hp * 3 <= limits(c).hp) return null;
  if (c.inventory().some((o) => o.tags.includes('medicine') && !!c.world.kindDef(o.kind).nourish?.heal)) return null;
  return provision(c, (K, tags) => tags.includes('medicine') && !!K.nourish?.heal, 1, phraseOf(c, 'wound.sold') ?? 'Your wound is still open, and {who} sells {it} for {price}. You could try: {cmd}.');
});
/** Version 50 (#306): how often (turns) a sickness with no cure in reach is said to pass. */
export const SICK_PASS_V = 50, SICK_TELL = 144;
dangerHooks.push((c) => {
  if (c.version < CURE_V || !c.player.body || beset(c)) return null;
  if (c.version >= CURE_WAY_V) noteCureShop(c);
  const D = playerIllness(c);
  if (!D) return null;
  const edible = (K: KindDef, tags: string[]) => isFood(K, tags) || tags.includes('cure');
  const soon = 400 + c.player.body.hp * 4;
  const carried = c.inventory().find((o) => cures(c, o.tags, D) && edible(c.world.kindDef(o.kind), o.tags));
  if (carried) { const cmd = 'eat ' + call(c, carried); return { cmd, keep: true, soon, say: fill(phraseOf(c, 'sick.carried') ?? 'You are sick with {ill}, and {it} would ease it. You could try: {cmd}.', { ill: theWord(D.word), it: 'the ' + carried.name, cmd }) }; }
  const o = provision(c, (K, tags) => cures(c, tags, D) && edible(K, tags), 1, phraseOf(c, 'sick.sold') ?? 'You are sick, and {who} sells {it} for {price}, which would ease it. You could try: {cmd}.');
  if (o) return { ...o, keep: true, soon };
  // version 47: none here, so the way to the nearest shop seen that sells a cure for it
  if (c.version < CURE_WAY_V) return null;
  const [x, y] = c.pos(), shops = (c.player.cureShops ?? []).filter((e) => e.at !== c.key() && cures(c, e.tags, D))
    .map((e) => { const [ex, ey] = e.at.split(',').map(Number) as [number, number]; return { ...e, x: ex, y: ey, d: Math.abs(ex - x) + Math.abs(ey - y) }; }).sort((a, b) => a.d - b.d);
  // (near enough, and not while badly hurt: a long trip sick and wounded is how a sickness kills)
  const e = shops[0];
  if (!e || e.d > CURE_REACH || c.player.body.hp * 3 <= limits(c).hp) return null;
  const told = e.town ? fill(phraseOf(c, 'sick.way') ?? 'You are sick with {ill}, and a shop in {town} sells a cure for it.', { ill: theWord(D.word), town: e.town })
    : fill(phraseOf(c, 'sick.way.who') ?? 'You are sick with {ill}, and {who} sells a cure for it.', { ill: theWord(D.word), who: e.who });
  // the town first (a journey), then within it the steps to the shop; never a long trudge one step at a time
  const inTown = !!e.town && c.world.room(...c.pos()).settlement?.name === e.town;
  const place = e.town && !inTown ? c.world.places.near(x, y, 1).find((p) => p.type === 'settlement' && p.name === e.town) : undefined;
  let w = place ? offerToward(c, place, told) : offerToward(c, { id: 'cure:' + e.at, name: e.town || e.who, x: e.x, y: e.y, type: 'shop' }, told);
  // (steps to the shop keep to one route; round 27's went back and forth between two rooms beside it)
  if (c.version >= CURE_KEPT_V && !place && w && /^go /.test(w.cmd)) {
    const d = routeStep(c, e.x, e.y);
    const name = d && ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d];
    w = name ? { ...w, cmd: 'go ' + name, say: told + ' ' + e.who + ' is to the ' + compass(e.x - x, e.y - y) + '. You could try: go ' + name + '.' } : null;
  }
  if (!w || /^go /.test(w.cmd) && !inTown && e.d >= 3) return null;
  // (offered for CURE_TRY turns without getting there, it is let be for a day: the way may be shut, or too hard)
  const tr = c.player.cureTry;
  if (!tr || tr[0] !== e.at || c.player.turn - tr[1] > CURE_TRY + CURE_REST) c.player.cureTry = [e.at, c.player.turn];
  else if (c.player.turn - tr[1] > CURE_TRY) return null;
  return { ...w, keep: true, soon };
});

// first of the ready steps: stocking up before the road comes before the next step toward a destiny
readyHooks.unshift((c) => {
  if (c.version < DIRE_V || !c.player.body || c.pos()[2] !== 0) return null;
  const inv = c.inventory(), K = (o: Thing) => c.world.kindDef(o.kind);
  const say = c.world.phrases('kit.buy')[0] ?? '{who} sells {it} for {price}, for the road. You could try: {cmd}.';
  if (inv.filter((o) => isDrinkKind(K(o), o.tags) || (o.tags.includes('vessel') && o.tags.includes('water-source'))).length < PROVISIONS) {
    const o = provision(c, isDrinkKind, 2, say);
    if (o) return o;
  }
  if (inv.filter((o) => isFood(K(o), o.tags)).length < PROVISIONS) { const o = provision(c, isFood, 2, say); if (o) return o; }
  // version 38: something to carry water in, when you carry nothing that holds it
  const vessel = (K: KindDef, tags: string[]) => tags.includes('vessel') && !tags.includes('vessel-brew') && !K.nourish;
  if (!inv.some((o) => vessel(K(o), o.tags))) return provision(c, vessel, 2, say);
  return null;
});
drinkHooks.push((c) => {
  const o = provision(c, isDrinkKind, 1, c.world.phrases('need.buydrink')[0] ?? 'You are parched, and {who} sells {it} for {price}. You could try: {cmd}.');
  return o && { ...o, keep: true };
});
