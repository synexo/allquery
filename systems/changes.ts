/**
 * Changed bodies (stage 5, version 5 games): cyber parts, mutations and blessings.
 *
 * A part (packs/augments) fills one slot of the body (arm, eyes, skin, legs,
 * lungs, mind) and changes stats, resistances or tags; the body and life
 * modules read them like any other source (statsOf, selfTags, resistOf), and
 * each tag has a rule that reads it: darkvision lights the dark, translator
 * follows tongues, rad-proof and warded keep diseases off, gills swim water.
 *
 * Cyber parts are fitted at clinics (shops marked `fits`) for money paid to
 * the shop. Mutations come from mutagens and from radiation in the nuclear
 * wastes, drawn from the player's own stream. Blessings come once from a god
 * whose favour runs high. A mutation never pushes out a part someone paid or
 * prayed for.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import { ensureLife, journalAdd, protections } from '../engine/life.js';
import { draw } from '../engine/streams.js';
import { actorAccount, localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { list } from '../engine/text.js';
import { v5 } from '../engine/powerplay.js';
import { buyHooks, shopOf } from './town.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];

export interface AugmentDef extends Entry {
  slot: string; means: 'cyber' | 'mutation' | 'blessing'; word: string; line: string;
  stats?: Record<string, number>; tags?: string[]; resist?: Record<string, number>;
  price?: number; genres?: string[]; domains?: string[];
}
/** A god blesses you once, at this favour. Radiation in the wastes changes an unprotected body at this chance a turn. */
export const BLESS_FAVOUR = 8, RAD_MUTATE = 0.003;

const augments = (c: GameContext) => c.registry.all<AugmentDef>('augments');
const partIn = (c: GameContext, slot: string) => { const id = c.player.parts?.[slot]; return id ? c.registry.get<AugmentDef>('augments', id) ?? null : null; };

function fit(c: GameContext, A: AugmentDef, how: string): Line[] {
  ensureLife(c);
  (c.player.parts ??= {})[A.slot] = A.id;
  return [{ t: 'text', s: A.line }, ...journalAdd(c, 'body', 'Gained ' + A.word + ' (' + how + ').')];
}

/** A mutation: a random one for an open slot or one already mutated (never over a cyber part or a blessing). */
export function mutate(c: GameContext, cause: string): Line[] {
  if (!v5(c)) return [];
  const n = (c.player.tally?.mutations ?? 0) + 1;
  const open = augments(c).filter((A) => A.means === 'mutation' && c.player.parts?.[A.slot] !== A.id && (!partIn(c, A.slot) || partIn(c, A.slot)!.means === 'mutation'));
  if (!open.length) return [{ t: 'dim', s: 'Your body shudders, but there is nothing left in it to change.' }];
  const A = open[Math.floor(draw(c.world.S, 'mutate', c.player.id, 'n:' + n) * open.length)]!;
  (c.player.tally ??= {}).mutations = n;
  return fit(c, A, cause === 'brew' ? 'a mutagen' : cause);
}

/** A god's blessing, once, when their favour runs high: a part from their domains for an open slot. */
export function bless(c: GameContext, god: { id: string; name: string; domains: string[] }, favour: number): Line[] {
  if (!v5(c) || favour < BLESS_FAVOUR || Object.values(c.player.parts ?? {}).some((p) => c.registry.get<AugmentDef>('augments', p)?.means === 'blessing')) return [];
  const A = augments(c).find((x) => x.means === 'blessing' && (x.domains ?? []).some((d) => god.domains.includes(d)) && !partIn(c, x.slot));
  if (!A) return [];
  return [{ t: 'text', s: god.name + ' answers with a gift.' }, ...fit(c, A, 'a blessing of ' + god.name)];
}

