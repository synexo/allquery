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
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Entry, Resolved } from '../engine/packs.js';
import type { CreatureDef, GenreDef, KindDef } from '../engine/types.js';
import type { Actor, Thing } from '../engine/world.js';
import type { Settlement } from '../engine/places.js';
import type { Creature } from '../engine/creatures.js';
import { HOSTILE } from '../engine/creatures.js';
import { worldDay } from '../engine/calendar.js';
import { draw, pick, pickWeighted, stream } from '../engine/streams.js';
import { localCurrency, money, pay, playerAccount, worth } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { practise, skillLevel } from '../engine/body.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { an, compass, distWord, fill, things } from '../engine/text.js';
import { killHooks, shareHooks } from './combat.js';
import { findHooks } from './core.js';
import { cashHooks, wantHooks } from './town.js';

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
export interface Bounty { settlement: string; week: number; lair: string; creature: Resolved<CreatureDef>; x: number; y: number; reward: number }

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
  const key = s.id + '@' + week;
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
    const f = pick(stream(c.world.S, 'bounty', s.id, 'week:' + week), found);
    return { settlement: s.id, week, lair: f.lair, creature: f.def, x: f.x, y: f.y, reward: BOUNTY_BASE + BOUNTY_PER_DANGER * f.def.danger };
  })() : null;
  m.set(key, b);
  return b;
}

/** The person here who posts bounties, their kind of bounty and their settlement. */
function poster(c: GameContext): { a: Actor; B: Resolved<BountyDef>; s: Settlement } | null {
  const a = c.actorHere();
  if (!a?.person) return null;
  const B = c.registry.all<BountyDef>('bounties').find((b) => b.people.includes(a.person!) && b.genres.includes(a.genre ?? ''));
  const [x, y] = c.pos();
  const s = c.world.places.settlement(...c.world.regionCoords(x, y));
  return B && s ? { a, B, s } : null;
}

const whyOf = (b: Bounty) => 'bounty ' + b.settlement + ' week ' + b.week;
const killedFor = (c: GameContext, b: Bounty) => ((c.player as Slayer).slew?.[b.lair] ?? -Infinity) >= b.week * 7;

function bounties(c: GameContext): Line[] {
  if (!on(c)) return say('Nobody here is offering bounties.');
  const P = poster(c);
  if (!P) return say(c.actorHere()
    ? c.actorHere()!.name + ' doesn\'t pay bounties. Ask the elder of a settlement, or whoever keeps the peace there.'
    : 'There is nobody here who pays bounties. Ask the elder of a settlement, or whoever keeps the peace there.');
  const { a, B, s } = P;
  const week = Math.floor(today(c) / 7);
  const b = bountyOf(c, s, week);
  if (!b) return [{ t: 'npc', s: fill(B.none, { name: a.name }) }];
  const cur = localCurrency(c, a.genre);
  if (c.store.paidOnce('faucet:bounty', playerAccount(c.player.id), whyOf(b))) return [{ t: 'npc', s: a.name + ' says, "You\'ve had this week\'s ' + B.word + '. Come back next week."' }];
  const [px, py] = c.pos();
  const d = Math.max(Math.abs(b.x - px), Math.abs(b.y - py));
  const where = d === 0 ? 'right here' : distWord(d) + ' to the ' + compass(b.x - px, b.y - py);
  const out: Line[] = [{ t: 'npc', s: fill(B.notice, { name: a.name, quarry: an(b.creature.word), where, reward: money(b.reward, cur) }) }];
  if (killedFor(c, b)) out.push({ t: 'dim', s: 'You have already killed it. Type collect bounty.' });
  else if (!c.creatures.individuals(b.lair, b.creature, c.clock.now()).length) out.push({ t: 'dim', s: 'It seems someone has already dealt with it. There will be another next week.' });
  else out.push({ t: 'dim', s: 'Kill it, come back here and type collect bounty.' });
  return out;
}

function collect(c: GameContext): Line[] {
  if (!on(c)) return say('There is nothing here to collect.');
  const P = poster(c);
  if (!P) return say('Bounties are paid by the elder of a settlement, or whoever keeps the peace there.');
  const { a, B, s } = P;
  const week = Math.floor(today(c) / 7), acct = playerAccount(c.player.id), cur = localCurrency(c, a.genre);
  let open: Bounty | null = null;
  for (const w of [week, week - 1]) {
    if (w < 0) continue;
    const b = bountyOf(c, s, w);
    if (!b || c.store.paidOnce('faucet:bounty', acct, whyOf(b))) continue;
    if (!killedFor(c, b)) { if (w === week) open = b; continue; }
    ensureLife(c);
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
  const [x, y, z] = c.pos();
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
  if (draw(c.world.S, 'forage', c.player.id, region + ':' + day) >= p) return again ? null : say('You search the ground but find nothing hidden here, and nothing worth carrying.');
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
