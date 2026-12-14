/**
 * Companions and pets (stage 5): bonded creatures and hired people who travel
 * with you, with loyalty, needs and memories.
 *
 * - `tame <animal>` with the food it eats (meat for a hunter, anything for the
 *   rest) and a presence check. Only animals, no greater than BOND_DANGER,
 *   never a lair's master. A tamed creature leaves its lair's count (its
 *   `tamed` prop) and travels with you.
 * - `hire <person>`: anyone without a shop to keep, who doesn't dislike you, for
 *   a weekly wage paid to them from your purse when it falls due.
 * - Needs: a pet wants feeding every FEED_DAYS world days, a hire their wage
 *   every week. Loyalty (0 to 10) falls a point for each day a need goes
 *   unmet; at nothing they leave: the creature goes back to the wild, the
 *   person goes home and thinks less of you.
 * - They fight beside you: each turn a creature is angry at you, a loyal
 *   companion strikes it.
 * - Memories: they remember what you did while they were with you (your deeds).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Companion } from '../engine/body.js';
import type { CreatureDef } from '../engine/types.js';
import type { DeedDef } from '../engine/rumours.js';
import type { Art4 } from '../engine/art/scene.js';
import { v5 } from '../engine/powerplay.js';
import { ensureLife, journalAdd, stats } from '../engine/life.js';
import { check } from '../engine/body.js';
import { realMsFor } from '../engine/clock.js';
import { int, stream } from '../engine/streams.js';
import { cap, list } from '../engine/text.js';
import { recordDeed, deedsOf } from '../engine/rumours.js';
import { like, opinion } from '../engine/opinion.js';
import { actorAccount, localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { creaturesHere, findCreature, kill } from './combat.js';
import { shopOf } from './town.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
/** At most this many companions at once. */
export const MAX_COMPANIONS = 3;
/** The most dangerous animal that will bond. */
export const BOND_DANGER = 2;
/** World days between feeds for a pet; a hire is paid weekly. */
export const FEED_DAYS = 2, WAGE_DAYS = 7;
/** A hire's weekly wage, in the local currency. */
export const WAGE = 6;
export const LOYALTY_MAX = 10;
const DAY = () => realMsFor(24 * 60);

/** Version 6 hooks: after a creature is tamed (to give it traits), and when any companion parts (to put back what a construct was made of). */
export const tameHooks: ((c: GameContext, m: Companion) => void)[] = [];
export const partHooks: ((c: GameContext, m: Companion, why: 'left' | 'dismissed') => void)[] = [];

const companionsOf = (c: GameContext): Companion[] => (c.player.companions ??= []);
// a bound thing (version 6) never eats; a small young one bred in version 6 eats half as often
const period = (m: Companion) => (m.kind === 'bound' ? Number.POSITIVE_INFINITY : (m.kind === 'person' ? WAGE_DAYS : FEED_DAYS * (m.tags?.includes('small') ? 2 : 1)) * DAY());
/** Days a companion's need has gone unmet. */
export function overdue(c: GameContext, m: Companion, now = c.clock.now()): number {
  // a hardy one (version 6 trait) loses loyalty half as fast
  return Math.max(0, Math.floor((now - m.fed - period(m)) / DAY() / (m.tags?.includes('hardy') ? 2 : 1)));
}
/** Whether a companion's need has fallen due (hungry, or a wage owed). */
export const due = (c: GameContext, m: Companion, now = c.clock.now()) => now - m.fed >= period(m);
/** Loyalty now: what it was when last fed or paid, less a point per day since a need went unmet. */
export function loyaltyOf(c: GameContext, m: Companion, now = c.clock.now()): number {
  return Math.max(0, m.loyalty - overdue(c, m, now));
}
export function loyaltyWord(n: number): string {
  return n >= 8 ? 'devoted' : n >= 5 ? 'loyal' : n >= 3 ? 'restless' : 'close to leaving';
}

/** The words of a command's object, without filler. */
const wordsOf = (c: GameContext, i: Intent) => (i.object.length ? i.object : i.text.toLowerCase().split(/\s+/)).filter((w) => w && !c.parser.filler.has(w) && !['my', 'the', 'a', 'an'].includes(w));
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const isMeat = (tags: string[]) => tags.includes('meat');
const foodFor = (c: GameContext, C: CreatureDef) => c.inventory().find((o) => (C.behaviour === 'predator' ? isMeat(o.tags) : o.tags.includes('food') || o.tags.includes('plant')));