/** A clinic here that fits parts, and the parts it fits in this world. */
function clinic(c: GameContext) {
  const a = c.actorHere();
  const S = shopOf(c, a) as (ReturnType<typeof shopOf> & { fits?: boolean }) | null;
  if (!a || !S?.fits) return null;
  const g = a.genre ?? c.world.room(...c.pos()).genre ?? '';
  return { a, parts: augments(c).filter((A) => A.means === 'cyber' && (A.genres ?? []).includes(g)) };
}

function augment(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('Nobody here could do that.');
  ensureLife(c);
  const cl = clinic(c);
  if (!cl || !cl.parts.length) return say('You need a clinic that fits parts: a street doctor, a medbay or a surgeon among the machines.');
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && !['a', 'an', 'my', 'me', 'with', 'fit', 'get'].includes(w));
  const cur = localCurrency(c);
  if (!words.length) return [{ t: 'npc', s: cl.a.name + ' shows you what they fit:' }, ...cl.parts.map((A) => ({ t: 'text' as const, s: A.word + ' (' + A.slot + '): ' + money(A.price ?? 50, cur) + '.' })), { t: 'dim', s: 'Type augment and the part.' }];
  const A = cl.parts.find((x) => words.every((w) => (x.word + ' ' + x.id + ' ' + x.slot).split(/[\s-]+/).some((p) => p.startsWith(w))));
  if (!A) return say(cl.a.name + ' doesn\'t fit anything like that.');
  const had = partIn(c, A.slot);
  if (had?.id === A.id) return say('You already have ' + A.word + '.');
  if (had && had.means !== 'mutation') return say(cl.a.name + ' won\'t take out ' + had.word + '.');
  const price = A.price ?? 50;
  if (!pay(c, playerAccount(c.player.id), actorAccount(cl.a.id), price, cur, 'augment ' + A.id)) return say(A.word + ' costs ' + money(price, cur) + '. You don\'t have enough.');
  c.player.turn += 6;
  return [{ t: 'npc', s: cl.a.name + ' puts you under. When you wake, it is done.' }, ...(had ? [{ t: 'dim' as const, s: 'Your ' + had.word + ' is gone.' }] : []), ...fit(c, A, 'fitted for ' + money(price, cur))];
}

function bodyVerb(c: GameContext): Line[] {
  if (!v5(c)) return say('Your body is your own, unchanged.');
  const parts = Object.values(c.player.parts ?? {}).map((id) => c.registry.get<AugmentDef>('augments', id)).filter((A): A is NonNullable<typeof A> => !!A);
  if (!parts.length) return say('Your body is unchanged.');
  return say('You have ' + list(parts.map((A) => A.word)) + '.');
}

export const changesSystem: System = {
  id: 'changes',
  description: 'Changed bodies: cyber parts fitted at clinics, mutations and blessings (stage 5).',
  actions: { augment, body: (c) => bodyVerb(c) },
  tick(c) {
    if (!v5(c)) return [];
    const [x, y, z] = c.pos();
    const rm = c.world.room(x, y, z);
    if (rm.genre !== 'nuclear-wastes' || c.world.regionOf(x, y).v < 5 || protections(c).has('rad-proof')) return [];
    if (draw(c.world.S, 'rad-mutate', c.player.id, 'turn:' + c.player.turn) >= RAD_MUTATE) return [];
    return [{ t: 'text', s: 'The radiation here gets into you.' }, ...mutate(c, 'radiation in the wastes')];
  },
};

buyHooks.push({
  buy(c, words) {
    const cl = clinic(c);
    if (!cl || !cl.parts.some((A) => words.every((w) => (A.word + ' ' + A.id).split(/[\s-]+/).some((p) => p.startsWith(w))))) return null;
    return augment(c, { verb: 'augment', object: words, text: words.join(' '), raw: 'augment ' + words.join(' ') });
  },
  wares(c) {
    const cl = clinic(c);
    if (!cl?.parts.length) return [];
    return [{ t: 'dim', s: cl.a.name + ' also fits ' + list(cl.parts.map((A) => A.word)) + '. Type augment to hear the prices.' }];
  },
});
