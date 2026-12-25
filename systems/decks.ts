/**
 * Scene decks (generator v51, phase 3 of the tap curator, docs/tap-curator.md).
 *
 * A deck is a kind of scene: who it is played with (one of the home country's cast, the rival, the spouse or the one being
 * courted), where it fits (a destiny and its acts, a household, any player), and its beats: the ways to answer each, as
 * `choose <word>` taps or a real command, and what each answer changes. Pure data; systems/scenes.ts plays them.
 *
 * Every answer changes someone or something: how a person feels (`like`, read by courtship, prices and greetings), a
 * skill practised, coin paid or owed back later, a deed people tell of, a place learned, a study made, someone pointed to,
 * a night closer to a child. A deck played once with someone is never played with them again; what came of it is shown the
 * next time the player comes back (`after`).
 *
 * Phrases: `deck.<id>.<beat>` (the setup), `deck.<id>.<beat>.ask`, `deck.<id>.<beat>.<word>` (and `.fail`), and
 * `deck.<id>.after.<word>` (and `.fail`, `.kept`, `.broken`). Pieces and setbacks fall back to their destiny's words.
 */
import type { DestinyId } from './destiny.js';

export interface Eff {
  /** Opinion of the one the scene is with, of the rival, of the spouse, of the one courted. */
  like?: number; rival?: number; spouse?: number; courted?: number;
  /** Coin paid now (a sink when negative, `faucet:scene` once when positive); coin paid back when the aftermath is seen. */
  coin?: number; later?: number;
  /** A skill practised: `trade` is the player's own trade, `craft` craft. */
  practise?: [string, number];
  /** A deed people tell of. */
  deed?: string;
  /** A point at the count, for a name standing at a choosing (power's campaign). */
  stand?: boolean;
  /** Days sooner for lineage's child. */
  sooner?: number;
  /** Someone of the home country with work, pointed to (the way is shown as any person's is). */
  point?: boolean;
  /** Turns the answer takes. */
  turns?: number;
  /** A place near, told of. */
  learn?: boolean;
  /** A study made of the town's square (artistry). */
  study?: boolean;
  /** A day of courting lost to the rival. */
  wooLoss?: boolean;
  /** Word carried to someone in another town of the home country. */
  carry?: boolean;
  /** A town of the home country pointed to instead (the rival's undercut). */
  elsewhere?: boolean;
  /** Clears the rival's undercut in this town today. */
  clear?: boolean;
  /** Fatigue added. */
  tire?: number;
  /** The promise is judged at the aftermath: kept if work of this kind was done since (jobs, works of art). */
  promise?: 'job' | 'work';
  /** The one the scene is with has their want carried forward (systems/cast.ts). */
  want?: number;
}
export interface DOpt { w: string; eff: Eff; chance?: number; fail?: Eff; next?: string; cmd?: string }
export type Role = 'piece' | 'setback' | 'costly' | 'beat' | 'rival' | 'door';
export interface Deck {
  id: string; role: Role; d?: DestinyId;
  who: 'cast' | 'rival' | 'courted' | 'spouse';
  beats: Record<string, DOpt[]>;
  married?: boolean; unmarried?: boolean; childless?: boolean;
  /** The aftermath is seen in another town of the home country (goods sold there), not where it was played. */
  elsewhere?: boolean;
}

const piece = (d: DestinyId, w: string, eff: Eff): Deck => ({ id: 'piece.' + d, role: 'piece', d, who: 'cast', beats: { a: [{ w: 'ask', eff: { point: true, like: 2 } }, { w, eff }] } });
const setback = (d: DestinyId, outdo: Eff): Deck => ({ id: 'setback.' + d, role: 'setback', d, who: 'cast', beats: { a: [{ w: 'answer', eff: { rival: -3, like: 2 } }, { w: 'outdo', eff: outdo }, { w: 'shrug', eff: { rival: 2, like: -1 } }] } });

