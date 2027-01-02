/**
 * Quests from real needs (stage 3, packs/needs).
 *
 * A need belongs to a real person for a stretch of days (an epoch): whether a
 * farmer has lost an ox this week is a draw on the stream need:<id> keyed by
 * the person and the epoch, and the ox is then really out there, in a real
 * room. A cull is only asked for when a lair of that creature really lies
 * near; a letter only goes to a settlement that really exists.
 *
 * Finishing a need changes the world for everyone (set deltas): the ox grazes
 * at home again, a culled creature keeps away from the region for a while,
 * the person thinks better of you. A need nobody meets fails when its days
 * run out, and that is remembered too.
 */
import { WILDS_V } from '../engine/creatures.js';
import { TIE_KINDS_51, TIE_THIRDS } from './decks.js';
import { backWay, call, DIRE_V, earnHooks, readyHooks, type Offer, failed, EARN_V, isParked, LED_V, MIDDLE_V, unsafe, NEXT_V, TIDY_V, TRAVEL_V, WHY_V, nextHooks, offerToward, promisedHooks, STAIRS_BELOW_V, lastVerb, DEADLY } from '../engine/next.js';
import { personNow } from '../engine/generations.js';
import { powerHooks } from '../engine/powers.js';
import type { System, Line } from '../engine/systems.js';
import { BRIEF_V, FOLLOW_V, followHooks, joinHooks, JOINED_V, WALK_V, wayFor, walkHooks, type GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { CreatureDef, NeedDef } from '../engine/types.js';
import type { Actor, Thing } from '../engine/world.js';
import { tierHooks } from '../engine/tiers.js';
import { GIVE_UP, ROUTE_V, roundWhy, routeStep } from '../engine/route.js';
import type { QuestRecord } from '../engine/body.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { worldDay } from '../engine/calendar.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { draw, int, stream } from '../engine/streams.js';
import { cap, compass, distWord, fill, list, plural } from '../engine/text.js';
import { localCurrency, money, pay, playerAccount, worth, worthIn } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { v3 } from './survival.js';
import { recordDeed, FORM_V, deedsOf, standings, GRUDGE_V } from '../engine/rumours.js';
import { REGION_SIZE } from '../engine/world.js';
/** Version 44: the form a finished need is told in (packs/deeds/v44-forms.json), and whether it names the one it was for. */
export const DEED_FORMS: Record<string, { form: string; who?: boolean }> = { 'lost-person': { form: 'find-lost', who: true }, rescue: { form: 'rescue', who: true }, escort: { form: 'escort', who: true }, guard: { form: 'keep-watch' } };
import { cures, giveCure, personIll } from './society.js';
import { canTrade, neededHooks, NEEDED_V, shopOf, stock, tenderFor } from './town.js';
import { whereabouts, isIn } from '../engine/schedule.js';
import { charterAt, contrabandOf } from './finance.js';
import { check, practise, skillLevel } from '../engine/body.js';
import { stats } from '../engine/life.js';
import { DUNGEON_V, linkKey } from '../engine/dungeons.js';
import { pick } from '../engine/streams.js';

/** Needs from generator version 8 (escorts, rescues, investigations ...) come only to people in regions first seen at 8 or later. */
export const NEEDS_V = 8;
/** Creatures that make a lair a real danger to someone held there or a thing stolen to it. */
const HOSTILE = new Set(['predator', 'territorial']);

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];

export interface Need {
  N: NeedDef; epoch: number; actor: Actor;
  /** What makes it real: where the animal is, the lair to clear, the person to reach. */
  target?: string; targetName?: string; creature?: string; lair?: string;
  /** Version 8: who it is about, what was lost (a kind), and the dungeon level of a retrieval. */
  who?: string; item?: string;
  /** Already met (by anyone) or already failed. */
  met?: unknown; failed?: unknown;
  ends: number;
}

const needProp = (N: NeedDef, e: number) => 'need:' + N.id + ':' + e;
const epochEnds = (N: NeedDef, e: number) => WORLD_EPOCH_MS + realMsFor((e + 1) * N.days * 1440);

/** Where a lost animal wandered: a passable, unsettled room a few steps from home. */
function strayTo(c: GameContext, a: Actor, N: NeedDef, e: number): string | null {
  const [x, y] = xyz(keyOf(a));
  const r = stream(c.world.S, 'need:' + N.id, a.id, 'target:' + e);
  for (let i = 0; i < 30; i++) {
    const tx = x + int(r, -6, 6), ty = y + int(r, -6, 6);
    if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) < 3) continue;
    const rm = c.world.room(tx, ty, 0);
    if (!rm.exists || rm.settlement || c.world.regionOf(tx, ty).v < 3) continue;
    return tx + ',' + ty + ',0';
  }
  return null;
}

/** The nearest real lair of one of these creatures within a walk of home. */
function lairNear(c: GameContext, a: Actor, ids: string[] | ((C: CreatureDef) => boolean)): { lair: string; at: string; C: CreatureDef } | null {
  const [x, y] = xyz(keyOf(a));
  const ok = typeof ids === 'function' ? ids : (C: CreatureDef) => ids.includes(C.id);
  let best: { lair: string; at: string; C: CreatureDef; d: number } | null = null;
  for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    if (best && d >= best.d) continue;
    for (const L of c.creatures.lairsAt(x + dx, y + dy, 0)) if (ok(L.def)) best = { lair: L.id, at: (x + dx) + ',' + (y + dy) + ',0', C: L.def, d };
  }
  return best;
}
/** A hostile lair near home: from the need's own list, or any that would really hurt someone. */
const hostileNear = (c: GameContext, a: Actor, N: NeedDef) => lairNear(c, a, N.creatures?.length ? N.creatures : (C) => HOSTILE.has(C.behaviour) && C.danger >= 1);

/** Another settlement within reach whose square has someone to meet, maybe only in another realm. */
function townNear(c: GameContext, a: Actor, rad: number, r: () => number, ok?: (x: number, y: number) => boolean): { x: number; y: number; name: string; who: Actor } | null {
  const [ax, ay] = xyz(keyOf(a));
  const towns = c.world.places.near(ax, ay, rad).filter((s) => s.type === 'settlement' && s.id !== a.home && (!ok || ok(s.x, s.y)));
  for (let i = 0; i < 4 && towns.length; i++) {
    const S = towns.splice(Math.floor(r() * towns.length), 1)[0]!;
    const sq = c.world.room(S.x, S.y, 0);
    if (sq.actor) return { x: S.x, y: S.y, name: S.name, who: sq.actor };
  }
  return null;
}
const otherRealm = (c: GameContext, a: Actor) => {
  const [ax, ay] = xyz(keyOf(a)), home = c.world.society.realmOf(...c.world.regionCoords(ax, ay)).id;
  return (x: number, y: number) => c.world.society.realmOf(...c.world.regionCoords(x, y)).id !== home;
};

/** A version 8 need made real: who, where and what, each on the need's own stream. Null if it can't be. */
function makeReal8(c: GameContext, a: Actor, N: NeedDef, e: number, need: Need): Need | null {
  const [ax, ay] = xyz(keyOf(a));
  const r = stream(c.world.S, 'need:' + N.id, a.id, 'real:' + e);
  const who = () => c.world.nameFrom('person', stream(c.world.S, 'need:' + N.id, a.id, 'who:' + e));
  const nameOf = (x: Actor) => c.version >= 6 ? personNow(c, x).name : x.name;
  switch (N.type) {
    case 'lost-person': {
      const t = strayTo(c, a, N, e);
      if (!t) return null;
      need.target = t; need.who = who();
      return need;
    }
    case 'escort': {
      const T = townNear(c, a, 3, r);
      if (!T) return null;
      need.target = T.x + ',' + T.y + ',0'; need.targetName = nameOf(T.who) + ' the ' + T.who.role + '|' + T.name; need.who = who();
      return need;
    }
    case 'rescue': case 'recover': {
      // version 47 (#221): people are taken by those who take people, never by wild beasts
      const L = N.type === 'rescue' && c.version >= SITUATION_V ? lairNear(c, a, (C) => HOSTILE.has(C.behaviour) && C.danger >= 1 && !(C.tags ?? []).some((t) => t === 'animal' || t === 'insect')) : hostileNear(c, a, N);
      if (!L) return null;
      need.lair = L.lair; need.target = L.at; need.creature = L.C.id;
      if (N.type === 'rescue') need.who = who();
      else { if (!N.items?.length) return null; need.item = pick(r, N.items); }
      return need;
    }
    case 'retrieve': {
      if (!N.items?.length || c.version < DUNGEON_V) return null;
      const [rx, ry] = c.world.regionCoords(ax, ay);
      let D = null as ReturnType<typeof c.world.dungeons.inRegion>;
      for (let rad = 0; rad <= 1 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad && !D; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === rad) D = c.world.dungeons.inRegion(rx + dx, ry + dy);
      }
      if (!D) return null;
      const n = Math.min(D.depth, 1 + int(r, 1, 2)), L = c.world.dungeons.level(D, n);
      const cells = [...L.cells].filter((k) => k !== L.entry).sort();
      need.target = pick(r, cells) + ',' + -n; need.targetName = D.name + '|' + n; need.item = pick(r, N.items);
      return need;
    }
    case 'investigate': {
      const opts: { at: string; name: string }[] = [];
      if (N.what !== 'dungeon') for (const L of c.world.places.near(ax, ay, 2)) if (L.type === 'landmark' && L.d >= 3) opts.push({ at: L.x + ',' + L.y + ',0', name: L.name });
      if (N.what !== 'landmark' && c.version >= DUNGEON_V) {
        const [rx, ry] = c.world.regionCoords(ax, ay);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const D = c.world.dungeons.inRegion(rx + dx, ry + dy);
          if (D) opts.push({ at: D.x + ',' + D.y + ',0', name: D.name });
        }
      }
      if (!opts.length) return null;
      const o = pick(r, opts);
      need.target = o.at; need.targetName = o.name;
      return need;
    }
    case 'cure': return personIll(c, a) ? need : null;
    case 'guard': {
      const L = hostileNear(c, a, N);
      if (!L) return null;
      // version 44: a house that is itself the lair has nothing to keep out (round 17: the boar laired in the house)
      if (c.version >= WATCH_V && L.at === keyOf(a)) return null;
      need.creature = L.C.id; need.target = L.at;
      return need;
    }
    case 'negotiate': {
      const T = townNear(c, a, 4, r, otherRealm(c, a)) ?? townNear(c, a, 3, r);
      if (!T) return null;
      need.target = T.x + ',' + T.y + ',0'; need.targetName = nameOf(T.who) + ' the ' + T.who.role + '|' + T.name;
      return need;
    }
    case 'smuggle': {
      if (!N.items?.length) return null;
      const away = otherRealm(c, a);
      const T = townNear(c, a, 4, r, (x, y) => {
        if (!away(x, y)) return false;
        const ch = charterAt(c, x, y), tag = ch && contrabandOf(c, ch.R, ch.C);
        return !!tag && N.items!.some((k) => c.world.kindDef(k).tags?.includes(tag));
      });
      if (!T) return null;
      const ch = charterAt(c, T.x, T.y)!, tag = contrabandOf(c, ch.R, ch.C)!;
      need.target = T.x + ',' + T.y + ',0'; need.targetName = nameOf(T.who) + ' the ' + T.who.role + '|' + T.name;
      need.item = pick(r, N.items.filter((k) => c.world.kindDef(k).tags?.includes(tag)));
      return need;
    }
    case 'repair': return N.wants?.length ? need : null;
    default: return null;
  }
}

/** The need this person has now, if any, made real. */
export function needOf(c: GameContext, a: Actor | null, now = c.clock.now(), only?: NeedDef['type']): Need | null {
  if (!a || !a.person || c.version < 3) return null;
  const [ax, ay] = xyz(keyOf(a));
  if (c.world.regionOf(ax, ay).v < 3) return null;
  const day = worldDay(now);
  // version 8 needs come only to people in regions first seen at 8 or later, and come up first there
  const v = Math.min(c.version, c.world.regionOf(ax, ay).v);
  const all = c.registry.all<NeedDef>('needs').filter((N) => N.since < NEEDS_V || v >= NEEDS_V);
  // from version 8 the needs a person might have are weighed in an order of their own, new each world week, so no kind crowds out the rest
  const week = Math.floor(day / 7);
  const defs = v >= NEEDS_V ? all.map((N) => [draw(c.world.S, 'needs', a.id, 'order:' + week + ':' + N.id), N] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]) : all;
  for (const N of defs) {
    if (N.chained) continue;
    // a cure is wanted only by someone who is really ill
    if (N.type === 'cure' && (N.since ?? 0) >= NEEDS_V && !personIll(c, a)) continue;
    if (N.jobs && !N.jobs.includes(a.person)) continue;
    if (N.genres && !(a.genre && N.genres.includes(a.genre))) continue;
    const e = Math.floor(day / N.days);
    if (draw(c.world.S, 'need:' + N.id, a.id, 'epoch:' + e) >= (v >= CAST_V ? castChance(c, a, N.chance) : N.chance)) continue;
    // one need at a time: the first that comes up is theirs, and if it can't be made real they have none
    if (only && N.type !== only && !N.then) return null;
    let need = realNeed(c, a, N, e, epochEnds(N, e));
    // a chain: once a step is met, the person's need is the next step, until the end of the chain
    while (need?.met && need.N.then) {
      const T = c.registry.get<NeedDef>('needs', need.N.then);
      const next = T ? realNeed(c, a, T, e, need.ends + realMsFor(T.days * 1440)) : null;
      if (!next) break;
      need = next;
    }
    if (only && need && need.N.type !== only) return null;
    return need;
  }
  return null;
}

/** One need of one person for one stretch of days, made real (or null). */
function realNeed(c: GameContext, a: Actor, N: NeedDef, e: number, ends: number): Need | null {
  const [ax, ay] = xyz(keyOf(a));
  {
    const need: Need = { N, epoch: e, actor: a, ends };
    const state = c.store.prop(a.id, needProp(N, e)) as { done?: string; failed?: boolean } | undefined;
    if (state?.done) need.met = state.done;
    if (state?.failed) need.failed = true;
    if ((N.since ?? 0) >= NEEDS_V) return makeReal8(c, a, N, e, need);
    if (N.type === 'lost-animal') {
      const t = strayTo(c, a, N, e);
      if (!t) return null;
      need.target = t; need.creature = N.creatures?.[0];
    } else if (N.type === 'cull') {
      const L = lairNear(c, a, N.creatures ?? []);
      if (!L) return null;
      need.lair = L.lair; need.target = L.at; need.creature = L.C.id;
    } else if (N.type === 'deliver') {
      const S = c.world.places.near(ax, ay, 3).find((s) => s.type === 'settlement' && s.id !== a.home);
      if (!S) return null;
      const sq = c.world.room(S.x, S.y, 0);
      if (!sq.actor) return null;
      need.target = S.x + ',' + S.y + ',0';
      need.targetName = (c.version >= 6 ? personNow(c, sq.actor).name : sq.actor.name) + ' the ' + sq.actor.role + '|' + S.name;
    }
    return need;
  }
  return null;
}

function where(c: GameContext, from: string, to: string): string {
  const [x, y] = xyz(from), [tx, ty] = xyz(to);
  const d = Math.max(Math.abs(tx - x), Math.abs(ty - y));
  return d === 0 ? 'right here' : distWord(d) + ' to the ' + compass(tx - x, ty - y);
}

function askText(c: GameContext, n: Need): string {
  const text = c.version >= ASK_V ? askWords(c, n) : n.N.ask;
  return fillNeed(c, text, n, n.target ? where(c, keyOf(n.actor), n.target) : 'nearby');
}
/** Version 46 (round 24, issue 187): a need is asked in one of several wordings (`ask.<need>`, besides its own), drawn
 * by the asker and kept from one another asked lately (`player.asked`), and sometimes begun with the asker's own trade
 * or town (`ask.lead`). The same asker keeps the same words. */
export const ASK_V = 46;
const ASKED = 24;
function askWords(c: GameContext, n: Need): string {
  const alts = [n.N.ask, ...(c.registry.get<{ id: string; options: string[] }>('phrases', 'ask.' + n.N.id)?.options ?? [])];
  const asked = (c.player.asked ??= []);
  const mine = asked.find((x) => x[0] === n.actor.id && x[1] === n.N.id);
  let k = mine ? mine[2] : -1;
  if (k < 0 || k >= alts.length) {
    const start = int(stream(c.world.S, 'ask', n.actor.id + '#' + n.epoch, 'words'), 0, alts.length - 1);
    const used = new Set(asked.filter((x) => x[1] === n.N.id).map((x) => x[2]));
    k = start;
    for (let i = 0; i < alts.length; i++) { const j = (start + i) % alts.length; if (!used.has(j)) { k = j; break; } }
    asked.push([n.actor.id, n.N.id, k]);
    if (asked.length > ASKED) asked.splice(0, asked.length - ASKED);
  }
  const leads = c.registry.get<{ id: string; options: string[] }>('phrases', 'ask.lead')?.options ?? [];
  const r = stream(c.world.S, 'ask', n.actor.id + '#' + n.epoch, 'lead');
  if (!leads.length || r() >= 0.5) return alts[k]!;
  const [x, y, z] = xyz(keyOf(n.actor));
  const town = c.world.room(x, y, z).settlement ? c.world.places.settlementAt(x, y)?.s.name : undefined;
  const fits = leads.filter((l) => (!l.includes('{town}') || town) && (!l.includes('{role}') || n.actor.role));
  if (!fits.length) return alts[k]!;
  const lead = pick(r, fits).split('{town}').join(town ?? '').split('{role}').join(n.actor.role ?? '');
  return lead + ' ' + alts[k]!;
}
/** A need's words with its facts put in: who, what, where, the creature, the place. */
function fillNeed(c: GameContext, text: string, n: { N: NeedDef; creature?: string; targetName?: string; who?: string; item?: string }, whereWord = 'nearby'): string {
  const C = n.creature ? c.registry.get<CreatureDef>('creatures', n.creature) : undefined;
  const [who, place] = (n.targetName ?? '|').split('|');
  const item = n.item ? (c.registry.get('kinds', n.item) ? n.item : c.world.object(n.item)?.kind ?? '') : '';
  const all = (s: string, k: string, v: string) => s.split(k).join(v);
  let s = all(all(all(text, '{who}', n.who ?? ''), '{item}', item), '{target}', who ?? '');
  s = all(s, '{place}', place ?? '');
  s = s.replace('{creature}', C ? (n.N.type === 'cull' ? an(C.word) : C.word) : '');
  return s.replace('{where}', whereWord);
}

const mine = (c: GameContext) => (c.player.quests ??= []);
const openWith = (c: GameContext, actorId: string) => mine(c).filter((q) => q.actor === actorId && q.state === 'open');

function reward(c: GameContext, n: Need, q: QuestRecord, type: string = n.N.type): number {
  const C = q.creature ? c.registry.get<CreatureDef>('creatures', q.creature) : undefined;
  switch (type) {
    case 'lost-animal': return 12;
    case 'cull': return 10 + 6 * (C?.danger ?? 1);
    case 'deliver': { const [x, y] = xyz(q.home), [tx, ty] = xyz(q.target!); return 8 + Math.ceil(Math.max(Math.abs(tx - x), Math.abs(ty - y)) / 4); }
    // version 8
    case 'lost-person': return 14;
    case 'escort': case 'smuggle': { const [x, y] = xyz(q.home), [tx, ty] = xyz(q.target!); return (n.N.type === 'smuggle' ? 20 : 10) + Math.ceil(Math.max(Math.abs(tx - x), Math.abs(ty - y)) / 3); }
    case 'rescue': return 14 + 6 * (C?.danger ?? 1);
    case 'recover': return 12 + 4 * (C?.danger ?? 1);
    case 'retrieve': return 16 + 6 * Number(q.targetName?.split('|')[1] ?? 1);
    case 'investigate': return 12;
    case 'cure': return 20;
    case 'guard': return 14 + 2 * (C?.danger ?? 1);
    case 'negotiate': return 18;
    default: return 10;
  }
}

/** Something the person has to give besides coin, one drawn per need (made once, by key). */
function gift(c: GameContext, q: QuestRecord, N: NeedDef): Line[] {
  if (!N.gifts?.length) return [];
  const kind = pick(stream(c.world.S, 'need:' + N.id, q.actor, 'gift:' + q.epoch), N.gifts);
  const id = 'gift:' + q.id + ':' + c.player.id;
  if (!c.registry.get('kinds', kind) || c.store.spawn(id)) return [];
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'quest-gift' });
  if (!c.transfer(id, c.key(), c.invKey)) return [];
  return [{ t: 'text', s: q.actorName + ' gives you ' + an(c.world.object(id)?.name ?? kind) + ' as well.' }];
}

/** A need is met: the world remembers, the person pays and thinks better of you. */
/** Version 47 (round 26, #225): rewards grow with standing. Each rank held in the realm a job is done for adds RANK_PAY
 * of its pay (paid from `faucet:quest` as before). Read from the player's own ranks only. */