function tame(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('It wants nothing to do with you.');
  ensureLife(c);
  const words = wordsOf(c, i);
  const k = findCreature(c, words);
  if (!k) return say(words.length ? 'There is no ' + words.join(' ') + ' here to tame.' : 'There is nothing here to tame.');
  const C = k.def;
  if (!(C.tags ?? []).includes('animal') || C.boss) return say('The ' + C.word + ' is not something that can be tamed.');
  if (C.danger > BOND_DANGER) return say('The ' + C.word + ' is too wild to come to anyone\'s hand.');
  if (c.store.prop(k.id, 'angry') === c.player.id) return say('The ' + C.word + ' is too riled by you to come near.');
  if (companionsOf(c).length >= MAX_COMPANIONS) return say('You have as many companions as you can care for.');
  const food = foodFor(c, C);
  if (!food) return say('The ' + C.word + ' watches you, but you have nothing it would eat' + (C.behaviour === 'predator' ? '. It wants meat.' : '.'));
  c.transfer(food.id, c.invKey, 'eaten');
  c.player.turn += 1;
  const st = stats(c);
  const r = check(c.world.S, c.player.id, 'tame:' + k.id, c.player.turn, st.presence ?? 2, 3 + C.danger);
  if (!r.ok) return say('The ' + C.word + ' snatches the ' + food.name + ' and backs away. Perhaps another time.');
  c.record({ op: 'set', id: k.id, prop: 'tamed', value: c.player.id });
  const now = c.clock.now();
  const tamed: Companion = { id: k.id, kind: 'creature', def: C.id, name: C.word, since: now, fed: now, loyalty: 5 };
  companionsOf(c).push(tamed);
  for (const h of tameHooks) h(c, tamed);
  recordDeed(c, 'tame', an(C.word));
  return [{ t: 'event', s: 'The ' + C.word + ' eats from your hand, and when you move on, it follows.' }, { t: 'dim', s: 'Feed it every ' + FEED_DAYS + ' days or so, or it will drift away.' }, ...journalAdd(c, 'bond', 'Tamed ' + an(C.word) + '.')];
}

function hire(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('Nobody here is looking for work.');
  ensureLife(c);
  const a = c.actorHere();
  if (!a) return say('There is nobody here to hire.');
  const words = wordsOf(c, i);
  if (words.length && !words.some((w) => a.name.toLowerCase().startsWith(w) || a.role.includes(w) || ['them', 'him', 'her', 'someone', 'help', 'guard', 'guide'].includes(w))) return say('There is nobody here by that name.');
  if (shopOf(c, a)) return say(a.name + ' has a shop to keep and can\'t leave it.');
  if (opinion(c, a.id) < 0) return say(a.name + ' looks at you. "Not for any money."');
  if (companionsOf(c).length >= MAX_COMPANIONS) return say('You have as many companions as you can keep.');
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), actorAccount(a.id), WAGE, cur, 'wage')) return say(a.name + ' would come along for ' + money(WAGE, cur) + ' a week, paid in advance. You haven\'t got it.');
  c.record({ op: 'set', id: a.id, prop: 'hiredBy', value: c.player.id });
  const now = c.clock.now();
  companionsOf(c).push({ id: a.id, kind: 'person', def: a.role, name: a.name, since: now, fed: now, loyalty: Math.max(2, Math.min(8, 5 + Math.round(opinion(c, a.id) / 20))), wage: WAGE, cur });
  like(c, a.id, 5);
  c.player.turn += 1;
  return [{ t: 'npc', s: a.name + ' takes the coin and gathers a few things. "Lead on."' }, { t: 'dim', s: 'You pay ' + money(WAGE, cur) + ' a week; it comes out of your purse when it falls due.' }, ...journalAdd(c, 'bond', 'Hired ' + a.name + ', ' + an(a.role) + '.')];
}

