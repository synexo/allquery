/**
 * Households (generator v35): courting, marriage, children and a named heir.
 *
 * - `woo <person>` spends some time with one of the world's grown, unwed people: once a day each, it warms them
 *   to you (opinion) and counts the days you have courted them.
 * - `marry <person>` asks them, once they like you enough and you have courted them on WOO_DAYS days. The
 *   marriage is the world's as well as yours: a `spouse` prop on the person, so nobody else can wed them, and
 *   a `marry` deed that people talk about.
 * - A child is born CHILD_DAYS after the wedding (then one every CHILD_GAP days, up to CHILD_MOST) and comes of
 *   age GROW_DAYS after birth (this is a magical world; children grow fast). Children are `child:<n>` props on
 *   the spouse, so anyone who meets the family sees them. `adopt` takes in a foundling a town has this season
 *   (FOUNDLING_CHANCE), for anyone with a home or a spouse.
 * - `heir <name>` names the child who takes up your life at its end (systems/aging.ts reads it).
 * - `family` says who is in your household.
 *
 * People only: nothing here reads fights, and adventurers can be neither wooed nor wed (they are players).
 * Draws use the `household` stream.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor } from '../engine/world.js';
import { worldDay, SEASON_DAYS } from '../engine/calendar.js';
import { draw, stream } from '../engine/streams.js';
import { like, opinion } from '../engine/opinion.js';
import { journalAdd } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { personNow } from '../engine/generations.js';
import { cap, list } from '../engine/text.js';
import { rulerNow } from './throne.js';
import { FLOW_V, nextHooks, offerToward, type Offer } from '../engine/next.js';
import { walkHooks } from '../engine/game.js';
import { greetHooks } from './core.js';
import { pastOf } from './society.js';

export const HOUSEHOLD_V = 35;
/** Days of courting before a proposal is heard, and how much they must like you (opinion). */
export const WOO_DAYS = 3, MARRY_OPINION = 15, WOO_LIKE = 5;
/** Days from the wedding to the first child, between children, the most children, and days for a child to come of age. */
/** Days a later system brings a child sooner by (version 51: nights spent at home, systems/acts.ts). Must only read. */
export const soonerHooks: Array<(c: GameContext) => number> = [];
const sooner = (c: GameContext): number => Math.min(CHILD_DAYS - 1, soonerHooks.reduce((t, h) => t + Math.max(0, h(c)), 0));
export const CHILD_DAYS = 6, CHILD_GAP = 12, CHILD_MOST = 3, GROW_DAYS = 14;
/** The chance a town has a foundling looking for a home this season. */
export const FOUNDLING_CHANCE = 0.35;
/** The youngest a person may be wooed. */
const GROWN = 18;

export interface Child { name: string; born: number; adopted?: boolean; grown?: boolean; met?: boolean }
export interface Household {
  spouse?: { actor: string; name: string; gen: number; day: number; at: string };
  /** `at` (version 40): where they were courted, so the courtship can be taken back to them. */
  wooed?: Record<string, { days: number; last: number; at?: string }>;
  children?: Child[];
  heir?: string;
  /** Round 33: the road the grown heir was given at the door (trade, court, road, heart), read by systems/kin.ts. */
  heirPath?: string;
  /** Version 44: word from home that waits for the player to come (a child born or come of age), by the child's name. */
  call?: { kind: 'born' | 'grown' | 'visit'; name: string };
  /** Version 45: the last day the player was at home. */
  home?: number;
}

/** Version 44 (round 17, #113): a child born or come of age sends word to come home, the way home is shown, and meeting
 * them there is a scene of its own (a grown child is met at home before an heir counts as come of age). */
export const HOME_V = 44;
/** Version 45 (round 18 #159, round 24 #186): the household between its steps. After VISIT_DAYS away, word comes from
 * home (a `visit` call) and the way home is offered; coming home, with word or after SCENE_DAYS away, is a small scene
 * of its own, told by the youngest child's age. The wedding says when a child is due. */
