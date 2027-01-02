/**
 * The core loop, item 3 (generator v51): a holding of the player's own.
 *
 * Late in a long run coin piled up with nothing to spend it on, and nothing the player owned grew by their choices. A
 * holding is a project of their own: behind a house of theirs in a town of the home country (or the home of the one they
 * married), it starts as a garden and a shed, grows into a workshop with a hired hand, then a stall in the square. Each step
 * costs coin (to `sink:holding`) and brings in more each day, collected when the player is back there (`faucet:holding`,
 * once a day by key, at most HOLD_DAYS days at a time). Now and then it throws up a problem to answer (a leaking roof, the
 * hand wanting more pay, the rival undercutting the stall, things going missing at night): each a scene with its own
 * choices (systems/decks.ts `holding.*`), and left unanswered it costs the holding for a while. The family lives in it.
 *
 * Everything here is the player's own record (`player.holding`); the hand is one of the town's cast, who likes or dislikes
 * how they are treated through the opinion number only. Nothing here reads or changes a creature (Nemesis rules hold), and
 * the rival is never a foe.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import { timelessTurn } from '../engine/game.js';
import { readyHooks, type Offer } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { cap, fill } from '../engine/text.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { like, opinion } from '../engine/opinion.js';
import { journalAdd } from '../engine/life.js';
import { personNow } from '../engine/generations.js';
import { circuitDrawn, type Circuit } from './circuit.js';
import { castTown, wordings, wordingOf, WORDS_V } from './cast.js';
import { nearestHouse } from './homes.js';
import { effHooks, placeScenes } from './scenes.js';
import { dayHooks, dayOn, type Plan } from './day.js';

export const HOLDING_V = 51;
/** What each step of a holding costs, and what it brings in a day (before the hand's wage). */
export const HOLD_COST = [0, 40, 90, 180], HOLD_INCOME = [0, 2, 5, 9];
/** The level from which a hand works the holding, and the wage they start at, a day. */
export const HAND_LEVEL = 2, HAND_WAGE = 1;
/** Days of income collected at once at most; days between two problems at least, the chance of one on a day after that,
 * and the days one waits to be answered before it costs the holding. */
export const HOLD_DAYS = 7, PROBLEM_GAP = 2, PROBLEM_CHANCE = 0.6, PROBLEM_LAPSE = 2;
/** The coin kept in hand beyond the price before starting or growing a holding is offered (the price times this). */
export const HOLD_SPARE = 2;

type Problem = 'leak' | 'hand' | 'rival' | 'thief';
interface Mod { d: number; until: number }
interface Holding { at: string; town: string; level: number; built: number; hand?: string; wage?: number; paid: number; mods?: Mod[];
  problem?: { kind: Problem; day: number }; probDay?: number; lastKind?: Problem; lock?: number; quit?: boolean; told?: number; income?: number }

const on = (c: GameContext) => c.version >= HOLDING_V && !timelessTurn();
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const P = (c: GameContext) => c.player as { holding?: Holding; household?: { spouse?: { actor: string; at: string; name: string }; children?: unknown[] } };
const raw = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options;
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}, n = 0) => {
  // (the content round, step 9: a line with more ways to say it is said a fresh way each time)
  if (c.version >= WORDS_V && n === 0 && raw(c, id + '.more')) { const w = wordings(c, id)!; return cap(fill(w[wordingOf(c, id, w.length)]!, f)); }
  const o = raw(c, id); return o ? cap(fill(o[n % o.length]!, f)) : '';
};
const first = (s: string) => s.split(/[ ,]/)[0]!;
const actorAt = (c: GameContext, id: string) => {
  const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
  const a = c.world.room(at[0], at[1], 0).actor;
  return a && a.id === id ? personNow(c, a) : null;
};
const townName = (c: GameContext, at: string) => { const [x, y] = at.split(',').map(Number) as [number, number]; return c.world.places.settlementAt(x, y)?.s.name ?? 'town'; };

/** The holding, once started. */
export const holdingOf = (c: GameContext): Readonly<Holding> | undefined => (c.version >= HOLDING_V ? P(c).holding : undefined);
/** Where a holding could be started: a house of the player's in a town of the home country, else the home of the one they
 * married (a town of the home country too). */