function findCompanion(c: GameContext, words: string[]): Companion | null {
  const ms = companionsOf(c);
  if (!ms.length) return null;
  if (!words.length) return ms[0]!;
  return ms.find((m) => words.some((w) => m.name.toLowerCase().split(/\s+/).some((p) => p.startsWith(w)) || m.def.startsWith(w) || ['pet', 'companion', 'friend'].includes(w))) ?? null;
}

function feed(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('There is nobody here to feed.');
  const m = findCompanion(c, wordsOf(c, i));
  if (!m) return say('You have no companion by that name.');
  if (m.kind === 'person') return say(m.name + ' eats from their own pack; it is their wage they care about.');
  if (m.kind === 'bound') return say('Your ' + m.name + ' needs no food.');
  const C = c.registry.require<CreatureDef>('creatures', m.def);
  const food = foodFor(c, C);
  if (!food) return say('You have nothing your ' + m.name + ' would eat' + (C.behaviour === 'predator' ? '. It wants meat.' : '.'));
  c.transfer(food.id, c.invKey, 'eaten');
  m.loyalty = Math.min(LOYALTY_MAX, loyaltyOf(c, m) + 1);
  m.fed = c.clock.now();
  c.player.turn += 1;
  return say('Your ' + m.name + ' wolfs down the ' + food.name + ' and leans against you.');
}

/** A companion goes: the creature back to the wild, the person home. */
function part(c: GameContext, m: Companion, why: 'left' | 'dismissed'): Line[] {
  c.player.companions = companionsOf(c).filter((x) => x !== m);
  c.record({ op: 'set', id: m.id, prop: m.kind === 'creature' ? 'tamed' : m.kind === 'bound' ? 'bound' : 'hiredBy', value: null });
  if (m.kind === 'person' && why === 'left') like(c, m.id, -15);
  for (const h of partHooks) h(c, m, why);
  const line = m.kind === 'bound' ? 'Your ' + m.name + (why === 'dismissed' ? ' is released, and is gone.' : ' fades and is gone.') : why === 'dismissed'
    ? (m.kind === 'creature' ? 'Your ' + m.name + ' lingers a moment, then turns back to the wild.' : m.name + ' nods, and heads for home.')
    : (m.kind === 'creature' ? 'Your ' + m.name + ', hungry and forgotten, slips away back to the wild.' : m.name + ', unpaid, has had enough. They leave you and head for home.');
  return [{ t: 'event', s: line }, ...journalAdd(c, 'bond', (why === 'left' ? 'Lost ' : 'Parted with ') + (m.kind === 'creature' ? 'my ' + m.name : m.name) + '.')];
}

function dismiss(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('There is nobody to send away.');
  const m = findCompanion(c, wordsOf(c, i));
  if (!m) return say('You have no companion by that name.');
  c.player.turn += 1;
  return part(c, m, 'dismissed');
}

/** What a companion remembers of your time together: your deeds since they joined. */
export function memoriesOf(c: GameContext, m: Companion): string[] {
  return deedsOf(c).filter((d) => d.who === c.player.id && d.t >= m.since && d.act !== 'tame' && d.act !== 'plant').slice(-2).map((d) => {
    const D = c.registry.get<DeedDef>('deeds', d.act);
    return D ? 'the day you ' + D.verbs[0] + ' ' + D.sizes[0]!.replace('{what}', d.what) : '';
  }).filter(Boolean);
}

function companions(c: GameContext): Line[] {
  if (!v5(c)) return say('You travel alone.');
  const ms = companionsOf(c);
  if (!ms.length) return say('You travel alone. You could tame an animal, or hire someone in a town.');
  const out: Line[] = [{ t: 'title', s: 'Who travels with you' }];
  for (const m of ms) {
    const l = loyaltyOf(c, m), late = overdue(c, m);
    const need = m.kind === 'bound' ? (m.until ? 'It will fade before long.' : 'It needs nothing.') : m.kind === 'person' ? (late ? 'Their wage is ' + late + ' day' + (late > 1 ? 's' : '') + ' late.' : due(c, m) ? 'Their wage is due.' : 'Paid up.') : (due(c, m) ? 'Hungry.' : 'Fed.');
    out.push({ t: 'text', s: (m.kind !== 'person' ? 'Your ' + m.name : cap(m.name) + ', ' + an(m.def)) + ': ' + loyaltyWord(l) + '. ' + need + (m.tags?.length ? ' ' + (m.kind === 'person' ? 'They are ' : 'It is ') + list(m.tags) + '.' : '') });
    const mem = memoriesOf(c, m);
    if (mem.length) out.push({ t: 'dim', s: (m.kind === 'creature' ? 'It' : 'They') + ' remember' + (m.kind === 'creature' ? 's ' : ' ') + list(mem) + '.' });
  }
  return out;
}