export const HEARTH_V = 45, VISIT_DAYS = 3, SCENE_DAYS = 2;
/** Version 47 (round 26, #222): one marriage, so two destinies' facts never contradict (a royal consort married a priest). */
export const ONE_WED_V = 47;

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const phrase = (c: GameContext, id: string, fill: Record<string, string>) => Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '');
const on = (c: GameContext) => c.version >= HOUSEHOLD_V;
/** A phrase's option for this day (so the scenes go round), filled. */
const phraseOn = (c: GameContext, id: string, fill: Record<string, string>) => {
  const o = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options ?? [''];
  return Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), o[today(c) % o.length]!);
};
/** The youngest child not yet grown, and whether they are still a baby. */
function youngest(c: GameContext): { k: Child; baby: boolean } | null {
  const k = (me(c).children ?? []).filter((x) => !x.grown).sort((a, b) => b.born - a.born)[0];
  return k ? { k, baby: today(c) - k.born < 4 } : null;
}
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const me = (c: GameContext): Household => ((c.player as { household?: Household }).household ??= {});

/** Version 45 (round 24, #186): how a person being courted feels about the player. Wooing and gifts build it; a good
 * report adds to it, but a realm's dislike of the player's deeds doesn't take from it (in a governorate, which frowns on
 * generosity, eleven helped neighbours turned the one courted against the player after three days together). */
export function regard(c: GameContext, id: string): number {
  if (c.version < HEARTH_V) return opinion(c, id);
  const own = (c.store.prop(id, 'opinion:' + c.player.id) as number | undefined) ?? 0;
  return Math.min(100, own + Math.max(0, opinion(c, id) - own));
}
/** The person standing here, as they are today, if they could be courted at all. */
function personHere(c: GameContext): Actor | null {
  const a = c.actorHere();
  return a && a.person ? personNow(c, a) : null;
}
/** Who a person is wed to: a player id, or none. */
export const spouseOf = (c: GameContext, actor: string): string | null => {
  const v = c.store.prop(actor, 'spouse') as { pid: string } | null | undefined;
  return v?.pid ?? null;
};
/** Is the player still wed (their spouse lives: the same generation of the household)? */
function spouse(c: GameContext): Household['spouse'] | null {
  const s = me(c).spouse;
  if (!s) return null;
  const [x, y, z] = s.at.split(',').map(Number) as [number, number, number];
  const a = c.world.room(x, y, z).actor;
  if (!a || a.id !== s.actor) return s;
  const now = personNow(c, a);
  return (now.gen ?? 0) === s.gen ? s : null;
}
/** Why this person can't be courted, or null. */
function whyNot(c: GameContext, a: Actor): string | null {
  if ((a.age ?? GROWN) < GROWN) return cap(a.name) + ' is too young for that.';
  const wed = spouseOf(c, a.id);
  if (wed && wed !== c.player.id) return cap(a.name) + ' is married already.';
  if (wed === c.player.id) return cap(a.name) + ' is your ' + 'spouse' + '.';
  const [x, y] = c.pos(), R = c.world.society.realmOf(...c.world.regionCoords(x, y));
  if (c.version >= 5 && rulerNow(c, R).name === a.name) return cap(a.name) + ' rules here, and rulers marry for their realm.';
  if (regard(c, a.id) <= -5) return cap(a.name) + ' wants nothing to do with you.';
  return null;
}

