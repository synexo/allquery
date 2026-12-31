/**
 * The economy (stage 3): value from tags, local prices, currencies and payments.
 *
 * - Worth is worked out from a thing's tags (packs/values), its kind's own
 *   value, and what it does (weapon, armour, food), so a new pack's items get
 *   sensible prices with no price list.
 * - Prices are local: worth times the scarcity of that kind where the shop is,
 *   with a small drift on the shop's own stream. A shop always buys below the
 *   price it sells at (a test checks every shop and kind).
 * - Each genre issues its own currency (its costume's word). Money moves only
 *   by `pay` deltas: it appears from named faucets, leaves through sinks, and
 *   no other account can go below zero, so nothing is paid twice.
 */
import { priceMultHere } from './regionals.js';
import type { GameContext } from './game.js';
import type { Registry } from './packs.js';
import type { GenreDef, KindDef, ValueDef } from './types.js';
import { InsufficientFunds } from './deltas.js';
import { draw } from './streams.js';

export const playerAccount = (id: string) => 'player:' + id;
export const actorAccount = (id: string) => 'actor:' + id;
/** The money a new character carries, from the 'start' faucet, once. */
export const START_PURSE = 20;

export function currencyOf(reg: Registry, genre: string | undefined | null): string {
  return (genre ? reg.get<GenreDef>('genres', genre)?.costumes.currency : undefined) ?? 'coin';
}

/**
 * The money of the place a player stands (stage 4): in version 4 games and
 * regions each realm issues its own (named for the realm), elsewhere the
 * genre's. `genre` is the fallback for older places.
 */
export function localCurrency(c: GameContext, genre?: string | null, x?: number, y?: number): string {
  const [px, py, pz] = c.pos();
  const ax = x ?? px, ay = y ?? py;
  if (c.version >= 4 && c.world.regionOf(ax, ay).v >= 4) return c.world.society.realmOf(...c.world.regionCoords(ax, ay)).currency;
  return currencyOf(c.registry, genre ?? c.world.room(ax, ay, x === undefined ? pz : 0).genre);
}

/** A thing's base worth, from its tags and what it does. */
export function worth(reg: Registry, K: KindDef, tags: string[]): number {
  const vals = new Map(reg.all<ValueDef>('values').map((v) => [v.tag, v.value]));
  let w = K.value ?? 0;
  for (const t of new Set([...(K.tags ?? []), ...tags])) w += vals.get(t) ?? 0;
  if (K.weapon) w += K.weapon.damage * 3 + (K.weapon.ranged ? 4 : 0);
  if (K.armour) w += Object.values(K.armour).reduce((a, b) => a + b, 0) * 4;
  if (K.nourish) w += Math.ceil(((K.nourish.hunger ?? 0) + (K.nourish.thirst ?? 0)) / 10) + (K.nourish.heal ?? 0);
  return Math.max(1, Math.round(w));
}

/**
 * How scarce a kind is at a shop: cheap where it is made or found, dear where
 * it is strange to the genre. Drift comes from the shop's own price stream.
 */
/**
 * Version 6 and later: systems that move prices where the player stands (production chains: a town short of
 * metal pays more for it). Each returns a multiplier, 1 when it has nothing to say.
 */
export const priceHooks: ((c: GameContext, K: KindDef) => number)[] = [];

export function scarcity(c: GameContext, shopId: string, K: KindDef, madeHere: string[]): number {
  let s = 1;
  if (madeHere.includes(K.id)) s = 0.7;
  const [x, y] = c.pos();
  const g = c.world.room(x, y, 0).genre;
  if (g === 'high-fantasy' && (K.tags ?? []).includes('tech')) s = 1.5;
  if (g === 'post-apocalypse' && (K.tags ?? []).includes('magic')) s = 1.5;
  // version 5: a regional event (a crowning, uproar, a beast slain) moves prices for a while
  const later = c.version >= 6 ? priceHooks.reduce((m, h) => m * h(c, K), 1) : 1;
  return s * (0.9 + 0.2 * draw(c.world.S, 'price', shopId, K.id)) * (c.version >= 5 ? priceMultHere(c) : 1) * later;
}

/** The price a shop sells at and the price it buys at. Buying is always below selling. */
export function prices(base: number, scarce: number, opinion: number): { sell: number; buy: number } {
  const mood = Math.max(-0.15, Math.min(0.15, opinion / 100));
  const sell = Math.max(2, Math.ceil(base * scarce * (1.3 - mood)));
  const buy = Math.min(sell - 1, Math.floor(base * scarce * (0.5 + mood)));
  return { sell, buy: Math.max(0, buy) };
}

/** Move money. Returns false (and changes nothing) if the payer hasn't got it. */
/** What a foreign coin is worth here: this many of it buy one of the local coin (a money changer's cut). */
export const EXCHANGE = 1.25;
/** Generator v35: coin is coin. A price can be paid from every currency in the purse together, foreign ones changed at EXCHANGE. */
export const COIN_V = 35;
/** Version 46 (round 17, #100): the purse is said after any turn that changed it, and in status, as one sum in the coin
 * of where you stand, other coin counted at the changer's rate (`worthIn`, the sum destinies count). */
export const PURSE_V = 46;
/** The purse as one sum here, as a sentence ("Your purse comes to 64 chits all told."). */
export function purseTold(c: GameContext, id = 'purse.told'): string {
  const cur = localCurrency(c), n = worthIn(c, playerAccount(c.player.id), cur);
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? 'Your purse comes to {money} all told.';
  return ph.replace('{money}', money(n, cur));
}