export const RANK_PAY_V = 47, RANK_PAY = 0.25;
function complete(c: GameContext, q: QuestRecord, extra = 0, away = false): Line[] {
  const n = needOf(c, c.world.room(...xyz(q.home)).actor, needAt(c, q));
  q.state = 'done';
  const out: Line[] = [];
  const N = c.registry.require<NeedDef>('needs', q.need);
  if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { done: c.player.id } });
  // version 44: someone who isn't in leaves their thanks with the pay
  // version 44: someone who isn't here doesn't speak; word of it reaches them and they send the pay
  if (!away && c.version >= HERE_V && c.actorHere()?.id !== q.actor) out.push({ t: 'event', s: phraseOf(c, 'quest.word', { who: q.actorName.split(/[ ,]/)[0]! }) });
  else if (!away) out.push({ t: 'npc', s: q.actorName + ': "' + fillNeed(c, N.thanks, { N, ...q }) + '"' });
  if (N.type === 'cull') {
    const [x, y] = xyz(q.home), [rx, ry] = c.world.regionCoords(x, y);
    for (const cr of N.creatures ?? []) c.record({ op: 'set', id: 'region:' + rx + ',' + ry, prop: 'culled:' + cr, value: c.clock.now() + realMsFor(N.days * 1440 * 2) });
  }
  // the person's need now may be another kind than the one taken on (it moved on meanwhile): a reward that can't be
  // read from it is read from the quest's own kind, so a finished need never fails to pay
  // (and one whose formula needs what this quest never had, such as a target, is read from the quest's own kind too)
  let base: number;
  try { base = n ? reward(c, n, q) : 10; } catch { base = NaN; }
  if (!Number.isFinite(base)) base = n ? reward(c, n, q, q.type) : 10;
  const [hx, hy] = xyz(q.home);
  // version 47 (#225): someone of rank in the asker's realm is paid more for the same work, a quarter more a rank
  const held = c.version >= RANK_PAY_V ? rankHeld(c, c.world.society.realmOf(...c.world.regionCoords(hx, hy))) : 0;
  const amount = Math.max(1, Math.round(base * (1 + RANK_PAY * held))) + extra;
  const a = c.world.room(...xyz(q.home)).actor;
  const cur = localCurrency(c, a?.genre, hx, hy);
  if (pay(c, 'faucet:quest', playerAccount(c.player.id), amount, cur, 'quest ' + q.id)) out.push({ t: 'text', s: 'You are paid ' + money(amount, cur) + '.' + (held ? ' ' + phraseOf(c, 'quest.ranked', {}) : '') });
  out.push(...gift(c, q, N));
  like(c, q.actor, 20);
  // version 47 (#221): how a captive was freed is heard of differently, and the one who asked feels it differently
  const how = c.version >= SITUATION_V && q.type === 'rescue' ? HOWS[q.how ?? ''] : c.version >= INQUIRY_V && q.type === 'investigate' ? LOOKS[q.how ?? ''] : c.version >= TERMS_V && q.type === 'negotiate' ? TERMS[q.how ?? ''] : undefined;
  // version 47 (#221): the captors' ledger brought home with them: handed over, a little more is given, and it is told
  const ledger = c.version >= SIDE_V && q.type === 'rescue' ? c.inventory().find((o) => o.id === ledgerId(q)) : undefined;
  if (ledger && c.transfer(ledger.id, c.invKey, 'delivered')) {
    out.push({ t: 'npc', s: q.actorName.split(/[ ,]/)[0] + ': "' + phraseOf(c, 'situation.thanks.ledger', { town: (c.store.prop(ledger.id, 'buyer') as string | undefined) ?? 'the next town' }) + '"' });
    if (pay(c, 'faucet:quest', playerAccount(c.player.id), LEDGER_PAY, cur, 'ledger ' + q.id)) out.push({ t: 'text', s: 'You are paid ' + money(LEDGER_PAY, cur) + ' more.' });
    recordDeed(c, 'expose-captors', q.who ?? q.actorName);
  }
  if (how) {
    if (!away && c.actorHere()?.id === q.actor) out.push({ t: 'npc', s: q.actorName.split(/[ ,]/)[0] + ': "' + phraseOf(c, (q.type === 'rescue' ? 'situation.thanks.' : q.type === 'negotiate' ? 'terms.thanks.' : 'inquiry.thanks.') + q.how, { who: q.who ?? '' }) + '"' });
    if (how.like) like(c, q.actor, how.like);
    // version 48 (#221): what was found close up is handed over too, and paid for
    if (how.pay && pay(c, 'faucet:quest', playerAccount(c.player.id), how.pay, cur, 'found ' + q.id)) out.push({ t: 'text', s: phraseOf(c, 'inquiry.paid', { pay: money(how.pay, cur) }) });
    if (how.also) recordDeed(c, how.also, q.who ?? q.actorName);
  }
  // version 44: told as what it was, of the one it was done for (the child found, not the parent who asked)
  if (c.version >= FORM_V) { const f = DEED_FORMS[q.type]; recordDeed(c, 'finish-need', f?.who ? q.who ?? q.actorName : q.actorName, undefined, how?.form ?? f?.form ?? 'help'); }
  else recordDeed(c, 'finish-need', q.actorName);
  out.push(...courtLine(c));
  // version 51 (#432): a job is practice in the skill it tests
  const sk = c.version >= JOB_PRACTICE_V ? JOB_SKILL[q.type] : undefined;
  if (sk) { const rose = practise(c.registry, c.player, sk, JOB_PRACTICE); if (rose) out.push({ t: 'dim', s: phraseOf(c, 'job.practice', { skill: c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('skills', sk)?.word ?? sk, level: String(rose) }) }); }
  out.push(...journalAdd(c, 'quest', 'Helped ' + q.actorName + ' with ' + jobWord(c, q, N) + '.'));
  return out;
}
/** Version 51 (#432, from #315): the skill each kind of job tests, practised by doing it (JOB_PRACTICE points). */
export const JOB_PRACTICE_V = 51, JOB_PRACTICE = 2;
export const JOB_SKILL: Record<string, string> = { 'lost-person': 'survival', 'lost-animal': 'survival', escort: 'survival', deliver: 'survival', fetch: 'survival', rescue: 'stealth', smuggle: 'stealth', recover: 'perception', retrieve: 'perception', investigate: 'perception', guard: 'perception', repair: 'craft', cure: 'healing', negotiate: 'trade', cull: 'melee' };

/** What a person says about their need when you talk to them (called by talk). */
export function questTalk(c: GameContext, a: Actor): Line[] {
  if (!v3(c)) return [];
  return [...castTalk(c, a), ...needTalk(c, a)];
}
function needTalk(c: GameContext, a: Actor): Line[] {
  ensureLife(c);
  const out: Line[] = [];
  // version 8: terms carried to someone elsewhere are talked through with them
  for (const q of mine(c)) if (q.state === 'open' && q.type === 'negotiate' && q.target === c.key() && !q.progress && a.id !== q.actor) return negotiate(c, q, a);
  for (const q of openWith(c, a.id)) {
    const N = c.registry.require<NeedDef>('needs', q.need);
    if (q.type === 'lost-animal' && q.following) return complete(c, q);
    if (q.type === 'cull' && (q.progress ?? 0) >= 1) return complete(c, q);
    if ((q.type === 'investigate' || q.type === 'negotiate') && (q.progress ?? 0) >= 1) return complete(c, q);
    if ((q.type === 'lost-person' || q.type === 'rescue') && q.following && q.home === c.key()) return complete(c, q);
    if (q.type === 'repair') out.push({ t: 'npc', s: a.name + ': "Have you found something to mend it with? ' + cap(list(N.wants ?? [])) + ' would do."' });
    else if (q.type === 'recover' || q.type === 'retrieve') out.push({ t: 'npc', s: a.name + ': "Did you find it? The ' + (q.item ? c.world.object(q.item)?.name ?? 'thing' : 'thing') + ', I mean."' });
    else if (q.type === 'guard') out.push({ t: 'npc', s: a.name + ': "Stay close by the house a while longer, please."' });
    else
    if (q.type === 'fetch') out.push({ t: 'npc', s: a.name + ': "Did you bring the ' + list(N.wants ?? []) + '? Give it here when you have it."' });
    else if (q.type === 'cull' && q.kills !== undefined && q.creature) { const C = c.registry.require<CreatureDef>('creatures', q.creature), left = (q.count ?? 1) - q.kills; out.push({ t: 'npc', s: a.name + ': "Any luck?"' }, { t: 'dim', s: phraseOf(c, 'cull.ask', { n: numWord(left), them: left === 1 ? C.word : them(C) }) }); }
    else out.push({ t: 'npc', s: a.name + ': "Any luck?"' });
    return out;
  }
  const n = needOf(c, a);
  if (!n) return pointTo(c, a);
  // version 50 (#346): the need stated now is the one `accept` takes, even if a new week has since begun
  if (c.version >= MATCH_V && !n.met) c.player.stated = [a.id, n.N.id, n.epoch, c.player.turn ?? 0];
  if (n.met) return n.N.type === 'lost-animal' ? [{ t: 'dim', s: a.name + ' seems easier this week.' }] : pointTo(c, a);
  if (n.failed || c.clock.now() >= n.ends) return [{ t: 'npc', s: a.name + ': "' + fillNeed(c, n.N.fail, n) + '"' }];
  if (mine(c).some((q) => q.id === questId(n))) return [];
  // version 51 (phase 2): taken on by someone else (the rival): said, and nothing to accept
  if (c.version >= TAKEN_V) { const by = takenBy(c, a, n); if (by) return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'dim', s: by }]; }
  // version 44: the same job as one already taken on (or done this week) for a neighbour: say so, and offer nothing
  const same = sameJob(c, a, n);
  if (same) return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'dim', s: phraseOf(c, same.state === 'open' ? 'job.same' : 'job.done', { who: same.actorName.split(/[ ,]/)[0]! }) }];
  // version 50: kept near home, a job that lies far from it says so, and taking it on is never the tap
  const far = farFromAnchor(c, n), homeLine = !far ? '' : c.version >= REALM_JOB_V && realmFor(c) ? phraseOf(c, 'job.realm.far', { realm: far }) : phraseOf(c, 'job.home.far', { home: far });
  // version 41: with a full hand of jobs, say so, and leave taking on another to the player
  const open = c.version >= CROWD_V ? inHandJobs(c) : mine(c).filter((q) => q.state === 'open');
  // (version 50, #355: the number said is every job held, as the job list shows them; "4 jobs" was said with 5 held)
  const held = String(c.version >= SLIPS50_V ? mine(c).filter((q) => q.state === 'open').length : open.length);
  if (c.version >= TIDY_V && open.length >= BUSY) {
    // version 45: and which job taking this one on would leave waiting (the one that runs out last)
    const last = c.version >= CROWD_V ? [...open].sort((x, y) => y.until - x.until)[0] : undefined;
    const line = last ? phraseOf(c, 'quest.crowd', { n: held, who: last.actorName.split(/[ ,]/)[0]! }) : (c.world.phrases('quest.busy')[0] ?? 'You already have {n} jobs on your hands. Type accept if you want this one too.').replace('{n}', held);
    if (far) return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'dim', s: homeLine + ' ' + phraseOf(c, 'job.home.full', { n: held }) }];
    // version 48 (#264): with one of them out of reach from here, giving it up for this one is offered
    // (version 49: never to give one up for a job that can't be done in time)
    const swap = c.version >= SWAP_V && (c.version < FIT_JOB_V || jobFits(c, n).fits) ? outOfReach(c, open) : undefined;
    if (swap && c.version >= LEAVE_IT_V) {
      // version 50 (#339): leaving this one for someone else comes first, and giving one up is said with its cost but
      // never tapped (round 29: a player who taps gave up 46 jobs for strangers', escorts minutes after taking them on)
      // (on a journey, keeping on is the first tap; with none, giving one up is said but not tapped)
      const who = first(swap), cmd = 'abandon ' + who.toLowerCase(), j = c.player.journey;
      // (never a journey already at its end: the town it was to is where the player stands)
      // (version 50, #299: nor one that came to its end a turn or two ago and was stepped on from: round 29 went back and
      // forth between Vivel's square and the street beside it, each time "keeping on" to Vivel)
      const there = !!j && (c.key() === j.to || c.world.room(...c.pos()).settlement?.name === j.name
        || (c.version >= STAIRS_BELOW_V && (c.player.trail ?? []).slice(-((c.player.turn ?? 0) - j.turn) - 1).includes(j.to)));
      // (and only while keeping on can be taken: a journey set aside would leave giving one up as the only tap)
      const go = j?.name ? 'travel to ' + j.name.toLowerCase() : '';
      const on = go && !there && (c.player.turn ?? 0) - j!.turn <= 3 && !failed(c, go) ? go : undefined;
      const line = phraseOf(c, 'job.leave', { n: held, who, cmd });
      // (#308: keeping on is the only tap; giving one up stays in the words, so a journey set aside later in the turn can't
      // leave it the lone tap: round 29 and main gave jobs up for strangers' this way)
      return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, on ? { t: 'suggest', s: line, opts: [on] } : { t: 'dim', s: line }];
    }
    if (swap) {
      const who = first(swap), cmd = 'abandon ' + who.toLowerCase();
      return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'suggest', s: phraseOf(c, 'job.swap', { n: held, who, cmd }), opts: [cmd] }];
    }
    return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'dim', s: line }];
  }
  // version 48 (#259): with something carried that would do, taking it on (and then handing it over) is the tap
  const have = c.version >= GIVE_V && !far ? wouldDo(c, a, n.N) : undefined;
  if (have) return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'suggest', s: phraseOf(c, 'job.have', { thing: 'the ' + have.name }), opts: ['accept'] }];
  // version 49 (#319 step 3): with the time it has left, and with no way to take it on when that is too little
  if (c.version >= FIT_JOB_V) {
    let f = jobFits(c, n);
    // version 50 (#157): a cure nobody you know of sells, and none carried, is said and not tapped
    const nocure = c.version >= CURE_TOWN_V && n.N.type === 'cure' && f.fits && !far && !cureFound(c, n);
    if (nocure) f = { ...f, fits: false };
    // check 51d: a job below ground the player won't be led to (no light of their own, or the way below set aside) is said,
    // not tapped: two such jobs were taken on as filler and sat in the hand untouched
    const deep = c.version >= DEEP_V && f.fits && !nocure && !far && !!n.target && Number(n.target.split(',')[2]) < 0 && (!lampIn(c) || parked(c, n.target));
    if (deep) f = { ...f, fits: false };
    const when: Line = { t: 'dim', s: phraseOf(c, deep ? (lampIn(c) ? 'job.deep.set' : 'job.deep') : nocure ? 'job.nocure' : f.fits ? 'job.time' : f.tight ? 'job.tight' : 'job.late', { left: timeLeft(c, n.ends) }) };
    if (far) return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, when, { t: 'dim', s: homeLine }];
    return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, when, ...(f.fits ? [{ t: 'dim', s: 'Type accept to take it on.' } as Line] : [])];
  }
  return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'dim', s: 'Type accept to take it on.' }];
}
/** Version 49 (round 28, #319, step 3): jobs that fit the time. Someone asking for help says how long the job has left,
 * and a job that runs out before its place could be reached and its asker come back to (ROOM_MINUTES of world time a
 * room, there and back) isn't offered: no tap, and a player who only taps passes it by. `accept` still takes it on.
 * Round 28 took jobs met late in their week that ran out on the way. */
export const FIT_JOB_V = 49, ROOM_MINUTES = 5;
export function jobFits(c: GameContext, n: Need): { fits: boolean; minutes: number; tight?: boolean } {
  const [x, y] = xyz(c.key()), [hx, hy] = xyz(keyOf(n.actor)), [tx, ty] = n.target ? xyz(n.target) : [hx, hy];
  const rooms = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(hx - tx) + Math.abs(hy - ty);
  const minutes = rooms * ROOM_MINUTES, left = (n.ends - c.clock.now()) / realMsFor(1);
  if (c.version < TIGHT_JOB_V || minutes > left) return { fits: minutes <= left, minutes };
  // version 50 (#345): with room to spare for the way (`TIME_SLACK`), and for the trips of jobs already taken on that run
  // out sooner (round 29 took on a job with seven hours left beside five others, and it ran out on the way)
  let need = minutes * TIME_SLACK;
  for (const q of mine(c)) {
    if (q.state !== 'open' || q.stuck || q.until > n.ends || backHome(c, q)) continue;
    const [qx, qy] = xyz(q.target ?? q.home), [qh, qhy] = xyz(q.home);
    const trip = (Math.abs(qx - x) + Math.abs(qy - y) + Math.abs(qh - qx) + Math.abs(qhy - qy)) * ROOM_MINUTES;
    // (a job out of reach, or that can't be done in its own time anyway, won't take time from this one)
    if (trip <= (q.until - c.clock.now()) / realMsFor(1)) need += trip;
  }
  return need <= left ? { fits: true, minutes } : { fits: false, minutes, tight: true };
}
/** Version 50 (#345): a job is offered only with time to spare: its way there and back `TIME_SLACK` times over (a
 * journey stops, a day has other things in it), plus the trips of open jobs that run out before it. */
export const TIGHT_JOB_V = 50, TIME_SLACK = 3;
/** Version 46 (round 22, issue 182): a player whose destiny is power keeps to the people of one realm. The realm served
 * is the one where most of their jobs were done; neighbours there are pointed to first, and each job done there says
 * how many more its court asks before it will hear them. */
export const POWER_V = 46;
function seeksPower(c: GameContext): boolean {
  const d = (c.player as { destiny?: { id?: string; road?: string; reached?: Record<string, number> } }).destiny;
  if (c.version < POWER_V || !d?.id) return false;
  return d.reached?.[d.id] === undefined ? d.id === 'power' : d.road === 'power';
}
const realmAt = (c: GameContext, k: string) => { const [x, y] = xyz(k); return c.world.society.realmOf(...c.world.regionCoords(x, y)); };
type Realm = ReturnType<typeof realmAt>;
type Ranks = { standing: number; service: number }[];
/** What honours.ts weighs, read here (honours.ts loads after this file): the ranks of a realm's government, the rank held,
 * service by deeds done in the realm, and standing with its faction as its seat's people see it. */
const ranksOf = (c: GameContext, R: Realm) => c.registry.get<{ id: string; ranks: Ranks; serves: Record<string, number> }>('honours', R.government.id);
const rankHeld = (c: GameContext, R: Realm) => (c.player as { honours?: Record<string, number> }).honours?.[R.id] ?? 0;
function serviceTo(c: GameContext, R: Realm, serves: Record<string, number>): number {
  let n = 0;
  for (const d of deedsOf(c)) if (d.who === c.player.id && serves[d.act] && realmAt(c, d.at).id === R.id) n += serves[d.act]!;
  return Math.round(n * 10) / 10;
}
const standingWith = (c: GameContext, R: Realm) => { const [rx, ry] = c.world.regionCoords(...c.pos().slice(0, 2) as [number, number]); return standings(c, rx, ry).find((s) => s.id === R.faction)?.standing ?? 0; };
/** The realm whose people the player has helped most (by where each job's asker lives), or undefined. */
function servedRealm(c: GameContext): string | undefined {
  const n = new Map<string, number>();
  for (const q of mine(c)) if (q.state === 'done') { const id = realmAt(c, q.home).id; n.set(id, (n.get(id) ?? 0) + 1); }
  let best: string | undefined, most = 0;
  for (const [id, k] of n) if (k > most) { best = id; most = k; }
  return best;
}
/** Version 47 (round 26, #204): after a third rank, jobs were paid with word of other realms' courts, which can't make
 * the player rule where they climb. The realm climbed is the one where the player holds their highest rank (else the
 * one served most); the court line after a job speaks of it alone, and with nothing taken on, the way leads back to it. */
export const CLIMB_V = 47;
export function climbed(c: GameContext): string | undefined {
  const ranks = (c.player as { honours?: Record<string, number> }).honours ?? {};
  const top = Object.entries(ranks).filter(([, r]) => r > 0).sort((a, b) => b[1] - a[1])[0];
  return top?.[0] ?? servedRealm(c);
}
/** The content round's second check (generator v51): a court whose people think too little of the player says what
 *  would mend it, and the power road offers it (systems/destiny.ts): a bounty, in a realm that values one. */
export const MEND_V = 51;
/** What a bounty brought in is worth to a realm's government, by its weights (reads only). */
export function bountyWorth(c: GameContext, R: { government: { weights: Record<string, number> } }): number {
  const d = c.registry.get<{ id: string; values: Record<string, number> }>('deeds', 'bounty');
  let v = 0;
  for (const [k, n] of Object.entries(d?.values ?? {})) v += (R.government.weights[k] ?? 0) * n;
  return v;
}
/** After a job done for a player seeking power: how many more like it this realm's court asks, or that it will hear them. */
function courtLine(c: GameContext): Line[] {
  if (!seeksPower(c) || c.pos()[2] !== 0) return [];
  const climb = c.version >= CLIMB_V ? climbed(c) : undefined;
  const R = climb && climb !== realmAt(c, c.key()).id ? realmOfId(c, climb) : realmAt(c, c.key());
  const H = R.v >= 5 ? ranksOf(c, R) : undefined;
  if (!H) return [];
  const next = H.ranks[rankHeld(c, R)], w = H.serves['finish-need'] ?? 0;
  if (!next) return [];
  const short = next.service - serviceTo(c, R, H.serves);
  if (short <= 0) {
    // version 51: where the realm thinks well of a bounty brought in, the court's word says so, as the way to mend it
    if (standingWith(c, R) < next.standing) {
      // (fun recovery, v51: said once a world day, not after every job: a run heard it 187 times)
      const day = Math.floor(worldDay(c.clock.now())), p = c.player as { courtSaid?: number };
      if (c.version >= GRUDGE_V && p.courtSaid === day) return [];
      p.courtSaid = day;
      return [{ t: 'dim', s: phraseOf(c, c.version >= MEND_V && bountyWorth(c, R) > 0 ? 'court.standing.mend' : 'court.standing', { realm: R.name }) }];
    }
    return [{ t: 'dim', s: phraseOf(c, 'court.ready', { realm: R.name }) }];
  }
  if (!w) return [];
  const k = Math.ceil(short / w);
  // version 47: a job done outside the realm climbed doesn't count there, and is said so
  if (climb && climb !== realmAt(c, c.key()).id) return [{ t: 'dim', s: phraseOf(c, 'court.elsewhere', { realm: R.name, n: String(k) }) }];
  return [{ t: 'dim', s: phraseOf(c, k === 1 ? 'court.one' : 'court.more', { realm: R.name, n: String(k) }) }];
}
/** Version 41: open jobs past which taking on another is no longer the first thing offered. */
export const BUSY = 4;
/** Version 50 (round 29, lineage after the wedding): a place a player's jobs keep near (`anchorHooks`: a married lineage
 * player's home). A job whose asker or place lies more than HOME_REACH rooms from it is not offered as a tap ("home is far
 * behind you"; `accept` still takes it on), people pointed to are only those near it, and a journey doesn't stop for
 * someone whose job lies far from it. A hook must only read. */
export const ANCHOR_V = 50, HOME_REACH = 32;
export const anchorHooks: ((c: GameContext) => { at: string; name: string } | undefined)[] = [];
export function anchorOf(c: GameContext): { at: string; name: string } | undefined {
  if (c.version < ANCHOR_V) return undefined;
  for (const h of anchorHooks) { const a = h(c); if (a) return a; }
  return undefined;
}
/** The anchor's name when this need's asker or place lies far from it. */
export const SHORT_JOB_V = 51, SHORT_JOB = 6;
/** Version 51 (#308): a cull's quarry sized up as one that would surely kill you parks the job for a while. */
export const SIZED_PARK_V = 51;
export function farFromAnchor(c: GameContext, n: Need): string | undefined {
  // version 51 (#341): seeking power with a rank held in a realm, its people's work is what counts, and work outside it
  // is not tapped (round bugs-1229: a second rank at 152, the third at 638, between them seven jobs done outside the
  // realm whose court didn't count them)
  const realm = c.version >= REALM_JOB_V ? realmFor(c) : undefined;
  if (realm) return realmAt(c, keyOf(n.actor)).id === realm.id ? undefined : realm.name;
  const h = anchorOf(c);
  if (!h) return undefined;
  const [ax, ay] = xyz(h.at), off = (k: string) => { const [x, y] = xyz(k); return Math.max(Math.abs(x - ax), Math.abs(y - ay)); };
  // version 51 (#410): already far from home, a job a short walk from where the player stands is no further from home,
  // and is offered (round 30 turned down every rescue 'a short walk' off, 100 rooms out, while sights led further away)
  if (c.version >= SHORT_JOB_V && off(c.key()) > HOME_REACH) {
    const [px, py] = c.pos(), near = (k: string) => { const [x, y] = xyz(k); return Math.max(Math.abs(x - px), Math.abs(y - py)) <= SHORT_JOB; };
    if (near(keyOf(n.actor)) && (!n.target || near(n.target))) return undefined;
  }
  return Math.max(off(keyOf(n.actor)), n.target ? off(n.target) : 0) > HOME_REACH ? h.name : undefined;
}
/** Version 51 (#341): the realm a player seeking power holds a rank in and climbs, or undefined. Reads only. */
export const REALM_JOB_V = 51;
function realmFor(c: GameContext): Realm | undefined {
  if (!seeksPower(c)) return undefined;
  const climb = climbed(c);
  if (!climb || !((c.player as { honours?: Record<string, number> }).honours?.[climb])) return undefined;
  return realmOfId(c, climb);
}

/** Version 45 (round 19, issue 170): a job whose place was found out of reach (parked: a door with no key, a way that
 * something blocks) no longer fills a hand of jobs, so someone offering work is still offered as before. */
export const CROWD_V = 45;
/** The open jobs that fill the player's hands: from version 45, not those found out of reach. Marks them as found. */
function inHandJobs(c: GameContext): QuestRecord[] {
  return mine(c).filter((q) => {
    if (q.state !== 'open') return false;
    if (!q.stuck && q.target && parked(c, q.target) && !backHome(c, q)) q.stuck = true;
    return !q.stuck || backHome(c, q);
  });
}

export const questId = (n: Need) => n.N.id + '@' + keyOf(n.actor) + '@' + n.epoch;

/** Version 25: someone with nothing to ask of a newcomer points them to someone nearby who has, so the first hour has an aim. */
export const AIM_V = 25;
/** How far (in rooms) people know of their neighbours' troubles. */
export const POINT_RANGE = 8;