export function holdingBase(c: GameContext, C = circuitDrawn(c)): { at: string; town: string } | null {
  if (!C) return null;
  const inC = (at: string) => { const [x, y] = at.split(',').map(Number) as [number, number]; const s = c.world.places.settlementAt(x, y)?.s; return s && C.towns.some((t) => t.id === s.id) ? s.id : null; };
  const h = nearestHouse(c), ht = h ? inC(h[1]) : null;
  if (h && ht) return { at: h[1], town: ht };
  const sp = P(c).household?.spouse, st = sp ? inC(sp.at) : null;
  return sp && st ? { at: sp.at, town: st } : null;
}
const low = (t: string) => t.replace(/^./, (x) => x.toLowerCase());
const levelWord = (c: GameContext, n: number) => low(phrase(c, 'holding.level.' + n)) || 'the holding';
/** What the holding brings in on a day, after the hand's wage and whatever is costing or helping it then. */
function netOn(H: Holding, d: number): number {
  const mods = (H.mods ?? []).filter((m) => m.until >= d).reduce((a, m) => a + m.d, 0);
  return Math.max(0, HOLD_INCOME[H.level]! + mods - (H.hand ? H.wage ?? HAND_WAGE : 0));
}
const mod = (c: GameContext, H: Holding, d: number, days: number) => { (H.mods ??= []).push({ d, until: today(c) + days }); H.mods = H.mods.filter((m) => m.until >= today(c)); };
/** Someone of the town to work the holding: of its cast, not the rival and not the one married. */
function handFor(c: GameContext, C: Circuit, town: string, not?: string): string | undefined {
  const sp = P(c).household?.spouse?.actor;
  const f = C.cast.filter((id) => id !== C.rival && id !== sp && id !== not && castTown(c, C, id)?.id === town && actorAt(c, id));
  return f[Math.floor(draw(c.world.S, 'holding', c.player.id, 'hand:' + town + ':' + today(c)) * Math.max(1, f.length))];
}
/** Who a problem's scene is played with: the hand, else the one married, else the town's first of the cast. */
function whoFor(c: GameContext, C: Circuit, H: Holding, k: Problem): string | undefined {
  if (k === 'hand') return H.hand;
  return H.hand ?? P(c).household?.spouse?.actor ?? handFor(c, C, H.town);
}

function tick(c: GameContext): Line[] {
  const H = P(c).holding;
  if (!on(c) || !H) return [];
  const C = circuitDrawn(c), d = today(c), out: Line[] = [], f = { town: townName(c, H.at), what: levelWord(c, H.level) };
  if (!C) return [];
  // the hand, treated badly, has gone
  if (H.quit && H.hand) {
    const a = actorAt(c, H.hand);
    out.push({ t: 'event', s: phrase(c, 'holding.quit', { ...f, who: a ? first(a.name) : 'your hand' }) });
    H.hand = handFor(c, C, H.town, H.hand); H.wage = HAND_WAGE; H.quit = false;
    if (H.hand) { const b = actorAt(c, H.hand); out.push({ t: 'event', s: phrase(c, 'holding.hired', { ...f, who: b ? first(b.name) : 'someone' }) }); }
  }
  // a problem left unanswered costs the holding for a while
  if (H.problem && d - H.problem.day >= PROBLEM_LAPSE) {
    const k = H.problem.kind;
    if (k === 'leak') mod(c, H, -2, 4); else if (k === 'thief') mod(c, H, -3, 2); else if (k === 'rival') mod(c, H, -2, 4); else if (H.hand) { like(c, H.hand, -3); if (opinion(c, H.hand) < 0) H.quit = true; }
    out.push({ t: 'event', s: phrase(c, 'holding.lapse.' + k, f) });
    delete H.problem;
  }
  // a new problem, now and then
  if (!H.problem && d - (H.probDay ?? -1e9) >= PROBLEM_GAP && draw(c.world.S, 'holding', c.player.id, 'problem:' + d) < PROBLEM_CHANCE) {
    const ks: Problem[] = ['leak', ...(H.lock !== undefined && H.lock >= d ? [] : ['thief' as const]), ...(H.hand ? ['hand' as const] : []), ...(C.rival && C.rival !== P(c).household?.spouse?.actor && H.level >= 2 ? ['rival' as const] : [])];
    const pick = ks.filter((k) => k !== H.lastKind);
    const k = pick[Math.floor(draw(c.world.S, 'holding', c.player.id, 'kind:' + d) * pick.length)] ?? ks[0]!;
    H.problem = { kind: k, day: d }; H.probDay = d; H.lastKind = k;
    const who = whoFor(c, C, H, k), a = who ? actorAt(c, who) : null;
    const here = c.key() === H.at;
    if (!here) out.push({ t: 'event', s: phrase(c, 'holding.word.' + k, { ...f, who: a ? first(a.name) : 'someone' }) });
  }
  return out;
}