function woo(c: GameContext): Line[] {
  if (!on(c)) return say('There is nobody here to woo.');
  const a = personHere(c);
  if (!a) return say('There is nobody here to woo.');
  if (spouse(c)) return say('You are married. Your heart is spoken for.');
  // version 47 (#222): one marriage, whichever way it was made: a player wed to a realm's heir courts nobody else
  if (c.version >= ONE_WED_V && (c.player as { wed?: unknown }).wed) return say('You are wed to an heir to a throne. Your heart is spoken for.');
  const no = whyNot(c, a);
  if (no) return say(no);
  const h = me(c), w = ((h.wooed ??= {})[a.id] ??= { days: 0, last: -1 });
  if (w.last === today(c)) return say(cap(a.name) + ' smiles. "Again, today? Come and find me tomorrow."', 'npc');
  w.days++; w.last = today(c);
  if (c.version >= FLOW_V) w.at = c.key();
  const op = like(c, a.id, WOO_LIKE);
  c.player.turn += 1;
  const lines = [
    cap(a.name) + ' is surprised, then pleased. You talk a while about nothing much.',
    cap(a.name) + ' laughs at your stories and tells you one of their own.',
    cap(a.name) + ' walks with you a while, closer than before.',
  ];
  const out: Line[] = [{ t: 'npc', s: lines[Math.min(w.days, lines.length) - 1]! }];
  const ready = w.days >= WOO_DAYS && regard(c, a.id) >= MARRY_OPINION;
  out.push({ t: 'dim', s: ready ? cap(a.name) + ' would say yes if you asked them to marry you.' : 'You have courted ' + a.name + ' on ' + w.days + ' day' + (w.days === 1 ? '' : 's') + '.' + (op < MARRY_OPINION ? ' They like you better each time.' : '') });
  return out;
}

function marry(c: GameContext): Line[] {
  if (!on(c)) return say('There is nobody here to marry.');
  const a = personHere(c);
  if (!a) return say('There is nobody here to marry.');
  if (spouse(c)) return say('You are married already.');
  if (c.version >= ONE_WED_V && (c.player as { wed?: unknown }).wed) return say('You are wed to an heir to a throne already.');
  const no = whyNot(c, a);
  if (no) return say(no);
  const w = me(c).wooed?.[a.id];
  if (!w || w.days < WOO_DAYS) return say(cap(a.name) + ' blinks. "We hardly know each other." Spend time with them first: woo them on ' + WOO_DAYS + ' days.', 'npc');
  if (regard(c, a.id) < MARRY_OPINION) return say(cap(a.name) + ' looks away. "I\'m fond of you, but not like that. Not yet."', 'npc');
  const day = today(c);
  c.record({ op: 'set', id: a.id, prop: 'spouse', value: { pid: c.player.id, day } });
  me(c).spouse = { actor: a.id, name: a.name, gen: a.gen ?? 0, day, at: c.key() };
  recordDeed(c, 'marry', a.name);
  c.player.turn += 2;
  return [
    { t: 'event', s: cap(a.name) + ' says yes. Half the street comes to the wedding, and the other half hears about it.' },
    { t: 'dim', s: a.name + ' keeps their home here; it is yours too now.' + (c.version >= HEARTH_V ? ' ' + phraseOn(c, 'home.due', { days: String(CHILD_DAYS) }) : '') },
    ...journalAdd(c, 'wed', 'Married ' + a.name + '.'),
  ];
}

/** Version 44: when a child comes of age, in words ("in 5 days", "tomorrow"). */
export function untilAge(c: GameContext, k: Child): string {
  const d = k.born + GROW_DAYS - today(c);
  return d <= 1 ? 'tomorrow' : 'in ' + d + ' days';
}

/** Children of a marriage: born on the spouse's household, the same for anyone who looks. */
function childName(c: GameContext, at: string, k: number, salt: string): string {
  const [x, y] = at.split(',').map(Number) as [number, number];
  const C = c.world.society.regionSociety(...c.world.regionCoords(x, y)).culture;
  return c.world.society.personName(C, stream(c.world.S, 'household', salt, 'child:' + k), c.world.regionOf(x, y).v).split(' ')[0]!;
}