/** The nearest person within POINT_RANGE of a place with a need the player can still take on. */
export function needNear(c: GameContext, from: string, skip?: string): { a: Actor; n: Need; name: string } | null {
  const [x, y, z] = xyz(from);
  if (z !== 0) return null;
  const now = c.clock.now(), taken = new Set(mine(c).map((q) => q.id));
  // version 46: seeking power, someone in the realm served comes before anyone nearer outside it
  const keep = seeksPower(c) ? servedRealm(c) : undefined;
  let other: { a: Actor; n: Need; name: string } | null = null;
  // version 47 (#223): one of a region's cast comes before a stranger in range
  let stranger: { a: Actor; n: Need; name: string; out: boolean } | null = null;
  const cast = c.version >= CAST_V;
  for (let d = 0; d <= POINT_RANGE; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
    const rm = c.world.room(x + dx, y + dy, 0);
    const a = rm.actor;
    if (!a?.person || a.id === skip) continue;
    const n = needOf(c, a, now);
    if (!n || n.met || n.failed || now >= n.ends || taken.has(questId(n)) || sameJob(c, a, n)) continue;
    // version 50: kept near home, only someone whose job lies near it
    if (farFromAnchor(c, n)) continue;
    // version 51 (#299): never someone whose job the rival took on, or one with no time to do it in (both offer no accept
    // when you get there: round bugs-1229 was sent to Gukagach and back to the one who sent them, three times)
    if (c.version >= NEAR_FITS_V && (takenHooks.some((h) => h(c, a, n)) || !jobFits(c, n).fits)) continue;
    const found = { a, n, name: c.version >= 6 ? personNow(c, a).name : a.name };
    if (cast && !inCast(c, a)) { const out = !!keep && realmAt(c, keyOf(a)).id !== keep; if (!stranger || stranger.out && !out) stranger = { ...found, out }; continue; }
    if (keep && realmAt(c, keyOf(a)).id !== keep) { other ??= found; continue; }
    return found;
  }
  if (stranger && !stranger.out) return stranger;
  return other ?? stranger;
}

/** Version 51 (the tap curator): someone's need, when the player could take it on now (as `needNear` weighs it). Reads only. */
export function takeableNeed(c: GameContext, a: Actor): Need | null {
  const now = c.clock.now();
  const n = a.person ? needOf(c, a, now) : null;
  if (!n || n.met || n.failed || now >= n.ends || mine(c).some((q) => q.id === questId(n)) || sameJob(c, a, n) || farFromAnchor(c, n)) return null;
  if (c.version >= TAKEN_V && takenHooks.some((h) => h(c, a, n))) return null;
  if (c.version >= NEAR_FITS_V && !jobFits(c, n).fits) return null;
  return n;
}
/** Version 51 (phase 2): someone else has taken this need on (systems/scenes.ts: the rival, on a day of theirs). A hook
 * must be pure: the same for every reader, from the seed and the day. */
export const takenHooks: ((c: GameContext, a: Actor, n: Need) => boolean)[] = [];
export const TAKEN_V = 51;
/** Version 51 (#299): someone is pointed to, or their need offered, only when it could be taken on (not the rival's, with time). */
export const NEAR_FITS_V = 51;
/** Version 51 (#299): someone here with a need not yet heard is talked to first. */
export const NEED_TALK_V = 51;
/** Who took it on, in words, if anyone did (the first hook's own words for it). */
export const takenWords: ((c: GameContext, a: Actor, n: Need) => string | undefined)[] = [];
function takenBy(c: GameContext, a: Actor, n: Need): string | undefined {
  for (const h of takenWords) { const w = h(c, a, n); if (w) return w; }
  return undefined;
}

/** Version 51 (phase 2): a need someone would be offered the `accept` tap for now (takeable, with time for it, and a cure
 * to be had for a cure job): the only kind worth walking someone to. Reads only. */
export function offeredNeed(c: GameContext, a: Actor): Need | null {
  const n = takeableNeed(c, a);
  if (!n || c.version < FIT_JOB_V) return n;
  if (!jobFits(c, n).fits) return null;
  if (c.version >= CURE_TOWN_V && n.N.type === 'cure' && !cureFound(c, n)) return null;
  return n;
}

function pointTo(c: GameContext, a: Actor): Line[] {
  if (c.version < AIM_V || mine(c).some((q) => q.state === 'open')) return [];
  const o = needNear(c, keyOf(a), a.id);
  if (!o) return [];
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'aim.point')?.options;
  if (!ph) return [];
  const line = pick(stream(c.world.S, 'aim', a.id, 'point'), ph).replace('{who}', o.name + ' the ' + o.a.role).replace('{where}', where(c, keyOf(a), keyOf(o.a)));
  const out: Line[] = [{ t: 'npc', s: a.name + ': "' + line + '"' }];
  // version 26: the first step toward them, as a suggestion a player can tap, and the way stays shown until they arrive
  if (c.version >= STEP_V) {
    c.player.aim = { name: o.name + ' the ' + o.a.role, at: keyOf(o.a) };
    out.push(...stepTo(c, o.name, keyOf(o.a)));
  }
  return out;
}

/** The trouble whose way is shown now, and where it leads: the same choice for the words, the step and a walk there. Reads only. */
function questAim(c: GameContext): { q: QuestRecord; escort: boolean; at: string; label: string } | null {
  if (c.pos()[2] !== 0) return null;
  // version 34: terms turned down today aren't pressed again until tomorrow (the way to another trouble is shown instead)
  const open = [...mine(c)].reverse().filter((r) => r.state === 'open' && !(c.version >= TRAVEL_V && turnedDown(c, r)));
  // version 44: the first job with a way to show, in order: work done to take back, something dropped to go back for,
  // a job about to run out, then the soonest to run out (round 17: four jobs warned at once, and the way shown to none)
  // version 46 (#197, #177): the one who asked is here and the job is done or in hand: the hand-in is the offer, and no
  // other job's way is shown beside it (round 25 offered the way to another trouble first, and it was taken)
  if (c.version >= LED_V && open.some((r) => backHome(c, r) && r.home === c.key() && c.actorHere()?.id === r.actor)) return null;
  // version 47 (#183): standing at the house of a watch not yet kept, the watch is the work here: no other job's way
  // is shown or offered (round 22 stepped between the house and the next room 33 times while another job pulled away)
  if (c.version >= WATCHED_V && open.some((r) => r.type === 'guard' && r.home === c.key() && (r.progress ?? 0) < (r.turns ?? 30))) return null;
  if (c.version >= DEADLINE_V) {
    const rank = (r: QuestRecord) => (backHome(c, r) ? 0 : dropped(c, r) ? 1 : r.warned ? 2 : 3);
    // version 48 (#253): among jobs about to run out, the nearest first, as the warning names it (round 27 named
    // Vaenalaesae's job as nearest and tapped the way to Wetelan's, far off the other way, until all four ran out)
    const [px, py] = xyz(c.key()), far = (r: QuestRecord) => { const [tx, ty] = xyz(aimFor(c, r)?.at ?? r.target ?? r.home); return Math.max(Math.abs(tx - px), Math.abs(ty - py)); };
    const near = (a: QuestRecord, b: QuestRecord) => c.version >= NEAREST_V && rank(a) === 2 && rank(b) === 2 ? far(a) - far(b) : 0;
    const order = open.filter((r) => rank(r) < 2 || !parked(c, r.target)).sort((a, b) => rank(a) - rank(b) || near(a, b) || a.until - b.until);
    // version 47 (#214): a job the walk has just given up on (no way nearer from here) is left, not stepped toward until
    // it runs out, even when it is about to run out; another journey, from elsewhere, tries it again
    for (const r of order) { const w = aimFor(c, r); if (w && !lostWay(c, w.at)) return w; }
    return null;
  }
  // version 43: a job whose work is done (a lair cleared, the thing asked for in the pack) is taken back first; a thing a
  // job hangs on that was dropped (where the player fell) is gone back for
  const q = (c.version >= RETURN_V ? open.find((r) => backHome(c, r)) ?? open.find((r) => !!dropped(c, r)) : undefined)
    ?? open.find((r) => (r.following ? r.home : r.target) || (c.version >= RETURN_V && backHome(c, r)));
  return q ? aimFor(c, q) : null;
}

/** Version 48 (#253): of the jobs about to run out, the way shown (and tapped) is to the nearest, the one the warning names. */
export const NEAREST_V = 48;
/** Version 45 (issue 172): a job only left to be taken home, or whose thing lies dropped, is shown however far off. */
export const CARRY_V = 45;
/** Where the way for this one job leads now, and what it is called, or null (nowhere to go, here already, too far). */
function aimFor(c: GameContext, q: QuestRecord): { q: QuestRecord; escort: boolean; at: string; label: string } | null {
  // version 44: a job about to run out is shown however far off it is
  // version 45: so is one whose work is done or whose thing is carried (round 20: meat carried 346 turns unpointed)
  const reach = (at: string) => { const [x, y] = xyz(c.key()), [tx, ty] = xyz(at); return (c.version >= DEADLINE_V && !!q.warned) || (c.version >= CARRY_V && (backHome(c, q) || !!dropped(c, q))) || Math.max(Math.abs(tx - x), Math.abs(ty - y)) <= POINT_RANGE * 2; };
  // version 43: the thing to carry lies where it was dropped: the way leads there first
  const lies = c.version >= RETURN_V ? dropped(c, q) : undefined;
  if (lies) {
    if (c.key() === lies.at || !reach(lies.at)) return null;
    return { q, escort: false, at: lies.at, label: q.actorName.split(/[ ,]/)[0]! + '\'s ' + lies.o.noun };
  }
  // version 33: something seen that is to be told back (a place looked into, terms heard) leads home
  // (version 43: so does a lair cleared, or the thing asked for carried)
  if (backHome(c, q)) {
    if (c.key() === q.home || !reach(q.home)) return null;
    // version 48 (#176): the one who asked is out until later: no way back to their door until they are due
    if (c.version >= DUE_V && !q.warned && backAt(c, q)) return null;
    return { q, escort: false, at: q.home, label: q.actorName.split(' ')[0]! + '\'s home' };
  }
  // version 48 (#259): a cure not yet in hand: the way to the nearest shop seen that sells one for this sickness
  // version 50 (#157): with none seen, the way to the nearest town known whose shops sell one
  // version 51 (#406): out to the reach a cure was looked for in when the job was taken (round 30 took a one-day cure job
  // on a town 20 rooms off, and its way was never shown)
  if (c.version >= GIVE_V && q.type === 'cure') { const e = cureShop(c, q) ?? (c.version >= CURE_TOWN_V ? cureTown(c, q) : undefined); return e && c.key() !== e.at && (reach(e.at) || c.version >= CURE_REACH_V && e.d <= CURE_TOWN_REACH) ? { q, escort: false, at: e.at, label: e.who + '\'s shop' } : null; }
  if (!(q.following ? q.home : q.target)) return null;
  // version 27: someone you escort is taken where they are going (the target), not back home
  const escort = c.version >= ESCORT_V && q.type === 'escort' && !!q.target;
  // version 41: a watch is stood at the house, not at the lair the prowler comes from (round 16: every watch failed)
  const guard = c.version >= TIDY_V && q.type === 'guard';
  const at = (q.following && !escort) || guard ? q.home : q.target!;
  if (c.key() === at || (!escort && !reach(at))) return null;
  const place = (q.targetName ?? '').split('|')[1] ?? '';
  // version 28: a letter, a parcel or terms are carried to someone: the way is named for them, not for "the trouble"
  const to = c.version >= ARRIVE_V && !q.following && CARRIED.has(q.type) ? (q.targetName ?? '').split('|')[0]!.split(' ')[0]! : '';
  return { q, escort, at, label: escort ? place : to || q.actorName.split(' ')[0]! + (q.following || guard ? '\'s home' : '\'s trouble') };
}

/** From version 28, a need carried to someone (a letter, a parcel, terms) shows the way by their name, and on arriving
 * says what to do there. */
export const ARRIVE_V = 28;
const CARRIED = new Set(['deliver', 'smuggle', 'negotiate']);

/** Version 28: at the place a letter, a parcel or terms were meant for, with that person here, what to do now. */
function arrived(c: GameContext): Line[] {
  if (c.version < ARRIVE_V) return [];
  const a = c.actorHere();
  if (!a) return [];
  const out: Line[] = [];
  for (const q of mine(c)) {
    if (q.state !== 'open' || q.target !== c.key() || !CARRIED.has(q.type) || q.progress) continue;
    const who = (q.targetName ?? '').split('|')[0]!.split(' ')[0]!;
    if (!who || !a.name.startsWith(who) || (c.version >= TRAVEL_V && turnedDown(c, q))) continue;
    const it = q.item ? c.inventory().find((o) => o.id === q.item) : undefined;
    if (q.type !== 'negotiate' && !it) continue;
    const ph = c.registry.get<{ id: string; options: string[] }>('phrases', q.type === 'negotiate' ? 'arrive.talk' : 'arrive.give')?.options[0];
    if (!ph) continue;
    const cmd = q.type === 'negotiate' ? 'talk to ' + who.toLowerCase() : 'give ' + (c.version >= DIRE_V ? call(c, it!) : it!.noun) + ' to ' + who.toLowerCase();
    out.push({ t: 'suggest', s: ph.replace(/\{who\}/g, who).replace('{thing}', 'the ' + it?.noun).replace('{cmd}', cmd), opts: [cmd] });
  }
  return out;
}

/** Where a place a trouble leads to lies from here, in words. Version 44 (issue #86): a place below ground, seen from the
 * surface, lies below its way in, and the words name that way, not the bearing of the room underground. */
function aimWhere(c: GameContext, at: string): string {
  const [ax, ay, az] = xyz(at);
  if (c.version >= ROUTE_V && az < 0 && c.pos()[2] === 0) {
    const D = c.world.dungeons.inRegion(...c.world.regionCoords(ax, ay));
    if (D) { const w = where(c, c.key(), D.x + ',' + D.y + ',0'); return w === 'right here' ? 'below, down the way in here' : 'below ground, down a way in ' + w; }
  }
  return where(c, c.key(), at);
}

/** Version 26: with a trouble taken on, each place says which way it lies (or, once they follow you, which way home). */
/** Check 51f: a flight parks a trouble's way only when it was the last command and the trouble lies within FLED_NEAR rooms. */
export const FLED_NEAR_V = 51, FLED_NEAR = 3;
function questWay(c: GameContext): Line[] {
  const w = questAim(c);
  if (!w) return [];
  const { q, escort, at } = w;
  const lies = c.version >= RETURN_V ? dropped(c, q) : undefined;
  const ph = lies ? c.world.phrases('aim.dropped')[0]?.replace('{thing}', 'the ' + lies.o.name) : c.registry.get<{ id: string; options: string[] }>('phrases', escort ? 'aim.escort' : q.following || backHome(c, q) ? 'aim.home' : 'aim.quest')?.options[0];
  if (!ph) return [];
  const place = (q.targetName ?? '').split('|')[1] ?? '';
  // version 43: a letter, a parcel or terms carried: the line names who they are for (it said "Ninko's trouble" while
  // carrying Ninko's letter to Reitoi)
  const carried = c.version >= RETURN_V && !lies && !q.following && !backHome(c, q) && CARRIED.has(q.type) && q.targetName ? (c.world.phrases('aim.way')[0] ?? '') : '';
  // version 44 (issue #86): a trouble below ground, seen from the surface, lies below its way in: the line names that
  // way, not the bearing of the room underground (it said "close by to the southeast" standing at the way down)
  const there = aimWhere(c, at);
  const line: Line = { t: 'dim', s: carried ? carried.replace('{who}', q.targetName!.split('|')[0]!).replace('{where}', there)
    : ph.replace('{for}', q.actorName.split(' ')[0]!).replace('{who}', q.who ?? q.actorName.split(' ')[0]!).replace('{place}', place).replace('{where}', there) };
  // version 33: once you have found someone held, or a thing kept, at a lair you couldn't clear, the way is still said
  // but no longer offered as the next step at every place, so a player can go and grow stronger
  if (c.version >= NEXT_V && q.progress && (q.type === 'rescue' || q.type === 'recover') && !backHome(c, q)) return [line];
  // version 33: a fight there was too much for the player as they are: for a while the way is said, not pressed
  // (check 51f: only a flight just now, and from near the trouble itself: a crab fled from on the shore parked an escort's
  // way to a town far off, and the next tap led the escort away from it)
  const fledHere = c.version >= FLED_NEAR_V
    ? lastVerb(c) === 'flee' && ((t) => Math.max(Math.abs(t[0]! - c.pos()[0]), Math.abs(t[1]! - c.pos()[1])) <= FLED_NEAR && t[2] === c.pos()[2])(xyz(q.target ?? at))
    : (c.player.recent ?? []).includes('flee');
  if (c.version >= NEXT_V && q.target && !parked(c, q.target) && fledHere) c.player.parked = [q.target, c.player.turn];
  // version 51 (#308): a cull's quarry seen here and sized up as one that would surely kill you parks the job for a while,
  // wherever it roams (round 28 walked to a boar's empty lair four times after "far too strong for you")
  if (c.version >= SIZED_PARK_V && q.type === 'cull' && q.creature && q.target && !parked(c, q.target)
    && c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => k.def.id === q.creature) && unsafe(c, c.pos(), DEADLY)) c.player.parked = [q.target, c.player.turn];
  if (c.version >= NEXT_V && parked(c, q.target)) return [line];
  // version 51 (#299): on a cull's tracks near its lair, the trail is followed, not walked back to the empty lair (round
  // bugs-1229 wealth went press on west, travel back east, three times)
  if (onTracks(c, q)) return [line];
  // version 47 (#215): with money owed to collect, the way is said, not pressed (the walk to collect comes first)
  if (owedFirst(c) && !q.warned && !backHome(c, q)) return [line];
  // version 44 (issue #85): what waits there would likely kill the player as they are: the way is said, not pressed,
  // for a while (round 18 went round a goblin's lair for a hundred turns, the walk stopping short each time)
  if (c.version >= MIDDLE_V && at === q.target && xyz(at)[2] === 0 && unsafe(c, xyz(at) as [number, number, number])) { c.player.parked = [at, c.player.turn]; return [line]; }
  // version 34: night outside with no light: the way is said, not offered as a step into the dark
  if (c.version >= TRAVEL_V && nightOut(c, at)) return [line];
  // version 33: the creature this trouble is about is right here: the next step is to deal with it, not to walk on
  if (c.version >= NEXT_V && q.creature && c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => k.def.id === q.creature)) return [line];
  // version 33: something below ground (a dungeon's level) is reached by its way down: the step leads there
  const [tx, ty, tz] = xyz(at);
  // version 34: already down there, on its level, the way is the way along the level; on another level below ground,
  // the stairs (the way on below ground) lead on, not the way down from the surface
  const z = c.pos()[2];
  if (c.version >= TRAVEL_V && tz < 0 && z < 0 && z !== tz) return [line];
  if (c.version >= NEXT_V && tz < 0 && !(c.version >= TRAVEL_V && z === tz)) {
    const D = c.world.dungeons.inRegion(...c.world.regionCoords(tx, ty));
    if (D) {
      const [x, y] = xyz(c.key());
      // it is dark below: without a light of your own the way is said, but not offered as a step
      if (!lampIn(c)) {
        // version 48 (#166): a light sold here is the offer; else the warning comes once in a while, not every step
        if (c.version >= LAMP_V) {
          const buy = lightSold(c, q);
          if (buy) return [line, buy];
          const r = q as QuestRecord & { darkSaid?: number };
          if (r.darkSaid !== undefined && c.player.turn - r.darkSaid < DARK_SAY) return [line];
          r.darkSaid = c.player.turn;
        }
        return [line, { t: 'dim', s: 'It is ' + where(c, c.key(), D.x + ',' + D.y + ',0').replace(/^right here$/, 'below here') + ', down in the dark: you will want a light first. Outfitters in towns sell one.' }];
      }
      // version 50 (#307): the way in lies in a hazard: the trouble below is set aside a while, said once, not walked
      // into and out of (round 28 travelled into wild magic, was led out, and was offered the walk in again, three times)
      if (c.version >= HOT_WAY_V && !c.calendar.hazardAt(x, y, 0) && c.calendar.hazardAt(D.x, D.y, 0)) {
        const k = 'below:' + c.world.regionCoords(D.x, D.y).join(',');
        c.player.parked = [k, c.player.turn];
        return [line, { t: 'dim', s: phraseOf(c, 'job.way.hot', { who: w.label }) }];
      }
      if (x === D.x && y === D.y) return [line, { t: 'suggest', s: 'The way down is here. You could try: go down.', opts: ['go down'] }];
      return [line, ...stepTo(c, w.label, D.x + ',' + D.y + ',0', q.target ?? at)];
    }
  }
  // version 50 (#256): on a level whose locked door stands between the player and the place, with no key carried, the
  // way is said but not stepped toward: the door's own offer leads to the key (the way along the level led back to the
  // door, then away to the key, then back, for good)
  if (c.version >= DOOR_WAY_V && lockedAway(c, at)) return [line];
  return [line, ...stepTo(c, w.label, at, q.target ?? at)];
}
/** Version 50 (#256): a job's way along a level waits while the level's locked door is between, and no key is carried. */
export const DOOR_WAY_V = 50;
function lockedAway(c: GameContext, at: string): boolean {
  const [x, y, z] = c.pos(), [tx, ty, tz] = xyz(at);
  if (z >= 0 || tz !== z) return false;
  const dg = c.world.dungeons.at(x, y, z), L = dg?.L;
  if (!L?.door) return false;
  const door = c.world.object(L.door[0] + ',' + z + '#dd'), K = door ? c.world.kindDef(door.kind) : undefined;
  if (!door || !K?.lock || door.v < 3) return false;
  const set = c.store.prop(door.id, 'locked');
  if (!(typeof set === 'boolean' ? set : draw(c.world.S, 'lock', door.id, 'locked') < (K.lock.chance ?? 1))) return false;
  if (K.lock.key && c.inventory().some((t) => t.tags.includes(K.lock!.key!))) return false;
  // the cells reachable from here along the level's links without going through the door
  const skip = linkKey(L.door[0], L.door[1]), here = x + ',' + y, side = new Set([here]), q = [here];
  for (let i = 0; i < q.length; i++) {
    const [cx, cy] = q[i]!.split(',').map(Number) as [number, number];
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const t = (cx + dx) + ',' + (cy + dy), k = linkKey(q[i]!, t);
      if (!L.cells.has(t) || !L.links.has(k) || k === skip || side.has(t)) continue;
      side.add(t); q.push(t);
    }
  }
  return !side.has(tx + ',' + ty);
}

/** Version 50 (#307): a trouble below whose way in lies in a hazard is set aside a while, and said so. */
export const HOT_WAY_V = 50;
/** The person someone pointed you to, while the way to them is shown (version 26). Reads only. */
function aimNow(c: GameContext): { label: string; at: string } | null {
  const aim = c.player.aim;
  if (c.version < STEP_V || !aim || c.pos()[2] !== 0 || c.key() === aim.at || mine(c).some((q) => q.state === 'open')) return null;
  const [x, y] = xyz(c.key()), [tx, ty] = xyz(aim.at);
  if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) > POINT_RANGE * 2) return null;
  return { label: aim.name.split(' ')[0]!, at: aim.at };
}

// version 28: the way the game is showing is somewhere a player can walk to in one go (travel to, on foot)
walkHooks.push((c) => jobPlaces(c));
/** The places of work taken on that a walk can set off toward (the quests walk hook; reads only). */
export function jobPlaces(c: GameContext): { name: string; at: string; arrive?: string }[] {
  if (c.version < WALK_V) return [];
  const w = aimNow(c) ?? questAim(c);
  if (!w) return [];
  // version 51 (#299): on a cull's tracks, no journey back to its empty lair
  { const wq = (w as { q?: QuestRecord }).q; if (wq && onTracks(c, wq)) return []; }
  // version 34: a trouble below ground is walked to by its way down, where the way shown leads
  const [tx, ty, tz] = xyz(w.at);
  if (c.version >= TRAVEL_V && tz < 0) {
    const D = c.world.dungeons.inRegion(...c.world.regionCoords(tx, ty));
    // (version 44, issue #86: a walk there comes to the way down, and says so)
    if (D) return [{ name: w.label, at: D.x + ',' + D.y + ',0', ...(c.version >= ROUTE_V ? { arrive: 'the way down to ' + w.label } : {}) }];
  }
  // version 47: every other trouble with a way to show can be travelled to as well, so a way shown before the turn ended
  // (a lost one found after it, who now leads elsewhere) is still one a tap can take
  const more = c.version >= ALL_AIMS_V && c.pos()[2] === 0
    ? mine(c).filter((r) => r.state === 'open' && r !== (w as { q?: QuestRecord }).q).map((r) => aimFor(c, r)).filter((a): a is NonNullable<typeof a> => !!a && a.at !== w.at && !lostWay(c, a.at)).map((a) => ({ name: a.label, at: a.at }))
    : [];
  return [{ name: w.label, at: w.at }, ...more];
}
/** Version 47: walks reach every trouble with a way to show, not only the first. */
export const ALL_AIMS_V = 47;

