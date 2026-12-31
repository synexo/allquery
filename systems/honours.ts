/**
 * Peaceful roads to power (stage 11, generator v10).
 *
 * A crown can be earned without killing whoever wears it:
 *
 * - **Honours**: every government has four ranks (packs/honours). At court a
 *   player who stands well enough with the realm, has served it (deeds done
 *   there: needs met, bounties, the sick cured, battles fought, each weighed by
 *   the government's `serves`) and pays the fee is raised one rank
 *   (`seek advancement`). A rank halves fines in that realm, is how people there
 *   greet you, and is what lets you go further.
 * - **Trades**: working for people raises you through apprentice, journeyman and
 *   master in that work's skill (packs/trades), which raises the wage and counts
 *   with councils that choose by merit.
 * - **Chosen rulers**: where the government chooses its ruler (an election, a
 *   council, acclamation), the choosing comes round every `term` years on a
 *   closed-form day. A player of the second rank or above may `stand for
 *   election` at court in the CAMPAIGN_DAYS before it; their weight (standing,
 *   rank, trade, by the government's `vote`) is written then, and the count is a
 *   pure function of the seed and those props (chronicle.rulerAt), so it comes
 *   out the same whoever looks first. A winner rules until the next choosing.
 * - **Royal marriage**: where the throne passes by heredity, a player of the
 *   third rank may `propose` to the heir at court, once a season. If the heir
 *   accepts (`wed:<n>` on the throne), when the heir is crowned the player rules
 *   beside them as consort, unless a coup or a claim gets there first.
 *
 * Nothing here reads fights with creatures (the Nemesis rules): standing comes
 * from news, service from deeds done for the realm, and every choosing is drawn
 * fresh for its candidates.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Resolved } from '../engine/packs.js';
import type { Realm } from '../engine/society.js';
import type { Actor } from '../engine/world.js';
import type { SuccessionDef, ThroneStand, ThroneWed } from '../engine/chronicle.js';
import { CANDIDATE_LUCK, CROWN_V } from '../engine/chronicle.js';
import { SEASON_DAYS, worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { skillLevel } from '../engine/body.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { deedsOf, recordDeed, standings } from '../engine/rumours.js';
import { cap, compass, distWord, fill } from '../engine/text.js';
import { courtHere, courtSpot, rulerNow } from './throne.js';
import { fineHooks, workHooks } from './society.js';
import { greetHooks, talkHooks } from './core.js';
import { FAME_V, FAMED, fameHere } from './identity.js';
import { dangerHooks, nextHooks, readyHooks, offerToward, foeHere, type Offer } from '../engine/next.js';
import { creaturesHere, odds } from './combat.js';
import { realMsFor } from '../engine/clock.js';
import { walkHooks } from '../engine/game.js';

export const HONOURS_V = 10;
/** Days before a choosing in which names may go forward. */
export const CAMPAIGN_DAYS = SEASON_DAYS * 2;
/** The rank needed to stand for a choosing, and to ask for the heir's hand. */
export const STAND_RANK = 2, PROPOSE_RANK = 3;
/** The heir's answer: a base chance, more for each rank and each point of standing above what the third rank needs. */
export const SUIT_BASE = 0.3, SUIT_PER_RANK = 0.15, SUIT_PER_STANDING = 0.05;

export interface HonourDef extends SuccessionDef {
  word: string; vote: Record<string, number>; serves: Record<string, number>; grant: string; consort?: string;
  ranks: { title: string; standing: number; service: number; fee: number }[];
}
interface TradeDef { id: string; level: number; rank: number; title: string; bonus: number; line: string; [k: string]: unknown }
type Ranked = { honours?: Record<string, number>; trades?: Record<string, number>; stood?: { realm: string; k: number }; wed?: { realm: string; n: number } } & Ruling;
/** Version 44: a crowning still to come at court, the day court was last held, today's petition, and the choosing whose
 * end of term was told. */
type Ruling = { guarded?: Record<string, number>; crown?: { realm: string; title: string }; courtDay?: number; petition?: { day: number; n: number; town: string; cost: number; cur: string }; termTold?: number };

const on = (c: GameContext) => c.version >= HONOURS_V;
const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const today = (c: GameContext) => worldDay(c.clock.now());
const me = (c: GameContext) => c.player as typeof c.player & Ranked;

export const honourOf = (c: GameContext, R: Realm) => c.registry.get<HonourDef>('honours', R.government.id) as Resolved<HonourDef> | undefined;
/** A player's rank of honour in a realm (0: none). */
export const rankIn = (c: GameContext, R: Realm) => me(c).honours?.[R.id] ?? 0;
const rankTitle = (H: HonourDef, rank: number) => (rank > 0 ? H.ranks[rank - 1]!.title : '');

/** The realm where the player stands, and its region, if it has a society and is drawn at version 5 or later. */
function realmHere(c: GameContext): Realm | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const R = c.world.society.realmOf(...c.world.regionCoords(x, y));
  return R.v >= 5 ? R : null;
}
/** Standing with the realm's own faction, as people here see it. */
export function standingIn(c: GameContext, R: Realm): number {
  const [x, y] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  return standings(c, rx, ry).find((s) => s.id === R.faction)?.standing ?? 0;
}
/** Service to a realm: the player's deeds done inside it, each weighed by what its government values. */
export function serviceIn(c: GameContext, R: Realm, H: HonourDef): number {
  let n = 0;
  for (const d of deedsOf(c)) {
    if (d.who !== c.player.id) continue;
    const w = H.serves[d.act];
    if (!w) continue;
    const [x, y] = d.at.split(',').map(Number) as [number, number];
    if (c.world.society.realmOf(...c.world.regionCoords(x, y)).id === R.id) n += w;
  }
  return Math.round(n * 10) / 10;
}
/** The player's best rank in any trade. */
export const tradeRank = (c: GameContext) => Math.max(0, ...Object.values(me(c).trades ?? {}));
/** What the player brings to a choosing, by the government's weights. */
export function weightOf(c: GameContext, R: Realm, H: HonourDef, standing = standingIn(c, R)): number {
  const v = H.vote;
  return Math.round((v.standing ?? 0) * Math.max(0, standing) + (v.rank ?? 0) * rankIn(c, R) + (v.trade ?? 0) * tradeRank(c));
}