/** At the holding: what it brought in since last time, and how it looks (the family lives in it). */
function present(c: GameContext): Line[] {
  const H = P(c).holding;
  if (!on(c) || !H || c.key() !== H.at) return [];
  const d = today(c), out: Line[] = [], cur = localCurrency(c);
  const sp = P(c).household?.spouse, kids = (P(c).household?.children ?? []).length;
  const hand = H.hand ? actorAt(c, H.hand) : null;
  const f = { town: townName(c, H.at), what: levelWord(c, H.level), spouse: sp ? first(sp.name) : '', who: hand ? first(hand.name) : '' };
  if (d > H.paid) {
    let sum = 0;
    for (let k = Math.max(H.paid + 1, d - HOLD_DAYS + 1); k <= d; k++) sum += netOn(H, k);
    const days = Math.min(HOLD_DAYS, d - H.paid);
    H.paid = d;
    if (sum > 0 && !c.store.paidOnce('faucet:holding', playerAccount(c.player.id), 'holding ' + c.player.id + ' ' + d)) {
      pay(c, 'faucet:holding', playerAccount(c.player.id), sum, cur, 'holding ' + c.player.id + ' ' + d);
      H.income = (H.income ?? 0) + sum;
      out.push({ t: 'event', s: phrase(c, 'holding.income', { ...f, coin: money(sum, cur), days: String(days) + (days === 1 ? ' day' : ' days') }) });
    } else out.push({ t: 'event', s: phrase(c, 'holding.nothing', f) });
  }
  if ((H.told ?? -1) !== d) {
    H.told = d;
    out.push({ t: 'dim', s: phrase(c, 'holding.here.' + H.level + (hand ? '.hand' : ''), f) + (sp ? ' ' + phrase(c, kids ? 'holding.family.kids' : 'holding.family', f) : '') });
  }
  return out;
}

// a problem at the holding is a scene there, with the hand, the one married or someone of the town
placeScenes.push((c) => {
  const H = P(c).holding, C = circuitDrawn(c);
  if (!on(c) || !H?.problem || !C || c.key() !== H.at) return null;
  const who = whoFor(c, C, H, H.problem.kind);
  return who ? { id: 'holding:' + H.problem.kind + ':' + H.problem.day, deck: 'holding.' + H.problem.kind, who, town: H.town } : null;
});
// what an answer does to the holding
effHooks.push((c, e, who) => {
  const H = P(c).holding;
  if (!e.hold || !H) return;
  const d = today(c);
  switch (e.hold) {
    case 'leak': mod(c, H, -2, 4); break;
    case 'raise': H.wage = (H.wage ?? HAND_WAGE) + 1; break;
    case 'refuse': if (H.hand && opinion(c, H.hand) < 0) H.quit = true; break;
    case 'cut': mod(c, H, -1, 5); break;
    case 'hold': mod(c, H, -3, 3); break;
    case 'outdo': mod(c, H, 2, 5); break;
    case 'caught': H.lock = d + 8; break;
    case 'lock': H.lock = d + 10; break;
    case 'lost': mod(c, H, -3, 2); break;
  }
  if (H.hand === who && e.hold === 'refuse' && opinion(c, who) < 0) H.quit = true;
  delete H.problem;
});