/** The first step from here toward a room, as a suggestion a player can tap (version 26). */
function stepTo(c: GameContext, who: string, at: string, park?: string): Line[] {
  const step = c.registry.get<{ id: string; options: string[] }>('phrases', c.version >= WALK_V ? 'aim.walk' : 'aim.step')?.options[0];
  const [x, y] = xyz(c.key()), [tx, ty] = xyz(at);
  if (!step || (tx === x && ty === y)) return [];
  let dir = Math.abs(tx - x) >= Math.abs(ty - y) ? (tx > x ? 'e' : 'w') : (ty > y ? 'n' : 's');
  // version 27: never a step into a wall; the open way that gets closest instead
  if (c.version >= ESCORT_V) {
    const ex = c.world.exits(...c.pos()), D: Record<string, [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
    const open = Object.keys(D).filter((d) => ex[d]?.to && !(c.version >= WALK_V && ex[d]!.blocked));
    const far = (d: string) => Math.abs(tx - x - D[d]![0]) + Math.abs(ty - y - D[d]![1]);
    if (!open.includes(dir) && open.length) dir = open.reduce((a, d) => (far(d) < far(a) ? d : a));
    // version 28: the same way round a coast or a thicket that travel to walks
    // (version 39: and around a hazard, as every need's way goes; round 14 stepped back and forth into hot ground)
    // version 44 (issue #85): a trouble with no way to it from here is left a while, not stepped back and forth about
    // (round 18 went between two rooms for a hundred turns beside a trouble across water)
    if (c.version >= MIDDLE_V && park && !routeStep(c, tx, ty)) { c.player.parked = [park, c.player.turn]; return []; }
    if (c.version >= WALK_V) dir = (c.version >= ROUTE_V ? routeStep(c, tx, ty) : wayFor(c.version, c.world, ...c.pos(), tx, ty, undefined, c.version >= WILDS_V ? (to) => !!c.calendar.hazardAt(to[0], to[1], to[2]) : undefined)) ?? dir;
  }
  // version 44: a step that leads away from where they lie says why (the way goes round), so the bearing can be trusted
  const why = roundWhy(c, who, tx, ty, dir);
  const pre = why ? why + ' ' : '';
  // version 44: the way named in full ("go south", never "go s"), in the words and on the tap
  if (c.version >= WHY_V) dir = ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[dir] ?? dir;
  // version 34: a long walk is offered first as one journey, so a player who only taps isn't walked a step at a time
  const long = c.registry.get<{ id: string; options: string[] }>('phrases', 'aim.travel')?.options[0];
  // (a player stepping along toward it, step by step, is shown just the step, not the journey again and again)
  const last = (c.player.recent ?? []).slice(-1)[0] ?? '';
  // (version 47: nor the journey again just after it stopped short: the step on, to meet what stopped it)
  const stopped = c.version >= STOPPED_V && last === 'travel to ' + who.toLowerCase();
  // (version 47: one step on after a journey stopped short is enough: then the journey is offered again, so a tapper isn't
  // walked the rest of the way a room at a time)
  const onward = c.version >= EARN_V && /^go /.test(last) && (c.player.recent ?? []).slice(-2)[0] === 'travel to ' + who.toLowerCase();
  const stepping = /^go /.test(last) && !onward || stopped;
  // (and only where a walk can find its way from here: no journey offered that would be refused)
  if (c.version >= TRAVEL_V && long && !stepping && Math.max(Math.abs(tx - x), Math.abs(ty - y)) >= 3 && c.pos()[2] === 0 && wayFor(c.version, c.world, ...c.pos(), tx, ty)) {
    // (version 51, phase 3b: one way to go, the journey; the second tap is the curator's, something to do instead)
    const one = c.version >= ONE_WAY_V ? c.registry.get<{ id: string; options: string[] }>('phrases', 'aim.travel.one')?.options[0] : undefined;
    if (one) return [{ t: 'suggest', s: pre + one.replaceAll('{who}', who), opts: ['travel to ' + who.toLowerCase()] }];
    return [{ t: 'suggest', s: pre + long.replace('{dir}', dir).replaceAll('{who}', who), opts: ['travel to ' + who.toLowerCase(), 'go ' + dir] }];
  }
  const walks = !stopped && c.version >= WALK_V && (c.version < TRAVEL_V || c.pos()[2] === 0 && !!wayFor(c.version, c.world, ...c.pos(), tx, ty));
  const short = walks || c.version < TRAVEL_V ? step : c.registry.get<{ id: string; options: string[] }>('phrases', 'aim.step')?.options[0] ?? step;
  const one = walks && c.version >= ONE_WAY_V ? c.registry.get<{ id: string; options: string[] }>('phrases', 'aim.travel.one')?.options[0] : undefined;
  if (one) return [{ t: 'suggest', s: pre + one.replaceAll('{who}', who), opts: ['travel to ' + who.toLowerCase()] }];
  return [{ t: 'suggest', s: pre + short.replace('{dir}', dir).replaceAll('{who}', who), opts: ['go ' + dir, ...(walks ? ['travel to ' + who.toLowerCase()] : [])] }];
}

/** Version 26: on the way to someone a person sent you to, each place says which way they are, until you get there. */
function wayOn(c: GameContext): Line[] {
  const aim = c.player.aim;
  if (c.version < STEP_V) return [];
  if (!aim) return questWay(c);
  if (mine(c).some((q) => q.state === 'open') || c.key() === aim.at) { delete c.player.aim; return []; }
  if (c.pos()[2] !== 0) return [];
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'aim.way')?.options[0];
  const [x, y] = xyz(c.key()), [tx, ty] = xyz(aim.at);
  // too far off now (they wandered away): let it go rather than nag
  if (!ph || Math.max(Math.abs(tx - x), Math.abs(ty - y)) > POINT_RANGE * 2) { delete c.player.aim; return []; }
  return [{ t: 'dim', s: ph.replace('{who}', aim.name).replace('{where}', where(c, c.key(), aim.at)) }, ...stepTo(c, aim.name.split(' ')[0]!, aim.at)];
}

/** From version 27, the way shown for an escort leads to where they are going. */
export const ESCORT_V = 27;

/** From version 26, a person who points you to someone also offers the first step toward them. */
export const STEP_V = 26;

function accept(c: GameContext): Line[] {
  if (!v3(c)) return say('There is nothing to accept.');
  ensureLife(c);
  const a = c.actorHere() ?? justSpoken(c);
  if (!a) return say('There is nobody here asking for anything.');
  const n = needOf(c, a);
  // version 50 (#346): the need just stated, not one that a new week has put first since (round 29 heard a machine to
  // mend and took on a lost child)
  const st = c.version >= MATCH_V ? c.player.stated : undefined;
  // (a need first in line now that isn't the one stated: say things have moved on, rather than take on a need never
  // stated; talking again tells the new one)
  if (st && st[0] === a.id && (c.player.turn ?? 0) - st[3] <= STATED_TURNS && (!n || n.N.id !== st[1] || n.epoch !== st[2])) return say(phraseOf(c, 'match.past', { who: a.name.split(/[ ,]/)[0]! }));
  if (!n || n.met || n.failed || c.clock.now() >= n.ends) return say(a.name + ' has nothing for you just now.');
  if (c.version >= TAKEN_V) { const by = takenBy(c, a, n); if (by) return say(by); }
  const id = questId(n);
  if (mine(c).some((q) => q.id === id)) return say('You already said you would.');
  const same = sameJob(c, a, n);
  if (same) return say(phraseOf(c, same.state === 'open' ? 'job.same' : 'job.done', { who: same.actorName.split(/[ ,]/)[0]! }));
  const q: QuestRecord = { id, need: n.N.id, actor: a.id, actorName: a.name, home: keyOf(a), epoch: n.epoch, type: n.N.type, state: 'open', until: n.ends, ...(c.version >= LEAVE_IT_V ? { since: c.player.turn ?? 0 } : {}) };
  if (n.target) q.target = n.target;
  if (n.targetName) q.targetName = n.targetName;
  if (n.creature) q.creature = n.creature;
  if (n.lair) q.count = 1;
  // version 51: a cull counts every one of its kind killed near the lair, as many as live there when it is taken on
  if (n.lair && c.version >= CULL_V && n.creature) {
    const C = c.registry.require<CreatureDef>('creatures', n.creature);
    q.lair = n.lair; q.kills = 0;
    q.count = Math.max(1, Math.min(CULL_MAX, c.creatures.individuals(n.lair, C, c.clock.now()).length));
  }
  q.progress = 0;
  const out: Line[] = [{ t: 'npc', s: a.name + ': "Good. Thank you."' }];
  if (n.N.type === 'deliver') {
    const item = 'letter:' + n.N.id + ':' + keyOf(a) + ':' + n.epoch + ':' + c.player.id;
    if (!c.store.spawn(item)) {
      c.record({ op: 'spawn', id: item, kind: 'letter', at: c.key(), v: c.version, source: 'quest' });
      c.transfer(item, c.key(), c.invKey);
    }
    q.item = item;
    out.push({ t: 'text', s: a.name + ' hands you a sealed letter.' });
  }
  if (n.who) q.who = n.who;
  if (n.N.type === 'escort') { q.following = true; out.push({ t: 'text', s: n.who + ' shoulders a pack and falls in beside you.' }); }
  if (n.N.type === 'guard') q.turns = n.N.turns ?? 30;
  // a thing stolen to a lair, lost in a dungeon or packed to be smuggled is really there, once, for whoever goes
  if ((n.N.type === 'recover' || n.N.type === 'retrieve' || n.N.type === 'smuggle') && n.item) {
    const item = (n.N.type === 'smuggle' ? 'parcel:' : 'lost:') + id + (n.N.type === 'smuggle' ? ':' + c.player.id : '');
    if (n.N.type === 'smuggle') {
      if (!c.store.spawn(item)) { c.record({ op: 'spawn', id: item, kind: n.item, at: c.key(), v: c.version, source: 'quest' }); c.transfer(item, c.key(), c.invKey); }
      out.push({ t: 'text', s: a.name + ' slips you ' + an(c.world.kindDef(n.item).id) + ', well wrapped. "Don\'t let the guards see it."' });
    } else if (!c.store.spawn(item)) c.record({ op: 'spawn', id: item, kind: n.item, at: n.target!, v: c.version, source: 'quest' });
    q.item = item;
  }
  // version 48 (#264): taken on beyond a full hand, the job that would wait (the one that runs out last) is said
  const held = c.version >= SWAP_V ? inHandJobs(c) : [];
  const waits = held.length >= BUSY ? [...held].sort((x, y) => y.until - x.until)[0] : undefined;
  mine(c).push(q);
  if (waits) out.push({ t: 'dim', s: phraseOf(c, 'job.waits', { who: first(waits), job: ownWord(c, waits) }) });
  // version 48 (#259): what they want is already in hand: the hand-over is the next tap
  const h = c.version >= GIVE_V ? handOver(c) : null;
  if (h) { out.push({ t: 'suggest', s: h.say, opts: [h.cmd] }); return out; }
  out.push({ t: 'dim', s: 'Type quests to see what you have taken on.' });
  return out;
}

function quests(c: GameContext): Line[] {
  const open = mine(c).filter((q) => q.state === 'open');
  if (!open.length) {
    // version 25: and the nearest person who has a trouble, so "quests" always gives a newcomer somewhere to go
    const o = c.version >= AIM_V ? needNear(c, c.key()) : null;
    if (o) return say('You have taken nothing on. ' + o.name + ' the ' + o.a.role + ', ' + where(c, c.key(), keyOf(o.a)) + ', has a trouble; talk to them.');
    return say('You have taken nothing on. People with troubles will tell you when you talk to them.');
  }
  const out: Line[] = [{ t: 'title', s: 'What you have taken on' }];
  for (const q of open) {
    const N = c.registry.require<NeedDef>('needs', q.need);
    let s = cap(jobWord(c, q, N)) + ', for ' + q.actorName + ' (' + where(c, c.key(), q.home) + ').';
    if (q.type === 'lost-animal') s += q.following ? ' It follows you; take it home.' : ' It strayed ' + where(c, q.home, q.target!) + ' of home.';
    if (q.type === 'cull') s += (q.progress ?? 0) >= 1 ? ' Done; go back and say so.' : ' The lair is ' + where(c, c.key(), q.target!) + '.' + (q.kills !== undefined && (q.count ?? 1) > 1 ? ' ' + cap(numWord((q.count ?? 1) - q.kills)) + ' of ' + numWord(q.count ?? 1) + ' still to go.' : '');
    if (q.type === 'deliver') s += ' Take the letter to ' + q.targetName!.split('|')[0] + ' in ' + q.targetName!.split('|')[1] + ', ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'fetch') s += ' Give them ' + list(N.wants ?? []) + '.';
    if (q.type === 'repair') s += ' Bring something ' + list(N.wants ?? []) + ' to mend it with.';
    if (q.type === 'lost-person') s += q.following ? ' ' + q.who + ' is with you; take them home.' : ' ' + q.who + ' was last seen ' + where(c, q.home, q.target!) + ' of home.';
    if (q.type === 'rescue') s += q.following ? ' ' + q.who + ' is with you; take them home.' : ' ' + q.who + ' is held at a lair ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'escort') s += ' Bring ' + q.who + ' safely to ' + q.targetName!.split('|')[1] + ', ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'recover') s += ' What was stolen lies at a lair ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'retrieve') s += ' It was lost on level ' + q.targetName!.split('|')[1] + ' of ' + q.targetName!.split('|')[0] + '.';
    if (q.type === 'investigate') s += (q.progress ?? 0) >= 1 ? ' You have seen it; go back and tell them.' : ' Look into ' + q.targetName + ', ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'cure') s += ' Bring something that cures what ails them.';
    if (q.type === 'guard') s += ' Stand watch by their home: ' + Math.max(0, (q.turns ?? 30) - (q.progress ?? 0)) + ' turns more.';
    if (q.type === 'negotiate') s += (q.progress ?? 0) >= 1 ? ' Agreed; go back and tell them.' : ' Talk terms with ' + q.targetName!.split('|')[0] + ' in ' + q.targetName!.split('|')[1] + ', ' + where(c, c.key(), q.target!) + '.';
    // version 43: what was asked for is in your pack, or lies where you dropped it
    if (inHand(c, q)) s = cap(jobWord(c, q, N)) + ', for ' + q.actorName + '. You have ' + (c.version >= EARN_V ? 'the ' : '') + inHand(c, q)!.name + '; take it to them, ' + where(c, c.key(), q.home) + '.';
    else { const d = dropped(c, q); if (d) s += ' You dropped ' + d.o.name + ' ' + where(c, c.key(), d.at).replace(/^right here$/, 'here') + '.'; }
    if (q.type === 'smuggle') s += ' Get the parcel to ' + q.targetName!.split('|')[0] + ' in ' + q.targetName!.split('|')[1] + ', ' + where(c, c.key(), q.target!) + ', past the guards.';
    // version 44: and how long it has left
    if (c.version >= DEADLINE_V) s += ' Time left: ' + timeLeft(c, q.until) + '.';
    out.push({ t: 'text', s });
  }
  return out;
}

/** Version 34: it is dark out with no light of your own, and the way to `at` leaves the town you stand in (or isn't in one). */
/** Version 50: a storm's dark at dawn or by day holds back a trouble's way too, as the night does (a walk stopped for the
 * dark, and the trouble's way and the lit town's pulled two ways at once). */
export const DARK_OUT_V = 50;
function nightOut(c: GameContext, at: string): boolean {
  if (c.pos()[2] !== 0 || lampIn(c) || !['dusk', 'night'].includes(c.phase()) && !(c.version >= DARK_OUT_V && c.lightHere() === 'dark')) return false;
  // version 46 (#177): someone walking with you carries a light, so the dark doesn't stop the way (round 21 offered a
  // sight far the other way instead, and the escort walked thirteen rooms off and back)
  if (c.version >= LED_V && followers(c)) return false;
  const [tx, ty] = xyz(at), here = c.world.room(...c.pos()).settlement, there = c.world.room(tx, ty, 0).settlement;
  if (here && there && here.id === there.id) return false;
  return c.calendar.light(tx, ty, 0, c.clock.now(), false) === 'dark';
}

const followers = (c: GameContext) => (c.player.quests ?? []).some((q) => q.state === 'open' && q.following && !!q.who);

/** Version 34: the person terms were carried to has already turned them down today. Reads only. */
function turnedDown(c: GameContext, q: QuestRecord): boolean {
  return q.type === 'negotiate' && !q.progress && c.store.prop(q.actor, 'talks:' + q.id + ':' + c.player.id) === worldDay(c.clock.now());
}

/** Talking terms with the person a negotiation was carried to: a check of presence and trade. */
function negotiate(c: GameContext, q: QuestRecord, a: Actor): Line[] {
  const N = c.registry.require<NeedDef>('needs', q.need);
  const st = stats(c), day = worldDay(c.clock.now());
  const tries = (c.store.prop(q.actor, 'talks:' + q.id + ':' + c.player.id) as number | undefined) ?? -1;
  if (tries === day) return [{ t: 'npc', s: a.name + ': "We have talked enough for one day. Come back tomorrow."' }];
  const r = check(c.world.S, c.player.id, 'negotiate:' + q.id, day, (st.presence ?? 2) + skillLevel(c.registry, c.player, 'trade'), N.difficulty ?? 7);
  practise(c.registry, c.player, 'trade');
  if (!r.ok) {
    c.record({ op: 'set', id: q.actor, prop: 'talks:' + q.id + ':' + c.player.id, value: day });
    const no: Line[] = [{ t: 'npc', s: a.name + ' hears you out and shakes their head. "Not on those terms. Try me another day."' }];
    // version 48 (#221): turned down, a sweetener can still settle it today, at a price
    const sw = c.version >= TERMS_V ? sweetenWay(c, q) : null;
    return sw ? [...no, sw] : no;
  }
  q.progress = 1;
  if (c.version >= TERMS_V) q.how = 'talked';
  return [{ t: 'npc', s: a.name + ' thinks it over, then nods. "Tell ' + q.actorName + ' we have a bargain."' }];
}

/** Give something to the person here: a fetch, a delivery, or a gift. */
export function give(c: GameContext, i: Intent): Line[] {
  const [what] = i.text.toLowerCase().split(/\s+to\s+/);
  const words = (what ?? '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const a = c.actorHere();
  // version 5: an offering at a shrine (`offer` is a word of `give`)
  if (c.version >= 5 && (!a || /^offer/i.test(i.raw))) { const off = powerHooks.offer?.(c, { ...i, object: words }); if (off) return off; }
  if (!a) return say('There is nobody here to give it to.');
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(words.length ? 'You aren\'t carrying ' + an(words.join(' ')) + '.' : 'Give what?');
  // version 41: of several alike (sealed letters, parcels), the one meant for this person
  const alike = c.version >= TIDY_V ? c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })), true) : null;
  const meant = alike && 'list' in alike ? alike.list.find(({ o }) => mine(c).some((q) => q.state === 'open' && q.item === o.id && (q.target === c.key() || q.actor === a.id))) : undefined;
  const o = (meant ?? r.list[0]!).o;
  if (!v3(c)) return say(a.name + ' shakes their head politely.');
  ensureLife(c);
  // a letter for this person
  const del = mine(c).find((q) => q.state === 'open' && q.type === 'deliver' && q.item === o.id);
  if (del) {
    if (del.target !== c.key()) return say(a.name + ' turns the letter over. "This isn\'t for me."');
    if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('The letter is gone.');
    const out: Line[] = [{ t: 'npc', s: a.name + ' breaks the seal and reads. "Tell them I\'ll answer."' }];
    c.record({ op: 'set', id: a.id, prop: 'letters', value: ((c.store.prop(a.id, 'letters') as number | undefined) ?? 0) + 1 });
    like(c, a.id, 5);
    return out.concat(complete(c, del));
  }
  // version 8: a smuggled parcel to the one it was meant for; a lost or stolen thing back to its owner
  const sm = mine(c).find((q) => q.state === 'open' && q.type === 'smuggle' && q.item === o.id);
  if (sm) {
    if (sm.target !== c.key()) return say(a.name + ' won\'t touch it. "Not for me, and keep your voice down."');
    if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
    recordDeed(c, 'smuggle', a.name);
    return [{ t: 'npc', s: a.name + ' takes the parcel without a word and it vanishes under the counter.' } as Line].concat(complete(c, sm));
  }
  const back = openWith(c, a.id).find((q) => (q.type === 'recover' || q.type === 'retrieve') && q.item === o.id);
  if (back) {
    if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
    return [{ t: 'text', s: 'You give ' + a.name + ' the ' + o.name + '.' } as Line].concat(complete(c, back));
  }
  if (c.version >= 4 && o.tags.includes('cure')) {
    const tags = o.tags;
    const cured = giveCure(c, a, tags);
    if (cured) {
      if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
      const cq = openWith(c, a.id).find((q) => q.type === 'cure');
      return cq ? cured.concat(complete(c, cq)) : cured;
    }
  }
  const mend = openWith(c, a.id).find((q) => q.type === 'repair');
  if (mend) {
    const N = c.registry.require<NeedDef>('needs', mend.need);
    // version 50 (#346): tags alone don't do (a merit token for a circuit, a repair kit for the sick): said, and kept
    if ((N.wants ?? []).every((t) => o.tags.includes(t)) && !meets(c, o, N)) return say(phraseOf(c, 'match.no', { who: a.name.split(/[ ,]/)[0]!, thing: o.name }));
    if (meets(c, o, N)) {
      if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
      const rose = practise(c.registry, c.player, 'craft');
      const out: Line[] = [{ t: 'text', s: 'You and ' + a.name + ' set to work with the ' + o.name + ', and between you it is mended.' }];
      if (rose) out.push({ t: 'dim', s: 'You are getting better at making things.' });
      return out.concat(complete(c, mend));
    }
  }
  const fetch = openWith(c, a.id).find((q) => q.type === 'fetch');
  if (fetch) {
    const N = c.registry.require<NeedDef>('needs', fetch.need);
    // version 50 (#346): tags alone don't do (a merit token for a circuit, a repair kit for the sick): said, and kept
    if ((N.wants ?? []).every((t) => o.tags.includes(t)) && !meets(c, o, N)) return say(phraseOf(c, 'match.no', { who: a.name.split(/[ ,]/)[0]!, thing: o.name }));
    if (meets(c, o, N)) {
      if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
      return [{ t: 'text', s: 'You give ' + a.name + ' the ' + o.name + '.' }, ...complete(c, fetch, Math.ceil(worth(c.registry, c.world.kindDef(o.kind), o.tags) / 2))];
    }
  }
  if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
  if (c.player.equipped?.wield === o.id) delete c.player.equipped.wield;
  like(c, a.id, Math.min(10, worth(c.registry, c.world.kindDef(o.kind), o.tags)));
  recordDeed(c, 'give', a.name);
  return say(a.name + ' takes the ' + o.name + '. "For me? Thank you."');
}

