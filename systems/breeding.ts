/**
 * Taming and breeding (stage 6, version 6 games).
 *
 * Every creature tamed in a version 6 game has traits (packs/natures), drawn
 * from its own stream when it is tamed, so the same wolf always has the same
 * nature. Traits are read by rules in systems/bonds.ts: a small one eats half as
 * often, a large one fights harder, a hardy one loses loyalty half as fast.
 *
 * `breed` pairs two of your creatures of the same kind that have been with you
 * a while (GROW_DAYS) and are loyal (BREED_LOYALTY or more). After BREED_DAYS a
 * young one is born: it keeps the traits both parents share, each other trait of
 * a parent by half chance, and sometimes a new one; its strength is the parents'
 * mean, give or take one. The birth is one `set` delta on `born:<player>:<n>`
 * (its kind, traits, strength and parents), written once by that key, so a replay
 * can't make two. The young one joins your companions, loyal from the start.
 *
 * Owned creatures are saved in the player record (companions); the births are deltas.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Companion } from '../engine/body.js';
import type { CreatureDef } from '../engine/types.js';
import type { Entry } from '../engine/packs.js';
import { draw } from '../engine/streams.js';
import { realMsFor } from '../engine/clock.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd } from '../engine/life.js';
import { list } from '../engine/text.js';
import { tameHooks, loyaltyOf, MAX_COMPANIONS } from './bonds.js';

export const BREEDING_V = 6;
/** World days a pair must have been with you, days until the young one comes, and the loyalty both need. */
export const GROW_DAYS = 4, BREED_DAYS = 3, BREED_LOYALTY = 6;
/** The chance a young one gains a trait neither parent has. */
export const MUTATE = 0.15;

export interface NatureDef extends Entry { word: string; chance: number; line: string }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= BREEDING_V;
const DAY = () => realMsFor(24 * 60);
const traitIds = (c: GameContext) => c.registry.all<NatureDef>('natures').filter((T) => (T.since ?? 0) <= c.version).map((T) => T.id);

/** The traits a wild creature has, from its own stream (the same creature always has the same). */
export function wildTraits(c: GameContext, id: string): string[] {
  return c.registry.all<NatureDef>('natures').filter((T) => (T.since ?? 0) <= c.version && draw(c.world.S, 'breed', id, 'trait:' + T.id) < T.chance).map((T) => T.id);
}

/** What a young one inherits: shared traits kept, others by half chance, sometimes a new one. */
export function inherit(c: GameContext, key: string, a: string[], b: string[]): string[] {
  const out = new Set(a.filter((t) => b.includes(t)));
  for (const t of [...a, ...b]) if (!out.has(t) && draw(c.world.S, 'breed', key, 'keep:' + t) < 0.5) out.add(t);
  if (draw(c.world.S, 'breed', key, 'mutate') < MUTATE) {
    const all = traitIds(c);
    if (all.length) out.add(all[Math.floor(draw(c.world.S, 'breed', key, 'which') * all.length)]!);
  }
  // a creature can't be both small and large: the parent it takes after decides
  if (out.has('small') && out.has('large')) out.delete(draw(c.world.S, 'breed', key, 'size') < 0.5 ? 'small' : 'large');
  return [...out].sort();
}

const creatures = (c: GameContext) => (c.player.companions ?? []).filter((m) => m.kind === 'creature');
const strength = (c: GameContext, m: Companion) => m.attack ?? c.registry.require<CreatureDef>('creatures', m.def).attack;