/** Each turn: wages fall due, loyalty fades with unmet needs, and loyal companions fight beside you. */
function tick(c: GameContext): Line[] {
  if (!v5(c) || !c.player.companions?.length || c.player.ended) return [];
  const out: Line[] = [];
  const now = c.clock.now();
  for (const m of [...companionsOf(c)]) {
    // wages come out of the purse when due, if it can pay
    for (let n = 0; m.kind === 'person' && n < 4 && now - m.fed >= period(m); n++) {
      const owed = overdue(c, m);
      if (!pay(c, playerAccount(c.player.id), actorAccount(m.id), m.wage ?? WAGE, m.cur ?? localCurrency(c), 'wage')) break;
      m.loyalty = Math.max(0, m.loyalty - owed);
      m.fed += period(m);
      out.push({ t: 'dim', s: 'You pay ' + m.name + ' a week\'s wage.' });
    }
    if (loyaltyOf(c, m, now) <= 0 || (m.kind === 'person' && opinion(c, m.id) <= -20)) out.push(...part(c, m, 'left'));
  }
  // they fight beside you
  const foes = creaturesHere(c).filter((k) => c.store.prop(k.id, 'angry') === c.player.id);
  for (const m of companionsOf(c)) {
    const k = foes.find((f) => Number(c.store.prop(f.id, 'hp') ?? f.hp) > 0 && !c.store.prop(f.id, 'dead'));
    if (!k || loyaltyOf(c, m) < 3) continue;
    const power = (m.attack ?? (m.kind === 'creature' ? c.registry.require<CreatureDef>('creatures', m.def).attack : 3)) + (m.tags?.includes('large') ? 1 : 0);
    const dmg = int(stream(c.world.S, 'companion', m.id, k.id + ':' + c.player.turn), 0, power + 1);
    const hp = Number(c.store.prop(k.id, 'hp') ?? k.hp) - dmg;
    if (dmg <= 0) { out.push({ t: 'dim', s: (m.kind !== 'person' ? 'Your ' + m.name : m.name) + ' goes for the ' + k.def.word + ' and misses.' }); continue; }
    out.push({ t: 'text', s: (m.kind !== 'person' ? 'Your ' + m.name : m.name) + ' strikes the ' + k.def.word + '.' });
    c.record({ op: 'set', id: k.id, prop: 'hp', value: Math.max(0, hp) });
    if (hp <= 0) out.push(...kill(c, k));
  }
  return out;
}

function present(c: GameContext): Line[] {
  if (!v5(c) || !c.player.companions?.length) return [];
  return companionsOf(c).map((m) => {
    const hungry = due(c, m);
    if (m.line) return { t: 'npc' as const, s: m.line };
    return m.kind !== 'person'
      ? { t: 'npc' as const, s: 'Your ' + m.name + (hungry ? ' trails behind you, ribs showing.' : ' keeps at your heels.') }
      : { t: 'npc' as const, s: cap(m.name) + ', your ' + m.def + (hungry ? ', is grumbling about pay.' : ', keeps close.') };
  });
}

/** Pets in the picture: drawn with their kind's part, beside you. */
function picture(c: GameContext, art: Art4): void {
  if (!v5(c)) return;
  for (const m of companionsOf(c)) {
    if (m.kind !== 'creature') continue;
    const C = c.registry.get<CreatureDef>('creatures', m.def);
    if (C) art.creatures.push({ id: m.id, kind: C.id, tags: [...(C.tags ?? []), 'tamed'], boss: false });
  }
}

export const bondsSystem: System = {
  id: 'bonds',
  description: 'Companions and pets: taming, hiring, feeding, wages, loyalty, and fighting side by side (stage 5).',
  actions: { tame, hire, feed, dismiss, companions: (c) => companions(c) },
  tick,
  present,
  picture,
};
