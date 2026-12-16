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
import { CROWN_V } from '../engine/chronicle.js';
import { SEASON_DAYS, worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { skillLevel } from '../engine/body.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { deedsOf, recordDeed, standings } from '../engine/rumours.js';
import { cap, fill } from '../engine/text.js';
import { courtHere, rulerNow } from './throne.js';
import { fineHooks, workHooks } from './society.js';
import { talkHooks } from './core.js';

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
type Ranked = { honours?: Record<string, number>; trades?: Record<string, number>; stood?: { realm: string; k: number }; wed?: { realm: string; n: number } };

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
export function weightOf(c: GameContext, R: Realm, H: HonourDef): number {
  const v = H.vote;
  return Math.round((v.standing ?? 0) * Math.max(0, standingIn(c, R)) + (v.rank ?? 0) * rankIn(c, R) + (v.trade ?? 0) * tradeRank(c));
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
  const score = weightOf(c, R, H);
  const key = 'stand:' + nx.k + ':' + c.player.id;
  const again = !!c.store.prop('throne:' + R.id, key);
  c.record({ op: 'set', id: 'throne:' + R.id, prop: key, value: { day: today(c), score, title } satisfies ThroneStand });
  me(c).stood = { realm: R.id, k: nx.k };
  c.player.turn += 2;
  if (!again) recordDeed(c, 'stand', 'to be ' + title + ' of ' + R.name);
  return [
    { t: 'event', s: again ? 'You put your name forward again, with all you have done since.' : 'Your name goes forward to ' + H.word + ', to be ' + title + ' of ' + R.name + '.' },
    { t: 'dim', s: 'The choosing is ' + (d <= 1 ? 'tomorrow' : 'in ' + d + ' days') + '. What you bring now is what counts: standing, rank' + (H.vote.trade ? ' and your trade' : '') + '. You will hear the count wherever you are.' },
  ];
}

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
  // a choosing the player stood in has been counted
  if (p.stood) {
    const R = realmById(p.stood.realm), E = c.chronicle.electionDay(R, p.stood.k);
    if (today(c) >= E) {
      const H = honourOf(c, R);
      const r = rulerNow(c, R, E);
      delete p.stood;
      if (r.player === c.player.id && r.how === 'elected') {
        c.player.rules = R.id;
        recordDeed(c, 'elected', r.title + ' of ' + R.name);
        out.push({ t: 'event', s: 'News from ' + R.name + ': ' + (H?.word ?? 'the choosing') + ' has chosen you. You are ' + r.title + ' of ' + R.name + ' until the next choosing.' });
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
      out.push({ t: 'text', s: 'Your time as ruler of ' + R.name + ' is over. ' + cap(r.name) + ' holds the throne now.' });
    }
  }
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

// work raises you in a trade, and a rank in it raises the wage
workHooks.push((c, J, a, wage) => {
  if (!on(c)) return { wage, lines: [] };
  const p = me(c), lvl = skillLevel(c.registry, c.player, J.skill);
  const ranks = c.registry.all<TradeDef>('trades').filter((t) => t.level <= lvl).sort((x, y) => y.rank - x.rank);
  const T = ranks[0];
  if (!T) return { wage, lines: [] };
  const lines: Line[] = [];
  if ((p.trades?.[J.skill] ?? 0) < T.rank) {
    (p.trades ??= {})[J.skill] = T.rank;
    const word = c.registry.get<{ word: string } & { id: string }>('skills', J.skill)?.word ?? J.skill;
    lines.push({ t: 'npc', s: fill(T.line, { name: a.name, skill: word }) }, ...journalAdd(c, 'trade', 'Became ' + (T.title === 'apprentice' ? 'an ' : 'a ') + T.title + ' in ' + word + '.'));
  }
  return { wage: Math.round(wage * (1 + T.bonus)), lines };
});

export const honoursSystem: System = {
  id: 'honours',
  description: 'Peaceful roads to power: honours, trades, chosen rulers and royal marriage (stage 11).',
  actions: { honours: (c) => honours(c), advance: (c) => advance(c), stand: (c, i) => standFor(c, i), propose: (c) => propose(c) },
  present,
  tick,
};

/** For tests: the seed's draw that answers a suit. */
export const suitDraw = (S: number, realm: string, n: number, pid: string, season: number) => draw(S, 'polity', realm, 'suit:' + n + ':' + pid + ':' + season);