// ------------------------------------------------------------------ honours

function honours(c: GameContext): Line[] {
  const R = realmHere(c);
  const H = R && honourOf(c, R);
  const out: Line[] = [];
  if (R && H) {
    const rank = rankIn(c, R);
    out.push({ t: 'title', s: 'Honours of ' + R.name });
    out.push({ t: 'text', s: 'The ranks here, lowest first: ' + H.ranks.map((r) => r.title).join(', ') + '. ' + (rank ? 'You are ' + rankTitle(H, rank) + '.' : 'You hold none of them.') });
    const next = H.ranks[rank];
    if (next) {
      const st = standingIn(c, R), sv = serviceIn(c, R, H), cur = localCurrency(c);
      out.push({ t: 'text', s: cap(next.title) + ' needs standing of ' + next.standing + ' with ' + R.name + ' (yours is ' + st + '), service of ' + next.service + ' (yours is ' + sv + ')' + (next.fee ? ' and a fee of ' + money(next.fee, cur) : '') + '.' });
      out.push({ t: 'dim', s: 'Service is what you do for the realm inside it: needs met, bounties, the sick cured, battles fought. Ask at court with seek advancement.' });
    }
    out.push({ t: 'text', s: successionLine(c, R, H) });
  } else out.push({ t: 'text', s: 'Nobody here hands out honours.' });
  const t = tradeRank(c);
  if (t) {
    const best = Object.entries(me(c).trades ?? {}).sort((a, b) => b[1] - a[1])[0]!;
    const T = c.registry.all<TradeDef>('trades').find((x) => x.rank === best[1]);
    const word = c.registry.get<{ word: string } & { id: string }>('skills', best[0])?.word ?? best[0];
    if (T) out.push({ t: 'text', s: 'In your work you are ' + (T.title === 'apprentice' ? 'an ' : 'a ') + T.title + ' in ' + word + '.' });
  }
  return out;
}

/** How the throne passes here, and when the next choosing is. */
function successionLine(c: GameContext, R: Realm, H: HonourDef): string {
  const r = rulerNow(c, R);
  if (H.succession === 'heredity') {
    if (r.vacant) return 'The throne passes by heredity; it stands empty, and ' + r.vacant.heir + ' waits to be crowned.';
    return 'The throne passes by heredity. The heir to ' + r.name + ' is ' + c.chronicle.heirName(R, r.n) + '.';
  }
  const nx = c.chronicle.nextElection(R, today(c) + 1)!;
  const d = nx.day - today(c);
  return 'The ' + R.government.ruler + ' is chosen by ' + H.word + ' every ' + (H.term ?? 2) + ' year' + ((H.term ?? 2) === 1 ? '' : 's') + '; the next choosing is ' + (d <= 1 ? 'tomorrow' : 'in ' + d + ' days') + '.';
}