/** Toward a 10, second plan, item 4: the purse after a payment is said only when it has moved by PURSE_MOVE (a tenth, at
 * least PURSE_MIN coin) since it was last said, or PURSE_AGAIN turns have gone by (584 purse lines in a 5,000-turn run,
 * in four currencies as the player crossed realms). Notes what it says on the player. */
export const PURSE_QUIET_V = 51, PURSE_MOVE = 0.1, PURSE_MIN = 10, PURSE_AGAIN = 60;
export function purseWorthSaying(c: GameContext): boolean {
  if (c.version < PURSE_QUIET_V) return true;
  const cur = localCurrency(c), n = worthIn(c, playerAccount(c.player.id), cur), t = c.player.turn ?? 0;
  const p = c.player as { purseSaid?: { cur: string; n: number; t: number } }, was = p.purseSaid;
  const say = !was || t - was.t >= PURSE_AGAIN || (was.cur === cur && Math.abs(n - was.n) >= Math.max(PURSE_MIN, was.n * PURSE_MOVE));
  if (say) p.purseSaid = { cur, n, t };
  return say;
}
/** Everything in a purse, in one currency: its own coin, and foreign coin as the changer would count it. Reads only. */
export function worthIn(c: GameContext, acct: string, cur: string): number {
  let n = 0;
  for (const [k, v] of Object.entries(c.store.purse(acct))) n += k === cur ? v : Math.floor(v / EXCHANGE);
  return n;
}

/**
 * Version 35: before a player pays for something and is short of the local coin, the changer makes up the
 * difference from their other currencies (largest first): foreign coin goes to `sink:exchange`, local coin comes
 * from `faucet:exchange`. Nothing changes unless all of it can be made up. Never between players.
 */
function changeFor(c: GameContext, from: string, to: string, amount: number, cur: string): void {
  if (c.version < COIN_V || from !== playerAccount(c.player.id) || to.startsWith('player:')) return;
  let short = amount - c.store.balance(from, cur);
  if (short <= 0 || worthIn(c, from, cur) < amount) return;
  const purse = Object.entries(c.store.purse(from)).filter(([k, v]) => k !== cur && v > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  for (const [k, v] of purse) {
    if (short <= 0) break;
    const get = Math.min(short, Math.floor(v / EXCHANGE));
    if (get <= 0) continue;
    c.record({ op: 'pay', from, to: 'sink:exchange', amount: Math.ceil(get * EXCHANGE), cur: k, why: 'change ' + cur });
    c.record({ op: 'pay', from: 'faucet:exchange', to: from, amount: get, cur, why: 'change ' + k });
    short -= get;
  }
}

export function pay(c: GameContext, from: string, to: string, amount: number, cur: string, why?: string, by?: string): boolean {
  if (amount <= 0) return true;
  changeFor(c, from, to, amount, cur);
  // version 4 notes the region each payment happened in, for the faucet and sink reports
  const at = c.version >= 4 ? (() => { const [x, y] = c.pos(); const [rx, ry] = c.world.regionCoords(x, y); return rx + ',' + ry; })() : null;
  try { c.record({ op: 'pay', from, to, amount, cur, ...(why ? { why } : {}), ...(at ? { at } : {}) }, by); return true; }
  catch (e) { if (e instanceof InsufficientFunds) return false; throw e; }
}

export const money = (n: number, cur: string) => n + ' ' + cur;

export interface FlowReport {
  /** Per currency and region ('rx,ry', or '?' before version 4): coin made by each faucet and destroyed by each sink. */
  rows: { cur: string; region: string; faucets: Record<string, number>; sinks: Record<string, number>; made: number; sunk: number; net: number }[];
  /** Coin in circulation per currency (made less sunk). */
  supply: Record<string, number>;
}

/**
 * Live faucet and sink reports (stage 4): where each currency is made and
 * destroyed, region by region, straight from the ledger. An economy is
 * healthy when sinks keep pace with faucets; the multi-year economy test and
 * the operator's report read this.
 */
export function flowReport(log: readonly { op: string }[], sinceT = -Infinity): FlowReport {
  const rows = new Map<string, FlowReport['rows'][number]>();
  const supply: Record<string, number> = {};
  for (const d of log) {
    if (d.op !== 'pay') continue;
    const m = d as unknown as { from: string; to: string; amount: number; cur: string; why?: string; at?: string; t?: number };
    const faucet = m.from.startsWith('faucet:'), sink = m.to.startsWith('sink:');
    if (!faucet && !sink) continue;
    supply[m.cur] = (supply[m.cur] ?? 0) + (faucet ? m.amount : 0) - (sink ? m.amount : 0);
    if ((m.t ?? 0) < sinceT) continue;
    const key = m.cur + '|' + (m.at ?? '?');
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { cur: m.cur, region: m.at ?? '?', faucets: {}, sinks: {}, made: 0, sunk: 0, net: 0 }));
    if (faucet) { r.faucets[m.from] = (r.faucets[m.from] ?? 0) + m.amount; r.made += m.amount; }
    if (sink) { r.sinks[m.to] = (r.sinks[m.to] ?? 0) + m.amount; r.sunk += m.amount; }
    r.net = r.made - r.sunk;
  }
  return { rows: [...rows.values()].sort((a, b) => (a.cur + a.region < b.cur + b.region ? -1 : 1)), supply };
}
