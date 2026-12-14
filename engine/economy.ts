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
export function scarcity(c: GameContext, shopId: string, K: KindDef, madeHere: string[]): number {
  let s = 1;
  if (madeHere.includes(K.id)) s = 0.7;
  const [x, y] = c.pos();
  const g = c.world.room(x, y, 0).genre;
  if (g === 'high-fantasy' && (K.tags ?? []).includes('tech')) s = 1.5;
  if (g === 'post-apocalypse' && (K.tags ?? []).includes('magic')) s = 1.5;
  return s * (0.9 + 0.2 * draw(c.world.S, 'price', shopId, K.id));
}

/** The price a shop sells at and the price it buys at. Buying is always below selling. */
export function prices(base: number, scarce: number, opinion: number): { sell: number; buy: number } {
  const mood = Math.max(-0.15, Math.min(0.15, opinion / 100));
  const sell = Math.max(2, Math.ceil(base * scarce * (1.3 - mood)));
  const buy = Math.min(sell - 1, Math.floor(base * scarce * (0.5 + mood)));
  return { sell, buy: Math.max(0, buy) };
}

/** Move money. Returns false (and changes nothing) if the payer hasn't got it. */
export function pay(c: GameContext, from: string, to: string, amount: number, cur: string, why?: string, by?: string): boolean {
  if (amount <= 0) return true;
  try { c.record({ op: 'pay', from, to, amount, cur, ...(why ? { why } : {}) }, by); return true; }
  catch (e) { if (e instanceof InsufficientFunds) return false; throw e; }
}

export const money = (n: number, cur: string) => n + ' ' + cur;