export const DECKS: Deck[] = [
  // ---- the set piece of each act, played in a square of the home country when the act opens
  piece('power', 'court', { like: 1, learn: true }),
  piece('skill', 'practise', { practise: ['trade', 1], turns: 2, like: 1 }),
  piece('lineage', 'home', { spouse: 2, courted: 2, like: 1 }),
  piece('wealth', 'count', { practise: ['trade', 1], like: 1 }),
  piece('renown', 'tell', { like: 3 }),
  piece('artistry', 'sketch', { study: true, practise: ['craft', 1], turns: 2 }),
  // ---- each act's setback, played, not told
  setback('power', { point: true, like: 1 }),
  setback('skill', { practise: ['trade', 2], turns: 3 }),
  setback('lineage', { spouse: 3, courted: 3 }),
  setback('wealth', { point: true, like: 1 }),
  setback('renown', { point: true, like: 1 }),
  setback('artistry', { practise: ['craft', 2], turns: 3 }),
  // ---- the costly choice of a destiny's last act (the dear way is a real command; waiting is the slow way)
  ...(['power', 'skill', 'lineage', 'wealth', 'renown', 'artistry'] as DestinyId[]).map((d): Deck => ({ id: 'costly.' + d, role: 'costly', d, who: 'cast', beats: { a: [{ w: 'wait', eff: { like: -1, practise: [d === 'artistry' ? 'craft' : 'trade', 1] } }] } })),
  // ---- beats: scenes that come round with different people of the home country
  { id: 'beat.power.petition', role: 'beat', d: 'power', who: 'cast', beats: { a: [
    { w: 'promise', eff: { like: 3, promise: 'job' } }, { w: 'speak', eff: { deed: 'speak-for', turns: 2, like: 2, want: 1 } }, { w: 'refuse', eff: { like: -2 } }] } },
  { id: 'beat.power.rumour', role: 'beat', d: 'power', who: 'cast', beats: { a: [
    { w: 'quash', eff: { rival: 1, like: 2 } }, { w: 'spread', eff: { rival: -4, like: -2 } }, { w: 'keep', eff: { like: 1 } }] } },
  { id: 'beat.skill.job', role: 'beat', d: 'skill', who: 'cast', beats: { a: [
    { w: 'careful', eff: { practise: ['trade', 2], turns: 3, like: 2, want: 1 } }, { w: 'quick', eff: { coin: 3, practise: ['trade', 1], turns: 1 } }, { w: 'decline', eff: { like: -1 } }] } },
  { id: 'beat.skill.question', role: 'beat', d: 'skill', who: 'cast', beats: {
    a: [{ w: 'show', eff: { practise: ['trade', 1], like: 3, turns: 2 }, next: 'b' }, { w: 'advise', eff: { like: 1 } }, { w: 'warn', eff: { like: -2 } }],
    b: [{ w: 'yes', eff: { like: 2 } }, { w: 'notyet', eff: { like: -1 } }] } },
  { id: 'beat.wealth.deal', role: 'beat', d: 'wealth', who: 'cast', elsewhere: true, beats: { a: [
    { w: 'buy', eff: { coin: -6, later: 10 } }, { w: 'haggle', chance: 0.55, eff: { coin: -4, later: 7 }, fail: { like: -1 } }, { w: 'pass', eff: { like: -1 } }] } },
  { id: 'beat.wealth.loan', role: 'beat', d: 'wealth', who: 'cast', beats: { a: [
    { w: 'lend', eff: { coin: -5, later: 7, like: 4 } }, { w: 'give', eff: { coin: -3, like: 6, deed: 'give', want: 1 } }, { w: 'refuse', eff: { like: -2 } }] } },
  { id: 'beat.renown.telling', role: 'beat', d: 'renown', who: 'cast', beats: { a: [
    { w: 'plain', eff: { like: 2 } }, { w: 'tall', chance: 0.5, eff: { deed: 'tall-tale', like: 1 }, fail: { like: -3 } }, { w: 'modest', eff: { like: 3 } }] } },
  { id: 'beat.renown.dare', role: 'beat', d: 'renown', who: 'cast', beats: { a: [
    { w: 'try', chance: 0.6, eff: { deed: 'feat', like: 2, tire: 10 }, fail: { like: -1, tire: 15 } }, { w: 'laugh', eff: { coin: -1, like: 2 } }] } },
  { id: 'beat.artistry.subject', role: 'beat', d: 'artistry', who: 'cast', beats: { a: [
    { w: 'study', eff: { study: true, practise: ['craft', 1], turns: 2, like: 3, want: 1 } }, { w: 'promise', eff: { like: 1, promise: 'work' } }, { w: 'decline', eff: { like: -1 } }] } },
  { id: 'beat.artistry.critic', role: 'beat', d: 'artistry', who: 'cast', beats: { a: [
    { w: 'listen', eff: { practise: ['craft', 1], like: 1 } }, { w: 'argue', chance: 0.5, eff: { like: 3 }, fail: { like: -3 } }, { w: 'thank', eff: { like: 1 } }] } },
  { id: 'beat.lineage.advice', role: 'beat', d: 'lineage', who: 'cast', unmarried: true, beats: { a: [
    { w: 'listen', eff: { courted: 3 } }, { w: 'laugh', eff: { like: 1 } }, { w: 'mind', eff: { like: -2 } }] } },
  { id: 'beat.lineage.neighbour', role: 'beat', d: 'lineage', who: 'cast', married: true, beats: { a: [
    { w: 'invite', eff: { like: 2, spouse: 2 } }, { w: 'help', eff: { like: 1, sooner: 1, turns: 2, want: 1 } }, { w: 'well', eff: { like: 1 } }] } },
  { id: 'beat.lineage.cradle', role: 'beat', d: 'lineage', who: 'cast', married: true, childless: true, beats: { a: [
    { w: 'carry', eff: { sooner: 1, like: 2, turns: 2 } }, { w: 'pay', eff: { coin: -3, sooner: 1, like: 3 } }, { w: 'thank', eff: { like: 1 } }] } },
  // (someone of the cast at their own door, at work on what they want: once at each stage of it)
  { id: 'beat.any.want', role: 'door', who: 'cast', beats: {
    a: [{ w: 'help', eff: { turns: 2, want: 1, like: 3, practise: ['craft', 1] } }, { w: 'how', eff: { like: 1 }, next: 'b' }, { w: 'later', eff: { like: -1 } }],
    b: [{ w: 'promise', eff: { like: 2, promise: 'job' } }, { w: 'think', eff: { like: 1 } }] } },
  { id: 'beat.any.favour', role: 'beat', who: 'cast', beats: { a: [{ w: 'carry', eff: { carry: true, like: 1 } }, { w: 'refuse', eff: { like: -1 } }] } },
  // ---- the rival, acting where the destiny fits (never a foe: words, prices, a cloth over a work, a call at a door)
  { id: 'rival.lineage', role: 'rival', d: 'lineage', who: 'courted', unmarried: true, beats: { a: [
    { w: 'speak', eff: { courted: 3, rival: -2 } }, { w: 'let', eff: { wooLoss: true } }] } },
  { id: 'rival.wealth', role: 'rival', d: 'wealth', who: 'cast', beats: { a: [
    { w: 'elsewhere', eff: { elsewhere: true } }, { w: 'talk', chance: 0.6, eff: { clear: true, like: 2 }, fail: { like: -1 } }, { w: 'sell', eff: { like: 1 } }] } },
  { id: 'rival.artistry', role: 'rival', d: 'artistry', who: 'cast', beats: { a: [
    { w: 'uncover', eff: { like: 2 } }, { w: 'confront', eff: { rival: -3, like: 2 } }, { w: 'leave', eff: { like: -1, rival: 1 } }] } },
  { id: 'rival.renown', role: 'rival', d: 'renown', who: 'cast', beats: { a: [
    { w: 'tell', eff: { like: 2, rival: -1 } }, { w: 'laugh', eff: { rival: 2 } }, { w: 'walk', eff: { like: -1 } }] } },
  { id: 'rival.power', role: 'rival', d: 'power', who: 'cast', beats: { a: [
    { w: 'speak', eff: { stand: true, like: 2 } }, { w: 'question', chance: 0.5, eff: { rival: -3, like: 3 }, fail: { like: -1 } }, { w: 'leave', eff: { rival: 1 } }] } },
  { id: 'rival.skill', role: 'rival', d: 'skill', who: 'cast', beats: { a: [
    { w: 'better', eff: { practise: ['trade', 2], turns: 3 } }, { w: 'cheaper', eff: { coin: 2, rival: -1 } }, { w: 'leave', eff: { rival: 1 } }] } },
];
export const deckOf = (id: string) => DECKS.find((d) => d.id === id);