function family(c: GameContext): Line[] {
  if (!on(c)) return say('You have nobody but yourself.');
  const h = me(c), s = spouse(c), kids = h.children ?? [];
  const out: Line[] = [];
  out.push({ t: 'text', s: s ? 'You are married to ' + s.name + ', who keeps your home in ' + c.world.regionName(...c.world.regionCoords(...s.at.split(',').map(Number) as [number, number])) + '.' : h.spouse ? 'You were married to ' + h.spouse.name + ', who has died.' : 'You are not married.' });
  if (kids.length) out.push({ t: 'text', s: 'Your children: ' + list(kids.map((k) => k.name + (k.grown ? ' (grown)' : ' (' + ((d) => d <= 1 ? 'a day' : d + ' days')(today(c) - k.born) + ' old' + (c.version >= HOME_V ? ', of age ' + untilAge(c, k) : '') + ')') + (k.adopted ? ', taken in' : ''))) + '.' });
  if (c.version >= HOME_V && h.call && s) out.push({ t: 'dim', s: wayWords(c, s.name, h.call) });
  out.push({ t: 'dim', s: h.heir ? 'Your heir is ' + h.heir + '.' : kids.length ? 'You have named no heir. Type heir and a child\'s name.' : s ? 'A child should come ' + (CHILD_DAYS - sooner(c) - (today(c) - s.day) > 0 ? 'in ' + (CHILD_DAYS - sooner(c) - (today(c) - s.day)) + ' days' : 'soon') + '.' : 'Woo someone you like, then marry them.' });
  return out;
}

function heir(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('You have nobody to name.');
  const kids = me(c).children ?? [];
  if (!kids.length) return say('You have no children to name as your heir.');
  const w = i.text.toLowerCase().trim();
  const k = w ? kids.find((x) => x.name.toLowerCase().startsWith(w)) : kids.length === 1 ? kids[0] : undefined;
  if (!k) return say('Which child? ' + list(kids.map((x) => x.name)) + '.');
  if (me(c).heir === k.name) return say(k.name + ' is your heir already.');
  me(c).heir = k.name;
  c.player.turn += 1;
  return [{ t: 'event', s: 'You name ' + k.name + ' your heir. When your life ends, ' + k.name + ' will take it up.' }, ...journalAdd(c, 'heir', 'Named ' + k.name + ' my heir.')];
}

/** This season's foundling in a town, if it has one and nobody has taken them in. */
function foundling(c: GameContext): { id: string; name: string } | null {
  const rm = c.world.room(...c.pos());
  const S = rm.settlement;
  if (!S || !S.square) return null;
  const season = Math.floor(today(c) / SEASON_DAYS);
  if (draw(c.world.S, 'household', S.id, 'foundling:' + season) >= FOUNDLING_CHANCE) return null;
  const id = 'foundling:' + S.id + ':' + season;
  if (c.store.prop(id, 'taken')) return null;
  return { id, name: childName(c, c.key(), 0, id) };
}
const hasHome = (c: GameContext) => !!spouse(c) || ((c.player as { homes?: string[] }).homes?.length ?? 0) > 0 || !!(c.player as { home?: string }).home;

function adopt(c: GameContext): Line[] {
  if (!on(c)) return say('There is nobody here to take in.');
  const f = foundling(c);
  if (!f) return say('No child here needs a home this season.');
  if (!hasHome(c)) return say('A foundling, ' + f.name + ', needs a home, and you have none to give. Marry, or own a home, first.');
  if ((me(c).children ?? []).length >= CHILD_MOST + 2) return say('Your house is full.');
  c.record({ op: 'set', id: f.id, prop: 'taken', value: c.player.id });
  (me(c).children ??= []).push({ name: f.name, born: today(c) - 4, adopted: true });
  recordDeed(c, 'adopt', f.name);
  c.player.turn += 2;
  return [{ t: 'event', s: 'You take ' + f.name + ' in. They hold your hand all the way home.' }, ...journalAdd(c, 'child', 'Took in ' + f.name + ', a foundling.')];
}