function advance(c: GameContext): Line[] {
  if (!on(c)) return say('Nobody here hands out honours.');
  const R = courtHere(c);
  if (!R) return say('Honours are given at court, in the seat of a realm.');
  const H = honourOf(c, R);
  if (!H) return say('This court gives no honours.');
  const r = rulerNow(c, R);
  if (r.player === c.player.id || r.consort === c.player.id) return say('You rule here. There is nobody above you to raise you higher.');
  const rank = rankIn(c, R), next = H.ranks[rank];
  if (!next) return say('You hold the highest honour ' + R.name + ' gives.');
  const st = standingIn(c, R), sv = serviceIn(c, R, H);
  if (st < next.standing) return say('The court does not know you well enough. ' + cap(next.title) + ' needs standing of ' + next.standing + ' with ' + R.name + '; yours is ' + st + '.');
  if (sv < next.service) return say('You have not served ' + R.name + ' enough yet. ' + cap(next.title) + ' needs service of ' + next.service + '; yours is ' + sv + '. Meet needs, hunt bounties, cure the sick or fight for the realm here.');
  const cur = localCurrency(c);
  if (next.fee && !pay(c, playerAccount(c.player.id), 'sink:honours', next.fee, cur, 'honour ' + R.id + ' ' + (rank + 1))) return say('The fee for ' + next.title + ' is ' + money(next.fee, cur) + ', and you can\'t pay it.');
  ensureLife(c);
  (me(c).honours ??= {})[R.id] = rank + 1;
  c.player.turn += 2;
  recordDeed(c, 'honoured', next.title + ' of ' + R.name);
  const ruler = r.vacant ? 'The regency council' : cap(r.name);
  return [
    // version 44: a title that opens what is said starts with a capital ("Deputy, congratulations.")
    { t: 'event', s: c.version >= 44 ? fill(H.grant, { ruler, title: next.title, realm: R.name }).replace(/"([a-z])/g, (_m, ch: string) => '"' + ch.toUpperCase()) : fill(H.grant, { ruler, title: next.title, realm: R.name }) },
    ...(next.fee ? [{ t: 'dim' as const, s: 'You pay ' + money(next.fee, cur) + ' to the court.' }] : []),
    ...journalAdd(c, 'honour', 'Made ' + next.title + ' of ' + R.name + '.'),
  ];
}

// ------------------------------------------------------------------ choosings

function standFor(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nothing here to stand for.');
  const R = courtHere(c);
  if (!R) return say('Names go forward at court, in the seat of a realm.');
  const H = honourOf(c, R);
  if (!H) return say('This court chooses nobody.');
  if (H.succession === 'heredity') return say('The throne of ' + R.name + ' passes by heredity; nobody stands for it. Ask about the heir instead.');
  const rank = rankIn(c, R);
  if (rank < STAND_RANK) return say('Only those of rank may stand: ' + H.ranks[STAND_RANK - 1]!.title + ' or higher. Type honours to see how to rise.');
  const r = rulerNow(c, R);
  if (r.vacant) return say('The throne stands empty; the regency council will hear no names until the heir is crowned.');
  if (c.player.rules && c.player.rules !== R.id) return say('You already rule elsewhere. Give that up first.');
  const nx = c.chronicle.nextElection(R, today(c) + 1)!;
  const d = nx.day - today(c);
  if (d > CAMPAIGN_DAYS) return say('The next choosing by ' + H.word + ' is in ' + d + ' days. Names go forward in the last ' + CAMPAIGN_DAYS + ' days before it.');
  const alt = R.government.rulerAlt !== R.government.ruler && i.text.toLowerCase().includes(R.government.rulerAlt.toLowerCase());
  const title = alt ? R.government.rulerAlt : R.government.ruler;
  const key = 'stand:' + nx.k + ':' + c.player.id;
  const was = c.store.prop('throne:' + R.id, key) as Pledged | undefined, again = !!was;
  // version 47: a pledge made for this choosing still counts when the name goes forward again
  const pledged = c.version >= RIVAL_V ? was?.pledged ?? 0 : 0;
  // version 51 (systems/acts.ts): and the towns canvassed for it
  const canvassed = c.version >= CANVASS_V ? (was as { canvassed?: string[] } | undefined)?.canvassed ?? [] : [];
  const weight = weightOf(c, R, H), score = weight + pledged + canvassed.length;
  // version 51 (bugs33, #5): the seat's side musters against the name as it first goes forward, so the count is won by what
  // comes after (towns canvassed, pledges, more done before a stand again), not on the day the name goes forward
  const seat = was?.seat ?? (c.version >= SEAT_V ? weight + SEAT_LEAD : undefined);
  c.record({ op: 'set', id: 'throne:' + R.id, prop: key, value: { day: today(c), score, title, ...(pledged ? { pledged } : {}), ...(canvassed.length ? { canvassed } : {}), ...(seat !== undefined ? { seat } : {}) } satisfies Pledged & { canvassed?: string[] } });
  me(c).stood = { realm: R.id, k: nx.k };
  c.player.turn += 2;
  if (!again) recordDeed(c, 'stand', 'to be ' + title + ' of ' + R.name);
  return [
    { t: 'event', s: again ? 'You put your name forward again, with all you have done since.' : 'Your name goes forward to ' + H.word + ', to be ' + title + ' of ' + R.name + '.' },
    { t: 'dim', s: 'The choosing is ' + (d <= 1 ? 'tomorrow' : 'in ' + d + ' days') + '. What you bring now is what counts: standing, rank' + (H.vote.trade ? ' and your trade' : '') + '. You will hear the count wherever you are.' },
    ...(c.version >= RIVAL_V ? rivalLines(c, R, nx.k, score, pledged) : []),
  ];
}

/**
 * Version 47 (round 26, #222): a choosing has a rival, the side that holds the seat (its weight is the chronicle's
 * `incumbentScore`, from the seed, the same for everyone), told when a name goes forward. And the last step can be
 * brought nearer at a cost: a pledge of PLEDGE_COIN to the realm's people (`sink:largesse`) adds a point to the name
 * already put forward, up to PLEDGE_MAX. The pledge is written into the stand itself, so `rulerAt` stays pure.
 */
export const RIVAL_V = 47, PLEDGE_COIN = 20, PLEDGE_MAX = 3;
/** Version 51: towns canvassed for a choosing count in the stand (systems/acts.ts), and are kept when it is put forward again. */
export const CANVASS_V = 51;
/** Version 51 (bugs33, #5): a name put forward is met by the seat's side with its weight and SEAT_LEAD more (`seat` on the
 * stand, read by the chronicle's count), so canvassing towns and pledging win a choosing, and standing alone seldom does. */
export const SEAT_V = 51, SEAT_LEAD = 3;
/** Version 51 (bugs33, #6): the count of a choosing, a crowning and a reign's end are told only with nothing at you. */
export const CROWN_WAIT_V = 51;
type Pledged = ThroneStand & { pledged?: number };
/** Who holds the seat a choosing is against, and how the player's name stands beside it. */
function rival(c: GameContext, R: Realm, k: number, score: number): { who: string; how: 'stronger' | 'close' | 'weaker' } {
  const inc = c.version >= SEAT_V ? c.chronicle.seatScore(R, k, c.store) : c.chronicle.incumbentScore(R, k), r = rulerNow(c, R);
  const who = r.vacant || r.player === c.player.id ? 'The court\'s own candidate' : cap(r.name) + ', who holds the seat,';
  // the count adds luck of 0 to CANDIDATE_LUCK to each name, and must beat the seat's weight
  return { who, how: score > inc ? 'stronger' : score + CANDIDATE_LUCK <= inc ? 'weaker' : 'close' };
}
function rivalLines(c: GameContext, R: Realm, k: number, score: number, pledged: number): Line[] {
  const rv = rival(c, R, k, score), cur = localCurrency(c);
  const out: Line[] = [{ t: 'dim', s: phrase(c, 'rival.' + rv.how, { rival: rv.who, realm: R.name }) }];
  if (rv.how !== 'stronger' && pledged < PLEDGE_MAX && worthIn(c, playerAccount(c.player.id), cur) >= PLEDGE_COIN) {
    out.push({ t: 'suggest', s: phrase(c, 'rival.pledge', { coin: money(PLEDGE_COIN, cur), realm: R.name }) + ' You could try: pledge.', opts: ['pledge'] });
  }
  return out;
}
/** The stand the player has put forward at this court for a choosing still to come. */
function standHere(c: GameContext): { R: Realm; k: number; key: string; st: Pledged } | null {
  const R = courtHere(c), p = me(c);
  if (!R || p.stood?.realm !== R.id) return null;
  const k = p.stood.k, key = 'stand:' + k + ':' + c.player.id, st = c.store.prop('throne:' + R.id, key) as Pledged | undefined;
  return st && today(c) < c.chronicle.electionDay(R, k) ? { R, k, key, st } : null;
}
function pledge(c: GameContext): Line[] {
  if (c.version < RIVAL_V || !on(c)) return say('There is nobody here to pledge anything to.');
  if (!courtHere(c)) return say('Pledges are made at court, in the seat of a realm, by those who stand at a choosing.');
  const h = standHere(c);
  if (!h) return say('You have no name before a choosing here. Stand for election first.');
  const done = h.st.pledged ?? 0;
  if (done >= PLEDGE_MAX) return say('You have pledged all the court will take for this choosing.');
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), 'sink:largesse', PLEDGE_COIN, cur, 'pledge ' + h.R.id + ' ' + h.k + ' ' + (done + 1))) return say('A pledge is ' + money(PLEDGE_COIN, cur) + ', and you can\'t pay it.');
  const score = h.st.score + 1;
  c.record({ op: 'set', id: 'throne:' + h.R.id, prop: h.key, value: { ...h.st, score, pledged: done + 1 } satisfies Pledged });
  c.player.turn += 1;
  return [{ t: 'event', s: phrase(c, 'rival.pledged', { coin: money(PLEDGE_COIN, cur), realm: h.R.name }) }, ...rivalLines(c, h.R, h.k, score, done + 1)];
}
// at court with a name forward that may not carry the day, the pledge is offered (once a turn, while it can be paid)
readyHooks.push((c) => {
  if (c.version < RIVAL_V) return null;
  const h = standHere(c);
  if (!h || (h.st.pledged ?? 0) >= PLEDGE_MAX) return null;
  const rv = rival(c, h.R, h.k, h.st.score), cur = localCurrency(c);
  if (rv.how === 'stronger' || worthIn(c, playerAccount(c.player.id), cur) < PLEDGE_COIN) return null;
  // putting the name forward again is free when it would now bring two points more (destiny's CAMPAIGN_GAIN)
  const H = honourOf(c, h.R);
  if (H && weightOf(c, h.R, H) - (h.st.score - (h.st.pledged ?? 0)) >= 2) return null;
  return { cmd: 'pledge', keep: true, say: phrase(c, 'rival.' + rv.how, { rival: rv.who, realm: h.R.name }) + ' ' + phrase(c, 'rival.pledge', { coin: money(PLEDGE_COIN, cur), realm: h.R.name }) + ' You could try: pledge.' };
});