/** A creature died: a cull may be done. */
export function questKill(c: GameContext, lairId: string, k?: { def: { id: string; word: string } }): Line[] {
  const out: Line[] = [];
  for (const q of mine(c)) {
    if (c.version >= SITUATION_V && q.state === 'open' && q.type === 'rescue' && !q.following && q.target === c.key() && (!q.how || q.how === 'seen')) q.how = 'fought';
    if (q.state !== 'open' || q.type !== 'cull' || !q.target) continue;
    // version 51: any of its kind killed at or near the lair counts, and the job says how many are left
    if (q.lair && q.kills !== undefined && k) {
      if (k.def.id !== q.creature || (q.progress ?? 0) >= 1) continue;
      const [x, y] = c.pos(), [tx, ty] = xyz(q.target);
      if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) > CULL_NEAR) continue;
      q.kills++;
      const left = (q.count ?? 1) - q.kills, who = q.actorName.split(/[ ,]/)[0]!, C = c.registry.require<CreatureDef>('creatures', q.creature!);
      if (left > 0) { out.push({ t: 'event', s: phraseOf(c, 'cull.left', { who, n: numWord(left), them: left === 1 ? C.word : them(C) }) }); continue; }
      q.progress = 1;
      out.push({ t: 'hint', s: phraseOf(c, 'cull.done', { who }) });
      continue;
    }
    const n = needOf(c, c.world.room(...xyz(q.home)).actor, needAt(c, q));
    if (!n || n.lair !== lairId) continue;
    const C = c.registry.require<CreatureDef>('creatures', q.creature!);
    if (c.creatures.individuals(lairId, C, c.clock.now()).length) continue;
    q.progress = 1;
    out.push({ t: 'hint', s: 'That was the lair ' + q.actorName + ' asked you to clear. Go back and tell them.' });
  }
  return out;
}

/** Version 51 (systems/away.ts): run first in the jobs' tick, before any job is found run out, so a player back from a
 * break has their deadlines moved first. A hook may change only the player's own records. */
export const beforeJobsHooks: ((c: GameContext) => void)[] = [];
/** The moment a job's need is read at: before it ends. A job kept open past its need's end while the player was away
 * (`ends`, set by systems/away.ts) still reads the need it was taken on for. */
function needAt(c: GameContext, q: QuestRecord): number {
  return Math.min(c.clock.now(), ((q as QuestRecord & { ends?: number }).ends ?? q.until) - 1);
}
function tick(c: GameContext): Line[] {
  for (const h of beforeJobsHooks) h(c);
  keepParks(c);
  if (!v3(c) || !c.player.quests?.length) return [];
  const out: Line[] = [];
  const now = c.clock.now(), warned: QuestRecord[] = [];
  for (const q of c.player.quests) {
    if (q.state !== 'open') continue;
    if (now >= q.until) {
      q.state = 'failed';
      const N = c.registry.require<NeedDef>('needs', q.need);
      if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { failed: true } });
      // version 41: said plainly (it read "Riatan's a watch over the house is past helping")
      out.push({ t: 'dim', s: c.version >= TIDY_V ? 'Too late: ' + q.actorName + ' no longer needs your help with ' + jobWord(c, q, N) + '.' : 'Too late: ' + q.actorName + '\'s ' + N.word + ' is past helping.' });
      out.push(...journalAdd(c, 'failed', 'Let ' + q.actorName + ' down over ' + jobWord(c, q, N) + '.'));
      letDown(c, q);
      out.push(...handBack(c, q));
      continue;
    }
    // version 51 (#406): sickness is drawn day by day, so someone who asked for a cure can be well again the next day; the
    // job then ends, said plainly, and nobody is let down (round 30's cure jobs ran on past the asker's recovery, with no
    // cure that could be given, until they ran out)
    if (c.version >= WELL_V && q.type === 'cure') {
      const a = c.world.room(...xyz(q.home)).actor;
      if (a && a.id === q.actor && !personIll(c, a)) {
        q.state = 'failed';
        const N = c.registry.require<NeedDef>('needs', q.need);
        if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { failed: true } });
        out.push({ t: 'dim', s: phraseOf(c, 'quest.well', { who: q.actorName.split(/[ ,]/)[0]! }) });
        continue;
      }
    }
    // version 43: the thing this job hangs on is gone for good: the job ends, and says so
    if (gone(c, q)) {
      q.state = 'failed';
      const N = c.registry.require<NeedDef>('needs', q.need), o = c.world.object(q.item!);
      if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { failed: true } });
      out.push({ t: 'dim', s: (c.world.phrases('quest.gone')[0] ?? '{thing} is gone, and with it the job for {who}.').replace('{thing}', cap(o ? 'the ' + o.name : 'what you carried')).replace('{who}', q.actorName.split(/[ ,]/)[0]!) });
      out.push(...journalAdd(c, 'failed', 'Let ' + q.actorName + ' down over ' + jobWord(c, q, N) + '.'));
      letDown(c, q);
      continue;
    }
    // version 41: a day before a trouble runs out, once, a word that it will
    // (version 44: a whole day before, said plainly, together for all that run out at once, with where the nearest lies)
    if (c.version >= DEADLINE_V && !q.warned && q.until - now <= realMsFor(WARN_DAY)) { q.warned = true; warned.push(q); }
    else if (c.version >= TIDY_V && !q.warned && q.until - now <= realMsFor(WARN_MIN)) {
      q.warned = true;
      out.push({ t: 'dim', s: q.actorName.split(/[ ,]/)[0] + '\'s ' + ownWord(c, q) + ' won\'t wait much longer: before the day is out.' });
    }
    if (q.type === 'lost-person' || q.type === 'rescue') {
      if (!q.following && q.target === c.key()) {
        // someone held at a lair comes away only once the lair is clear
        const n = q.type === 'rescue' ? needOf(c, c.world.room(...xyz(q.home)).actor, needAt(c, q)) : null;
        const C = q.creature ? c.registry.get<CreatureDef>('creatures', q.creature) : undefined;
        // version 44: held only while a guard is in the room; with them all out, the captive slips away with you
        const guarded = !!n?.lair && !!C && c.creatures.individuals(n.lair, C, now).length > 0;
        const away = guarded && c.version >= CAPTIVE_V && !c.creatures.creaturesAt(...c.pos(), now).some((k) => k.def.id === C!.id);
        // version 51 (#405): captors who were holding them here last turn and are gone now fell or fled in the fight: the
        // captive comes away at once, freed by force (round 30 killed the one goblin there, and Veno was never seen again)
        const won = away && c.version >= FREED_V && q.type === 'rescue' && q.held !== undefined && q.held >= c.player.turn - 1 && lastVerb(c) === 'attack';
        // version 50 (#221): an empty camp is a choice too: go now, or go through the captors' things first
        if (away && !won && c.version >= EMPTY_V) { if (q.scene !== c.player.turn - 1 || (c.version >= FREED_V && q.held === c.player.turn - 1)) out.push(...emptyLines(c, q, C!)); q.scene = c.player.turn; }
        else if (guarded && !away) {
          q.held = c.player.turn;
          // version 47 (#221): a captive held is a situation, with more than one way in, shown each time you come back
          if (c.version >= SITUATION_V) { if (q.scene !== c.player.turn - 1) { q.progress = 1; out.push(...situationLines(c, q, C!)); } q.scene = c.player.turn; }
          else if (!q.progress) { q.progress = 1; out.push({ t: 'text', s: q.who + ' is here, held by ' + (C!.plural ?? C!.word + 's') + '. You will have to deal with them first.' }); }
        } else {
          q.following = true;
          if (c.version >= JOINED_V) q.met = c.player.turn;
          // version 47: the captors gone from the room after a fight here: freed by force
          if (c.version >= SITUATION_V && q.type === 'rescue' && !q.how && q.progress) q.how = 'fought';
          if (won) { q.how ??= 'fought'; out.push({ t: 'text', s: phraseOf(c, 'situation.unguarded', { who: q.who! }) }); }
          else if (away) out.push({ t: 'text', s: phraseOf(c, 'captive.away', { who: q.who!, them: C!.plural ?? C!.word + 's' }) });
          else out.push({ t: 'text', s: 'You find ' + q.who + '. "' + (q.type === 'rescue' ? 'You came! Get me out of here.' : 'I lost my way. Take me home?') + '"' });
        }
      } else if (q.following && q.home === c.key()) {
        const a = c.actorHere();
        if (a && a.id === q.actor) out.push(...complete(c, q));
      }
    }
    if (q.type === 'escort' && q.target === c.key()) {
      out.push({ t: 'text', s: q.who + ' has arrived safely in ' + q.targetName!.split('|')[1] + ' and thanks you.' });
      out.push(...complete(c, q));
      continue;
    }
    // version 48 (#221): something looked into is a situation: watch it, go closer, or leave having glimpsed it
    if (q.type === 'negotiate' && !q.progress && c.version >= TERMS_V && q.target === c.key()) { if (q.scene !== c.player.turn - 1) out.push(...termsLines(c, q)); q.scene = c.player.turn; }
    if (q.type === 'investigate' && !q.progress && c.version >= INQUIRY_V) out.push(...inquiryTick(c, q));
    else if (q.type === 'investigate' && !q.progress && q.target === c.key()) {
      q.progress = 1;
      out.push({ t: 'hint', s: 'This is ' + q.targetName + '. You have seen what ' + q.actorName + ' wanted to know about; go back and tell them.' });
    }
    if (q.type === 'guard' && q.home === c.key()) {
      const turns = q.turns ?? 30, was = q.progress ?? 0;
      // version 44: a wait at the house keeps the watch to its end, in one go
      const kept = c.version >= WATCH_V && /^(?:wait|z)$/.test((c.player.recent ?? []).slice(-1)[0] ?? '');
      q.progress = kept ? Math.max(turns, was + 1) : was + 1;
      // version 44: halfway through, what the watch is about comes close, sees you, and goes (nothing else changes)
      if (c.version >= WATCH_V && was < turns / 2 && q.progress >= turns / 2 && q.creature) {
        const C = c.registry.get<CreatureDef>('creatures', q.creature);
        if (C) out.push({ t: 'event', s: phraseOf(c, 'watch.near', { creature: an(C.word) }) });
      }
      if (q.progress >= turns) {
        const a = c.actorHere();
        if (a && a.id === q.actor) { out.push({ t: 'text', s: 'Your watch is over, and nothing got past you.' }); out.push(...complete(c, q)); }
        // version 44: the watch ends when its count does, whether or not they are in (round 17: it stuck at one more turn)
        else if (c.version >= WATCH_V) { out.push({ t: 'text', s: phraseOf(c, 'watch.away', { who: q.actorName.split(/[ ,]/)[0]! }) }); out.push(...complete(c, q, 0, true)); }
      }
    }
    if (q.type === 'lost-animal') {
      if (!q.following && q.target === c.key()) {
        q.following = true;
        const C = c.registry.get<CreatureDef>('creatures', q.creature ?? '');
        out.push({ t: 'text', s: 'You take the ' + (C?.word ?? 'animal') + '\'s trailing rope. It comes along with you.' });
      } else if (q.following && q.home === c.key()) {
        const a = c.actorHere();
        if (a && a.id === q.actor) out.push(...complete(c, q));
      }
    }
  }
  if (warned.length) out.push(warning(c, warned));
  return out;
}

// version 28: the people walking with the player (escorts, the rescued, the found), for the picture and the light
followHooks.push((c) => c.version >= FOLLOW_V ? (c.player.quests ?? []).filter((q) => q.state === 'open' && q.following && !!q.who).map((q) => q.who!) : []);
// version 46: someone found this turn
joinHooks.push((c) => (c.player.quests ?? []).filter((q) => q.state === 'open' && q.following && !!q.who && q.met === c.player.turn).map((q) => q.who!));

/** What you see because of needs: the lost animal, the animal home again, one following you. */
function present(c: GameContext): Line[] {
  if (!v3(c)) return [];
  const out: Line[] = [];
  // version 28: someone walking with you carries a light, and says so when it is dark without one of your own
  const lit = c.version >= FOLLOW_V && c.lightHere(true) === 'dark' ? c.registry.get<{ id: string; options: string[] }>('phrases', 'follow.light')?.options : undefined;
  // version 45 (#185): someone walking with you is said on a look, when they light the way, and once in a while, not on
  // every step of the road
  const withSaid = ((c.player as { withSaid?: Record<string, number> }).withSaid ??= {}), turn = c.player.turn ?? 0;
  for (const q of c.player.quests ?? []) if (q.state === 'open' && q.following && q.who) {
    if (c.version >= BRIEF_V && !lit && !c.looking && turn - (withSaid[q.who] ?? -99) < 20) continue;
    withSaid[q.who] = turn;
    out.push({ t: 'npc', s: lit ? lit[0]!.replace('{who}', q.who) : q.who + ' is with you.' });
  }
  for (const q of c.player.quests ?? []) if (q.state === 'open' && q.following && !q.who) {
    const C = c.registry.get<CreatureDef>('creatures', q.creature ?? '');
    out.push({ t: 'npc', s: 'The ' + (C?.word ?? 'animal') + ' plods behind you on its rope.' });
  }
  // version 45 (#185): the same "on your way" words are said once, and again only when they change or after a while
  // (round 23 said them on every step of a long walk, beside a step that names the same place)
  const told = c.player as { wayTold?: [string, number] }, nowT = c.player.turn ?? 0;
  out.push(...wayOn(c).filter((l) => {
    if (c.version < BRIEF_V || c.looking || l.t !== 'dim' || typeof l.s !== 'string' || !l.s.startsWith('On your way')) return true;
    if (told.wayTold && told.wayTold[0] === l.s && nowT - told.wayTold[1] < 12) return false;
    told.wayTold = [l.s, nowT];
    return true;
  }), ...arrived(c));
  // version 48 (#252): the thing a job needs lies here: taking it is the offer (round 27 lost two heirloom jobs to `wait`
  // and `read` at empty lairs where the stolen photographs lay)
  const lying = takeHere(c) ?? cureHere(c);
  if (lying) out.push(lying);
  // version 43: back home with what they asked for: the hand-over, offered as a tap
  const h = handOver(c) ?? tellBack(c);
  if (h) out.push({ t: 'suggest', s: h.say, opts: [h.cmd] });
  else { const o = outLine(c); if (o) out.push(o); }
  // a lost animal is out here for anyone to find, until someone brings it home
  const [x, y, z] = c.pos();
  if (z !== 0) return out;
  for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
    const rm = c.world.room(x + dx, y + dy, 0);
    if (!rm.actor?.person) continue;
    const n = needOf(c, rm.actor, c.clock.now(), 'lost-animal');
    if (!n || c.clock.now() >= n.ends) continue;
    const C = c.registry.get<CreatureDef>('creatures', n.creature ?? '');
    if (n.met && dx === 0 && dy === 0) out.push({ t: 'dim', s: cap(an(C?.word ?? 'animal')) + ' grazes by the house, safe home.' });
    else if (!n.met && n.target === c.key() && !(c.player.quests ?? []).some((q) => q.following && q.need === n.N.id && q.actor === rm.actor!.id)) out.push({ t: 'npc', s: cap(an(C?.word ?? 'animal')) + ' stands here, trailing a frayed rope. Someone must be missing it.' });
  }
  return out;
}

export const questsSystem: System = {
  id: 'quests',
  description: 'Quests from people\'s real needs: lost animals, things to fetch, letters to carry, lairs to clear (stage 3).',
  actions: { accept: (c) => accept(c), quests: (c) => quests(c), give, free: (c, i) => free(c, i), rifle: (c) => rifle(c), abandon: (c, i) => abandon(c, i), investigate: (c) => investigate(c), sweeten: (c) => sweeten(c) },
  tick,
  present,
};

/** A person with an open need is caught up in the world's events (engine/tiers.ts). */
tierHooks.push((c, a) => needOf(c, a) !== null);

/** Version 48 (#264): taking on a job past a full hand says whose would wait; a full hand with a job out of reach from
 * here offers to give that one up for the new one (`abandon`); a job given up or run out lets its asker down, in their
 * opinion and as news in their region (the `fail-need` deed, which doesn't spread, so it is never sung or counted). */
export const SWAP_V = 48;
/** Version 50 (#339): at a full hand, leaving the new job is said first and giving one up is never the tap; a job taken
 * less than `SWAP_WAIT` turns ago is never offered to give up. */
export const LEAVE_IT_V = 50;
/** Version 50 (#350): a job is never offered the player's only light. */
export const ONLY_LIGHT_V = 50;
export const SWAP_WAIT = 20;
/** How much a job let down lowers its asker's opinion (a job done raises it by 20). */
export const LET_DOWN = -20;
const first = (q: QuestRecord) => q.actorName.split(/[ ,]/)[0]!;
/** Of the jobs in hand, one too far off for its way to be shown, or whose walk was given up: the one that runs out last. */
function outOfReach(c: GameContext, open: QuestRecord[]): QuestRecord | undefined {
  const [x, y] = xyz(c.key()), at = (q: QuestRecord) => q.target ?? q.home;
  const away = (q: QuestRecord) => { const [tx, ty] = xyz(at(q)); return Math.max(Math.abs(tx - x), Math.abs(ty - y)) > POINT_RANGE * 2; };
  const now = c.player.turn ?? 0;
  const far = open.filter((q) => !(q.since !== undefined && now - q.since < SWAP_WAIT) && !backHome(c, q) && !q.warned && (q.stuck || away(q) || lostWay(c, at(q))));
  return far.sort((x, y) => y.until - x.until)[0];
}
/** Version 50 (#339): at a full hand, the job held that this person's could be taken instead of (one out of reach, not
 * taken in the last `SWAP_WAIT` turns), when theirs can be done in time; a journey stops for them only then. */
export function swapFor(c: GameContext, a: Actor): QuestRecord | undefined {
  const n = needOf(c, a);
  if (!n || n.met || n.failed || c.clock.now() >= n.ends || mine(c).some((q) => q.id === questId(n)) || sameJob(c, a, n) || farFromAnchor(c, n)) return undefined;
  const open = inHandJobs(c);
  return open.length >= BUSY && jobFits(c, n).fits ? outOfReach(c, open) : undefined;
}
/** Version 50 (#355): small slips in jobs. A watch's warning names the house; the number of jobs said is every job held;
 * a parcel or letter carried for a job that ends unfinished goes back (`delivered`), and is said so, never left in the
 * pack to be sold or given as a part. */
export const SLIPS50_V = 50;
function handBack(c: GameContext, q: QuestRecord): Line[] {
  if (c.version < SLIPS50_V || !q.item || !/^(?:parcel|letter):/.test(q.item)) return [];
  const o = c.inventory().find((t) => t.id === q.item);
  if (!o || !c.transfer(o.id, c.invKey, 'delivered')) return [];
  return [{ t: 'dim', s: phraseOf(c, 'job.handback', { thing: 'the ' + o.name, who: first(q) }) }];
}
function letDown(c: GameContext, q: QuestRecord): void {
  if (c.version < SWAP_V) return;
  like(c, q.actor, LET_DOWN);
  const [x, y] = xyz(q.home);
  c.record({ op: 'deed', act: 'fail-need', who: c.player.id, at: q.home, what: q.actorName, place: c.world.room(x, y, 0).settlement?.name ?? c.world.regionOf(x, y).name });
}
function abandon(c: GameContext, i: Intent): Line[] {
  const open = mine(c).filter((q) => q.state === 'open');
  if (c.version < SWAP_V || !open.length) return say(phraseOf(c, 'job.none', {}));
  const words = (i.text ?? '').toLowerCase().split(/[^a-z']+/).filter((w) => w && w !== 'job' && w !== 'the' && w !== 'for');
  const named = words.length ? open.filter((q) => q.actorName.toLowerCase().split(/[ ,]+/).some((w) => words.includes(w) || words.includes(w + "'s"))) : open;
  if (named.length !== 1) {
    const opts = (named.length ? named : open).map((q) => 'abandon ' + first(q).toLowerCase());
    return [{ t: 'suggest', s: phraseOf(c, 'job.which', { who: list((named.length ? named : open).map(first)) }), opts }];
  }
  const q = named[0]!, N = c.registry.require<NeedDef>('needs', q.need);
  q.state = 'failed';
  if (q.following) q.following = false;
  if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { failed: true } });
  letDown(c, q);
  const out: Line[] = [{ t: 'text', s: phraseOf(c, 'job.abandon', { who: first(q), job: ownWord(c, q, N) }) }, ...journalAdd(c, 'failed', 'Gave up ' + q.actorName + '\'s ' + ownWord(c, q, N) + '.')];
  out.push(...handBack(c, q));
  // the one asking here (the swap's other half) can now be taken on
  const a = c.actorHere() ?? justSpoken(c), n = a ? needOf(c, a) : null;
  if (a && n && !n.met && !n.failed && c.clock.now() < n.ends && !mine(c).some((r) => r.id === questId(n)) && (c.version < FIT_JOB_V || jobFits(c, n).fits)) out.push({ t: 'suggest', s: phraseOf(c, 'job.instead', { who: a.name.split(/[ ,]/)[0]! }), opts: ['accept'] });
  return out;
}

/** Version 48 (#259): what the player carries meets the needs people state. Someone asking for what is already in the
 * pack (meat, medicine, a part, a cure for their sickness) is offered `accept`, then the hand-over at once; a cure job
 * not yet in hand shows the way to the nearest shop seen selling one, and there offers to buy it. */
export const GIVE_V = 48;
/** A carried cure for this person's sickness (only one `give` takes: tagged a cure, and curing it). */
function cureCarried(c: GameContext, a: Actor | null | undefined): Thing | undefined {
  const D = a ? personIll(c, a) : null;
  return D ? c.inventory().find((o) => o.tags.includes('cure') && cures(c, o.tags, D) && !promisedElse(c, o.id)) : undefined;
}
/** Version 49 (#296): a job's own thing (a parcel, a letter) is never another job's hand-over, nor offered for sale. */
export const KEPT_V = 49;
/** Promised to an open job as its own thing (a letter, a parcel, what was brought back). */
const promisedElse = (c: GameContext, id: string) => mine(c).some((q) => q.state === 'open' && q.item === id);
/** What the player carries that would meet this need of this person, if anything. Reads only. */
function wouldDo(c: GameContext, a: Actor, N: NeedDef): Thing | undefined {
  if (N.type === 'cure') return cureCarried(c, a);
  if (!WANTS.has(N.type) || !N.wants?.length) return undefined;
  // version 50 (#350): never the player's only light (round 29 gave its only lantern to a repair job, then went dark)
  const light = (o: Thing) => o.tags.includes('light-source') || o.tags.includes('torch') || o.tags.includes('lit');
  const only = (o: Thing) => c.version >= ONLY_LIGHT_V && light(o) && c.inventory().filter(light).length === 1;
  return keptLast(c, c.inventory().filter((o) => meets(c, o, N) && !promisedElse(c, o.id) && !only(o)))[0];
}
/** Version 51 (#355): of the things that would do for a need, what isn't in hand, worn or the only light comes first
 * (round 30 gave a wielded cutlass, a spear just made and worn goggles while a scrap of metal would have done). */
export const KEPT_LAST_V = 51;
export function keptLast(c: GameContext, list: Thing[]): Thing[] {
  if (c.version < KEPT_LAST_V || list.length < 2) return list;
  const eq = c.player.equipped, light = (o: Thing) => o.tags.includes('light-source') || o.tags.includes('torch') || o.tags.includes('lit');
  const lights = c.inventory().filter(light).length;
  const cost = (o: Thing) => (eq?.wield === o.id || (eq?.worn ?? []).includes(o.id) || c.player.slung === o.id ? 2 : 0) + (light(o) && lights === 1 ? 1 : 0);
  return [...list].sort((a, b) => cost(a) - cost(b));
}
/** Version 50 (#346): what meets a fetch or a repair: every tag it wants, and never coin, a tool kept for use, or (for a
 * repair) something to eat or drink (round 29 mended a circuit with a merit token and healed the sick with a repair kit). */
