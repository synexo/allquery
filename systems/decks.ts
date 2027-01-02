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
  /** A day of courting, spent with the one courted where they came to find you (once a day). */
  woo?: boolean;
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
  /** The way to the one the scene is with is shown (they came to the player; their door is where the work is). */
  self?: boolean;
  /** The job done for the one the scene is with is handed over here (they came for it: systems/quests.ts `handInAway`). */
  handin?: boolean;
  /** Round 33, consequences: how the other of a pair the scene is about feels (a tie between two of the cast). */
  other?: number;
  /** Round 33: the rival steps in where the player held back (their need is taken, and the town remembers who helped). */
  rivalIn?: boolean;
  /** Round 33: what the grown heir is told to make of their life (read by systems/kin.ts). */
  path?: string;
  /** The core loop, item 2 (people with storylines): how much likelier the one the scene is with is to see their present
   *  want through (systems/cast.ts `arcMod`); it can fail, and its ending changes the town. */
  arc?: number;
  /** The core loop, item 3 (a holding of your own): what an answer does to the player's holding (systems/holding.ts). */
  hold?: string;
  /** The core loop, item 4: the expedition this scene ends is done (systems/expedition.ts). */
  exped?: boolean;
}
/** What paying for a want's next stage costs, in the local coin. */
export const WANT_PAY = 8;
export interface DOpt { w: string; eff: Eff; chance?: number; fail?: Eff; next?: string; cmd?: string }
export type Role = 'piece' | 'setback' | 'costly' | 'beat' | 'rival' | 'door' | 'visit' | 'site' | 'climax' | 'tie' | 'home' | 'holding' | 'expedition';
export interface Deck {
  id: string; role: Role; d?: DestinyId;
  who: 'cast' | 'rival' | 'courted' | 'spouse';
  beats: Record<string, DOpt[]>;
  married?: boolean; unmarried?: boolean; childless?: boolean;
  /** Check 51d: played once in all (advice about the one courted, a cradle), not once a person. */
  once?: boolean;
  /** The aftermath is seen in another town of the home country (goods sold there), not where it was played. */
  elsewhere?: boolean;
  /** Second plan, item 6: played only in these seasons, so the year brings setups of its own. */
  season?: string[];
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
  // ---- the storyteller (Part 4): each act's climax, when its step comes, played in a square of the home country
  ...(['power', 'skill', 'lineage', 'wealth', 'renown', 'artistry'] as DestinyId[]).map((d): Deck => ({ id: 'climax.' + d, role: 'climax', d, who: 'cast', beats: { a: [
    { w: 'celebrate', eff: { deed: 'celebrate', like: 2, tire: 6 } }, { w: 'thank', eff: { like: 3 } }, { w: 'slip', eff: { turns: 1 } }] } })),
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
  { id: 'beat.lineage.advice', role: 'beat', d: 'lineage', who: 'cast', unmarried: true, once: true, beats: { a: [
    { w: 'listen', eff: { courted: 3 } }, { w: 'laugh', eff: { like: 1 } }, { w: 'mind', eff: { like: -2 } }] } },
  { id: 'beat.lineage.neighbour', role: 'beat', d: 'lineage', who: 'cast', married: true, once: true, beats: { a: [
    { w: 'invite', eff: { like: 2, spouse: 2 } }, { w: 'help', eff: { like: 1, sooner: 1, turns: 2, want: 1 } }, { w: 'well', eff: { like: 1 } }] } },
  { id: 'beat.lineage.cradle', role: 'beat', d: 'lineage', who: 'cast', married: true, childless: true, once: true, beats: { a: [
    { w: 'carry', eff: { sooner: 1, like: 2, turns: 2 } }, { w: 'pay', eff: { coin: -3, sooner: 1, like: 3 } }, { w: 'thank', eff: { like: 1 } }] } },
  // (check 51d: more of each that a town's people bring, so a second neighbour brings another, each once a town)
  { id: 'beat.wealth.carry', role: 'beat', d: 'wealth', who: 'cast', beats: { a: [
    { w: 'carry', eff: { coin: -2, later: 5, like: 2 } }, { w: 'buy', eff: { coin: -4, later: 7 } }, { w: 'pass', eff: { like: -1 } }] } },
  { id: 'beat.wealth.tip', role: 'beat', d: 'wealth', who: 'cast', beats: { a: [
    { w: 'listen', eff: { learn: true, like: 1 } }, { w: 'pay', eff: { coin: -1, later: 4, like: 2 } }, { w: 'scoff', eff: { like: -1 } }] } },
  { id: 'beat.lineage.match', role: 'beat', d: 'lineage', who: 'cast', unmarried: true, beats: { a: [
    { w: 'listen', eff: { courted: 2, like: 1 } }, { w: 'thank', eff: { like: 2 } }, { w: 'mind', eff: { like: -2 } }] } },
  { id: 'beat.lineage.dance', role: 'beat', d: 'lineage', who: 'cast', unmarried: true, beats: { a: [
    { w: 'dance', eff: { courted: 2, turns: 1, like: 1 } }, { w: 'watch', eff: { like: 1 } }, { w: 'excuse', eff: { like: -1 } }] } },
  { id: 'beat.lineage.supper', role: 'beat', d: 'lineage', who: 'cast', married: true, beats: { a: [
    { w: 'accept', eff: { spouse: 2, like: 2, turns: 1 } }, { w: 'host', eff: { coin: -2, spouse: 3, like: 3 } }, { w: 'excuse', eff: { like: -1 } }] } },
  { id: 'beat.lineage.roof', role: 'beat', d: 'lineage', who: 'cast', married: true, childless: true, beats: { a: [
    { w: 'help', eff: { sooner: 1, like: 2, turns: 2 } }, { w: 'pay', eff: { coin: -2, like: 2 } }, { w: 'thank', eff: { like: 1 } }] } },
  // (someone of the cast at their own door, at work on what they want: once at each stage of it)
  { id: 'beat.any.want', role: 'door', who: 'cast', beats: {
    // (toward a 10 over 5,000 turns, item 1: real ways to help, each with its own cost, and saying no has a gain of its own:
    // help an hour for their thanks, pay for what they need, give the whole day, or keep your strength for your own road)
    // (round 33, consequences that land: the hour's help can go wrong, its chance by the player's craft (`helpChance` in
    // systems/scenes.ts); coin is not a hand, so paying earns less warmth and no favour; holding back lets the rival in)
    a: [{ w: 'help', eff: { turns: 2, want: 1, like: 3, practise: ['craft', 1] }, fail: { turns: 2, like: -1, practise: ['craft', 1] }, next: 'c' }, { w: 'pay', eff: { coin: -WANT_PAY, want: 1, like: 1 } },
      { w: 'day', eff: { turns: 6, tire: 14, want: 1, arc: 0.1, like: 6, practise: ['craft', 2] } }, { w: 'later', eff: { like: -1, tire: -8, rivalIn: true } }],
    b: [{ w: 'promise', eff: { like: 2, promise: 'job' } }, { w: 'think', eff: { like: 1 } }],
    // (version 51, phase 3b: the hour's work done, something offered for it: coin, or more of their good will)
    c: [{ w: 'share', eff: { coin: 2 } }, { w: 'gift', eff: { like: 2 } }] } },
  // round 33, people who remember: a tie between two of the cast, said in talk, is something the player can step into, and
  // what they chose ends the tale (the tie is spoken of as settled from then on: castTalk in systems/quests.ts)
  { id: 'tie.debt', role: 'tie', who: 'cast', beats: { a: [{ w: 'settle', eff: { coin: -12, like: 4, other: 4 } },
    { w: 'talk', eff: { turns: 1, like: 2, other: 2 }, chance: 0.6, fail: { turns: 1, like: -1, other: -2 } }, { w: 'out', eff: { like: -1 } }] } },
  { id: 'tie.rival', role: 'tie', who: 'cast', beats: { a: [{ w: 'back', eff: { like: 5, other: -3 } }, { w: 'other', eff: { like: -3, other: 5 } },
    { w: 'peace', eff: { turns: 1, like: 2, other: 2 }, chance: 0.5, fail: { turns: 1, like: -1, other: -1 } }] } },
  { id: 'tie.envy', role: 'tie', who: 'cast', beats: { a: [{ w: 'praise', eff: { like: 4, other: -1 } }, { w: 'warn', eff: { like: -2, other: 4 } }, { w: 'out', eff: { like: -1 } }] } },
  // round 33: the grown child's question at the door ("what would you have them do with the life ahead") has answers, and
  // the heir's word from then on follows the road they were given
  { id: 'home.heir', role: 'home', who: 'spouse', once: true, beats: { a: [{ w: 'trade', eff: { path: 'trade', spouse: 2 } }, { w: 'court', eff: { path: 'court', spouse: 2 } },
    { w: 'road', eff: { path: 'road', spouse: 1 } }, { w: 'heart', eff: { path: 'heart', spouse: 4 } }] } },
  // the core loop, item 2 (people with storylines): a want's middle is its turning point and its last stage its crisis,
  // each a choice of its own that makes the ending likelier or not (the ending can fail: systems/cast.ts `arcResult`)
  { id: 'arc.turn', role: 'door', who: 'cast', beats: { a: [
    { w: 'properly', eff: { coin: -12, arc: 0.15, like: 2 } }, { w: 'makedo', eff: { arc: -0.1, want: 1, like: 1 } },
    { w: 'fetch', eff: { turns: 1, arc: 0.1, like: 2, other: 2 } }] } },
  { id: 'arc.crisis', role: 'door', who: 'cast', beats: { a: [
    { w: 'stay', eff: { turns: 3, tire: 12, arc: 0.2, like: 3, practise: ['craft', 1] } }, { w: 'lend', eff: { coin: -12, arc: 0.12, like: 2 } },
    { w: 'leave', eff: { arc: -0.05, like: -1, tire: -6 } }] } },
  // the content round, step 3 (Joseph: storylines about ten times over): nine more turning points and nine more crises, each
  // with answers of its own; a want draws one of each by its round (systems/cast.ts `arcVariant`), and every kind of want has
  // its own setup and endings for each (packs/text/arcs2-v51.json)
  { id: 'arc.turn.v2', role: 'door', who: 'cast', beats: { a: [
    { w: 'back', eff: { like: 2, other: -1, arc: 0.1 } }, { w: 'side', eff: { like: -1, other: 2, arc: 0.1 } },
    { w: 'broker', chance: 0.6, eff: { turns: 1, arc: 0.2, like: 2, other: 2 }, fail: { turns: 1, like: -1, other: -1 } }] } },
  { id: 'arc.turn.v3', role: 'door', who: 'cast', beats: { a: [
    { w: 'work', eff: { turns: 2, tire: 10, arc: 0.15, like: 2, practise: ['craft', 1] } }, { w: 'hire', eff: { coin: -12, arc: 0.12, like: 1 } },
    { w: 'rally', chance: 0.6, eff: { turns: 1, arc: 0.2, like: 2 }, fail: { turns: 1, like: -1 } }] } },
  { id: 'arc.turn.v4', role: 'door', who: 'cast', beats: { a: [
    { w: 'take', eff: { arc: 0.15, rival: 1, like: -1 } }, { w: 'refuse', eff: { arc: -0.05, like: 1 } },
    { w: 'cover', eff: { coin: -12, arc: 0.1, like: 3 } }] } },
  { id: 'arc.turn.v5', role: 'door', who: 'cast', beats: { a: [
    { w: 'bend', eff: { arc: 0.15, like: -1 } }, { w: 'keep', eff: { arc: -0.05, like: 2 } },
    { w: 'ask', eff: { turns: 1, arc: 0.05, like: 1 } }] } },
  { id: 'arc.turn.v6', role: 'door', who: 'cast', beats: { a: [
    { w: 'search', chance: 0.6, eff: { turns: 2, tire: 8, arc: 0.15, like: 2 }, fail: { turns: 2, tire: 8 } },
    { w: 'replace', eff: { coin: -12, arc: 0.1, like: 1 } }, { w: 'without', eff: { arc: -0.1, want: 1 } }] } },
  { id: 'arc.turn.v7', role: 'door', who: 'cast', beats: { a: [
    { w: 'cheer', eff: { like: 3, arc: 0.1 } }, { w: 'spell', eff: { turns: 3, tire: 12, arc: 0.2, like: 2, practise: ['craft', 1] } },
    { w: 'rest', eff: { arc: -0.05, like: 1 } }] } },
  { id: 'arc.turn.v8', role: 'door', who: 'cast', beats: { a: [
    { w: 'try', chance: 0.5, eff: { arc: 0.25, like: 2 }, fail: { arc: -0.1, like: -1 } }, { w: 'old', eff: { arc: 0.05, like: 1 } },
    { w: 'fetch', eff: { turns: 1, arc: 0.1, like: 1, other: 2 } }] } },
  { id: 'arc.turn.v9', role: 'door', who: 'cast', beats: { a: [
    { w: 'cover', eff: { turns: 2, tire: 10, arc: 0.15, like: 2 } }, { w: 'rush', eff: { want: 1, arc: -0.1 } },
    { w: 'wait', eff: { arc: 0.05 } }] } },
  { id: 'arc.turn.v10', role: 'door', who: 'cast', beats: { a: [
    { w: 'answer', eff: { rival: -1, arc: 0.05, like: 2 } }, { w: 'ignore', eff: { arc: 0.02 } },
    { w: 'prove', eff: { turns: 2, tire: 8, practise: ['trade', 1], arc: 0.15, like: 1 } }] } },
  { id: 'arc.crisis.v2', role: 'door', who: 'cast', beats: { a: [
    { w: 'rush', eff: { turns: 2, tire: 14, arc: 0.2, like: 3, deed: 'kindness' } }, { w: 'help', eff: { turns: 1, arc: 0.12, like: 1, other: 2 } },
    { w: 'salvage', eff: { arc: 0.05, like: 1 } }] } },
  { id: 'arc.crisis.v3', role: 'door', who: 'cast', beats: { a: [
    { w: 'cover', eff: { coin: -12, arc: 0.2, like: 2 } }, { w: 'collect', chance: 0.6, eff: { turns: 2, arc: 0.15, like: 2 }, fail: { turns: 2, like: -1 } },
    { w: 'wait', eff: { arc: -0.1 } }] } },
  { id: 'arc.crisis.v4', role: 'door', who: 'cast', beats: { a: [
    { w: 'nurse', eff: { turns: 3, tire: 10, like: 4, arc: 0.1 } }, { w: 'stand', eff: { turns: 3, tire: 14, arc: 0.2, practise: ['craft', 1] } },
    { w: 'delay', eff: { arc: -0.05, like: 1 } }] } },
  { id: 'arc.crisis.v5', role: 'door', who: 'cast', beats: { a: [
    { w: 'plead', chance: 0.5, eff: { turns: 1, arc: 0.2, like: 2 }, fail: { turns: 1, like: -1 } }, { w: 'fee', eff: { coin: -12, arc: 0.15 } },
    { w: 'around', eff: { arc: 0.05, like: -1 } }] } },
  { id: 'arc.crisis.v6', role: 'door', who: 'cast', beats: { a: [
    { w: 'watch', eff: { turns: 3, tire: 14, arc: 0.2, like: 3 } }, { w: 'lash', eff: { turns: 1, arc: 0.08 } },
    { w: 'shelter', eff: { arc: -0.1, tire: -6 } }] } },
  { id: 'arc.crisis.v7', role: 'door', who: 'cast', beats: { a: [
    { w: 'speak', eff: { like: 2, arc: 0.15 } }, { w: 'show', eff: { turns: 2, tire: 8, arc: 0.15, practise: ['craft', 1] } },
    { w: 'quiet', eff: { arc: -0.05 } }] } },
  { id: 'arc.crisis.v8', role: 'door', who: 'cast', beats: { a: [
    { w: 'ride', eff: { turns: 4, tire: 16, arc: 0.25, like: 3 } }, { w: 'trade', eff: { coin: -12, arc: 0.15 } },
    { w: 'without', eff: { arc: -0.1 } }] } },
  { id: 'arc.crisis.v9', role: 'door', who: 'cast', beats: { a: [
    { w: 'stay', eff: { turns: 2, like: 3, arc: 0.15 } }, { w: 'truth', chance: 0.5, eff: { arc: 0.25, like: 1 }, fail: { arc: -0.05, like: -2 } },
    { w: 'let', eff: { arc: -0.2, like: 1 } }] } },
  { id: 'arc.crisis.v10', role: 'door', who: 'cast', beats: { a: [
    { w: 'keep', eff: { arc: 0.1, like: 1 } }, { w: 'match', eff: { coin: -12, arc: 0.2, like: 3 } },
    { w: 'sell', eff: { arc: -0.2, like: 1 } }] } },
  // the core loop, item 3: a holding's problems, each a scene at the holding with the hand, the one married or a neighbour
  // (systems/holding.ts: `hold` says what the answer does to the holding; left unanswered, each costs it for a while)
  { id: 'holding.leak', role: 'holding', who: 'cast', beats: { a: [
    { w: 'mend', eff: { turns: 2, tire: 8, practise: ['craft', 1], hold: 'fixed', like: 1 } }, { w: 'pay', eff: { coin: -12, hold: 'fixed', like: 1 } },
    { w: 'leave', eff: { hold: 'leak' } }] } },
  { id: 'holding.hand', role: 'holding', who: 'cast', beats: { a: [
    { w: 'raise', eff: { like: 4, hold: 'raise' } }, { w: 'talk', chance: 0.5, eff: { turns: 1, like: 2, hold: 'talked' }, fail: { turns: 1, like: -2, hold: 'refuse' } },
    { w: 'refuse', eff: { like: -4, hold: 'refuse' } }] } },
  { id: 'holding.rival', role: 'holding', who: 'cast', beats: { a: [
    { w: 'cut', eff: { hold: 'cut', like: 1 } }, { w: 'firm', eff: { hold: 'hold', rival: 1 } },
    { w: 'outdo', eff: { coin: -12, practise: ['trade', 2], turns: 2, hold: 'outdo', rival: -2 } }] } },
  { id: 'holding.thief', role: 'holding', who: 'cast', beats: { a: [
    { w: 'watch', chance: 0.6, eff: { turns: 3, tire: 14, hold: 'caught', like: 2 }, fail: { turns: 3, tire: 14, hold: 'lost' } },
    { w: 'lock', eff: { coin: -12, hold: 'lock' } }, { w: 'shrug', eff: { hold: 'lost' } }] } },
  // the core loop, item 4: an expedition's end, in the town past the home country it went to (played with the one who sent
  // the player, who is told of it back home: the aftermath is seen in a town of the home country)
  { id: 'expedition.lost', role: 'expedition', who: 'cast', elsewhere: true, beats: { a: [
    { w: 'search', chance: 0.7, eff: { turns: 3, tire: 10, like: 6, deed: 'kindness', exped: true }, fail: { turns: 3, tire: 10, like: 1, exped: true } },
    { w: 'word', eff: { turns: 1, like: 3, exped: true } }, { w: 'home', eff: { like: -2, exped: true } }] } },
  { id: 'expedition.market', role: 'expedition', who: 'cast', elsewhere: true, beats: { a: [
    { w: 'buy', eff: { coin: -12, later: 24, exped: true } }, { w: 'trade', eff: { practise: ['trade', 2], coin: 4, turns: 2, exped: true } },
    { w: 'learn', eff: { learn: true, like: 2, exped: true } }] } },
  { id: 'beat.any.favour', role: 'beat', who: 'cast', beats: { a: [{ w: 'carry', eff: { carry: true, like: 1 } }, { w: 'refuse', eff: { like: -1 } }] } },
  // (toward a 10, second plan, item 6: the year's own setups, played once a town in their season, and two for any time)
  { id: 'beat.any.harvest', role: 'beat', who: 'cast', season: ['autumn'], beats: { a: [{ w: 'reap', eff: { turns: 4, tire: 12, like: 4, coin: 3 } }, { w: 'buy', eff: { coin: -5, like: 2, want: 1 } }, { w: 'pass', eff: { like: -1 } }] } },
  { id: 'beat.any.fuel', role: 'beat', who: 'cast', season: ['winter'], beats: { a: [{ w: 'chop', eff: { turns: 3, tire: 10, like: 4 } }, { w: 'give', eff: { coin: -4, like: 3 } }, { w: 'pass', eff: { like: -1 } }] } },
  { id: 'beat.any.sowing', role: 'beat', who: 'cast', season: ['spring'], beats: { a: [{ w: 'sow', eff: { turns: 3, tire: 8, like: 3, sooner: 1 } }, { w: 'seed', eff: { coin: -4, like: 3, want: 1 } }, { w: 'pass', eff: { like: -1 } }] } },
  { id: 'beat.any.fair', role: 'beat', who: 'cast', season: ['summer'], beats: { a: [{ w: 'compete', eff: { turns: 2, tire: 6, like: 2, deed: 'celebrate' }, chance: 0.5, fail: { turns: 2, like: 1 } }, { w: 'stall', eff: { coin: 6, turns: 3 } }, { w: 'watch', eff: { like: 1 } }] } },
  { id: 'beat.any.stranger', role: 'beat', who: 'cast', beats: { a: [{ w: 'vouch', eff: { like: 2, learn: true } }, { w: 'warn', eff: { like: 1, rival: -1 } }, { w: 'keep', eff: { tire: -4 } }] } },
  { id: 'beat.any.lost', role: 'beat', who: 'cast', beats: { a: [{ w: 'search', eff: { turns: 3, tire: 8, like: 5, deed: 'relief' }, chance: 0.6, fail: { turns: 3, like: 2 } }, { w: 'ask', eff: { like: 2, point: true } }, { w: 'pass', eff: { like: -1 } }] } },
  // ---- people come to the player who waits in a town of the home country (any destiny): work, trouble, news
  { id: 'visit.ask', role: 'visit', who: 'cast', beats: { a: [
    { w: 'go', eff: { self: true, like: 2 } }, { w: 'send', eff: { like: 1, promise: 'job' } }, { w: 'decline', eff: { like: -1 } }] } },
  { id: 'visit.trouble', role: 'visit', who: 'cast', beats: { a: [
    { w: 'warn', eff: { deed: 'kindness', like: 2, turns: 1 } }, { w: 'look', eff: { learn: true, like: 1 }, next: 'b' }, { w: 'shrug', eff: { like: -1 } }],
    b: [{ w: 'tell', eff: { deed: 'kindness', like: 1 } }, { w: 'quiet', eff: { learn: true } }] } },
  { id: 'visit.court', role: 'visit', d: 'lineage', who: 'courted', unmarried: true, beats: { a: [
    { w: 'walk', eff: { woo: true, courted: 2, turns: 2 }, next: 'b' }, { w: 'market', eff: { woo: true, courted: 1, coin: -2, turns: 1 } }, { w: 'busy', eff: { courted: -1 } }],
    b: [{ w: 'stay', eff: { courted: 2 } }, { w: 'see', eff: { courted: 1 } }] } },
  { id: 'visit.collect', role: 'visit', who: 'cast', beats: { a: [
    { w: 'hand', eff: { handin: true, like: 1 } }, { w: 'walk', eff: { handin: true, like: 3, turns: 2 } }] } },
  { id: 'visit.news', role: 'visit', who: 'cast', beats: { a: [
    { w: 'listen', eff: { like: 2, turns: 1 } }, { w: 'help', eff: { want: 1, like: 2, turns: 2, practise: ['craft', 1] }, next: 'b' }, { w: 'thank', eff: { like: 1 } }],
    b: [{ w: 'share', eff: { coin: 2 } }, { w: 'gift', eff: { like: 2 } }] } },
  // ---- check 51d: more that a town's own people come by with, each once a town (a second neighbour brings another)
  { id: 'visit.gift', role: 'visit', who: 'cast', beats: { a: [
    { w: 'accept', eff: { like: 2, coin: 2 } }, { w: 'share', eff: { like: 3, deed: 'kindness', turns: 1 } }, { w: 'refuse', eff: { like: -1 } }] } },
  { id: 'visit.lend', role: 'visit', who: 'cast', beats: { a: [
    { w: 'lend', eff: { coin: -2, later: 4, like: 3 } }, { w: 'advise', eff: { like: 1, learn: true } }, { w: 'refuse', eff: { like: -2 } }] } },
  { id: 'visit.tale', role: 'visit', who: 'cast', beats: { a: [
    { w: 'listen', eff: { learn: true, like: 2, turns: 1 } }, { w: 'tell', eff: { like: 1, deed: 'kindness' } }, { w: 'excuse', eff: { like: -1 } }] } },
  { id: 'visit.errand', role: 'visit', who: 'cast', beats: { a: [
    { w: 'run', eff: { want: 1, like: 2, turns: 1 } }, { w: 'pay', eff: { coin: -1, like: 1 } }, { w: 'refuse', eff: { like: -1 } }] } },
  { id: 'visit.letter', role: 'visit', who: 'cast', beats: { a: [
    { w: 'write', eff: { like: 3, deed: 'kindness', turns: 1 } }, { w: 'read', eff: { like: 2, learn: true } }, { w: 'refuse', eff: { like: -1 } }] } },
  { id: 'visit.mend', role: 'visit', who: 'cast', beats: { a: [
    { w: 'mend', eff: { like: 3, turns: 1, coin: 1 } }, { w: 'show', eff: { like: 1, learn: true } }, { w: 'refuse', eff: { like: -1 } }] } },
  { id: 'visit.market', role: 'visit', who: 'cast', beats: { a: [
    { w: 'haggle', eff: { like: 2, coin: 2, turns: 1 } }, { w: 'warn', eff: { like: 1, learn: true } }, { w: 'refuse', eff: { like: -1 } }] } },
  { id: 'visit.song', role: 'visit', who: 'cast', beats: { a: [
    { w: 'sing', eff: { like: 3, deed: 'celebrate', turns: 1 } }, { w: 'listen', eff: { like: 2 } }, { w: 'refuse', eff: { like: -1 } }] } },
  // ---- the place of a job: more to do there than the job (played with the one who asked; the find goes home to them)
  { id: 'site.any', role: 'site', who: 'cast', beats: {
    a: [{ w: 'search', eff: { turns: 1 }, next: 'b' }, { w: 'enquire', eff: { learn: true, like: 1 } }, { w: 'mark', eff: { deed: 'kindness', like: 1 } }],
    b: [{ w: 'keep', eff: { coin: 3 } }, { w: 'save', eff: { like: 3 } }] } },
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
/** The content round, step 4 (Joseph: ties between the cast about forty times over): twelve kinds of tie, each with ten
 * scenes. A scene's answers are always to back the one who spoke of it, to back the other, and a third of its own, one of
 * five kinds: `mend` (try to bring them round, which can fail), `pay` (put coin to it), `hands` (a day's help), `nudge` (a
 * word that eases it a little) or `out` (keep out of it). The first scene of the three first kinds is the one above. */
type TieWay = 'mend' | 'pay' | 'hands' | 'nudge' | 'out';
const TIE_WAYS: Record<TieWay, Omit<DOpt, 'w'>> = {
  mend: { chance: 0.5, eff: { turns: 1, like: 2, other: 2 }, fail: { turns: 1, like: -1, other: -1 } },
  pay: { eff: { coin: -12, like: 4, other: 4 } },
  hands: { eff: { turns: 2, tire: 8, like: 3, other: 3 } },
  nudge: { eff: { like: 1, other: 1 } },
  out: { eff: { like: -1 } },
};
export const TIE_KINDS_51 = ['rival', 'debt', 'envy', 'feud', 'fondness', 'mentor', 'partners', 'lent', 'secret', 'slight', 'kin', 'wager'];
/** For each kind, the third answer of scenes 1 to 10 (an empty first entry: that scene is the one above). */
export const TIE_THIRDS: Record<string, [string, TieWay][]> = {
  rival: [['', 'out'], ['share', 'mend'], ['race', 'hands'], ['toast', 'pay'], ['umpire', 'mend'], ['yield', 'nudge'], ['vote', 'mend'], ['joint', 'hands'], ['feast', 'pay'], ['aside', 'out']],
  debt: [['', 'out'], ['terms', 'mend'], ['labour', 'hands'], ['cover', 'pay'], ['remind', 'nudge'], ['aside', 'out'], ['barter', 'mend'], ['split', 'pay'], ['harvest', 'hands'], ['letter', 'nudge']],
  envy: [['', 'out'], ['share', 'nudge'], ['teach', 'hands'], ['gift', 'pay'], ['laugh', 'mend'], ['aside', 'out'], ['credit', 'nudge'], ['match', 'mend'], ['assist', 'hands'], ['toast', 'pay']],
  feud: [['mend', 'mend'], ['elders', 'nudge'], ['feast', 'pay'], ['wall', 'hands'], ['truce', 'mend'], ['aside', 'out'], ['tale', 'nudge'], ['gift', 'pay'], ['stones', 'hands'], ['vow', 'mend']],
  fondness: [['word', 'nudge'], ['dance', 'mend'], ['flowers', 'pay'], ['errand', 'hands'], ['aside', 'out'], ['letter', 'nudge'], ['walk', 'mend'], ['supper', 'pay'], ['garden', 'hands'], ['tease', 'nudge']],
  mentor: [['mend', 'mend'], ['tools', 'pay'], ['workshop', 'hands'], ['praise', 'nudge'], ['aside', 'out'], ['trial', 'mend'], ['fee', 'pay'], ['lesson', 'hands'], ['memory', 'nudge'], ['apology', 'mend']],
  partners: [['books', 'mend'], ['stock', 'pay'], ['shift', 'hands'], ['split', 'mend'], ['aside', 'out'], ['buyout', 'pay'], ['ledger', 'nudge'], ['sign', 'mend'], ['cart', 'hands'], ['counsel', 'nudge']],
  lent: [['query', 'nudge'], ['replace', 'pay'], ['fetch', 'hands'], ['trade', 'mend'], ['aside', 'out'], ['mend', 'hands'], ['deadline', 'mend'], ['buy', 'pay'], ['remind', 'nudge'], ['swap', 'mend']],
  secret: [['keep', 'out'], ['hush', 'pay'], ['confess', 'mend'], ['warn', 'nudge'], ['aside', 'out'], ['bury', 'hands'], ['truth', 'mend'], ['silence', 'pay'], ['hint', 'nudge'], ['swear', 'mend']],
  slight: [['apology', 'mend'], ['laugh', 'nudge'], ['amends', 'pay'], ['aside', 'out'], ['repair', 'hands'], ['toast', 'pay'], ['retell', 'nudge'], ['meet', 'mend'], ['favour', 'hands'], ['forget', 'mend']],
  kin: [['visit', 'mend'], ['letter', 'nudge'], ['feast', 'pay'], ['grave', 'hands'], ['aside', 'out'], ['heirloom', 'mend'], ['roof', 'hands'], ['gift', 'pay'], ['story', 'nudge'], ['table', 'mend']],
  wager: [['call', 'mend'], ['stake', 'pay'], ['race', 'hands'], ['judge', 'nudge'], ['aside', 'out'], ['double', 'pay'], ['proof', 'mend'], ['settle', 'nudge'], ['contest', 'hands'], ['void', 'mend']],
};
for (const [k, thirds] of Object.entries(TIE_THIRDS)) thirds.forEach(([w, way], i) => {
  if (!w) return;
  const id = 'tie.' + k + (i ? '.v' + (i + 1) : '');
  DECKS.push({ id, role: 'tie', who: 'cast', beats: { a: [{ w: 'back', eff: { like: 5, other: -3 } }, { w: 'other', eff: { like: -3, other: 5 } }, { w, ...TIE_WAYS[way] }] } });
});
export const deckOf = (id: string) => DECKS.find((d) => d.id === id);