// ------------------------------------------------------------------ guards (version 47)

/**
 * Version 47 (round 26, #225): rank lets the player call on the town's guards. In a town of a realm where they hold a
 * rank, once a day in that realm, `call the guards` drives off whatever is fighting them there: each creature at them
 * goes back to its lair for a while (`held`, the same in-fight state a creature that flees gets) and is no longer at
 * them. Nothing else about any creature changes (Nemesis rule 1), and the guards are not told of any fight but this one.
 */
export const GUARDS_V = 47, GUARD_MIN = 60;
function guardsHere(c: GameContext): Realm | null {
  if (c.version < GUARDS_V || !on(c)) return null;
  const [x, y, z] = c.pos();
  if (z !== 0 || !(c.world.room(x, y, z).settlement || courtHere(c))) return null;
  const R = realmHere(c);
  if (!R || rankIn(c, R) < 1 || me(c).guarded?.[R.id] === today(c)) return null;
  return R;
}
const atMe = (c: GameContext) => creaturesHere(c).filter((k) => !c.store.prop(k.id, 'dead') && c.store.prop(k.id, 'angry') === c.player.id);
function callGuards(c: GameContext): Line[] {
  if (c.version < GUARDS_V) return say('Nobody comes.');
  const R = guardsHere(c);
  if (!R) {
    const Rh = realmHere(c);
    return say(c.pos()[2] !== 0 || !(c.world.room(...c.pos()).settlement || courtHere(c)) ? 'There are no guards out here to call.'
      : Rh && rankIn(c, Rh) > 0 ? 'The guards came once today already; they will not run for you again until tomorrow.'
      : 'The guards here answer to those of rank in the realm, and you hold none here.');
  }
  const ks = atMe(c);
  if (!ks.length) return say('There is nothing here for the guards to drive off.');
  for (const k of ks) {
    const lair = k.lair.slice(3).split(':')[0]!;
    c.record({ op: 'set', id: k.id, prop: 'held', value: { at: lair !== c.key() ? lair : c.key(), until: c.clock.now() + realMsFor(GUARD_MIN) } });
    c.record({ op: 'set', id: k.id, prop: 'angry', value: null });
  }
  (me(c).guarded ??= {})[R.id] = today(c);
  c.player.turn += 1;
  const H = honourOf(c, R), title = H ? rankTitle(H, rankIn(c, R)) : 'someone of rank';
  return [{ t: 'event', s: phrase(c, 'guards.come', { title, realm: R.name, foe: ks.length > 1 ? 'them' : 'the ' + ks[0]!.def.name }) }];
}
// fighting at a losing count in a town where the guards answer the player, calling them is the danger offer
dangerHooks.push((c) => {
  if (!guardsHere(c) || !c.player.body) return null;
  const ks = atMe(c);
  if (!ks.length || !ks.some((k) => (odds(c, k) ?? 1) < 0.5)) return null;
  return { cmd: 'call the guards', keep: true, soon: 1, say: phrase(c, 'guards.offer', {}) + ' You could try: call the guards.' };
});

// ------------------------------------------------------------------ marriage