export const MATCH_V = 50, STATED_TURNS = 3;
export function meets(c: GameContext, o: Thing, N: NeedDef): boolean {
  if (!(N.wants ?? []).every((t) => o.tags.includes(t))) return false;
  if (c.version < MATCH_V) return true;
  if (o.tags.includes('currency') || o.tags.includes('tool')) return false;
  return N.type !== 'repair' || !(c.world.kindDef(o.kind).nourish || o.tags.includes('food') || o.tags.includes('drink'));
}
/** The nearest shop seen selling a cure for a cure job's sickness. Reads only. */
function cureShop(c: GameContext, q: { home: string }): { at: string; who: string; d: number } | undefined {
  const a = c.world.room(...xyz(q.home)).actor, D = a ? personIll(c, a) : null;
  if (!D) return undefined;
  const [x, y] = xyz(c.key());
  return (c.player.cureShops ?? []).filter((e) => e.tags.includes('cure') && cures(c, e.tags, D))
    .map((e) => { const [ex, ey] = xyz(e.at); return { ...e, d: Math.max(Math.abs(ex - x), Math.abs(ey - y)) }; }).sort((p, r) => p.d - r.d)[0];
}
/** Version 50 (#157): a cure job with no shop seen that sells a cure leads to the nearest town known (seen or told of,
 * within `CURE_TOWN_REACH`) where a keeper sells one for the sickness, read only from the town's own region (which
 * seeing it, or being told of it, already drew). A round 18 cure job ran out with no way ever shown. */
export const CURE_TOWN_V = 50, CURE_TOWN_REACH = 24;
/** Version 51 (#406): a cure job's way is shown out to `CURE_TOWN_REACH`, the reach a cure was looked for in. */
export const CURE_REACH_V = 51;
/** Version 51 (#406): a cure job ends, with no one let down, once its asker is well again on their own. */
export const WELL_V = 51;
const cureTowns = new Map<string, { at: string; who: string; d: number } | null>();
function cureTown(c: GameContext, q: { home: string; id: string }): { at: string; who: string; d: number } | undefined {
  const a = c.world.room(...xyz(q.home)).actor, D = a ? personIll(c, a) : null;
  const [x, y, z] = c.pos();
  if (!D || z !== 0) return undefined;
  const key = c.player.id + ':' + (c.player.turn ?? 0) + ':' + q.id + ':' + c.key();
  if (cureTowns.has(key)) return cureTowns.get(key) ?? undefined;
  if (cureTowns.size > 64) cureTowns.clear();
  let best: { at: string; who: string; d: number } | undefined;
  for (const p of c.world.places.near(x, y, 1)) {
    if (p.type !== 'settlement' || p.d > CURE_TOWN_REACH || (best && p.d >= best.d) || !(c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0'])) continue;
    const st = c.world.places.settlementAt(p.x, p.y)?.s, reg = c.world.regionCoords(p.x, p.y).join(',');
    if (!st) continue;
    for (const cell of st.cells) {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      if (c.world.regionCoords(cx, cy).join(',') !== reg) continue;
      const k = c.world.room(cx, cy, 0).actor, S = k ? shopOf(c, k) : null;
      if (!k || !S || !stock(c, k, S).some((f) => f.tags.includes('cure') && cures(c, f.tags, D))) continue;
      best = { at: cx + ',' + cy + ',0', who: k.name.split(/[ ,]/)[0]!, d: p.d };
      break;
    }
  }
  cureTowns.set(key, best ? { at: best.at, who: best.who, d: best.d } : null);
  return best ? { at: best.at, who: best.who, d: best.d } : undefined;
}
/** Whether a cure for this need's asker is carried, sold by a shop seen, or sold in a town known nearby. Reads only. */
function cureFound(c: GameContext, n: Need): boolean {
  const q = { home: keyOf(n.actor), id: questId(n) };
  // (version 51, #406: a shop seen counts only within the reach its way is shown in)
  const shop = cureShop(c, q);
  return !!cureCarried(c, n.actor) || !!shop && (c.version < CURE_REACH_V || shop.d <= CURE_TOWN_REACH) || !!cureTown(c, q);
}
/** At a shop that sells a cure an open cure job needs, with none in hand: buying it is the offer. */
function cureHere(c: GameContext): Line | null {
  if (c.version < GIVE_V) return null;
  const k = c.actorHere(), S = k ? shopOf(c, k) : null;
  if (!k || !S || !canTrade(c, k)) return null;
  for (const q of mine(c)) {
    if (q.state !== 'open' || q.type !== 'cure' || inHand(c, q)) continue;
    const a = c.world.room(...xyz(q.home)).actor, D = a ? personIll(c, a) : null;
    if (!D) continue;
    const cur = localCurrency(c, k.genre);
    const w = stock(c, k, S).filter((f) => f.tags.includes('cure') && cures(c, f.tags, D) && !!tenderFor(c, f.price, cur)).sort((p, r) => p.price - r.price)[0];
    if (!w) continue;
    const cmd = 'buy ' + w.name.replace(/^(?:an?|some) /, '');
    return { t: 'suggest', s: phraseOf(c, 'job.cure.buy', { who: k.name.split(/[ ,]/)[0]!, it: w.name, price: money(w.price, cur), for: first(q), cmd }), opts: [cmd] };
  }
  return null;
}

/** Version 48 (#265): a job to clear a lair is called by the creature drawn for it (trolls), not the need's own word
 * ("goblins"), wherever it is named: the job list, warnings, its end and the journal. */
export const WORD_V = 48;
/** Version 50 (#308): a job's word after someone's name, without its article ("Naidai's parcel to smuggle", not
 * "Naidai's a parcel to smuggle"). */
export const OWN_V = 50;
export function ownWord(c: GameContext, q: QuestRecord, N?: NeedDef): string {
  const w = jobWord(c, q, N);
  return c.version >= OWN_V ? w.replace(/^(?:an?|some|the) /, '') : w;
}
function jobWord(c: GameContext, q: QuestRecord, N: NeedDef = c.registry.require<NeedDef>('needs', q.need)): string {
  if (c.version < WORD_V || q.type !== 'cull' || !q.creature) return N.word;
  const C = c.registry.get<CreatureDef>('creatures', q.creature);
  return !C || N.word.includes(C.word) ? N.word : them(C);
}

/** Version 48 (#158): on a job's level, a way past something that would fight is offered rather than the job dropped. */
export const PAST_V = 48;
/** Version 48 (#188): below ground with a job's thing already in hand, the way along the level no longer leads back to
 * where it lay (round 24 swung between two sea caves with the tech manual in its pack). */
export const HELD_V = 48;
/** Version 48 (#166): a trouble down in the dark with no light of your own: a keeper here who sells a light you can pay
 * for is the offer, and otherwise the warning comes at most once every `DARK_SAY` turns (round 18 said it 14 times). */
export const LAMP_V = 48, DARK_SAY = 40;
function lightSold(c: GameContext, q: QuestRecord): Line | null {
  const k = c.actorHere(), S = k ? shopOf(c, k) : null;
  if (!k || !S || !canTrade(c, k)) return null;
  const cur = localCurrency(c, k.genre);
  const w = stock(c, k, S).filter((f) => f.tags.includes('light-source') && !!tenderFor(c, f.price, cur)).sort((a, b) => a.price - b.price)[0];
  if (!w) return null;
  const cmd = 'buy ' + w.name.replace(/^(?:an?|some) /, '');
  return { t: 'suggest', s: phraseOf(c, 'job.light.buy', { who: k.name.split(/[ ,]/)[0]!, it: w.name, price: money(w.price, cur), for: first(q), cmd }), opts: [cmd] };
}

/** Version 48 (#176): a job ready to hand in to someone who is out (in the fields, at the square) until later isn't walked
 * back to their door until they are due, and at the door it is said once when they will be back. Round 21 walked back to
 * an empty house 18 times in 57 turns before its farmer came home at dusk. */
export const DUE_V = 48;
const PHASES = ['dawn', 'day', 'dusk', 'night'] as const;
/** When the one who asked will be in again, if they are out now (the next phase they are home or at work). Reads only. */
function backAt(c: GameContext, q: QuestRecord): (typeof PHASES)[number] | undefined {
  const a = c.world.room(...xyz(q.home)).actor;
  if (!a?.person || c.world.room(...xyz(q.home)).v < 3) return undefined;
  const now = c.phase(), i = PHASES.indexOf(now as (typeof PHASES)[number]);
  const isIn = (p: (typeof PHASES)[number]) => { const w = whereabouts(c.registry, a.person, p); return w === 'home' || w === 'work'; };
  if (i < 0 || isIn(PHASES[i]!)) return undefined;
  for (let k = 1; k < 4; k++) { const p = PHASES[(i + k) % 4]!; if (isIn(p)) return p; }
  return undefined;
}
/** At the door of someone out with a job ready for them: when they will be back, once a visit. */
function outLine(c: GameContext): Line | null {
  if (c.version < DUE_V) return null;
  for (const q of mine(c)) {
    if (q.state !== 'open' || q.home !== c.key() || !backHome(c, q)) continue;
    const when = backAt(c, q), r = q as QuestRecord & { outSaid?: number };
    if (!when) continue;
    const fresh = r.outSaid !== c.player.turn - 1;
    r.outSaid = c.player.turn;
    if (!fresh) return null;
    return { t: 'dim', s: phraseOf(c, 'job.out', { who: first(q), when: when === 'day' ? 'morning' : when === 'night' ? 'dark' : when }) };
  }
  return null;
}

// version 33: at the lair a trouble is about, with nothing there now, waiting for it to come back is the next move
/** Version 48 (#252): the thing a job needs (a recover or retrieve job's stolen or lost thing) lying in this room is
 * offered to take, before anything that isn't a danger. */
export const TAKE_V = 48;
function takeHere(c: GameContext): Line | null {
  if (c.version < TAKE_V) return null;
  for (const q of mine(c)) {
    if (q.state !== 'open' || (q.type !== 'recover' && q.type !== 'retrieve') || !q.item || !c.store.spawn(q.item)) continue;
    if ((c.store.locationOf(q.item) ?? c.store.spawn(q.item)!.at) !== c.key()) continue;
    const o = c.world.object(q.item);
    if (!o) continue;
    const cmd = 'take ' + call(c, o);
    return { t: 'suggest', s: phraseOf(c, 'job.take', { thing: cap('the ' + o.name), for: q.actorName.split(/[ ,]/)[0]!, cmd }), opts: [cmd] };
  }
  return null;
}
/** A need whose work is done where it was, and now only to be told back at home. */
const told = (q: QuestRecord) => (q.type === 'investigate' || q.type === 'negotiate') && (q.progress ?? 0) >= 1;

/** Version 43 (round 17): a job's work done leads back to the one who asked. A lair cleared, or the thing asked for (a
 * stolen heirloom, a relic from below, the meat for the pot) carried, points the way home and offers the hand-over
 * there; what a job waits for is never offered to eat; a thing to carry that was dropped (where the player fell) is gone
 * back for, and one that is gone for good ends the job, saying so. Round 17: a chip in the pack was pointed back at its
 * dungeon 101 times, meat was offered to eat beside the one who asked for it, a cleared lair was walked to twelve times. */
export const RETURN_V = 43;
/** Version 44 (round 17, issues 91 and 120): a watch is kept in one wait at the house, what it is about comes close and
 * goes, it ends when its count does whether or not the one who asked is in, and a house that is a lair has no watch. */
export const WATCH_V = 44;
/** Version 44 (round 17, issue 90): a captive is held only while a guard is in the room; with the guards out, the
 * captive comes away at once. */
export const CAPTIVE_V = 44;
/** Version 44 (round 17, issue 92): neighbours who want the same thing done (the same need at the same place) share one
 * job: once it is taken on, or done this week, for one of them, the others' is not taken on again. */
export const SAME_JOB_V = 44;
function sameJob(c: GameContext, a: Actor, n: Need): QuestRecord | undefined {
  if (c.version < SAME_JOB_V || !n.target) return undefined;
  const now = c.clock.now();
  return mine(c).find((q) => q.actor !== a.id && q.need === n.N.id && q.target === n.target && (q.state === 'open' || q.state === 'done' && now < q.until));
}
/** Version 44: words with whoever is here. Someone just spoken with who goes out as the hour turns still hears your
 * answer; thanks from someone who isn't here come as word sent; someone you work for greets you as a returning hand. */
export const HERE_V = 44;
/** Version 44: the person whose room this is, when the last thing done was talking with them, though they are leaving. */
function justSpoken(c: GameContext): Actor | null {
  const last = (c.player.recent ?? []).slice(-1)[0] ?? '';
  if (c.version < HERE_V || !/^(talk|ask|greet|hello)\b/.test(last)) return null;
  const a = c.world.room(...c.pos()).actor;
  if (!a?.person || c.store.prop(a.id, 'hiredBy')) return null;
  return c.version >= 6 ? personNow(c, a) : a;
}
/** Version 44: has the player taken on a job for this person (open, or done)? */
export function workedFor(c: GameContext, id: string): boolean {
  return c.version >= HERE_V && mine(c).some((q) => q.actor === id);
}
function phraseOf(c: GameContext, id: string, vars: Record<string, string>): string {
  return (c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '').replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}
/** Jobs done by giving something with these tags (the need's `wants`). */
const WANTS = new Set(['fetch', 'repair']);
// version 51 (#413): a ware that would meet an open fetch or repair still to be found is named in the keeper's list
neededHooks.push((c, o) => {
  if (c.version < NEEDED_V) return null;
  for (const q of mine(c)) {
    if (q.state !== 'open' || !WANTS.has(q.type) || inHand(c, q)) continue;
    const N = c.registry.get<NeedDef>('needs', q.need);
    if (N && meets(c, { id: 'ware', ...o } as unknown as Thing, N)) return q.actorName.split(/[ ,]/)[0]! + '\'s ' + ownWord(c, q);
  }
  return null;
});
/** Version 43: what the player carries that would finish this job, given to the one who asked. Reads only. */
function inHand(c: GameContext, q: QuestRecord): Thing | undefined {
  if (c.version < RETURN_V || q.state !== 'open') return undefined;
  if (q.type === 'recover' || q.type === 'retrieve') return q.item ? c.inventory().find((o) => o.id === q.item) : undefined;
  // version 48 (#259): a cure for the one who asked, carried, is in hand too
  if (q.type === 'cure') return c.version >= GIVE_V ? cureCarried(c, c.world.room(...xyz(q.home)).actor) : undefined;
  if (!WANTS.has(q.type)) return undefined;
  const N = c.registry.get<NeedDef>('needs', q.need), w = N?.wants ?? [];
  // version 49 (#296): never another job's own thing (a smuggled parcel offered to a stranger for a repair)
  return w.length ? keptLast(c, c.inventory().filter((o) => meets(c, o, N!) && !(c.version >= KEPT_V && promisedElse(c, o.id))))[0] : undefined;
}
/** The job is done where it was, and now only to be told back or handed over at home. Reads only. */
/** Version 50 (#349): a job of the player's only left to be handed in or told at home (reads only). */
export function handInDue(c: GameContext): boolean {
  return mine(c).some((q) => q.state === 'open' && backHome(c, q));
}
export function backHome(c: GameContext, q: QuestRecord): boolean {
  if (c.version >= NEXT_V && told(q)) return true;
  return c.version >= RETURN_V && ((q.type === 'cull' && (q.progress ?? 0) >= 1) || !!inHand(c, q));
}
const ROOM = /^-?\d+,-?\d+,-?\d+$/;
/** Version 43: a thing to carry for this job (a letter, a parcel, what was brought back) that lies dropped in a room
 * (not where it was first lost), or undefined. Reads only. */
function dropped(c: GameContext, q: QuestRecord): { o: Thing; at: string } | undefined {
  if (c.version < RETURN_V || q.state !== 'open' || !q.item || !c.store.spawn(q.item)) return undefined;
  const at = c.store.locationOf(q.item) ?? c.store.spawn(q.item)!.at;
  if (at === c.invKey || !ROOM.test(at) || ((q.type === 'recover' || q.type === 'retrieve') && at === q.target)) return undefined;
  const o = c.world.object(q.item);
  return o ? { o, at } : undefined;
}
/** Version 43: the thing to carry for this job has gone for good (given to someone else, taken, left to rot). Reads only. */
function gone(c: GameContext, q: QuestRecord): boolean {
  if (c.version < RETURN_V || q.state !== 'open' || !q.item || !c.store.spawn(q.item)) return false;
  const at = c.store.locationOf(q.item) ?? c.store.spawn(q.item)!.at;
  return at !== c.invKey && !ROOM.test(at);
}
// version 43: what a job waits for is not to be eaten or sold (engine/next.ts `spare`)
promisedHooks.push((c, o) => c.version >= RETURN_V && mine(c).some((q) => q.state === 'open' && (q.item === o.id || inHand(c, q)?.id === o.id)));
/** Version 43: at home with the one who asked, and the thing they want in the pack: hand it over. */
function handOver(c: GameContext): { cmd: string; say: string } | null {
  if (c.version < RETURN_V) return null;
  const a = c.actorHere();
  if (!a) return null;
  for (const q of openWith(c, a.id)) {
    const it = inHand(c, q);
    if (!it) continue;
    const who = a.name.split(/[ ,]/)[0]!, cmd = 'give ' + call(c, it) + ' to ' + who.toLowerCase();
    return { cmd, say: (c.world.phrases('back.give')[0] ?? '{who} is here. You could try: {cmd}.').replace('{who}', who).replace('{cmd}', cmd) };
  }
  return null;
}
/** Version 43: at home with the one who asked, with news for them (a lair cleared, a place seen, terms agreed): tell them. */
function tellBack(c: GameContext): { cmd: string; say: string } | null {
  if (c.version < RETURN_V) return null;
  const a = c.actorHere();
  if (!a || !openWith(c, a.id).some((q) => backHome(c, q) && !inHand(c, q))) return null;
  const who = a.name.split(/[ ,]/)[0]!, cmd = 'talk to ' + who.toLowerCase();
  return { cmd, say: who + ' is waiting to hear how it went. You could try: ' + cmd + '.' };
}

/** Version 33: the player carries a light they can use below ground (a lamp, something lit, or a torch and a way to light it). */
function lampIn(c: GameContext): boolean {
  const inv = c.inventory(), fire = inv.some((o) => o.tags.includes('fire-starter') || o.tags.includes('fire'));
  return inv.some((o) => o.tags.includes('light-source') || o.tags.includes('lit') || o.tags.includes('fire') || (o.tags.includes('torch') && fire));
}

/** Version 33: a trouble's place the player found too hard to face for now (set by combat's offer), for PARK_TURNS turns. */
export const PARK_TURNS = 40;
/** Version 44 (round 17, issues 70 and 89): jobs are warned a day before they run out, in plain words that say where
 * the nearest lies, and its way is shown however far it is; the way shown is to the job that runs out soonest, and the
 * job list says how long each has left. Round 17: about half of all jobs taken ran out, most warned too late to reach. */
export const DEADLINE_V = 44;
/** Version 44: world minutes before a job runs out that the player is warned (once). */
export const WARN_DAY = 1440;
/** How long is left, in plain words: "about 3 days", "about 5 hours", "less than an hour". */
export function timeLeft(c: GameContext, until: number): string {
  const min = Math.max(0, (until - c.clock.now()) / realMsFor(1));
  if (min >= 1440 * 1.5) return 'about ' + Math.round(min / 1440) + ' days';
  if (min >= 1440 * 0.75) return 'about a day';
  if (min >= 90) return 'about ' + Math.round(min / 60) + ' hours';
  return min >= 45 ? 'about an hour' : 'less than an hour';
}
/** Version 44: one line for the jobs that are about to run out, naming each asker and where the nearest one lies. */
function warning(c: GameContext, qs: QuestRecord[]): Line {
  // (version 50, #355: a watch is kept at the house, so its warning names the house, not the lair's way)
  const at = (q: QuestRecord) => aimFor(c, q)?.at ?? (c.version >= SLIPS50_V && q.type === 'guard' ? q.home : q.target ?? q.home);
  const d = (q: QuestRecord) => { const [x, y] = xyz(c.key()), [tx, ty] = xyz(at(q)); return Math.max(Math.abs(tx - x), Math.abs(ty - y)); };
  const near = [...qs].sort((a, b) => d(a) - d(b) || (c.version >= NEAREST_V ? a.until - b.until : 0))[0]!, who = (q: QuestRecord) => q.actorName.split(/[ ,]/)[0]!;
  const N = c.registry.require<NeedDef>('needs', near.need);
  const ph = c.world.phrases(qs.length > 1 ? 'quest.warns' : 'quest.warn')[0] ?? '{who} needs your help with {job} within {left}. It is {where}.';
  return { t: 'dim', s: fill(ph, { who: list(qs.map(who)), first: who(near), job: jobWord(c, near, N), left: timeLeft(c, near.until), where: where(c, c.key(), at(near)) }) };
}
/** Version 41: world minutes before a trouble runs out that the player is warned (once). */
export const WARN_MIN = 360;
const parked = (c: GameContext, at?: string) => isParked(c, at, PARK_TURNS) || parkedBefore(c, at);
/** Whether a job's place is parked (set aside a while) now. Reads only. */
export const jobParked = parked;
/** Version 47 (#210): what was parked is kept a while on its own, so a later park (a creature left be, another job)
 * doesn't bring back at once a trouble below given up for going round. */
export const PARKS_V = 47;
function keepParks(c: GameContext): void {
  if (c.version < PARKS_V || !c.player.parked) return;
  const ps = (c.player.parks ??= {}), [k, t] = c.player.parked, now = c.player.turn;
  // (only the depths of a region given up for going round: other parks keep their own shorter ways)
  if (k.startsWith('below:') && (ps[k] ?? -1) < t) ps[k] = t;
  // (version 51, phase 3: the depths of a region that turned the player back are left for good: its jobs below are no
  // longer led to, and run out where they are)
  for (const [x, u] of Object.entries(ps)) if (now - u >= PARK_TURNS && !(c.version >= DROP_V && x.startsWith('below:'))) delete ps[x];
}
/** Version 51, phase 3: a job below ground that has turned the player back once is dropped from the ways offered. */
export const DROP_V = 51;
function parkedBefore(c: GameContext, at?: string): boolean {
  const ps = c.player.parks;
  if (c.version < PARKS_V || !at || !ps) return false;
  const live = (k: string) => ps[k] !== undefined && (c.version >= DROP_V && k.startsWith('below:') || c.player.turn - ps[k]! < PARK_TURNS);
  const [x, y, z] = xyz(at);
  return z < 0 && live('below:' + c.world.regionCoords(x, y).join(','));
}

// version 41: standing watch at the house: wait there until the watch is done (it counts turns spent here)
nextHooks.push((c) => {
  if (c.version < TIDY_V) return null;
  const q = mine(c).find((r) => r.state === 'open' && r.type === 'guard' && r.home === c.key());
  if (!q) return null;
  const left = Math.max(0, (q.turns ?? 30) - (q.progress ?? 0));
  if (!left) return null;
  if (c.version >= WATCH_V) return { cmd: 'wait', keep: true, say: phraseOf(c, 'watch.keep', { who: q.actorName.split(/[ ,]/)[0]!, cmd: 'wait' }) };
  return { cmd: 'wait', keep: true, say: 'You are standing watch over ' + q.actorName.split(/[ ,]/)[0] + '\'s house: ' + left + ' turn' + (left === 1 ? '' : 's') + ' more. You could try: wait.' };
});

// version 33: back with news for the one who asked: tell them
nextHooks.push((c) => {
  if (c.version < NEXT_V) return null;
  const a = c.actorHere();
  const h = handOver(c);
  if (h) return { cmd: h.cmd, keep: true, say: h.say };
  const q = a && (c.player.quests ?? []).find((r) => r.state === 'open' && r.actor === a.id && told(r));
  if (!a || !q) return null;
  const name = a.name.split(/[ ,]/)[0]!;
  return { cmd: 'talk to ' + name.toLowerCase(), keep: true, say: name + ' is waiting to hear what you found. You could try: talk to ' + name.toLowerCase() + '.' };
});

/** Version 49 (#300): below ground with a job only left to be handed over or told at home, the way up is the offer, before
 * any stroll (round 28 went deeper with a pre-war chip in hand, and its hints swung between down and up). */
export const UP_HOME_V = 49;
/** The content round (generator v51): a job once found out of reach counts as a reason to stay below once it is no longer set aside. */
export const DUE_HOME_V = 51;
/** Check 51f: the way up and home waits while another job below in this region is gone down for. */
export const BOTH_BELOW_V = 51;
/** Version 50 (#354): a step along the level toward the way up says so. */
export const UP_WAY_V = 50;
nextHooks.unshift((c) => {
  if (c.version < UP_HOME_V || c.pos()[2] >= 0) return null;
  const q = mine(c).find((r) => r.state === 'open' && backHome(c, r));
  const up = q && backWay(c);
  if (!q || !up) return null;
  // (check 51f: not while another job lies below in this region, gone down for, with a day or more left on this one:
  // round check-story-ab went down and up the same stair four times, the surface leading down to Sifin's trouble and the
  // level leading up and home with Sawfa's thing)
  if (c.version >= BOTH_BELOW_V && (q.until === undefined || q.until - c.clock.now() > realMsFor(1440))) {
    const [x, y] = c.pos(), reg = c.world.regionCoords(x, y).join(',');
    // (the content round: a job once found out of reach, no longer set aside, is gone down for again, so it counts: the stair
    // was gone down and up six times running, the surface leading down to it and the level leading up past it)
    if (mine(c).some((r) => r !== q && r.state === 'open' && !backHome(c, r) && !(r.stuck && c.version < DUE_HOME_V) && r.target && xyz(r.target)[2] < 0
      && c.world.regionCoords(xyz(r.target)[0], xyz(r.target)[1]).join(',') === reg && !parked(c, r.target))) return null;
  }
  // version 50 (#354): a step along the level says it is the way to the way up, not just "up"
  const along = c.version >= UP_WAY_V ? /^go (north|south|east|west)$/.exec(up.cmd)?.[1] : undefined;
  if (along) return { cmd: up.cmd, keep: true, say: phraseOf(c, 'job.up.way', { who: first(q), dir: along, cmd: up.cmd }) };
  return { cmd: up.cmd, keep: true, say: phraseOf(c, 'job.up', { who: first(q), cmd: up.cmd }) };
});

// version 34: down below, on the level where a trouble lies (in this region), the way along the level to it, keeping out of
// rooms where something would fight; with no such way, it is left for a while (and the player is led back out)
nextHooks.push((c) => {
  if (c.version < TRAVEL_V) return null;
  const [x, y, z] = c.pos();
  if (z >= 0) return null;
  const here = c.world.regionCoords(x, y).join(',');
  // (version 48, #188: not a job whose thing is already in hand: that one leads up and home)
  const q = mine(c).find((r) => r.state === 'open' && !!r.target && xyz(r.target)[2] === z && !parked(c, r.target) && c.world.regionCoords(...(xyz(r.target).slice(0, 2) as [number, number])).join(',') === here && !(c.version >= HELD_V && backHome(c, r)));
  if (!q || q.target === c.key()) return null;
  // (version 50, #256: past a locked door with no key, the door's own offer leads to the key)
  if (c.version >= DOOR_WAY_V && lockedAway(c, q.target!)) return null;
  const [tx, ty] = xyz(q.target!), now = c.clock.now();
  const foe = (to: [number, number, number]) => c.creatures.creaturesAt(...to, now).some((k) => !['wary', 'curious', 'tame'].includes(k.def.behaviour));
  const d = wayFor(c.version, c.world, x, y, z, tx, ty, () => false, foe);
  if (!d) {
    // version 48 (#158): the only way along the level goes past something that would fight: the step on, saying so,
    // while the room it leads into isn't one you would likely lose in (round 18 dropped every job past a bat swarm)
    const on = c.version >= PAST_V ? wayFor(c.version, c.world, x, y, z, tx, ty) : undefined;
    const [dx, dy] = on ? ({ n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] } as Record<string, [number, number]>)[on]! : [0, 0];
    if (on && !unsafe(c, [x + dx, y + dy, z])) {
      const go = 'go ' + ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[on]!;
      return { cmd: go, keep: true, say: phraseOf(c, 'job.past', { trouble: cap(q.actorName.split(' ')[0]! + '\'s trouble'), where: where(c, c.key(), q.target!), cmd: go }) };
    }
    c.player.parked = [q.target!, c.player.turn]; return null;
  }
  const dir = ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d]!;
  return { cmd: 'go ' + dir, keep: true, say: cap(q.actorName.split(' ')[0]! + '\'s trouble') + ' lies ' + where(c, c.key(), q.target!) + '. You could try: go ' + dir + '.' };
});