/** Each turn: children are born and come of age. */
function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  const h = me(c);
  const out: Line[] = [];
  const s = spouse(c);
  if (s) {
    const born = (h.children ?? []).filter((k) => !k.adopted).length;
    const due = s.day + CHILD_DAYS - sooner(c) + born * CHILD_GAP;
    if (born < CHILD_MOST && today(c) >= due) {
      const name = childName(c, s.at, born, c.player.id + ':' + s.actor);
      (h.children ??= []).push({ name, born: due });
      c.record({ op: 'set', id: s.actor, prop: 'child:' + born, value: { name, born: due, of: c.player.id } });
      const home = c.version >= HOME_V && c.key() !== s.at;
      if (home) { h.call = { kind: 'born', name }; news(c); }
      out.push({ t: 'event', s: 'News from home: you and ' + s.name + ' have a child. You name them ' + name + '.' + (home ? ' ' + phrase(c, 'home.call.born', { spouse: s.name }) : '') }, ...journalAdd(c, 'child', 'A child, ' + name + ', born to me and ' + s.name + '.'));
    }
  }
  for (const k of h.children ?? []) {
    // version 47 (#222): a child sent to learn a trade comes home grown the day after
    if (!k.grown && (today(c) >= k.born + GROW_DAYS || (c.version >= 47 && (k as { early?: number }).early !== undefined && today(c) > (k as { early?: number }).early!))) {
      k.grown = true;
      // version 44: word comes from home, and the child is met there; with nobody keeping a home, it is told as before
      if (c.version >= HOME_V && s && c.key() !== s.at) {
        h.call = { kind: 'grown', name: k.name }; k.met = false; news(c);
        out.push({ t: 'event', s: phrase(c, 'home.call.grown', { spouse: s.name, child: k.name }) }, ...journalAdd(c, 'grown', k.name + ' came of age.'));
        continue;
      }
      if (c.version >= HOME_V) k.met = true;
      out.push({ t: 'event', s: k.name + ' has come of age, and looks at the world the way you once did.' }, ...journalAdd(c, 'grown', k.name + ' came of age.'));
    }
  }
  // version 45: word from home after some days away
  if (c.version >= HEARTH_V && s && !h.call && c.key() !== s.at && today(c) - Math.max(h.home ?? s.day, s.day) >= VISIT_DAYS) {
    const y = youngest(c);
    h.call = { kind: 'visit', name: y?.k.name ?? '' };
    out.push({ t: 'event', s: phraseOn(c, y ? (y.baby ? 'home.word.baby' : 'home.word.child') : 'home.word', { spouse: s.name, child: y?.k.name ?? '' }) });
  }
  if (c.version >= HOME_V) out.push(...cameHome(c));
  if (c.version >= HEARTH_V && s && c.key() === s.at && !h.call) {
    // home again after some days, with no word waiting: the same small scene
    if (today(c) - Math.max(h.home ?? s.day, s.day) >= SCENE_DAYS) { h.call = { kind: 'visit', name: '' }; out.push(...cameHome(c)); }
    h.home = today(c);
  }
  return out;
}
/** Version 45: news from home makes the way home new again, though word to visit was passed over before (an offer
 * passed over three times is not made again for a while). */
function news(c: GameContext): void {
  if (c.version >= HEARTH_V && c.player.offered) c.player.offered = c.player.offered.filter((x) => x !== 'travel to home' && x !== '+travel to home');
}
/** The words for the way home while word waits there. */
function wayWords(c: GameContext, spouse: string, call: NonNullable<Household['call']>): string {
  return call.kind === 'visit' ? phrase(c, 'home.way.visit', { spouse }) : phrase(c, 'home.way', { spouse, child: call.name });
}