function propose(c: GameContext): Line[] {
  if (!on(c)) return say('There is nobody here to propose to.');
  const R = courtHere(c);
  if (!R) return say('An heir is courted at court, in the seat of a realm.');
  const H = honourOf(c, R);
  if (!H) return say('This court has no heir to court.');
  if (H.succession !== 'heredity') return say('Rulers of ' + R.name + ' are chosen, not born. Stand for election instead.');
  const p = me(c);
  if (p.wed) return say('You are already promised.');
  // version 47 (#222): one marriage: someone married in a household is not free to wed an heir
  if (c.version >= 47 && (c.player as { household?: { spouse?: unknown } }).household?.spouse) return say('You are married already. Your heart is spoken for.');
  const r = rulerNow(c, R);
  if (r.vacant) return say('The court is in mourning. Nobody will talk of weddings now.');
  if (r.player === c.player.id || r.consort === c.player.id) return say('You rule here already.');
  if (c.store.prop('throne:' + R.id, 'wed:' + r.n)) return say('The heir is already promised to another.');
  const rank = rankIn(c, R);
  if (rank < PROPOSE_RANK) return say('The court laughs. Only those of rank may ask for the heir\'s hand: ' + H.ranks[PROPOSE_RANK - 1]!.title + ' or higher.');
  const heir = c.chronicle.heirName(R, r.n);
  const season = Math.floor(today(c) / SEASON_DAYS);
  const asked = 'suit:' + r.n + ':' + c.player.id;
  if (c.store.prop('throne:' + R.id, asked) === season) return say(cap(heir) + ' has given you an answer this season. Ask again in another.');
  c.record({ op: 'set', id: 'throne:' + R.id, prop: asked, value: season });
  c.player.turn += 2;
  const st = standingIn(c, R);
  const chance = SUIT_BASE + SUIT_PER_RANK * (rank - PROPOSE_RANK) + SUIT_PER_STANDING * Math.max(0, st - H.ranks[PROPOSE_RANK - 1]!.standing);
  if (draw(c.world.S, 'polity', R.id, 'suit:' + r.n + ':' + c.player.id + ':' + season) >= chance) {
    return [{ t: 'npc', s: cap(heir) + ', heir to the throne of ' + R.name + ', hears you out and thanks you kindly, but says no.' }, { t: 'dim', s: 'You may ask again next season. Rank and standing count with the court.' }];
  }
  c.record({ op: 'set', id: 'throne:' + R.id, prop: 'wed:' + r.n, value: { day: today(c), by: c.player.id } satisfies ThroneWed });
  p.wed = { realm: R.id, n: r.n };
  recordDeed(c, 'wed-heir', heir + ', heir of ' + R.name);
  return [
    { t: 'event', s: cap(heir) + ', heir to the throne of ' + R.name + ', takes your hands. The court cheers: there will be a wedding.' },
    R.v >= CROWN_V
      ? { t: 'dim', s: cap(r.name) + ' gives the crown to the newlyweds. ' + cap(heir) + ' will be crowned today, and you will rule beside them as ' + (H.consort ?? 'consort') + '.' }
      : { t: 'dim', s: 'When ' + heir + ' is crowned, you will rule beside them as ' + (H.consort ?? 'consort') + '. ' + cap(r.name) + ' still holds the throne.' },
    ...journalAdd(c, 'wed', 'Wed ' + heir + ', heir to the throne of ' + R.name + '.'),
  ];
}

// ------------------------------------------------------------------ the count, and reigns that begin or end

function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  const p = me(c), out: Line[] = [];
  const realmById = (id: string) => { const [bx, by] = id.split(',').map(Number) as [number, number]; return c.world.society.realmAt(bx, by); };
  // version 51 (bugs33, #6): with something at you, word of a choosing and a crowning wait until the fight is over (a run
  // was chosen, crowned and told its destiny was fulfilled between two blows at a wild boar)
  if (c.version >= CROWN_WAIT_V && foeHere(c) === 'on') return out;
  // a choosing the player stood in has been counted
  if (p.stood) {
    const R = realmById(p.stood.realm), E = c.chronicle.electionDay(R, p.stood.k);
    if (today(c) >= E) {
      const H = honourOf(c, R);
      const r = rulerNow(c, R, E);
      delete p.stood;
      if (r.player === c.player.id && r.how === 'elected') {
        const again = c.player.rules === R.id;
        c.player.rules = R.id;
        recordDeed(c, 'elected', r.title + ' of ' + R.name);
        if (c.version >= RULE_V && again) out.push({ t: 'event', s: phrase(c, 'rule.again', { word: H?.word ?? 'the choosing', title: r.title, realm: R.name }) });
        else if (c.version >= RULE_V) {
          // version 44: the court waits to crown you, and tells you where
          p.crown = { realm: R.id, title: r.title };
          const spot = courtSpot(c, R);
          out.push({ t: 'event', s: phrase(c, 'rule.chosen', { word: H?.word ?? 'the choosing', title: r.title, realm: R.name, town: spot.town ?? c.world.regionName(...R.seat) }) });
        } else out.push({ t: 'event', s: 'News from ' + R.name + ': ' + (H?.word ?? 'the choosing') + ' has chosen you. You are ' + r.title + ' of ' + R.name + ' until the next choosing.' });
        out.push(...journalAdd(c, 'rule', 'Chosen ' + r.title + ' of ' + R.name + '.'));
      } else out.push({ t: 'text', s: 'News from ' + R.name + ': ' + (H?.word ?? 'the choosing') + ' went to ' + (r.vacant ? 'nobody yet' : r.name) + '. Your name was not enough this time.' });
    }
  }
  // the heir the player wed is crowned
  if (p.wed) {
    const R = realmById(p.wed.realm), r = rulerNow(c, R);
    if (r.consort === c.player.id && c.player.rules !== R.id) {
      c.player.rules = R.id;
      out.push({ t: 'event', s: cap(r.name) + ' is crowned ' + r.title + ' of ' + R.name + ', and you rule beside them as ' + (honourOf(c, R)?.consort ?? 'consort') + '.' });
      out.push(...journalAdd(c, 'rule', 'Crowned beside ' + r.name + ' in ' + R.name + '.'));
    } else if (r.n > p.wed.n + 1 || (r.n === p.wed.n + 1 && !r.vacant && r.consort !== c.player.id)) {
      // that reign is over, or another took the throne first
      if (r.n === p.wed.n + 1) out.push({ t: 'text', s: 'News from ' + R.name + ': ' + r.name + ' holds the throne, and the match you made there came to nothing.' });
      delete p.wed;
    }
  }
  // a reign the player held (chosen, claimed or beside a spouse) is over
  if (c.player.rules) {
    const R = realmById(c.player.rules), r = rulerNow(c, R);
    if (!r.vacant && r.player !== c.player.id && r.consort !== c.player.id) {
      delete c.player.rules;
      if (c.version >= RULE_V) { delete p.crown; delete p.petition; }
      out.push({ t: 'text', s: 'Your time as ruler of ' + R.name + ' is over. ' + cap(r.name) + ' holds the throne now.' });
    }
  }
  if (c.version >= RULE_V) out.push(...ruling(c));
  return out;
}