/** A realm by its id ("bx,by"). */
function realmOfId(c: GameContext, id: string): Realm {
  const [bx, by] = id.split(',').map(Number) as [number, number];
  return c.world.society.realmAt(bx, by);
}
/** Version 47: the nearest known town of a realm, and the way there, saying that service counts only there. */
export function backToRealm(c: GameContext, id: string): ReturnType<typeof offerToward> {
  const [x, y] = c.pos();
  const R = realmOfId(c, id);
  const t = c.world.places.near(x, y, 1).filter((p) => p.type === 'settlement' && p.d > 0 && (c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0']) && realmAt(c, p.x + ',' + p.y + ',0').id === id).sort((a, b) => a.d - b.d)[0];
  if (!t) return null;
  const why = phraseOf(c, 'court.back', { realm: R.name, town: t.name });
  const cmd = 'travel to ' + t.name.toLowerCase();
  if (Math.abs(t.x - x) + Math.abs(t.y - y) >= 3 && (c.player.recent ?? []).slice(-1)[0] !== cmd) return { cmd, about: t.id, to: t.name, say: why + ' You could try: ' + cmd + '.' };
  return offerToward(c, t, why);
}
// version 46 (issue 182): seeking power with nothing taken on, the way to someone in the realm served who has work
nextHooks.push((c) => {
  if (!seeksPower(c) || c.pos()[2] !== 0 || mine(c).some((q) => q.state === 'open')) return null;
  const keep = c.version >= CLIMB_V ? climbed(c) : servedRealm(c);
  if (!keep) return null;
  // version 47: out of the realm climbed, the way back to a town of it the player knows
  if (realmAt(c, c.key()).id !== keep) return c.version >= CLIMB_V ? backToRealm(c, keep) : null;
  const o = needNear(c, c.key());
  if (!o || realmAt(c, keyOf(o.a)).id !== keep) return null;
  const [x, y] = xyz(keyOf(o.a));
  return offerToward(c, { id: 'person:' + o.a.id, name: o.name, x, y, type: 'person' }, phraseOf(c, 'court.work', { who: o.name.split(/[ ,]/)[0]!, realm: realmAt(c, c.key()).name }));
});

// version 33: a trouble taken on comes before landmarks and wandering: the way to it, in one go
nextHooks.push((c) => questGo(c));
/** Check 51d: someone found who walks with you home (a lost child, a captive, a stray) is taken home first: their way
 * comes before any want, scene or sight (a found child walked round wells and doors for 32 turns). */
export const FOUND_HOME_V = 51;
readyHooks.unshift((c) => {
  if (c.version < FOUND_HOME_V) return null;
  const w = questAim(c);
  if (!w || !w.q.following || !(w.q.type === 'lost-person' || w.q.type === 'rescue' || w.q.type === 'lost-animal') || w.at === c.key()) return null;
  const o = questGo(c, w);
  return o ? { ...o, keep: true } : null;
});
/** Version 50 (#301): someone walking with you to where they are going leads: their way comes before courting, a day's
 * work, another job or a sight (round 29 took on two more jobs and strolled west with an escort to Vehase waiting). */
export const LEAD_V = 50;
const leading = (c: GameContext) => (c.player.quests ?? []).find((q) => q.state === 'open' && q.type === 'escort' && !!q.following && !!q.target);
readyHooks.push((c) => {
  // (straight after a journey, its own stop or the way on is the offer: a kept travel there was offered again as done)
  if (c.version < LEAD_V || !leading(c) || /^travel /.test((c.player.recent ?? []).slice(-1)[0] ?? '')) return null;
  // (a hand-in here comes first, as it does for every job's way)
  if (mine(c).some((r) => r.state === 'open' && backHome(c, r) && r.home === c.key() && c.actorHere()?.id === r.actor)) return null;
  const q = leading(c)!, w = aimFor(c, q);
  if (!w || lostWay(c, w.at)) return null;
  const o = questGo(c, w);
  return o ? { ...o, keep: true } : null;
});
function questGo(c: GameContext, aim?: ReturnType<typeof questAim>): Offer | null {
  if (c.version < NEXT_V) return null;
  const w = aim ?? questAim(c);
  if (!w || parked(c, w.q.target)) return null;
  // version 51 (#299): on a cull's tracks, the tracks are followed, not a walk back to its empty lair
  if (onTracks(c, w.q)) return null;
  // version 47 (#215): money owed (a bounty earned and not yet collected) is gone for first, unless this job is about to
  // run out or is done and only to be told
  if (owedFirst(c) && !w.q.warned && !backHome(c, w.q)) return null;
  const cmd = 'travel to ' + w.label.toLowerCase();
  // the walk just stopped short (something in the way): one step on toward it, so the player meets what stopped them
  if ((c.player.recent ?? []).slice(-1)[0] === cmd && w.at !== c.key()) {
    const [tx, ty] = xyz(w.at), d = wayFor(c.version, c.world, ...c.pos(), tx, ty);
    const dir = d && ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d];
    if (dir) return { cmd: 'go ' + dir, keep: true, say: 'The way to ' + w.label + ' goes on to the ' + dir + '. You could try: go ' + dir + '.' };
    // no way on from here (water, a cliff): leave it a while rather than walk back and try again
    c.player.parked = [w.q.target ?? w.at, c.player.turn];
    return null;
  }
  // down in the dark with no light: the way is said (with where to get one), not offered as a walk
  if (Number(w.at.split(',')[2]) < 0 && !lampIn(c)) return null;
  // version 34: and out in the dark of night too (a walk there stops at once); a lit town's own streets are fine
  if (c.version >= TRAVEL_V && nightOut(c, w.at)) return null;
  // version 47: a trouble below whose way in is here is gone down to, not walked to (a walk here goes nowhere)
  if (c.version >= EARN_V && Number(w.at.split(',')[2]) < 0 && c.pos()[2] === 0) {
    const [tx, ty] = xyz(w.at), D = c.world.dungeons.inRegion(...c.world.regionCoords(tx, ty));
    if (D && D.x + ',' + D.y + ',0' === c.key() && c.world.exits(...c.pos()).d?.to) return { cmd: 'go down', keep: true, say: cap(w.label) + ' lies ' + aimWhere(c, w.at) + '. You could try: go down.' };
  }
  // version 46: in the dark, the one walking with you lights the way, and the offer says so
  const lit = c.version >= LED_V && followers(c) && c.pos()[2] === 0 && !lampIn(c) && ['dusk', 'night'].includes(c.phase())
    ? phraseOf(c, 'follow.night', { who: (c.player.quests ?? []).find((q) => q.state === 'open' && q.following && q.who)!.who! }) + ' ' : '';
  return { cmd, about: 'quest:' + w.at, say: lit + cap(w.label) + ' lies ' + aimWhere(c, w.at) + '. You could try: ' + cmd + '.' };
}

nextHooks.push((c) => {
  if (c.version < NEXT_V) return null;
  // (check 51f: or near a cull's lair, on the tracks of its kind: the trail is followed on while one stays near enough)
  const near51 = (r: QuestRecord) => c.version >= TRACK_V && r.type === 'cull' && c.pos()[2] === Number(r.target!.split(',')[2]) && Math.max(Math.abs(c.pos()[0] - xyz(r.target!)[0]), Math.abs(c.pos()[1] - xyz(r.target!)[1])) <= CULL_NEAR;
  const q = (c.player.quests ?? []).find((r) => r.state === 'open' && !r.following && r.creature && r.target && (r.target === c.key() || near51(r)) && !(r.type === 'cull' && (r.progress ?? 0) >= 1));
  if (!q || parked(c, q.target) || c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => k.def.id === q.creature)) return null;
  const atLair = q.target === c.key();
  // waited a while and nothing came: go about other things and come back later
  // (version 34: one wait, then on to other things, so the same wait isn't offered over and over)
  const C = c.registry.get<CreatureDef>('creatures', q.creature!);
  // (check 51f: a cull's quarry not at its lair leaves tracks: one of the kind near enough to count is followed, a step at
  // a time, before the lair is waited at and then left; round check-story-ab waited at an empty lair three times, walking
  // back to it each time)
  if (c.version >= TRACK_V && q.type === 'cull') {
    const near = trackOf(c, q);
    const dir = near?.dir;
    if (near && dir) {
      const name = ({ n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' } as Record<string, string>)[dir] ?? dir, cmd = 'go ' + name;
      return { cmd, keep: true, about: 'quest:' + q.target, to: C?.word ?? 'tracks', say: phraseOf(c, atLair ? 'cull.tracks' : 'cull.tracks.on', { it: (/^[aeiou]/.test(C?.word ?? '') ? 'an ' : 'a ') + (C?.word ?? 'beast'), dir: name, cmd }) };
    }
  }
  if (!atLair) return null;
  if ((c.player.recent ?? []).filter((x) => x === 'wait' || x === 'z').length >= (c.version >= TRAVEL_V ? 1 : 4)) { c.player.parked = [c.key(), c.player.turn]; return null; }
  return { cmd: 'wait', keep: true, say: 'Nothing is at the lair just now; ' + (C ? (C.plural ?? C.word + 's') : 'whatever lives here') + ' will be back. You could try: wait.' };
});

// version 51 (#299): someone here with a need you haven't heard yet, and could take on, is talked to before other things
// (round bugs-1229 looked at Gukagach's wares, the talk was never offered again, and the one who sent them there sent them
// back three times)
nextHooks.push((c) => {
  if (c.version < NEED_TALK_V || c.pos()[2] !== 0) return null;
  const a = c.actorHere();
  if (!a?.person || !isIn(c.registry, a, c.phase(), c.world.room(...c.pos()).v, c.version)) return null;
  const n = takeableNeed(c, a), st = c.player.stated;
  if (!n || st && st[0] === a.id && st[1] === n.N.id && st[2] === n.epoch) return null;
  const who = (c.version >= 6 ? personNow(c, a).name : a.name).split(' ')[0]!, cmd = 'talk to ' + who.toLowerCase();
  if (!c.parser.parse(cmd).some((p) => !('error' in p))) return null;
  return { cmd, about: 'person:' + a.id, say: phraseOf(c, 'need.talk', { who, cmd }) ?? who + ' has something on their mind. You could try: ' + cmd + '.' };
});

/** Check 51f: the nearest of a cull's kind, near enough its lair to count, within CULL_NEAR rooms of here (on its tracks),
 * nearest first (version 51, #299: one a route reaches; the nearest was across a wall, and the lair's way pulled back). */
function tracksOf(c: GameContext, q: QuestRecord): { x: number; y: number; d: number }[] {
  const [x, y, z] = c.pos(), now = c.clock.now(), [lx, ly, lz] = xyz(q.target!);
  if (z !== lz) return [];
  const out: { x: number; y: number; d: number }[] = [];
  for (let dx = -CULL_NEAR; dx <= CULL_NEAR; dx++) for (let dy = -CULL_NEAR; dy <= CULL_NEAR; dy++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    // (only one near enough the lair to count for the job)
    if (!d || Math.max(Math.abs(x + dx - lx), Math.abs(y + dy - ly)) > CULL_NEAR) continue;
    if (c.creatures.creaturesAt(x + dx, y + dy, z, now).some((k) => k.def.id === q.creature && !c.store.prop(k.id, 'dead'))) out.push({ x: x + dx, y: y + dy, d });
  }
  // (the same order the first search found them in: nearest, then first found)
  return out.map((t, i) => [t, i] as const).sort((a, b) => a[0].d - b[0].d || a[1] - b[1]).map(([t]) => t);
}
/** The tracks followed from here, and the way toward them. */
function trackOf(c: GameContext, q: QuestRecord): { x: number; y: number; d: number; dir?: string } | null {
  const all = tracksOf(c, q);
  // (before version 51: only the very nearest, the first found when two tied)
  if (c.version < ON_TRACK_V) { const t = all[0]; return t ? { ...t, dir: routeStep(c, t.x, t.y) } : null; }
  for (const t of all) { const dir = routeStep(c, t.x, t.y); if (dir) return { ...t, dir }; }
  return null;
}
/** Version 51 (#299): standing near a cull's lair, off it, with tracks of its kind a step can follow. */
function onTracks(c: GameContext, q: QuestRecord): boolean {
  return c.version >= ON_TRACK_V && q.type === 'cull' && !!q.target && q.target !== c.key() && !!q.creature && (q.progress ?? 0) < 1
    && Math.max(Math.abs(c.pos()[0] - xyz(q.target)[0]), Math.abs(c.pos()[1] - xyz(q.target)[1])) <= CULL_NEAR && !!trackOf(c, q);
}

/** Version 47 (#221): a captive held at a lair is a situation, not a walk there and back. What it looks like, how likely
 * a quiet try is to be seen, and what the captors would take for them are drawn on the job's own stream (`situation`),
 * so everyone who comes to the same job finds the same scene. There is more than one way in: cut them loose quietly
 * (`free`, and you may be seen), fight, or (with captors who can bargain) buy them back. Each is told differently in
 * the news (its own deed form), and the one who asked feels it differently. A fight here changes only the creatures
 * fought (Nemesis rules hold); being seen only angers the captors in this room. */
export const SITUATION_V = 47;
/** How each way of freeing a captive is told and felt: the deed form, extra liking, and a deed of its own. */
const HOWS: Record<string, { form: string; like?: number; also?: string; pay?: number }> = {
  quiet: { form: 'rescue-quiet', like: 5 },
  fought: { form: 'rescue' },
  ransom: { form: 'rescue-ransom', like: -5, also: 'pay-ransom' },
};
/** The drawn scene of one captive's job (pure: the job's id and the captors' kind). */
export function situationOf(c: GameContext, q: QuestRecord, C: CreatureDef): { scene: number; seen: number; price: number; talks: boolean; lead: string } {
  const r = stream(c.world.S, 'situation', q.id, 'draw');
  const scenes = c.registry.get<{ id: string; options: string[] }>('phrases', 'situation.rescue')?.options ?? [''];
  const scene = int(r, 0, scenes.length - 1), seen = 0.25 + 0.35 * r();
  const talks = (C.tags ?? []).includes('humanoid');
  const price = 6 + 4 * (C.danger ?? 1) + int(r, 0, 6);
  const leads = talks ? ['quiet', 'fight', 'ransom'] : ['quiet', 'fight'];
  return { scene, seen, price, talks, lead: leads[int(r, 0, leads.length - 1)]! };
}
const orList = (w: string[]) => w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' or ' + w[w.length - 1];
const them = (C: CreatureDef) => C.plural ?? (/[^aeiou]y$/.test(C.word) ? C.word.slice(0, -1) + 'ies' : plural(C.word));
/** The captive's job here: open, at this lair, not yet following. */
const heldHere = (c: GameContext) => mine(c).find((q) => q.state === 'open' && q.type === 'rescue' && !q.following && q.target === c.key());
const captorsAt = (c: GameContext, C: CreatureDef) => c.creatures.creaturesAt(...c.pos(), c.clock.now()).filter((k) => k.def.id === C.id && !c.store.prop(k.id, 'dead'));
function situationLines(c: GameContext, q: QuestRecord, C: CreatureDef): Line[] {
  const S = situationOf(c, q, C), who = q.who ?? 'them';
  // captors already at you leave no quiet way in: the scene is the fight
  if (captorsAt(c, C).some((k) => c.store.prop(k.id, 'angry') === c.player.id)) return [{ t: 'text', s: phraseOf(c, 'situation.fighting', { who, them: them(C) }) }];
  const scenes = c.registry.get<{ id: string; options: string[] }>('phrases', 'situation.rescue')?.options ?? [];
  const out: Line[] = [{ t: 'text', s: (scenes[S.scene] ?? '{who} is here, held by the {them}.').replaceAll('{who}', who).replaceAll('{them}', them(C)) }];
  const name = who.split(' ')[0]!.toLowerCase();
  const ways: Record<string, { say: string; cmd: string }> = {
    quiet: { say: phraseOf(c, 'situation.way.quiet', { who }), cmd: 'free ' + name },
    fight: { say: phraseOf(c, 'situation.way.fight', { them: them(C) }), cmd: 'attack ' + C.word },
  };
  const [hx, hy] = xyz(q.home), cur = localCurrency(c, c.world.room(hx, hy, 0).actor?.genre, hx, hy);
  // version 47 (#221): captors who keep records have something to take on the side, first (they may see you)
  if (S.talks && c.version >= SIDE_V && !c.store.spawn(ledgerId(q))) ways.side = { say: phraseOf(c, 'situation.way.side', { them: them(C) }), cmd: 'rifle camp' };
  if (S.talks && worthIn(c, playerAccount(c.player.id), cur) >= S.price) ways.ransom = { say: phraseOf(c, 'situation.way.ransom', { them: them(C), who, price: money(S.price, cur) }), cmd: 'ransom ' + name };
  const order = [S.lead, ...Object.keys(ways).filter((k) => k !== S.lead)].filter((k) => ways[k]);
  out.push({ t: 'suggest', s: phraseOf(c, 'situation.choose', { ways: orList(order.map((k) => ways[k]!.say)) }), opts: order.map((k) => ways[k]!.cmd) });
  return out;
}
/** `free <who>` (or `ransom <who>`): cut a captive loose quietly, or buy them back from captors who bargain. */
function free(c: GameContext, i: Intent): Line[] {
  if (c.version < SITUATION_V) return [{ t: 'text', s: 'There is nobody here to free.' }];
  const q = heldHere(c);
  if (!q) return [{ t: 'text', s: phraseOf(c, 'situation.nobody', {}) }];
  const C = c.registry.get<CreatureDef>('creatures', q.creature ?? '');
  const here = C ? captorsAt(c, C) : [];
  const who = q.who ?? 'them';
  const comes = (how: string, s: string): Line[] => {
    q.following = true; q.how = how;
    if (c.version >= JOINED_V) q.met = c.player.turn;
    return [{ t: 'text', s }];
  };
  if (!C || !here.length) return comes(q.how ?? 'quiet', phraseOf(c, 'situation.unguarded', { who }));
  if (here.some((k) => c.store.prop(k.id, 'angry') === c.player.id)) return [{ t: 'text', s: phraseOf(c, 'situation.busy', { them: them(C) }) }];
  const S = situationOf(c, q, C);
  const words = (i.raw + ' ' + i.text).toLowerCase();
  if (/ransom|buy|bargain|pay/.test(words)) {
    if (!S.talks) return [{ t: 'text', s: phraseOf(c, 'situation.nobargain', { them: them(C) }) }];
    const [hx, hy] = xyz(q.home), cur = localCurrency(c, c.world.room(hx, hy, 0).actor?.genre, hx, hy);
    if (!pay(c, playerAccount(c.player.id), 'sink:ransom', S.price, cur, 'ransom ' + q.id)) return [{ t: 'text', s: phraseOf(c, 'situation.short', { them: them(C), price: money(S.price, cur) }) }];
    return comes('ransom', phraseOf(c, 'situation.ransom', { who, them: them(C), price: money(S.price, cur) }));
  }
  // a quiet try: seen or not is drawn per turn on the job's stream (sneaking halves the chance of being seen)
  const seen = (c.player.sneaking ? S.seen / 2 : S.seen) > stream(c.world.S, 'situation', q.id, 'try:' + c.player.turn)();
  if (!seen) return comes('quiet', phraseOf(c, 'situation.quiet', { who, them: them(C) }));
  q.how = 'seen';
  for (const k of here) if (c.store.prop(k.id, 'angry') !== c.player.id) c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
  return [{ t: 'event', s: phraseOf(c, 'situation.seen', { who, them: them(C) }) }];
}

/** Version 48 (#221): something to look into is a situation too. Coming to the place shows a scene and the ways in:
 * keep watch from cover (`wait`: it shows itself, and the one who asked is glad of the whole story), go closer (`investigate`:
 * what is found close up is paid for, but you may be seen and learn less), or leave having glimpsed it (the old way). Each
 * is told by its own deed form and felt differently. Pure on the job's `situation` stream; nothing here changes a creature. */
export const INQUIRY_V = 48;
/** What a closer look turns up is paid for at home, besides the job's pay. */
export const INQUIRY_PAY = 4;
const LOOKS: Record<string, { form: string; like?: number; also?: string; pay?: number }> = {
  watched: { form: 'look-watched', like: 5 },
  closer: { form: 'look-closer', pay: INQUIRY_PAY },
  seen: { form: 'look-seen', like: -5 },
  glimpse: { form: 'look-glimpse' },
};
const optionsOf = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options ?? [];
/** The drawn scene of one job looked into (pure: the job's id): what is seen, what it is, what lies close up, the risk. */
export function inquiryOf(c: GameContext, q: QuestRecord): { scene: string; truth: string; clue: string; seen: number; lead: 'watch' | 'closer' } {
  const r = stream(c.world.S, 'situation', q.id, 'inquiry');
  const of = (id: string) => { const o = optionsOf(c, id + '.' + q.need).length ? optionsOf(c, id + '.' + q.need) : optionsOf(c, id); return o[int(r, 0, Math.max(0, o.length - 1))] ?? ''; };
  const scene = of('inquiry.scene'), truth = of('inquiry.truth'), clue = of('inquiry.clue'), seen = 0.25 + 0.3 * r();
  return { scene, truth, clue, seen, lead: r() < 0.5 ? 'watch' : 'closer' };
}
function inquiryLines(c: GameContext, q: QuestRecord): Line[] {
  const I = inquiryOf(c, q);
  const ways = { watch: { say: phraseOf(c, 'inquiry.way.watch', {}), cmd: 'wait' }, closer: { say: phraseOf(c, 'inquiry.way.closer', {}), cmd: 'investigate' } };
  const order = I.lead === 'watch' ? [ways.watch, ways.closer] : [ways.closer, ways.watch];
  return [{ t: 'text', s: fill(I.scene, { place: q.targetName ?? 'this place' }) }, { t: 'suggest', s: phraseOf(c, 'inquiry.choose', { ways: orList(order.map((w) => w.say)) }), opts: order.map((w) => w.cmd) }];
}
/** Each turn of a job to look into, not yet looked into: the scene on coming, a watch kept, or a glimpse on leaving. */
function inquiryTick(c: GameContext, q: QuestRecord): Line[] {
  if (q.target === c.key()) {
    const fresh = q.scene !== c.player.turn - 1, last = (c.player.recent ?? []).slice(-1)[0] ?? '';
    q.scene = c.player.turn;
    if (!fresh && /^(?:wait|z)$/.test(last)) {
      q.progress = 1; q.how = 'watched';
      return [{ t: 'event', s: phraseOf(c, 'inquiry.watched', { truth: inquiryOf(c, q).truth }) }, { t: 'hint', s: phraseOf(c, 'inquiry.back', { who: first(q) }) }];
    }
    return fresh ? inquiryLines(c, q) : [];
  }
  if (q.scene === undefined) return [];
  q.progress = 1; q.how = 'glimpse';
  return [{ t: 'dim', s: phraseOf(c, 'inquiry.glimpse', { place: q.targetName ?? 'the place', who: first(q) }) }];
}
/** `investigate`: go closer to what a job asked you to look into (you may be seen). */
function investigate(c: GameContext): Line[] {
  const q = mine(c).find((r) => r.state === 'open' && r.type === 'investigate' && !r.progress && r.target === c.key());
  if (c.version < INQUIRY_V || !q) return say(phraseOf(c, 'inquiry.nothing', {}));
  const I = inquiryOf(c, q);
  const seen = (c.player.sneaking ? I.seen / 2 : I.seen) > stream(c.world.S, 'situation', q.id, 'closer')();
  q.progress = 1; q.how = seen ? 'seen' : 'closer'; q.scene = c.player.turn;
  return [{ t: 'event', s: phraseOf(c, seen ? 'inquiry.seen' : 'inquiry.closer', { truth: I.truth, clue: I.clue }) }, { t: 'hint', s: phraseOf(c, 'inquiry.back', { who: first(q) }) }];
}

/** Version 48 (#221): terms carried to someone are a situation too. At their door the scene and the ways in: talk them
 * round (a test of presence and trade, said as a chance in words, tried once a day) or sweeten the deal (sure, but it
 * costs a price drawn on the job's `situation` stream, paid to `sink:sweetener`, and the one who asked likes it less).
 * Each is told by its own deed form. */
export const TERMS_V = 49;
const TERMS: Record<string, { form: string; like?: number; also?: string; pay?: number }> = {
  talked: { form: 'terms-talked', like: 5 },
  sweetened: { form: 'terms-bought', like: -5 },
};
/** The price of a sweetener for this job (pure: the job's id and the need's difficulty). */
export function sweetenerOf(c: GameContext, q: QuestRecord): number {
  const N = c.registry.require<NeedDef>('needs', q.need);
  return 4 + Math.ceil((N.difficulty ?? 7) / 2) + int(stream(c.world.S, 'situation', q.id, 'terms'), 0, 6);
}
const termsWho = (q: QuestRecord) => (q.targetName ?? '').split('|')[0]!.split(' ')[0]!;
function sweetenWay(c: GameContext, q: QuestRecord): Line | null {
  const a = c.actorHere();
  if (!a || a.id === q.actor) return null;
  const [x, y] = c.pos(), cur = localCurrency(c, a.genre, x, y), price = sweetenerOf(c, q);
  if (worthIn(c, playerAccount(c.player.id), cur) < price) return null;
  return { t: 'suggest', s: phraseOf(c, 'terms.sweeten', { who: termsWho(q), price: money(price, cur) }), opts: ['sweeten deal'] };
}
function termsLines(c: GameContext, q: QuestRecord): Line[] {
  const a = c.actorHere();
  if (!a || a.id === q.actor || turnedDown(c, q)) return [];
  const N = c.registry.require<NeedDef>('needs', q.need), st = stats(c);
  const p = Math.max(0, Math.min(1, (11 - ((N.difficulty ?? 7) - (st.presence ?? 2) - skillLevel(c.registry, c.player, 'trade'))) / 10));
  const chance = phraseOf(c, p >= 0.7 ? 'terms.chance.good' : p >= 0.4 ? 'terms.chance.fair' : 'terms.chance.long', {});
  const scenes = optionsOf(c, 'terms.scene'), scene = scenes[int(stream(c.world.S, 'situation', q.id, 'scene'), 0, Math.max(0, scenes.length - 1))] ?? '';
  const who = termsWho(q), sw = sweetenWay(c, q);
  const ways = [phraseOf(c, 'terms.way.talk', { chance })];
  const opts = ['talk to ' + who.toLowerCase()];
  if (sw) { ways.push(phraseOf(c, 'terms.way.sweeten', {})); opts.push('sweeten deal'); }
  return [{ t: 'text', s: fill(scene, { who }) }, { t: 'suggest', s: phraseOf(c, 'situation.choose', { ways: orList(ways) }), opts }];
}
/** `sweeten deal`: settle terms carried here by paying a sweetener. */
function sweeten(c: GameContext): Line[] {
  const q = mine(c).find((r) => r.state === 'open' && r.type === 'negotiate' && !r.progress && r.target === c.key());
  const a = c.actorHere();
  if (c.version < TERMS_V || !q || !a || a.id === q.actor) return say(phraseOf(c, 'terms.nothing', {}));
  const [x, y] = c.pos(), cur = localCurrency(c, a.genre, x, y), price = sweetenerOf(c, q);
  if (!pay(c, playerAccount(c.player.id), 'sink:sweetener', price, cur, 'sweetener ' + q.id)) return say(phraseOf(c, 'terms.short', { price: money(price, cur) }));
  q.progress = 1; q.how = 'sweetened';
  return [{ t: 'npc', s: phraseOf(c, 'terms.sweetened', { who: a.name.split(/[ ,]/)[0]!, asker: first(q), price: money(price, cur) }) }];
}

/** Version 47 (#223): a recurring cast. In each region a few people (`CAST`, drawn on the `cast` stream from the region's
 * own people) want things far more often than the rest, are pointed to first, and are tied to each other in pairs: one
 * owes another, two want the same post, one has what another wants. So the same few names come back, each time with
 * something new. Ties are words only: nobody rises or falls by them, and none is ever about a fight (Nemesis rules 3, 4). */
export const CAST_V = 47;
/** Version 47: a journey to someone that just stopped short isn't offered again at once; the step on is. */
export const STOPPED_V = 47;
/** Version 47 (#215): money owed to the player that a walk can collect (a bounty earned); systems say so here. Read only. */
export const owedHooks: ((c: GameContext) => boolean)[] = [];
export const OWED_V = 47;
/** Version 47 (#183): at a watch's house, the watch comes before any other job's way. */
export const WATCHED_V = 47;
const owedFirst = (c: GameContext) => c.version >= OWED_V && owedHooks.some((h) => h(c));
/** Version 47 (#214): the last walk to this place gave up (it got no nearer, `GIVE_UP` times running). */
function lostWay(c: GameContext, at: string): boolean {
  const g = c.player.goes;
  return c.version >= STOPPED_V && !!g && g[0] === at && g[2] >= GIVE_UP;
}
const CAST = 3, CAST_BOOST = 3, CAST_MAX = 0.6, CAST_DAMP = 0.5;
const TIES = ['rival', 'debt', 'envy'];
const casts = new WeakMap<object, Map<string, string[]>>();
/** The ids of a region's cast (pure: the generated world and the seed; cached per world). */
export function castOf(c: GameContext, rx: number, ry: number): string[] {
  let m = casts.get(c.world);
  if (!m) casts.set(c.world, m = new Map());
  const k = rx + ',' + ry;
  let ids = m.get(k);
  if (!ids) {
    const people: [number, string][] = [];
    for (let x = rx * REGION_SIZE; x < (rx + 1) * REGION_SIZE; x++) for (let y = ry * REGION_SIZE; y < (ry + 1) * REGION_SIZE; y++) {
      const a = c.world.room(x, y, 0).actor;
      if (a?.person) people.push([draw(c.world.S, 'cast', a.id, 'pick:' + k), a.id]);
    }
    ids = people.sort((p, q) => p[0] - q[0]).slice(0, CAST).map((p) => p[1]);
    m.set(k, ids);
  }
  return ids;
}
const regionOfActor = (c: GameContext, a: Actor) => { const [x, y] = xyz(keyOf(a)); return c.world.regionCoords(x, y); };
export function inCast(c: GameContext, a: Actor): boolean {
  if (c.world.regionOf(...xyz(keyOf(a)).slice(0, 2) as [number, number]).v < CAST_V) return false;
  return castOf(c, ...regionOfActor(c, a)).includes(a.id);
}
function castChance(c: GameContext, a: Actor, p: number): number {
  return inCast(c, a) ? Math.max(p, Math.min(CAST_MAX, p * CAST_BOOST)) : p * CAST_DAMP;
}
/** The content round, step 4 (generator v51): twelve kinds of tie, drawn on their own stream, in worlds begun at v51 or
 * later (an older world's ties may have been spoken of already, so they keep the first three). */
export const TIES_V = 51;
const freshTies = new WeakMap<object, boolean>();
export function tieKinds(c: GameContext): string[] {
  if (c.version < TIES_V) return TIES;
  let f = freshTies.get(c.world);
  if (f === undefined) { f = !c.store.log.some((d) => (d.gv ?? 0) < TIES_V); freshTies.set(c.world, f); }
  return f ? TIE_KINDS_51 : TIES;
}
/** Which of a tie's ten scenes a pair meets (pure: by the pair, on the `cast` stream); '' for the first. */
export function tieVariant(c: GameContext, a: string, b: string, kind: string): string {
  if (c.version < TIES_V || tieKinds(c) === TIES) return '';
  const n = int(stream(c.world.S, 'cast', [a, b].sort().join('|'), 'tiescene'), 1, 10);
  return n === 1 || !TIE_THIRDS[kind]?.[n - 1]?.[0] ? '' : '.v' + n;
}
/** The ties of one of a region's cast: to the next in the cast and to the one before, each of a kind drawn per pair. */
export function tiesOf(c: GameContext, a: Actor): { other: string; kind: string; first: boolean }[] {
  const [rx, ry] = regionOfActor(c, a), ids = castOf(c, rx, ry), i = ids.indexOf(a.id);
  if (i < 0 || ids.length < 2) return [];
  const kinds = tieKinds(c);
  const pair = (j: number, k: number) => ({ kind: kinds[int(stream(c.world.S, 'cast', ids[j]! + '|' + ids[k]!, kinds === TIES ? 'tie' : 'tie51'), 0, kinds.length - 1)]! });
  const n = ids.length, out: { other: string; kind: string; first: boolean }[] = [];
  out.push({ other: ids[(i + 1) % n]!, first: true, ...pair(i, (i + 1) % n) });
  if (n > 2) out.push({ other: ids[(i + n - 1) % n]!, first: false, ...pair((i + n - 1) % n, i) });
  return out;
}
// talking with one of the cast: once a world day, they speak of one of their ties, a different one each day
function castTalk(c: GameContext, a: Actor): Line[] {
  if (c.version < CAST_V || !a.person || !inCast(c, a)) return [];
  const all = tiesOf(c, a);
  if (!all.length) return [];
  const day = worldDay(c.clock.now()), said = (c.player.castSaid ??= {});
  if (said[a.id] === day) return [];
  // (round 33, people who remember: a tie the player stepped into is told once as settled, then not spoken of again)
  const ends = c.version >= TIE_END_V;
  const settled = (T: { other: string }) => ends ? tieDone.map((h) => h(c, a.id, T.other)).find((x) => x) : undefined;
  const told = ((c.player as { tieTold?: Record<string, number> }).tieTold ??= {});
  const pk = (T: { other: string }) => [a.id, T.other].sort().join('|');
  const close = ends ? all.find((T) => settled(T) && told[pk(T)] === undefined) : undefined;
  const ties = ends ? all.filter((T) => !settled(T)) : all;
  if (!close && !ties.length) return [];
  said[a.id] = day;
  if (close) {
    told[pk(close)] = day;
    const [cx, cy] = xyz(close.other.slice('actor@'.length)), co = c.world.room(cx, cy, 0).actor;
    const w = settled(close)!, base = 'cast.' + close.kind + '.done.';
    const ph = c.registry.get<{ id: string; options: string[] }>('phrases', base + w)?.options ?? c.registry.get<{ id: string; options: string[] }>('phrases', base + w.replace('.fail', ''))?.options;
    if (!co?.person || !ph) return [];
    const nm = c.version >= 6 ? personNow(c, a).name : a.name;
    return [{ t: 'npc', s: nm + ': "' + pick(stream(c.world.S, 'cast', a.id, 'done:' + day), ph).replaceAll('{other}', firstOf(c.version >= 6 ? personNow(c, co).name : co.name)) + '"' }];
  }
  const T = ties[day % ties.length]!;
  const [ox, oy] = xyz(T.other.slice('actor@'.length));
  const o = c.world.room(ox, oy, 0).actor;
  if (!o?.person) return [];
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'cast.' + T.kind + (T.first ? '.a' : '.b'))?.options;
  if (!ph) return [];
  const other = (c.version >= 6 ? personNow(c, o).name : o.name) + ' the ' + o.role;
  const name = c.version >= 6 ? personNow(c, a).name : a.name;
  return [{ t: 'npc', s: name + ': "' + pick(stream(c.world.S, 'cast', a.id, 'say:' + day), ph).replaceAll('{other}', other) + '"' }, ...(ends ? tieHooks.flatMap((h) => h(c, a, T)) : [])];
}
/** Round 33 (generator v51): a tie the player stepped into ends; systems/scenes.ts plays the choice (`tieHooks`, after the
 * tie is spoken of) and says what was chosen (`tieDone`, the word, with `.fail` when it went wrong). Hooks must only read,
 * except a tie hook beginning its own scene. */
export const TIE_END_V = 51;
export const tieHooks: ((c: GameContext, a: Actor, T: { other: string; kind: string; first: boolean }) => Line[])[] = [];
export const tieDone: ((c: GameContext, a: string, other: string) => string | undefined)[] = [];
const firstOf = (n: string) => n.split(/[ ,]/)[0]!;

/** Version 47 (#221): a side prize. Captors who keep records (humanoid) have a ledger at their camp, naming who they sell
 * to in a town near; `rifle camp` takes it first (seen by the same chance as a quiet try). Brought home with the
 * captive, it is handed over for `LEDGER_PAY` more and told as a deed of its own (`expose-captors`). The ledger is
 * spawned once by key (`ledger:<job>`, source `situation`). */
export const SIDE_V = 47;
const LEDGER_PAY = 6;
const ledgerId = (q: QuestRecord) => 'ledger:' + q.id;
function rifle(c: GameContext): Line[] {
  if (c.version < SIDE_V) return [{ t: 'text', s: 'There is nothing here to go through.' }];
  const q = heldHere(c);
  const C = q ? c.registry.get<CreatureDef>('creatures', q.creature ?? '') : undefined;
  if (!q || !C) return [{ t: 'text', s: phraseOf(c, 'situation.nothing', {}) }];
  const S = situationOf(c, q, C), here = captorsAt(c, C);
  if (!S.talks || c.store.spawn(ledgerId(q))) return [{ t: 'text', s: phraseOf(c, 'situation.nothing', {}) }];
  // version 50 (#221): going through an empty camp takes a while; if the captors will be back by then (where they will
  // be is the world's own, read ahead, never changed), the search is cut short and the captive is got away empty-handed
  if (c.version >= EMPTY_V && !here.length && backSoon(c, C)) {
    q.following = true; q.how = 'quiet';
    if (c.version >= JOINED_V) q.met = c.player.turn;
    return [{ t: 'event', s: phraseOf(c, 'empty.cut', { who: q.who ?? 'them', them: them(C) }) }];
  }
  if (here.some((k) => c.store.prop(k.id, 'angry') === c.player.id)) return [{ t: 'text', s: phraseOf(c, 'situation.busy', { them: them(C) }) }];
  const seen = here.length > 0 && (c.player.sneaking ? S.seen / 2 : S.seen) > stream(c.world.S, 'situation', q.id, 'rifle:' + c.player.turn)();
  if (seen) {
    q.how = 'seen';
    for (const k of here) if (c.store.prop(k.id, 'angry') !== c.player.id) c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    return [{ t: 'event', s: phraseOf(c, 'situation.seen', { who: q.who ?? 'them', them: them(C) }) }];
  }
  // who they sell to: a town near the lair, drawn on the job's stream
  const [x, y] = c.pos(), r = stream(c.world.S, 'situation', q.id, 'buyer');
  const towns = c.world.places.near(x, y, 1).filter((p) => p.type === 'settlement');
  const town = towns.length ? towns[int(r, 0, towns.length - 1)]!.name : '';
  const id = ledgerId(q);
  c.record({ op: 'spawn', id, kind: 'captors ledger', at: c.key(), v: c.version, source: 'situation' });
  if (town) c.record({ op: 'set', id, prop: 'buyer', value: town });
  c.transfer(id, c.key(), c.invKey);
  return [{ t: 'text', s: phraseOf(c, town ? 'situation.ledger' : 'situation.ledger.none', { them: them(C), town }) }];
}
/** Version 50 (#221): a captive found with the captors out is a choice, not a walk away: cut them loose and go now (sure),
 * or, with captors who keep records, go through their things first for the ledger, which takes `SEARCH_MIN` world
 * minutes; if the captors would be back by then (`backSoon`, read from where the world puts them), the search is cut
 * short. Nothing here moves or changes a creature (Nemesis rules hold). */
export const EMPTY_V = 50, SEARCH_MIN = 30;
/** Version 51 (#405): captors who fall or flee from the room where they held someone free them by force at once. */
export const FREED_V = 51;
const backSoon = (c: GameContext, C: CreatureDef) => c.creatures.creaturesAt(...c.pos(), c.clock.now() + realMsFor(SEARCH_MIN)).some((k) => k.def.id === C.id && !c.store.prop(k.id, 'dead'));
function emptyLines(c: GameContext, q: QuestRecord, C: CreatureDef): Line[] {
  const S = situationOf(c, q, C), who = q.who ?? 'them', name = who.split(' ')[0]!.toLowerCase();
  const ways = [{ say: phraseOf(c, 'empty.way.go', { who }), cmd: 'free ' + name }];
  if (S.talks && !c.store.spawn(ledgerId(q))) ways.push({ say: phraseOf(c, 'empty.way.side', { them: them(C) }), cmd: 'rifle camp' });
  return [{ t: 'text', s: phraseOf(c, 'empty.scene', { who, them: them(C) }) }, { t: 'suggest', s: phraseOf(c, 'situation.choose', { ways: orList(ways.map((w) => w.say)) }), opts: ways.map((w) => w.cmd) }];
}

// version 47 (issue #213): with nothing taken on, the way to someone near who has work that pays, before any sight
earnHooks.push((c) => {
  if (c.version < EARN_V || c.pos()[2] !== 0 || mine(c).some((q) => q.state === 'open')) return null;
  const o = needNear(c, c.key());
  if (!o) return null;
  const [x, y] = xyz(keyOf(o.a)), [hx, hy] = xyz(c.key());
  const t = offerToward(c, { id: 'person:' + o.a.id, name: o.name, x, y, type: 'person' }, phraseOf(c, 'next.job', { who: o.name.split(/[ ,]/)[0]! }));
  // (a journey there, or a step when they are close: never step after step toward someone far off, which tap-only runs
  // walked a room at a time)
  return t && /^go /.test(t.cmd) && Math.abs(x - hx) + Math.abs(y - hy) >= 3 ? null : t;
});

/** Version 51, phase 3b of the tap curator: the one who asked comes to the player for what is done (systems/scenes.ts
 * plays the visit). For a job only left to be told, or a lost or stolen thing in hand, or someone found and walking
 * with the player, it is handed over where the player stands. Null for any other job. */
/** Version 51, phase 3b: a long way to a job is one journey, not a journey beside a step the same way. */
export const ONE_WAY_V = 51;
/** Version 51 (check 51d): a cull counts the kills of its kind near its lair, as many as lived there, and says what is left. */
export const CULL_V = 51, CULL_MAX = 3, CULL_NEAR = 3;
/** Check 51f: at a cull's empty lair, one of its kind within CULL_NEAR rooms is followed by its tracks. */
export const TRACK_V = 51;
/** Version 51 (#299): near a cull's lair with its kind's tracks in reach, the job's way is said, not offered. */
export const ON_TRACK_V = 51;
/** Check 51d: a job below that won't be led to is not tapped. */
export const DEEP_V = 51;
const numWord = (n: number) => ['none', 'one', 'two', 'three'][n] ?? String(n);
export const HANDIN_V = 51;
export function handInAway(c: GameContext, q: QuestRecord): Line[] | null {
  if (c.version < HANDIN_V || q.state !== 'open') return null;
  if (told(q) || (q.type === 'cull' && (q.progress ?? 0) >= 1)) return complete(c, q);
  if ((q.type === 'lost-person' || q.type === 'rescue' || q.type === 'lost-animal') && q.following) return complete(c, q);
  if ((q.type === 'recover' || q.type === 'retrieve') && q.item && c.inventory().some((o) => o.id === q.item)) {
    if (!c.transfer(q.item, c.invKey, 'actor:' + q.actor)) return null;
    return complete(c, q);
  }
  return null;
}
/** Whether a job can be handed over that way (reads only). */
export function handInAble(c: GameContext, q: QuestRecord): boolean {
  if (c.version < HANDIN_V || q.state !== 'open') return false;
  return told(q) || (q.type === 'cull' && (q.progress ?? 0) >= 1) || ((q.type === 'lost-person' || q.type === 'rescue' || q.type === 'lost-animal') && !!q.following)
    || ((q.type === 'recover' || q.type === 'retrieve') && !!q.item && c.inventory().some((o) => o.id === q.item));
}