/** Round 33 (generator v51): the grown child's question at the door gets answers; systems/scenes.ts plays them. */
export const grownHooks: ((c: GameContext) => Line[])[] = [];
/** Version 44: home at last, with word waiting: the scene of meeting the child. */
function cameHome(c: GameContext): Line[] {
  const h = me(c), s = spouse(c), call = h.call;
  if (!call || !s) { if (call && !s) delete h.call; return []; }
  if (c.key() !== s.at) return [];
  delete h.call;
  if (c.version >= HEARTH_V) h.home = today(c);
  if (call.kind === 'visit') {
    const y = youngest(c);
    return [{ t: 'npc', s: phraseOn(c, y ? (y.baby ? 'home.scene.baby' : 'home.scene.child') : 'home.scene.visit', { spouse: s.name, child: y?.k.name ?? '' }) }, ...journalAdd(c, 'home', 'Came home to ' + s.name + '.')];
  }
  const k = (h.children ?? []).find((x) => x.name === call.name);
  if (!k) return [];
  if (call.kind === 'grown') {
    k.met = true;
    return [{ t: 'npc', s: phrase(c, 'home.scene.grown', { spouse: s.name, child: k.name }) }, ...journalAdd(c, 'home', 'Came home to ' + k.name + ', grown.'), ...grownHooks.flatMap((g) => g(c))];
  }
  return [{ t: 'npc', s: phrase(c, 'home.scene.born', { spouse: s.name, child: k.name }) }, ...journalAdd(c, 'home', 'Came home to meet ' + k.name + '.')];
}
/** Version 44: the way home while word waits there, for anyone with a household (the walk, and an offer). */
export function homeCall(c: GameContext): Offer | null {
  if (c.version < HOME_V) return null;
  const h = me(c), s = h.call && spouse(c);
  if (!s || c.pos()[2] !== 0) return null;
  const [x, y] = s.at.split(',').map(Number) as [number, number];
  const [px, py] = c.pos();
  if (px === x && py === y) return null;
  const why = wayWords(c, s.name, h.call!);
  if (Math.abs(x - px) + Math.abs(y - py) >= 3) return { cmd: 'travel to home', about: 'home', keep: true, say: why + ' You could try: travel to home.' };
  return offerToward(c, { id: 'home', name: 'home', x, y, type: 'home' }, why);
}
/** Version 44: at home, a grown child and no heir named: name one. */
function heirAtHome(c: GameContext): Offer | null {
  if (c.version < HOME_V) return null;
  const h = me(c), s = spouse(c);
  if (h.heir || !s || c.key() !== s.at) return null;
  const k = (h.children ?? []).find((x) => x.grown) ?? (h.children ?? [])[0];
  return k ? { cmd: 'heir ' + k.name.toLowerCase(), say: phrase(c, 'home.heir', { child: k.name }) + ' You could try: heir ' + k.name.toLowerCase() + '.' } : null;
}
walkHooks.push((c) => {
  const s = c.version >= HOME_V && me(c).call ? spouse(c) : null;
  return s ? [{ name: 'home', at: s.at }] : [];
});
nextHooks.push((c) => (on(c) ? homeCall(c) ?? heirAtHome(c) : null));

/** Fun across 5,000 turns (#453): the player's own children are called theirs. */
export const KIN_WORDS_V = 51;
/** Anyone meeting a married person hears of their family: the household is the world's, not only the player's. */
function present(c: GameContext): Line[] {
  if (!on(c)) return [];
  const a = c.actorHere();
  if (!a) return [];
  const pid = spouseOf(c, a.id);
  if (!pid) return [];
  const kids: string[] = [];
  for (let k = 0; k < CHILD_MOST; k++) { const v = c.store.prop(a.id, 'child:' + k) as { name: string } | undefined; if (v) kids.push(v.name); }
  const who = pid === c.player.id ? 'you' : c.nameOfPlayer(pid);
  // (fun across 5,000 turns, #453: married to the player, the children are the player's too)
  const whose = pid === c.player.id && c.version >= KIN_WORDS_V ? 'your' : 'their';
  return [{ t: 'dim', s: cap(personNow(c, a).name) + ' is married to ' + who + (kids.length ? '; ' + (kids.length === 1 ? whose + ' child ' + kids[0] + ' plays' : whose + ' children ' + list(kids) + ' play') + ' nearby' : '') + '.' }];
}

export const householdSystem: System = {
  id: 'household',
  description: 'Courting, marriage, children, foundlings and a named heir (generator v35).',
  actions: { woo, marry, family, heir, adopt },
  tick,
  present,
};

/** Version 48 (#265): kin found again at the old home greet the player as family, never as a stranger (round 27's
 * sibling said "I know you by what they say of you here" a turn after the hug). The secret layer: read only through
 * `pastOf`, which needs the server's key, and only once the player has found them. */
export const KIN_V = 48;
greetHooks.unshift((c, a) => {
  if (c.version < KIN_V || !(c.player.past ?? []).includes('kin')) return null;
  const P = pastOf(c);
  if (!P || c.world.room(P.home.x, P.home.y, 0).actor?.id !== a.id) return null;
  return (c.registry.get<{ id: string; options: string[] }>('phrases', 'greet.kin')?.options[0] ?? 'There you are again. It\'s good to have you home.');
});