/** At court: who is standing, and when the choosing comes. */
function present(c: GameContext): Line[] {
  if (!on(c)) return [];
  const R = courtHere(c);
  const H = R && honourOf(c, R);
  if (!R || !H || H.succession === 'heredity') return [];
  const nx = c.chronicle.nextElection(R, today(c) + 1)!;
  const d = nx.day - today(c);
  if (d > CAMPAIGN_DAYS) return [];
  const names = c.store.propsOf('throne:' + R.id).filter(([k]) => k.startsWith('stand:' + nx.k + ':')).map(([k]) => c.nameOfPlayer(k.split(':')[2]!));
  return [{ t: 'dim', s: cap(H.word) + ' sits ' + (d <= 1 ? 'tomorrow' : 'in ' + d + ' days') + '. ' + (names.length ? 'Standing: ' + names.join(', ') + '.' : 'Those of rank may stand for election.') }];
}

// ------------------------------------------------------------------ ruling (version 44)

/** Version 44 (round 17, #107): ruling is something to do. A ruler chosen away from court is crowned when they come
 * (the way there is shown), holds court once a day to hear a petition drawn for the realm (granting it costs coin and is
 * news across the realm; refusing costs nothing), is greeted by title, and is told before the choosing that ends the
 * term, with the way back to stand again. Nothing here reads a fight. */
export const RULE_V = 44;
/** Version 46 (round 18, #152): the crowning waited at court while each walk there was cut short by sights, and hold
 * court never came. A ruler's day (the crowning, standing again, holding court) is now kept (offered however often) and
 * taken before strangers and sights. */
export const REIGN_V = 46;
/** Days before the choosing that ends a term when the ruler is told, and the way to stand again is offered. */
export const TERM_WARN_DAYS = 4;
/** Petitions a court hears (phrases rule.petition.<n>), and what granting one costs: a base and a step per petition. */
export const PETITIONS = 5, PETITION_COST = 6;
const phrase = (c: GameContext, id: string, fill: Record<string, string>) => Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '');
const realmOfId = (c: GameContext, id: string) => { const [bx, by] = id.split(',').map(Number) as [number, number]; return c.world.society.realmAt(bx, by); };
/** The realm the player rules and its honours, while they rule. */
function reign(c: GameContext): { R: Realm; H: Resolved<HonourDef> | undefined; title: string } | null {
  if (!c.player.rules) return null;
  const R = realmOfId(c, c.player.rules), r = rulerNow(c, R);
  if (r.player !== c.player.id && r.consort !== c.player.id) return null;
  const H = honourOf(c, R);
  return { R, H, title: r.player === c.player.id ? r.title : H?.consort ?? 'consort' };
}
/** A chosen ruler's next choosing, and the days until it (null where the throne passes by heredity). */
function termEnd(c: GameContext, R: Realm, H: HonourDef | undefined): { k: number; d: number } | null {
  if (!H || H.succession === 'heredity' || rulerNow(c, R).player !== c.player.id) return null;
  const nx = c.chronicle.nextElection(R, today(c) + 1);
  return nx ? { k: nx.k, d: nx.day - today(c) } : null;
}
const days = (d: number) => (d <= 1 ? 'tomorrow' : 'in ' + d + ' days');
const stoodFor = (c: GameContext, R: Realm, k: number) => !!c.store.prop('throne:' + R.id, 'stand:' + k + ':' + c.player.id);

/** Each turn: the crowning at court, and the end of a term told once before it comes. */
function ruling(c: GameContext): Line[] {
  const p = me(c), out: Line[] = [];
  if (p.crown && !reign(c)) delete p.crown;
  const g = reign(c);
  if (!g) return out;
  if (p.crown && courtHere(c)?.id === g.R.id) {
    const end = termEnd(c, g.R, g.H);
    out.push({ t: 'event', s: phrase(c, 'rule.crowned', { title: p.crown.title, realm: g.R.name }) },
      { t: 'dim', s: phrase(c, 'rule.duties', { realm: g.R.name }) + (end ? ' ' + phrase(c, 'rule.term.when', { days: days(end.d) }) : '') });
    out.push(...journalAdd(c, 'rule', 'Crowned ' + p.crown.title + ' of ' + g.R.name + '.'));
    delete p.crown;
  }
  const end = termEnd(c, g.R, g.H);
  if (end && end.d <= TERM_WARN_DAYS && p.termTold !== end.k && !stoodFor(c, g.R, end.k)) {
    p.termTold = end.k;
    out.push({ t: 'event', s: phrase(c, 'rule.term', { title: g.title, realm: g.R.name, days: days(end.d) }) });
  }
  return out;
}

/** The way to the court of the realm ruled: a journey when far, a step when near. */
function toOwnCourt(c: GameContext, R: Realm, why: string): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0 || courtHere(c)?.id === R.id) return null;
  const spot = courtSpot(c, R), d = Math.abs(spot.x - x) + Math.abs(spot.y - y), name = 'the court of ' + R.name;
  if (d >= 3) {
    const cmd = 'travel to ' + name.toLowerCase();
    return { cmd, say: why + (spot.town ? ' It sits in ' + spot.town + ', ' : ' It lies ') + distWord(Math.max(Math.abs(spot.x - x), Math.abs(spot.y - y))) + ' to the ' + compass(spot.x - x, spot.y - y) + '. You could try: ' + cmd + '.' };
  }
  return offerToward(c, { id: 'court:' + R.id, name, x: spot.x, y: spot.y, type: 'settlement' }, why);
}
walkHooks.push((c) => {
  if (c.version < RULE_V) return [];
  const g = reign(c);
  if (!g) return [];
  const spot = courtSpot(c, g.R);
  return [{ name: 'the court of ' + g.R.name, at: spot.x + ',' + spot.y + ',0' }];
});