/** `holding` says how the holding stands; `start a holding`, `improve holding` grow it (standing there). */
function holdingAct(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return [{ t: 'text', s: 'You have no holding.' }];
  const C = circuitDrawn(c), H = P(c).holding, cur = localCurrency(c);
  const grow = /\b(start|improve|build|expand|grow|up)\b/i.test(i.raw);
  if (!grow) {
    if (!H) { const b = holdingBase(c, C); return [{ t: 'text', s: b ? phrase(c, 'holding.none.base', { town: townName(c, b.at), price: money(HOLD_COST[1]!, cur) }) : phrase(c, 'holding.none') }]; }
    const hand = H.hand ? actorAt(c, H.hand) : null;
    const f = { town: townName(c, H.at), what: levelWord(c, H.level), coin: money(netOn(H, today(c)), cur), who: hand ? first(hand.name) : '', next: H.level < 3 ? levelWord(c, H.level + 1) : '', price: H.level < 3 ? money(HOLD_COST[H.level + 1]!, cur) : '' };
    return [{ t: 'text', s: phrase(c, 'holding.status', f) + (hand ? ' ' + phrase(c, 'holding.status.hand', f) : '') + (H.problem ? ' ' + phrase(c, 'holding.status.problem.' + H.problem.kind, f) : '') + (H.level < 3 ? ' ' + phrase(c, 'holding.status.next', f) : '') }];
  }
  const b = H ? { at: H.at, town: H.town } : holdingBase(c, C);
  if (!b || !C) return [{ t: 'text', s: phrase(c, 'holding.none') }];
  if (c.key() !== b.at) return [{ t: 'suggest', s: phrase(c, 'holding.there', { town: townName(c, b.at) }), opts: [] }];
  const level = (H?.level ?? 0) + 1;
  if (level > 3) return [{ t: 'text', s: phrase(c, 'holding.full', { town: townName(c, b.at) }) }];
  const price = HOLD_COST[level]!;
  if (worthIn(c, playerAccount(c.player.id), cur) < price) return [{ t: 'text', s: phrase(c, 'holding.poor', { price: money(price, cur), what: levelWord(c, level) }) }];
  if (!pay(c, playerAccount(c.player.id), 'sink:holding', price, cur, 'holding ' + level)) return [{ t: 'text', s: phrase(c, 'holding.poor', { price: money(price, cur), what: levelWord(c, level) }) }];
  const N: Holding = H ?? { at: b.at, town: b.town, level: 0, built: today(c), paid: today(c) };
  P(c).holding = N;
  N.level = level;
  N.paid = Math.max(N.paid, today(c));
  const out: Line[] = [{ t: 'event', s: phrase(c, 'holding.built.' + level, { town: townName(c, b.at), price: money(price, cur) }) }];
  if (level >= HAND_LEVEL && !N.hand) {
    N.hand = handFor(c, C, N.town); N.wage = HAND_WAGE;
    const a = N.hand ? actorAt(c, N.hand) : null;
    if (a) { like(c, a.id, 3); out.push({ t: 'event', s: phrase(c, 'holding.hired', { town: townName(c, b.at), who: first(a.name) }) }); }
  }
  out.push(...journalAdd(c, 'holding', phrase(c, 'holding.journal.' + level, { town: townName(c, b.at) })));
  return out;
}

// standing where the holding is (or could be), with coin to spare: start it, or grow it
readyHooks.push((c): Offer | null => {
  if (!on(c) || c.pos()[2] !== 0) return null;
  const H = P(c).holding;
  const b = H ? { at: H.at } : holdingBase(c);
  if (!b || c.key() !== b.at) return null;
  const level = (H?.level ?? 0) + 1, cur = localCurrency(c);
  if (level > 3 || worthIn(c, playerAccount(c.player.id), cur) < HOLD_COST[level]! * HOLD_SPARE) return null;
  const cmd = H ? 'improve holding' : 'start a holding';
  return { cmd, about: 'holding', note: 'it costs ' + money(HOLD_COST[level]!, cur), say: phrase(c, H ? 'holding.offer.grow' : 'holding.offer.start', { what: levelWord(c, level), price: money(HOLD_COST[level]!, cur), coin: money(HOLD_INCOME[level]!, cur) }) };
});
// a day on the holding: a problem waiting, income piling up, or the next step within reach
dayHooks.push((c): Plan | null => {
  const H = P(c).holding;
  if (!on(c) || !H || !dayOn(c) || c.key() === H.at) return null;
  const cur = localCurrency(c), d = today(c);
  const why = low(H.problem ? phrase(c, 'holding.why.' + H.problem.kind) : d - H.paid >= 2 ? phrase(c, 'holding.why.income') : H.level < 3 && worthIn(c, playerAccount(c.player.id), cur) >= HOLD_COST[H.level + 1]! * HOLD_SPARE ? phrase(c, 'holding.why.grow', { what: levelWord(c, H.level + 1) }) : '');
  if (!why) return null;
  const home = P(c).household?.spouse?.at === H.at;
  return { kind: 'holding', label: low(phrase(c, 'day.plan.holding', { town: townName(c, H.at), why })), to: home ? 'home' : 'my house', at: H.at, cmd: home ? 'travel to home' : 'travel to my house' };
});

export const holdingSystem: System = {
  id: 'holding',
  description: 'A holding of your own (version 51): a garden, a workshop, a stall, that costs, brings in and has its problems.',
  actions: { holding: holdingAct },
  tick,
  present,
};