function breed(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('Nothing here will breed.');
  const p = c.player;
  if (p.brood) return say('You already have a young one on the way.');
  const words = i.object.filter((w) => !['with', 'and', 'my', 'the', 'two', 'pair', 'both'].includes(w));
  const mine = creatures(c);
  const pick = words.length ? mine.filter((m) => words.some((w) => m.name.toLowerCase().split(/\s+/).some((x) => x.startsWith(w.replace(/s$/, ''))) || m.def.startsWith(w.replace(/s$/, '')))) : mine;
  const now = c.clock.now();
  let pair: [Companion, Companion] | null = null, why = 'You need two animals of the same kind travelling with you to breed.';
  for (let x = 0; x < pick.length && !pair; x++) for (let y = x + 1; y < pick.length && !pair; y++) {
    const a = pick[x]!, b = pick[y]!;
    if (a.def !== b.def) continue;
    if (now - a.since < GROW_DAYS * DAY() || now - b.since < GROW_DAYS * DAY()) { why = 'Your ' + a.name + 's need longer with you, and each other, first.'; continue; }
    if (loyaltyOf(c, a) < BREED_LOYALTY || loyaltyOf(c, b) < BREED_LOYALTY) { why = 'Your ' + a.name + 's don\'t trust you enough yet. Feed them, and keep them close.'; continue; }
    pair = [a, b];
  }
  if (!pair) return say(why);
  if ((p.companions?.length ?? 0) >= MAX_COMPANIONS) return say('You have no room to care for a young one as well.');
  p.brood = { a: pair[0].id, b: pair[1].id, due: now + BREED_DAYS * DAY(), n: (p.bred ?? 0) + 1 };
  p.turn += 1;
  return [{ t: 'event', s: 'Your ' + pair[0].name + 's keep close to each other. In a few days there will be a young one.' }, ...journalAdd(c, 'bond', 'My ' + pair[0].name + 's are expecting.')];
}

/** Each turn: a young one due is born, if its mother is still with you and there is room. */
function tick(c: GameContext): Line[] {
  const p = c.player, B = p.brood;
  if (!on(c) || !B || c.clock.now() < B.due || p.ended) return [];
  const ms = p.companions ?? [];
  const a = ms.find((m) => m.id === B.a), b = ms.find((m) => m.id === B.b) ?? null;
  if (!a) { delete p.brood; return say('You think of the young one that was coming, and of its mother, gone back to the wild.', 'dim'); }
  if (ms.length >= MAX_COMPANIONS) return [];
  const id = 'born:' + p.id + ':' + B.n;
  const ta = a.tags ?? [], tb = b?.tags ?? ta;
  const tags = inherit(c, id, ta, tb);
  const mean = (strength(c, a) + (b ? strength(c, b) : strength(c, a))) / 2;
  const shift = Math.floor(draw(c.world.S, 'breed', id, 'strength') * 3) - 1;
  const attack = Math.max(1, Math.round(mean) + shift);
  if (c.store.prop(id, 'creature') === undefined) c.record({ op: 'set', id, prop: 'creature', value: { def: a.def, tags, attack, parents: [a.id, b?.id ?? a.id] } });
  c.record({ op: 'set', id, prop: 'tamed', value: p.id });
  const now = c.clock.now();
  ms.push({ id, kind: 'creature', def: a.def, name: a.name, since: now, fed: now, loyalty: 8, tags, attack });
  p.bred = B.n;
  delete p.brood;
  recordDeed(c, 'breed', 'a ' + a.name);
  const T = tags.map((t) => c.registry.get<NatureDef>('natures', t)?.word ?? t);
  return [{ t: 'event', s: 'A young ' + a.name + ' is born, and staggers after you on new legs' + (T.length ? '. It is ' + list(T) + '.' : '.') }, ...journalAdd(c, 'bond', 'A young ' + a.name + ' was born to my ' + a.name + 's.')];
}

// traits for every creature tamed in a version 6 game
tameHooks.push((c, m) => { if (on(c) && m.kind === 'creature' && !m.tags) m.tags = wildTraits(c, m.id); });

export const breedingSystem: System = {
  id: 'breeding',
  description: 'Taming traits and breeding companions: young ones mix their parents\' traits (stage 6).',
  actions: { breed },
  tick,
};