/** Today's petition at the court of the realm ruled: drawn for the realm and the day, naming a town near the seat. */
function petitionFor(c: GameContext, R: Realm): NonNullable<Ruling['petition']> {
  const day = today(c), n = 1 + Math.floor(draw(c.world.S, 'polity', R.id, 'petition:' + day) * PETITIONS);
  const [x, y] = c.pos(), towns = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && c.world.society.realmOf(...c.world.regionCoords(e.x, e.y)).id === R.id);
  const town = towns.length ? towns[Math.floor(draw(c.world.S, 'polity', R.id, 'petition-town:' + day) * towns.length)]!.name : c.world.regionName(...R.seat);
  return { day, n, town, cost: PETITION_COST * (1 + Math.floor(draw(c.world.S, 'polity', R.id, 'petition-cost:' + day) * 3)), cur: localCurrency(c) };
}

function audience(c: GameContext, i: Intent): Line[] {
  if (c.version < RULE_V) return say('There is nobody here to hear.');
  const g = reign(c), R = courtHere(c);
  if (!g) return say('Only a ruler holds court.');
  if (R?.id !== g.R.id) {
    const way = toOwnCourt(c, g.R, 'You hold court at the seat of ' + g.R.name + '.');
    return way ? [{ t: 'text', s: 'You hold court at the seat of ' + g.R.name + ', not here.' }, { t: 'suggest', s: way.say ?? 'You could try: ' + way.cmd + '.', opts: [way.cmd] }] : say('You hold court at the seat of ' + g.R.name + ', not here.');
  }
  const p = me(c), word = i.raw.toLowerCase();
  const pet = p.petition?.day === today(c) ? p.petition : undefined;
  if (pet && /\b(grant|refuse|deny|reject)/.test(word)) {
    delete p.petition;
    if (/\bgrant/.test(word)) {
      if (!pay(c, playerAccount(c.player.id), 'sink:largesse', pet.cost, pet.cur, 'petition ' + R.id + ' ' + pet.day)) {
        p.petition = pet;
        return [{ t: 'text', s: phrase(c, 'rule.poor', { cost: money(pet.cost, pet.cur) }) }, { t: 'suggest', s: 'You could try: refuse the petition.', opts: ['refuse the petition'] }];
      }
      recordDeed(c, 'grant-petition', 'the people of ' + pet.town);
      return [{ t: 'event', s: phrase(c, 'rule.granted', { town: pet.town, cost: money(pet.cost, pet.cur) }) }, ...journalAdd(c, 'rule', 'Granted a petition from ' + pet.town + '.')];
    }
    return say(phrase(c, 'rule.refused', { town: pet.town }));
  }
  if (pet) return [{ t: 'text', s: phrase(c, 'rule.petition.' + pet.n, { town: pet.town, cost: money(pet.cost, pet.cur) }) }, { t: 'suggest', s: 'You could try: grant the petition, or refuse the petition.', opts: ['grant the petition', 'refuse the petition'] }];
  if (p.courtDay === today(c)) return say(phrase(c, 'rule.heard', {}));
  p.courtDay = today(c);
  const P = p.petition = petitionFor(c, R);
  c.player.turn += 1;
  return [{ t: 'event', s: phrase(c, 'rule.hall', { title: g.title }) }, { t: 'text', s: phrase(c, 'rule.petition.' + P.n, { town: P.town, cost: money(P.cost, P.cur) }) },
    { t: 'suggest', s: 'You could try: grant the petition, or refuse the petition.', opts: ['grant the petition', 'refuse the petition'] }];
}

/** Version 51 (#352): petitioners call a ruler back to the hall only from within HALL_REACH rooms of it. */
export const HALL_NEAR_V = 51, HALL_REACH = 24;
// a ruler's day: to court for a crowning or to stand again before the term ends, and at court, to hold it
function rulersDay(c: GameContext): Offer | null {
  if (c.version < RULE_V) return null;
  const g = reign(c), p = me(c);
  if (!g) return null;
  const end = termEnd(c, g.R, g.H);
  const here = courtHere(c)?.id === g.R.id;
  if (end && end.d <= TERM_WARN_DAYS && !stoodFor(c, g.R, end.k)) {
    if (here) return { cmd: 'stand for election', keep: true, say: phrase(c, 'rule.term', { title: g.title, realm: g.R.name, days: days(end.d) }) + ' You could try: stand for election.' };
    return toOwnCourt(c, g.R, phrase(c, 'rule.term', { title: g.title, realm: g.R.name, days: days(end.d) }));
  }
  if (p.crown) return toOwnCourt(c, g.R, phrase(c, 'rule.await', { realm: g.R.name }));
  if (here && p.courtDay !== today(c)) return { cmd: 'hold court', keep: true, say: phrase(c, 'rule.offer', { realm: g.R.name }) + ' You could try: hold court.' };
  // version 46: away from court by day, with the day's court not yet held, the way back to hear the petitioners
  // version 51 (#352): only from within a day's journey, and not while a job is about to run out (round 29 called a
  // ruler 60 rooms back to the hall fourteen times, between jobs with a day left)
  if (c.version >= REIGN_V && !here && p.courtDay !== today(c) && c.phase() !== 'night') {
    if (c.version >= HALL_NEAR_V) {
      const spot = courtSpot(c, g.R), [x, y] = c.pos();
      if (Math.max(Math.abs(spot.x - x), Math.abs(spot.y - y)) > HALL_REACH) return null;
      if ((c.player.quests ?? []).some((q) => q.state === 'open' && (q.warned || q.until - c.clock.now() <= realMsFor(24 * 60)))) return null;
    }
    return toOwnCourt(c, g.R, phrase(c, 'rule.offer', { realm: g.R.name }));
  }
  return null;
}
nextHooks.push((c) => (c.version >= REIGN_V ? null : rulersDay(c)));
readyHooks.push((c) => { if (c.version < REIGN_V) return null; const o = rulersDay(c); return o ? { ...o, keep: true } : null; });

// version 47 (#225): a stranger who has heard of the player's good deeds greets them by it (after a title, which comes first)
const fameGreet = (c: GameContext, a: Actor): string | null => {
  if (c.version < FAME_V || !a.person || fameHere(c) < FAMED) return null;
  const o = c.registry.get<{ id: string; options: string[] }>('phrases', 'fame.greet')?.options ?? [];
  return o.length ? o[[...a.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % o.length]! : null;
};
// a ruler in their own realm is greeted by title, not as a stranger; someone of rank by their rank
greetHooks.push((c, a) => {
  if (c.version < RULE_V || !a.person) return null;
  const R = realmHere(c);
  if (!R) return null;
  const g = reign(c);
  if (g && g.R.id === R.id) return phrase(c, 'greet.ruler', { title: g.title });
  const H = honourOf(c, R), rank = rankIn(c, R);
  return H && rank ? phrase(c, 'greet.rank', { title: rankTitle(H, rank) }) : null;
});
greetHooks.push(fameGreet);

// ------------------------------------------------------------------ hooks into other systems

// a rank halves fines in its realm
fineHooks.push((c, fine) => {
  if (!on(c)) return fine;
  const R = realmHere(c);
  return R && rankIn(c, R) > 0 ? Math.ceil(fine / 2) : fine;
});

// people greet you by your rank
talkHooks.push((c, a: Actor) => {
  if (!on(c) || !a.person) return [];
  const R = realmHere(c);
  if (!R) return [];
  const r = rulerNow(c, R);
  if (r.player === c.player.id || r.consort === c.player.id) return [{ t: 'npc', s: a.name + ' bows low before their ' + (r.player === c.player.id ? r.title : honourOf(c, R)?.consort ?? 'consort') + '.' }];
  const H = honourOf(c, R), rank = rankIn(c, R);
  return H && rank ? [{ t: 'npc', s: a.name + ' greets you as befits ' + (/^[aeiou]/i.test(rankTitle(H, rank)) ? 'an ' : 'a ') + rankTitle(H, rank) + '.' }] : [];
});

/** Version 51 (#432, from #315): each rank in a trade is a trial with a named master, judged another day (passed with
 * TRIAL_PASS on the `trial` stream by player, skill, rank and day), and the wage follows the rank held, RANK_EXTRA more
 * from journeyman on. */
export const TRIAL_V = 51, TRIAL_PASS = 0.75, RANK_EXTRA = 0.25;
type Trials = { trials?: Record<string, { rank: number; day: number }> };
// work raises you in a trade, and a rank in it raises the wage
workHooks.push((c, J, a, wage) => {
  if (!on(c)) return { wage, lines: [] };
  const p = me(c), lvl = skillLevel(c.registry, c.player, J.skill);
  const ranks = c.registry.all<TradeDef>('trades').filter((t) => t.level <= lvl).sort((x, y) => y.rank - x.rank);
  const T = ranks[0];
  if (!T) return { wage, lines: [] };
  const lines: Line[] = [];
  const word = c.registry.get<{ word: string } & { id: string }>('skills', J.skill)?.word ?? J.skill;
  if ((p.trades?.[J.skill] ?? 0) < T.rank) {
    // version 51 (#432): a rank is a trial: the one you work for sets it, and judges it another day (TRIAL_PASS)
    const trials = c.version >= TRIAL_V ? ((p as Trials).trials ??= {}) : undefined, tr = trials?.[J.skill], day = worldDay(c.clock.now());
    const first = a.name.split(/[ ,]/)[0]!, phr = (id: string) => c.registry.get<{ id: string; options: string[] } & import('../engine/packs.js').Entry>('phrases', id)?.options[0] ?? '';
    if (trials && (!tr || tr.rank !== T.rank)) { trials[J.skill] = { rank: T.rank, day }; lines.push({ t: 'npc', s: fill(phr('trade.trial'), { name: first, title: T.title, skill: word }) }); }
    else if (trials && tr && tr.day === day) { /* judged another day */ }
    else if (trials && draw(c.world.S, 'trial', c.player.id, J.skill + ':' + T.rank + ':' + day) >= TRIAL_PASS) lines.push({ t: 'npc', s: fill(phr('trade.trial.again'), { name: first, title: T.title }) });
    else {
      if (trials) delete trials[J.skill];
      (p.trades ??= {})[J.skill] = T.rank;
      lines.push({ t: 'npc', s: fill(T.line, { name: a.name, skill: word }) }, ...journalAdd(c, 'trade', 'Became ' + (T.title === 'apprentice' ? 'an ' : 'a ') + T.title + ' in ' + word + (trials ? ' under ' + first : '') + '.'));
    }
  }
  // (version 51: the wage follows the rank held, a quarter more from journeyman on)
  if (c.version >= TRIAL_V) {
    const held = c.registry.all<TradeDef>('trades').find((t) => t.rank === (p.trades?.[J.skill] ?? 0));
    return { wage: Math.round(wage * (1 + (held?.bonus ?? 0) + (held && held.rank >= 2 ? RANK_EXTRA : 0))), lines };
  }
  return { wage: Math.round(wage * (1 + T.bonus)), lines };
});

export const honoursSystem: System = {
  id: 'honours',
  description: 'Peaceful roads to power: honours, trades, chosen rulers and royal marriage (stage 11).',
  actions: { honours: (c) => honours(c), advance: (c) => advance(c), stand: (c, i) => standFor(c, i), pledge: (c) => pledge(c), guards: (c) => callGuards(c), propose: (c) => propose(c), audience },
  present,
  tick,
};

/** For tests: the seed's draw that answers a suit. */
export const suitDraw = (S: number, realm: string, n: number, pid: string, season: number) => draw(S, 'polity', realm, 'suit:' + n + ':' + pid + ':' + season);
