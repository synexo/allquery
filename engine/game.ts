/**
 * The game: query layer, parser and deltas joined together.
 *
 * Every player action reduces to queries answered by the world's generators,
 * then patched by the delta store. A Game is pure: no DOM, no storage. The
 * client saves `game.save()` wherever it likes and passes it back in.
 */
import { personNow, ELDER } from './generations.js';
import { createWorld, NEAR_NAME_V, REGION_SIZE, TOWN_V, type Thing, type World, type Room, type Actor } from './world.js';
import { DeltaStore, TransferConflict, type Delta, type DeltaBody } from './deltas.js';
import { worldClock, worldHour, phaseOf, realMsFor, type Clock, worldMinutes } from './clock.js';
import type { Secrets } from './secrets.js';
import { createParser, isError, type Intent, type Parser } from './grammar.js';
import type { Entry, Registry } from './packs.js';
import { CODE_GENERATOR_VERSION } from './version.js';
import { combineSystems, handlerFor, type Line, type System } from './systems.js';
import { guideAfter } from './guide.js';
import { FLOW_V, offerNext, noteBefore, noteDone, noteLooked, noteTalked } from './next.js';
import { advise } from './advisor.js';
import { an, cap, compass, list, plural, things } from './text.js';
import { h32, type Rng } from './hash.js';
import type { BiomeDef, EventDef, LatentDef, TraitDef, StateDef, GenreDef } from './types.js';
import { pick } from './streams.js';
import { createCalendar, type Light } from './calendar.js';
import { createCreatures } from './creatures.js';
import type { Life } from './body.js';
import { isIn, whereabouts, awayWord } from './schedule.js';
import { createChronicle } from './chronicle.js';
import { createDisasters } from './disasters.js';
import { REALM_SIZE } from './society.js';
import { createTravellers } from './travellers.js';
import { rarityOf } from './rarity.js';
import { bodyOf, hueOf, HUE_V, STAGE_V, type Art4 } from './art/scene.js';
import { MOTIF_V } from './art/motifs.js';

/** Version 30: room words that can't hold here now are left out; a covered sky shows no stars (packs/text/fit-v30.json). */
/** Version 50 (#160): a health line said during a turn is brought up to date when the turn ends. */
export const HEALTH_NOW_V = 50;
/** Version 50 (#347): of several things alike, the one whose whole name is the words is the one meant. */
export const EXACT_V = 50;
/** Version 51 (Joseph: visitors really travel): a person on their way to see a player is `away` from home ({from, back},
 * world ms), and while with them is a `guest` of that room ({id, from, until}); both are world props, so everyone sees the
 * same: nobody is in two places. */
/** Version 51: a warning a system gives (a trap's sign) is never left out as said lately, since the same words can
 * warn of another room. A system adds such a line here. */
export const WARN_V = 51;
export const warnings = new WeakSet<Line>();
export const GUEST_V = 51, AWAY_OFFER_V = 51;
type Away = { from: number; back: number };
export type Guest = { id: string; from: number; until: number };
/** The person come to see a player who is in this room now, if any (version 51). */
export function guestHere(store: { prop: (id: string, k: string) => unknown }, room: string, now: number): string | undefined {
  const g = store.prop(room, 'guest') as Guest | undefined;
  return g && now >= g.from && now < g.until ? g.id : undefined;
}
/** Whether this person is on the road to someone, with them, or on the way home now (from version 51). */
export function awayNow(store: { prop: (id: string, k: string) => unknown }, id: string, now: number): boolean {
  const w = store.prop(id, 'away') as Away | undefined;
  return !!w && now >= w.from && now < w.back;
}
/** Version 50 (#312): small words mended in what is said (`words50`). */
export const WORDS50_V = 50;
export const FIT_V = 30;
/** Version 31: in the dark the picture in words names nothing the eyes can't see. */
export const DARK_ALT_V = 31;
/** Version 32: words that hold in season and by water, a quieter sky, and small slips mended. */
export const QUIET_V = 32;
/** Version 31: small slips in the words, fixed ("an arcology"). */
export const TIDY_V = 31;
/** Version 44 (issue #88): words about the place (customs, how it stands out, news of a quake or a swarm) said in the
 * last ECHO_TURNS turns aren't said again until the player looks; an empty box is said only on a look; and no line is
 * said twice in one turn. */
export const ECHO_V = 45, ECHO_TURNS = 40;
/** Version 44 (issue #116): articles and verbs that agree with plural and mass nouns. */
export const GRAMMAR_V = 45;
/** Version 45 (#185): a room described in the last `BRIEF_TURNS` turns is shown briefly when stepped into again: its
 * title, who and what is here, and the ways on, without the words about the place a player has just read. */
export const BRIEF_V = 45, BRIEF_TURNS = 30;
/** Systems whose words about a place are ambient: said once in a while, not on every step. */
const ECHOED = new Set(['society', 'ecology']);
/** Version 47 (issue #227): a line about the area (a power that won't answer here, news of a fleet in the sky, a custom)
 * is said on coming into the area and on a look; while it goes on being true it stays quiet, and it comes again only
 * after AWAY_TURNS turns without it ("Fire behaves oddly here" was said 666 times in one run). Powers' words join. */
export const PLACE_V = 47, AWAY_TURNS = 60;
const ECHOED_47 = new Set([...ECHOED, 'powers']);
/** Fun across 5,000 turns, change 5: lore's words about a known place (an old mural, the works in a square, a lost thing's
 * trail) join them: said on a look and on coming back after a while, not on every visit (the flood mural was said 342 times
 * in a 5,000-turn run). */
export const LORE_ECHO_V = 51;
const ECHOED_51 = new Set([...ECHOED_47, 'lore', 'cast']);

/** Version 44 (issue #116): small agreements mended in what is said: "the standing stones lie", "1 Tebin sovereign",
 * "a ladder leads down", "a raider has set up", "there is a basket of greens", "there are some berries". */
export function agree(s: string): string {
  return s
    .replace(/\b(?:[Tt]here is) (?:an? )((?:[a-z-]+ )*stones)\b/g, 'There are $1')
    .replace(/\b(with|beside|past|by) an? ((?:[a-z-]+ )*stones)\b/g, '$1 $2')
    .replace(/\b[Aa]n? (standing stones)\b/g, 'the $1')
    .replace(/\b(stones(?: of [A-Z][a-z]+(?: [A-Z][a-z]+)*)?) lies\b/g, '$1 lie')
    .replace(/\b1 ((?:[A-Z][a-z]+ )+)([a-z]+?)(ies|s)\b/g, (_m, a: string, w: string, e: string) => '1 ' + a + w + (e === 'ies' ? 'y' : ''))
    .replace(/\b(An? (?:[a-z-]+ )*[a-z-]+(?: [a-z]+ the [a-z]+)?) lead (down|up)\b/g, '$1 leads $2')
    .replace(/\b(An? (?:[a-z-]+ )*[a-z-]+) have set up\b/g, '$1 has set up')
    .replace(/\bThere are ([a-z]+[^s]) of\b/g, (_m, w: string) => 'There is ' + an(w) + ' of')
    .replace(/\b([Tt]here) is (some|a|an) ((?:[a-z-]+ )*[a-z-]*[^s's]s) (here|lying)\b/g, '$1 are some $3 $4');
}
/** Version 47 (issue #211): more agreements: "an alderman", "some glittering shards", "a rad rat has set up", "they
 * could be useful" of something plural, "some silver driftwood". */
export const AGREE_V = 47;
const PLURAL = 'shards|pills|berries|beans|seeds|nuts|leaves|scraps|coins|rags|bones|feathers|shells|herbs|mushrooms|roots|petals|beads|grains|crumbs|filings|embers';
const MASS = 'driftwood|firewood|kindling|deadwood';
/** Things worn as a pair (version 50): "them", not "it". */
const PAIRS = 'goggles|boots|gloves|gauntlets|trousers|breeches|sandals|shoes|greaves|spectacles|bracers|leggings|mittens';
/** Version 50 (#312): home is gone to, not to home; one job, not 1 jobs; them for a pair; 1 coin, not 1 coins. */
const coinsOf = new WeakMap<Registry, RegExp>();
export function words50(reg: Registry, s: string): string {
  let coins = coinsOf.get(reg);
  if (!coins) coinsOf.set(reg, coins = new RegExp('\\b1 ((?:[A-Z][\\w\']* )*)(' + [...new Set([...reg.all<Entry & { currency?: string }>('governments').map((g) => g.currency), ...reg.all<GenreDef>('genres').map((g) => g.costumes?.currency)]
    .filter((x): x is string => !!x && /s$/.test(x)))].sort((a, b) => b.length - a.length).join('|') + ')\\b', 'g'));
  return s
    .replace(/\bcome at last to home\b/g, 'come home at last').replace(/\b(on your way|and come|You come) to home\b/g, '$1 home')
    .replace(/\b1 more jobs\b/g, 'one more job')
    .replace(new RegExp('\\b((?:' + PAIRS + ') and aren\'t wearing) it\\b', 'g'), '$1 them')
    .replace(coins, (_m, realm: string, cur: string) => '1 ' + realm + cur.replace(/s$/, ''));
}
export function agree47(s: string): string {
  return s
    .replace(new RegExp('\\b([Aa])n? ((?:(?!of\\b|and\\b|with\\b)[a-z-]+ ){0,3}(?:' + PLURAL + '))\\b', 'g'), (_m, a: string, w: string) => (a === 'A' ? 'Some ' : 'some ') + w)
    .replace(new RegExp('\\b([Aa])n? ((?:(?!of\\b|and\\b|with\\b)[a-z-]+ ){0,3}(?:' + MASS + '))\\b', 'g'), (_m, a: string, w: string) => (a === 'A' ? 'Some ' : 'some ') + w)
    .replace(/\b([Aa]) ((?:a|e|i|o)[a-z]+)\b/g, (m, a: string, w: string) => (/^one|^once/.test(w) ? m : a + 'n ' + w))
    .replace(/\b(an? (?:[a-z-]+ )*[a-z-]+) have set up\b/g, '$1 has set up')
    .replace(/\b(There are some [^,.]+? (?:here|lying)[^,.]*), and it could be useful\b/g, '$1, and they could be useful');
}
const TREES = new Set(['woods', 'forest', 'canopy']);
import { NIGHT_V } from './art/daylight.js';
import { clampBody, GRAVE_V, limits, ownGrave, REVIVE_V, stats as lifeStats } from './life.js';
import { playerAccount, purseTold, purseWorthSaying, PURSE_V } from './economy.js';
import type { Peers } from './shared.js';

export const SAVE_FORMAT = 'allquery-save/1';

export interface Player extends Life {
  /** Permanent character id. History refers to this, never to the name. */
  id: string;
  /** Display name (changeable; written as an `ident` delta when set). */
  name?: string;
  pos: [number, number, number] | null;
  turn: number;
  seen: Record<string, 1>;
  last: string | null;
  woke: boolean;
  /** Places this player has been told about or read of (index entry ids). Seen places count by themselves. */
  known?: Record<string, 1>;
  /** Live events (operator deltas) this player has already been shown. */
  heard?: Record<string, 1>;
  /** Version 44: ambient words lately said (a hash of the words, and the turn), newest last. */
  echo?: [string, number][];
  /** Version 45: rooms lately described (room key and turn), newest last, so a step back shows the room briefly. */
  described?: [string, number][];
  /** Stage 7 (shared worlds): players whose talk and letters this player doesn't want, by id. */
  ignores?: string[];
  /** Stage 7: who last spoke to this player privately (for `reply`). */
  replyTo?: string;
  /** Stage 7: this player agrees to fights with other players who also agree (opt-in PvP). */
  pvp?: boolean;
  /** Stage 7: when this player last struck or was struck by another player (clock ms). */
  pvpAt?: number;
  /** The guided first hour: goals done, hints shown, the turn of the last hint, and whether hints are off. */
  /** Version 33: the last few commands, and things examined (engine/next.ts: never offer what was just done). */
  recent?: string[];
  /** Version 47 (#224), in-fight state of the player's own: the creature whose next move was shown and the turn of it,
   * the answer readied this turn (dodge or brace) and a creature left open (after a dodge). */
  told?: [string, number]; stance?: [string, number]; opening?: [string, number];
  looked?: string[];
  talked?: string[];
  /** The last rooms stood in, and places the offers gave up on (no way there from here). */
  trail?: string[];
  /** Version 48 (engine/next.ts): the rooms of a tight round and the turn it was seen. */
  round?: [string[], number];
  gaveUp?: string[];
  path?: string[];
  /** Version 33: the commands offered in the last hundred turns (blank where taken), and the place the long way to was last said (with the turn). */
  offered?: string[];
  /** Version 33: the reasons given with the last offers (so one isn't said over and over). */
  lines?: string[];
  aimed?: [string, number];
  /** Version 33: a trouble's place found too hard for now, and the turn (systems/quests.ts PARK_TURNS). */
  parked?: [string, number];
  /** Version 47 (#210): every place parked lately, by the turn it was (the one `parked` slot is often taken by another). */
  parks?: Record<string, number>;
  /** Version 50 (#346): who last stated a need to the player, which (need and epoch) and on which turn, so `accept` takes
   * only that need. */
  stated?: [string, string, number, number];
  /** Version 46: who asked which need in which wording lately (actor, need, wording), so wordings don't repeat. */
  asked?: [string, string, number][];
  /** Version 47 (#223): the world day each of a region's cast last spoke of their ties to the player. */
  castSaid?: Record<string, number>;
  /** Version 36: the room last fled from, and the turn, so no tap leads straight back into it. */
  fled?: [string, number];
  /** Version 36: the person a walk last stopped for, and the turn (they don't stop the next walks that day). */
  stoppedFor?: [string, number];
  /** Version 48 (#184): where the player last fell (the room) and the turn. */
  fell?: [string, number];
  /** A tap that is the turn's own when a line offers it (version 50: riding what was just bought), and the turn it was set. */
  tapFirst?: [string, number];
  /** Version 47 (#239): the last journey's stop for a creature ahead (the place, the room it waits in, the turn), and rooms a journey already stopped at for what was there. */
  journey?: { to: string; avoid: string; turn: number; name?: string; stopped?: string; also?: string[]; stops?: number }; passed?: string[];
  /** Version 47 (#217): shops seen selling a cure (room, town, the cure tags on sale), newest last. */
  cureShops?: { at: string; town: string; who: string; tags: string[] }[];
  /** Version 47 (#217): the shop the way to a cure was first offered toward, and the turn. */
  cureTry?: [string, number];
  /** Version 38: offers tapped that did nothing (a walk that couldn't go on, a give of something not found), with the turn. */
  failed?: [string, number][];
  /** Version 44 (engine/route.ts): routes kept to places: the place (x,y,z), the turn it was searched, and its rooms in order. */
  routes?: [string, number, string[]][];
  /** Version 44: towns offered for the people in them (id: turn first offered, times offered since), so it isn't pressed. */
  peopleOffered?: Record<string, [number, number]>;
  /** Version 44: the last travels to a place that got no nearer: the place, the nearest it got, and how many tries since. */
  goes?: [string, number, number];
  /** Version 44: every tap the last turn offered, from any line (engine/next.ts: a tap that did nothing is known as one). */
  shown?: string[];
  /** Version 44: the room a step offered into hazardous ground set out from (a pocket ringed by it), and the turn. */
  crossing?: [string, number];
  /** Version 38: dire conditions being seen to (sticky until well eased): need ids. */
  dire?: string[];
  /** Version 33: ways from a room that refused a step just now (first letters of directions). */
  shut?: [string, string[]];
  /** Version 47: walks (their commands) that stopped in this room, and when. */
  stuck?: [string, string[], number];
  /** Version 32: the world day this player last worked for a wage (one day's work a day). */
  workedOn?: number;
  /** Version 35: the world day this player last made a work of art (one a day). */
  composedOn?: number;
  /** Version 35: the day of the last lesson from each teacher (actor id to world day). */
  lessons?: Record<string, number>;
  guide?: { done: string[]; shown: number; last: number; off?: boolean; steered?: string[]; readAt?: { x: number; y: number; z: number; name: string }; back?: string; told?: Record<string, number> };
}

/** A line the game could not answer well, for designers (the gap log). Never world state. */
/** A live event is heard by players who come within one world day of it (world minutes). */
const LIVE_HEARD_FOR = 24 * 60;

/**
 * Version 5 movement hooks (transports, quarantine): `exit` may open a blocked
 * way (a boat over deep water) or close an open one (a town shut by quarantine);
 * `after` adds lines once the player has moved. Each returns null when it
 * isn't its business. Set by systems at load, read only in version 5 games.
 */
/** Version 6: later systems that light a room (a powered lamp post) say so here. */
export const lightHooks: ((c: GameContext) => boolean)[] = [];
/** Version 28: someone walking with the player (an escort, a rescued traveller): drawn beside them, named in the picture's words, and carrying a light at night. */
export const FOLLOW_V = 28;
/** Names of the people walking with the player now. A hook must only read. */
export const followHooks: ((c: GameContext) => string[])[] = [];
const followersOf = (c: GameContext): string[] => followHooks.flatMap((h) => h(c));
/** Version 46 (round 16, #125): people who began walking with the player this turn. The picture's words say they are
 * here, not that they walk beside you, since the words that find them come after the picture. A hook must only read. */
export const JOINED_V = 46;
export const joinHooks: ((c: GameContext) => string[])[] = [];
/** Version 28: on foot, travel to walks several steps toward a place in one go, stopping when something happens. */
export const WALK_V = 28;
/** Version 28: what systems add to a room's description is a second paragraph. */
export const PARA_V = 28;
/** Places the game is showing the way to now (a person you were sent to, a trouble), by the name it shows. A hook must only read. */
export const walkHooks: ((c: GameContext) => { name: string; at: string; arrive?: string }[])[] = [];
/** Version 51 (the tap curator): places a walk can set off for though they are further than a walk looks (the towns of
 * the home country). They are not aims: nothing shows the way to them unless asked. A hook must only read. */
export const placeHooks: ((c: GameContext) => { name: string; at: string }[])[] = [];

/**
 * Version 28: the first step of the best way from (x, y, z) toward (tx, ty), searched over the rooms of this region
 * (and the open edges into the next), so a coast or a thicket is walked around rather than paced along. Reads only
 * rooms whose regions the exits from here already read, so it pins nothing a step wouldn't. Undefined when no
 * room in reach is closer than here.
 */
export function wayToward(world: World, x: number, y: number, z: number, tx: number, ty: number, skip: (dir: string, to: [number, number, number]) => boolean = () => false, avoid?: (to: [number, number, number]) => boolean): string | undefined {
  const rx = Math.floor(x / REGION_SIZE), ry = Math.floor(y / REGION_SIZE);
  const dist = (a: number, b: number) => Math.abs(tx - a) + Math.abs(ty - b);
  const first = new Map<string, string>(), depth = new Map<string, number>(), q: [number, number, number][] = [[x, y, z]];
  first.set(x + ',' + y + ',' + z, ''); depth.set(x + ',' + y + ',' + z, 0);
  let best = '', bestD = dist(x, y), bestN = 0;
  for (let i = 0; i < q.length && i < 400; i++) {
    const [cx, cy, cz] = q[i]!, ck = cx + ',' + cy + ',' + cz, ex = world.exits(cx, cy, cz);
    for (const d of ['n', 'e', 's', 'w']) {
      const to = ex[d]?.to;
      if (!to || ex[d]!.blocked || to[2] !== z) continue;
      const k = to.join(',');
      if (first.has(k) || (i === 0 && skip(d, to))) continue;
      // version 30: rooms to keep out of on the way (a hazard), unless it is where you are going
      if (avoid && !(to[0] === tx && to[1] === ty) && avoid(to as [number, number, number])) continue;
      const f = i === 0 ? d : first.get(ck)!;
      const n = depth.get(ck)! + 1;
      first.set(k, f); depth.set(k, n);
      const dd = dist(to[0], to[1]);
      if (dd < bestD || dd === bestD && best && n < bestN) { best = f; bestD = dd; bestN = n; }
      // the next region's edge rooms count as places to reach, but the search doesn't go into them
      if (Math.floor(to[0] / REGION_SIZE) === rx && Math.floor(to[1] / REGION_SIZE) === ry) q.push(to as [number, number, number]);
    }
  }
  return best || undefined;
}

/** Version 36: the way toward a place is searched over this region and the ones around it, and a place it can't reach
 * is headed for by the open edge of that search nearest it, never a dead-end pocket that only happens to lie closer. */
export const FAR_WAY_V = 36;

/**
 * Version 36: the first step of the best way from (x, y, z) toward (tx, ty), over the rooms of this region and the
 * eight around it. When (tx, ty) is in reach, the shortest way there; when it isn't, the way to the room on the
 * search's outer edge nearest it (a room past which the land goes on), so a walk never ends in a pocket. Reads only
 * rooms of those nine regions, which a walk already reads. Undefined when nothing in reach leads anywhere closer.
 */
export function wayFar(world: World, x: number, y: number, z: number, tx: number, ty: number, skip: (dir: string, to: [number, number, number]) => boolean = () => false, avoid?: (to: [number, number, number]) => boolean): string | undefined {
  const rx = Math.floor(x / REGION_SIZE), ry = Math.floor(y / REGION_SIZE);
  const x0 = (rx - 1) * REGION_SIZE, x1 = (rx + 2) * REGION_SIZE - 1, y0 = (ry - 1) * REGION_SIZE, y1 = (ry + 2) * REGION_SIZE - 1;
  const inside = (a: number, b: number) => a >= x0 && a <= x1 && b >= y0 && b <= y1;
  const rim = (a: number, b: number) => a === x0 || a === x1 || b === y0 || b === y1;
  const dist = (a: number, b: number) => Math.abs(tx - a) + Math.abs(ty - b);
  const first = new Map<string, string>(), depth = new Map<string, number>(), q: [number, number, number][] = [[x, y, z]];
  first.set(x + ',' + y + ',' + z, ''); depth.set(x + ',' + y + ',' + z, 0);
  let near = '', nearD = dist(x, y), nearN = 0, edge = '', edgeD = Infinity, edgeN = 0;
  for (let i = 0; i < q.length && i < 3000; i++) {
    const [cx, cy, cz] = q[i]!, ck = cx + ',' + cy + ',' + cz, ex = world.exits(cx, cy, cz);
    for (const d of ['n', 'e', 's', 'w']) {
      const to = ex[d]?.to;
      if (!to || ex[d]!.blocked || to[2] !== z || !inside(to[0], to[1])) continue;
      const k = to.join(',');
      if (first.has(k) || (i === 0 && skip(d, to))) continue;
      const there = to[0] === tx && to[1] === ty;
      if (avoid && !there && avoid(to as [number, number, number])) continue;
      const f = i === 0 ? d : first.get(ck)!, n = depth.get(ck)! + 1;
      first.set(k, f); depth.set(k, n);
      if (there) return f;
      const dd = dist(to[0], to[1]);
      if (dd < nearD || dd === nearD && near && n < nearN) { near = f; nearD = dd; nearN = n; }
      // the rim of the search: the land goes on past it, so it is a way on, not a pocket
      if (rim(to[0], to[1])) { if (dd < edgeD || dd === edgeD && n < edgeN) { edge = f; edgeD = dd; edgeN = n; } continue; }
      q.push(to as [number, number, number]);
    }
  }
  // a target in reach only through what is to be avoided: no way here, so the caller can try without avoiding
  if (avoid && inside(tx, ty)) return undefined;
  // the target out of reach: the rim nearest it (the way on goes past it); else the nearest room found
  return edge || near || undefined;
}

/** The way-finder for a game's version: wayFar from version 36, wayToward before. */
export function wayFor(version: number, world: World, x: number, y: number, z: number, tx: number, ty: number, skip?: (dir: string, to: [number, number, number]) => boolean, avoid?: (to: [number, number, number]) => boolean): string | undefined {
  return version >= FAR_WAY_V ? wayFar(world, x, y, z, tx, ty, skip, avoid) : wayToward(world, x, y, z, tx, ty, skip, avoid);
}

export const moveHooks: {
  exit: ((c: GameContext, dir: string, e: import('./world.js').Exit | undefined) => import('./world.js').Exit | null)[];
  after: ((c: GameContext, dir: string, from: [number, number, number]) => Line[])[];
} = { exit: [], after: [] };
/** Version 51 (#407): a word before a walk steps into a room, from a system that knows what waits there (a border's
 * search for something carried that is outlawed), with a key so it is said once. A hook must only read. */
export const crossHooks: ((c: GameContext, to: [number, number, number]) => { key: string; say: string } | null)[] = [];
/** What a frozen player may still do: only verbs that change nothing. */
const FROZEN_VERBS = new Set(['look', 'examine', 'inventory', 'help', 'map', 'time', 'where', 'read', 'hints']);
/** Verbs that take no time (version 3): nothing ticks after them. */
let timeless = false;
/** True while the offers after a timeless command (status, history...) are made: nothing new should be drawn then. */
export const timelessTurn = (): boolean => timeless;
const TIMELESS = new Set([...FROZEN_VERBS, 'status', 'journal', 'quests', 'recipes', 'wares', 'alias', 'unalias', 'locate', 'news', 'laws', 'standing', 'remember', 'history', 'home', 'spells', 'gods', 'legends', 'holidays', 'titles', 'tongues', 'companions', 'court', 'reflect', 'goods', 'power', 'account', 'war', 'hull', 'age', 'songs', 'honours', 'armies', 'freight', 'say', 'shout', 'emote', 'tell', 'reply', 'who', 'ignore', 'unignore', 'storyteller']);

export interface Gap { kind: 'unmatched' | 'unanswered' | 'missing'; text: string; at: string; v: number; turn: number }
export const GAP_LIMIT = 200;

export interface Save {
  format: typeof SAVE_FORMAT;
  seed: string;
  player: Player;
  deltas: Delta[];
  /** The gap log: unmatched phrases and badly answered questions (capped, newest kept). */
  gaps?: Gap[];
}

/** A new save for one character. `playerId` must be unique and permanent (a random UUID). */
export function newSave(seed: string, playerId: string, name?: string): Save {
  return { format: SAVE_FORMAT, seed, player: { id: playerId, ...(name ? { name } : {}), pos: null, turn: 0, seen: {}, last: null, woke: false }, deltas: [] };
}

export interface ScopeItem { o: Thing; where: 'room' | 'inv' | 'in'; parent?: Thing }

export interface GameOptions {
  registry: Registry;
  systems: System[];
  /** Stage 8: write the chronicle's daily history from this game's turns (on by default; a shard leaves it to one). */
  worldTicks?: boolean;
  /** Force one generator version for every region (tests). Normally regions pin themselves. */
  fixedVersion?: number;
  /** The authoritative clock (the server's). World time comes only from here. */
  clock?: Clock;
  /** The server-held secret layer. Without it, secret content stays hidden (nothing is found). */
  secrets?: Secrets | null;
  /** Kill switch: verbs or effect types switched off by an operator (e.g. after an exploit). */
  disabled?: string[];
  /**
   * Actor tiers (engine/tiers.ts): people caught up in world events rise to the
   * near-player tier, and people pass on what they have heard of you. Built well
   * clear of the Nemesis patent (CLAUDE.md). On by default on the server.
   */
  actorMemory?: boolean;
  /** Stage 7: the world this player shares with others (one log and one generated world for everyone). */
  shared?: WorldParts;
  /** Stage 7: one parser for every player of a shared world (it is the same for all of them). */
  parser?: Parser;
  /** Stage 7: where a new character first wakes (a shared world spreads newcomers over many lawful starts). */
  startFor?: (player: string) => [number, number, number];
  /** Version 19: start a newcomer in the nearest town square in the sanctuary (on by default; tests built around the old start turn it off). */
  startInTown?: boolean;
  /** Stage 7: the other players of a shared world, for presence, talk, trade and fights. Absent when playing alone. */
  peers?: Peers;
  /** Stage 7: one gap log for every player of a shared world. */
  gaps?: Gap[];
}

/** Version 22: things to carry are listed apart from what is fixed in place. */
export const SCENERY_V = 22;
/** Version 25: naming a thing by a whole word of its name picks it over things whose words only start the same. */
export const WHOLE_WORD_V = 25;

export function currentVersion(registry: Registry): number {
  return Math.max(CODE_GENERATOR_VERSION, registry.latest);
}

/**
 * What every player of one world shares (stage 7): the delta log, the
 * generated world and the closed-form systems read from it. A single-player
 * game makes its own; a shared world makes one and gives it to every player.
 */
export interface WorldParts {
  store: DeltaStore;
  version: number;
  W: World;
  calendar: ReturnType<typeof createCalendar>;
  creatures: ReturnType<typeof createCreatures>;
  chronicle: ReturnType<typeof createChronicle>;
  disasters: ReturnType<typeof createDisasters>;
  travellers: ReturnType<typeof createTravellers>;
}

export function createWorldParts(seed: string, deltas: Delta[], opts: Pick<GameOptions, 'registry' | 'fixedVersion' | 'clock'> & { sanctuaries?: (rx: number, ry: number) => boolean }): WorldParts {
  const reg = opts.registry;
  const version = opts.fixedVersion ?? currentVersion(reg);
  const store = new DeltaStore(deltas);
  const clock = opts.clock ?? worldClock;

  /** The version a region was first observed at; pins it now if this is the first look. */
  function versionOf(rx: number, ry: number): number {
    if (opts.fixedVersion !== undefined) return opts.fixedVersion;
    const id = rx + ',' + ry;
    const v = store.pinned(id);
    if (v !== undefined) return v;
    store.record({ op: 'pin', region: id, v: version }, 'world', clock.now(), version);
    return version;
  }

  /**
   * The version a realm is drawn at (stage 5). A realm read in a version 5 game
   * is pinned then, like a region. A realm that has no pin but lies within three
   * realms of a region first seen at version 4 may have been read by version 4
   * code (borders, wars and epidemics reach that far), so it stays at 4.
   */
  let legacyRealms: Set<string> | null = null;
  function realmVersion(bx: number, by: number): number {
    if (opts.fixedVersion !== undefined) return opts.fixedVersion;
    if (version < 5) return version;
    const id = 'realm:' + bx + ',' + by;
    const v = store.pinned(id);
    if (v !== undefined) return v;
    if (!legacyRealms) {
      legacyRealms = new Set();
      for (const d of store.log) {
        const p = d as { op: string; region?: string; v?: number };
        if (p.op !== 'pin' || p.v !== 4 || String(p.region).startsWith('realm:')) continue;
        const [rx, ry] = String(p.region).split(',').map(Number) as [number, number];
        legacyRealms.add(Math.floor(rx / REALM_SIZE) + ',' + Math.floor(ry / REALM_SIZE));
      }
    }
    let at = version;
    if (legacyRealms.size) for (let dx = -3; dx <= 3 && at === version; dx++) for (let dy = -3; dy <= 3; dy++) if (legacyRealms.has(bx + dx + ',' + (by + dy))) { at = 4; break; }
    store.record({ op: 'pin', region: id, v: at }, 'world', clock.now(), version);
    return at;
  }

  const W: World = createWorld(seed, {
    registry: reg,
    versionOf,
    realmVersion,
    spawned: (id) => { const s = store.spawn(id); return s ? { kind: s.kind, at: s.at, v: s.v } : undefined; },
    ...(opts.sanctuaries ? { sanctuaries: opts.sanctuaries } : {}),
    // version 51 (#117): names drawn again only in a world begun at v51 or later, read without pinning
    peekVersion: (rx, ry) => opts.fixedVersion ?? store.pinned(rx + ',' + ry) ?? version,
    freshNames: (opts.fixedVersion ?? version) >= NEAR_NAME_V && !store.log.some((d) => (d.gv ?? 0) < NEAR_NAME_V),
  });
  const calendar = createCalendar(W, reg);
  const creatures = createCreatures(W, reg, store, calendar);
  // version 4: the world's coarse history and its travellers
  const chronicle = createChronicle(W.S, reg, W.society);
  const disasters = createDisasters(W, reg);
  const travellers = createTravellers(W, reg, store);
  return { store, version, W, calendar, creatures, chronicle, disasters, travellers };
}

export function createGame(save: Save, opts: GameOptions) {
  const reg = opts.registry;
  const parts = opts.shared ?? createWorldParts(save.seed, save.deltas, opts);
  const { store, version, W, calendar, creatures, chronicle, disasters, travellers } = parts;
  const player: Player = structuredClone(save.player);
  if (!player.id) throw new Error('A save needs a player id');
  const clock = opts.clock ?? worldClock;
  const secrets = opts.secrets ?? null;
  const disabled = new Set(opts.disabled ?? []);
  const invKey = 'inv:' + player.id;
  const combined = combineSystems(opts.systems);
  const { effects } = combined;
  const gaps: Gap[] = opts.gaps ?? structuredClone(save.gaps ?? []);
  const parser: Parser = opts.parser ?? createParser(reg, version);
  let Q: string[] = [];
  const q = (s: string) => { Q.push(s); };

  if (!player.pos) {
    const st = opts.startFor?.(player.id) ?? W.start();
    // version 19: a newcomer starts in the square of the nearest town in the sanctuary, among people
    player.pos = (version >= TOWN_V && opts.startInTown !== false ? W.townStart(st) : null) ?? st;
  }
  const pos = () => player.pos!;
  const key = () => pos().join(',');
  const hour = () => worldHour(clock.now());
  const phase = () => phaseOf(hour());
  /** Write a delta as this player. Throws TransferConflict if a move is stale. */
  const record = (d: DeltaBody, by: string = player.id) => store.record(d, by, clock.now(), version);
  /** Move a thing from where it is now. Returns false (and changes nothing) if it isn't there any more. */
  function transfer(id: string, from: string, to: string): boolean {
    try { record({ op: 'move', id, from, to }); return true; }
    catch (e) { if (e instanceof TransferConflict) return false; throw e; }
  }
  /** A player's name for display, looked up now (so renames reach all history). */
  const nameOfPlayer = (id: string) => store.displayName(id) ?? (id === player.id ? 'you' : 'someone');

  // ---- read = generate, then apply deltas ----
  /** A thing as it is now: generated, then its state (lit, cut, full...) applied from the deltas. */
  function thing(id: string): Thing | null {
    const o = W.object(id);
    if (!o) return null;
    const st = store.prop(id, 'state');
    if (typeof st !== 'string') return o;
    const S = reg.get<StateDef>('states', st);
    if (!S) return o;
    const tags = o.tags.filter((t) => !(S.removes ?? []).includes(t)).concat((S.adds ?? []).filter((t) => !o.tags.includes(t)));
    return { ...o, tags: [...tags, st], name: S.word + ' ' + o.name, examine: o.examine + (S.examine ? ' ' + S.examine : '') };
  }
  const things2 = (ids: string[]) => ids.map(thing).filter((t): t is Thing => !!t);
  function roomThings(k: string): Thing[] {
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    const rm = W.room(x, y, z);
    const ids = rm.objs.map((o) => o.id).filter((id) => !store.moved(id));
    for (const id of store.spawnedAt(k)) if (!store.moved(id) && !ids.includes(id)) ids.push(id);
    for (const id of store.movedInto(k)) if (!ids.includes(id)) ids.push(id);
    q('generate room(' + k + ') + deltas');
    return things2(ids);
  }
  function contentsOf(o: Thing): Thing[] {
    const ids = o.contents.filter((id) => !store.moved(id));
    for (const id of store.movedInto(o.id)) if (!ids.includes(id)) ids.push(id);
    return things2(ids);
  }
  const isOpen = (o: Thing) => o.alwaysOpen || store.prop(o.id, 'open') === true;
  const inventory = () => things2(store.movedInto(invKey));

  function scope(): ScopeItem[] {
    const out: ScopeItem[] = [];
    for (const o of roomThings(key())) { out.push({ o, where: 'room' }); if (o.container && isOpen(o)) contentsOf(o).forEach((c) => out.push({ o: c, where: 'in', parent: o })); }
    for (const o of inventory()) { out.push({ o, where: 'inv' }); if (o.container && isOpen(o)) contentsOf(o).forEach((c) => out.push({ o: c, where: 'in', parent: o })); }
    return out;
  }

  function resolve(words: string[], pool: ScopeItem[], many = false): { list: ScopeItem[]; all?: boolean } | { err: string; all?: boolean } {
    if (!words.length) return { err: 'What do you mean?' };
    if (words.length === 1 && words[0] === 'it' && player.last) {
      const f = pool.find((s) => s.o.id === player.last);
      return f ? { list: [f] } : { err: 'You can\'t see it any more.' };
    }
    if (words[0] === 'all' || words[0] === 'everything') return pool.length ? { list: pool, all: true } : { err: 'There is nothing here.', all: true };
    const phrase = words.join(' ');
    let m = pool.filter((s) => s.o.name.toLowerCase() === phrase || s.o.noun === phrase || s.o.name.toLowerCase() === 'the ' + phrase);
    // version 25: a whole word of the name ("clock" in "clock tower") wins over the start of one ("clockwork bench")
    if (!m.length && version >= WHOLE_WORD_V) m = pool.filter((s) => { const ws = s.o.name.toLowerCase().split(/[\s-]+/); return words.every((w) => ws.includes(w)); });
    if (!m.length) m = pool.filter((s) => { const nm = s.o.name.toLowerCase(); return words.every((w) => nm.split(/[\s-]+/).some((p) => p.startsWith(w) && w.length >= 2) || nm.includes(w)); });
    // version 28: a plural names the things the room lists in a group ("examine boulders" for two huge boulders)
    if (!m.length && version >= FOLLOW_V && /s$/.test(words[words.length - 1]!) && words[words.length - 1]!.length > 3) {
      const last = words[words.length - 1]!, one = [last.slice(0, -1), ...(/(?:ch|sh|ss|x|o)es$/.test(last) ? [last.slice(0, -2)] : []), ...(/ies$/.test(last) ? [last.slice(0, -3) + 'y'] : [])];
      for (const w of one) { const r = resolve([...words.slice(0, -1), w], pool, true); if ('list' in r) return r; }
    }
    if (!m.length) return { err: 'You see no ' + phrase + ' here.' };
    // a plural means them all ("take feathers")
    if (many) return { list: m };
    // version 50 (#347): of several alike, the one whose whole name is the words ("sell rune blade" beside an old and a
    // slender one) is the one meant, so a tap that names it plainly works
    if (m.length > 1 && version >= EXACT_V) {
      const exact = m.filter((s) => s.o.name.toLowerCase() === phrase || s.o.name.toLowerCase() === 'the ' + phrase);
      if (exact.length && new Set(exact.map((s) => s.o.name)).size === 1) return { list: [exact[0]!] };
    }
    if (m.length > 1) {
      const names = [...new Set(m.map((s) => s.o.name))];
      if (names.length > 1) return { err: 'Which ' + m[0]!.o.noun + ', the ' + list(names).replace(/, /g, ', the ').replace(' and ', ' or the ') + '?' };
    }
    return { list: [m[0]!] };
  }

  function phrase(id: string, r: Rng): string { return pick(r, W.phrases(id)); }

  /** The person here now (version 3 people keep hours: someone out in the fields isn't here at noon). */
  function actorIn(rm: Room): Actor | null {
    const a = rm.actor;
    // version 5: someone hired travels with whoever hired them, not at home
    if (a && version >= 5 && store.prop(a.id, 'hiredBy')) return null;
    // version 51: someone gone to see a player is not at home until they are back; someone come to see one is here
    // (a guest with the player is in their room as far as the world is concerned, `guestHere`, but is never taken for the
    // room's own person: a shopkeeper come to find you doesn't keep shop in someone else's house)
    const away = a && version >= GUEST_V && awayNow(store, a.id, clock.now());
    const out = a && !away && isIn(reg, a, phase(), rm.v, version) ? a : null;
    // version 6: households age, and a child takes the house when a life runs out (engine/generations.ts)
    return out && version >= 6 ? personNow(ctx, out) : out;
  }
  function actorHere() { return actorIn(W.room(...pos())); }

  /** Latent properties of an entity that have woken. */
  function awakeLatents(entity: string, carrier: 'actor' | 'thing', v: number) {
    return W.latents(entity, carrier, v).filter((l) => store.isAwake(entity, l.id));
  }

  /** How bright it is here (version 3 regions; older regions are always light enough). With `own`, only the lights the
   * player brings count, not a town's street lamps (the curfew asks for a light you carry). */
  function lightHere(own = false): Light {
    const [x, y, z] = pos();
    if (version < 3 || W.regionOf(x, y).v < 3) return 'bright';
    const lit = (o: Thing) => o.tags.includes('light-source') || o.tags.includes('lit') || o.tags.includes('fire');
    // version 5: a light spell or a flare lights the way (a `light` buff on the player)
    // version 24: a town's streets are lamp-lit at night, so nobody gropes in the dark in the square
    const lamps = !own && version >= NIGHT_V && z === 0 && !!W.room(x, y, z).settlement;
    const here = lamps || inventory().some(lit) || roomThings(key()).some(lit) || version >= 5 && ((player.buffs?.light ?? 0) > player.turn || Object.values(player.parts ?? {}).some((p) => reg.get<{ tags?: string[] } & import('./packs.js').Entry>('augments', p)?.tags?.includes('darkvision'))) || version >= 6 && lightHooks.some((h) => h(ctx)) || !own && version >= FOLLOW_V && followersOf(ctx).length > 0;
    return calendar.light(x, y, z, clock.now(), here);
  }

  /** Version 30: the sky is covered (cloud, rain, fog...), so no sun, stars or cloud shadows show. */
  function covered(x: number, y: number): boolean {
    const [rx, ry] = W.regionCoords(x, y), w = calendar.weather(rx, ry, clock.now());
    return !!w && W.phrases('sky.covered').includes(w.id);
  }

  /** Version 30: the sentences of a room's words that hold here and now. A sentence holding a phrase from `fit.day`
   * needs daylight, `fit.sun` an open sky by day, `fit.town` a settlement, `fit.road` a road or settlement, `fit.trees` trees. */
  function fitted(text: string, rm: ReturnType<World['room']>): string {
    const [x, y, z] = [rm.x, rm.y, rm.z], ph = phase(), lit = ph !== 'night', open = z === 0 && lit && ph !== 'dusk' && !covered(x, y);
    const fails = (id: string, holds: boolean) => !holds && W.phrases(id).some((p) => sentence.toLowerCase().includes(p));
    let sentence = '';
    // version 31: "warm air" can't hold on a snowfield or in a frost
    // version 32: gulls and salt wind only by water (here or a step away)
    const wet = () => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => W.biomeDef(W.room(x + dx!, y + dy!, z).biome).tags?.includes('water'));
    const chilly = () => W.biomeDef(rm.biome).tags?.includes('cold') || (z >= 0 && ['frost', 'snow'].includes(calendar.weather(...W.regionCoords(x, y), clock.now())?.id ?? ''));
    const bad = (sn: string) => {
      sentence = sn;
      return fails('fit.day', lit) || fails('fit.sun', open) || fails('fit.town', !!rm.settlement) || fails('fit.road', !!rm.settlement || !!rm.road) || fails('fit.trees', TREES.has(rm.biome))
        || version >= DARK_ALT_V && fails('fit.warm', !chilly())
        || version >= GRAMMAR_V && (fails('fit.town.44', !!rm.settlement) || fails('fit.coast.44', !!rm.settlement || wet()))
        || version >= QUIET_V && (fails('fit.autumn', calendar.season(clock.now())?.id === 'autumn') || fails('fit.coast', wet()) || fails('fit.green', !W.biomeDef(rm.biome).tags?.some((t) => t === 'cold' || t === 'dry')));
    };
    // a sentence that fails keeps what comes before its last comma, if that holds alone ("You are among trees, light falling in patches.")
    const fit = (sn: string): string => {
      if (!bad(sn)) return sn;
      const cut = sn.lastIndexOf(', ');
      if (cut < 0) return '';
      const head = sn.slice(0, cut);
      return head.split(/\s+/).length < 3 ? '' : bad(head) ? fit(head) : head + '. ';
    };
    return (text.match(/[^.!?]+(?:[.!?]+["')]*\s*|$)/g) ?? [text]).map(fit).join('').trim();
  }

  /** Version 45: was this room described lately? Notes it as described now either way. */
  function describedLately(k: string): boolean {
    const now = player.turn, d = (player.described ??= []);
    const i = d.findIndex(([r]) => r === k), lately = i >= 0 && now - d[i]![1] <= BRIEF_TURNS;
    if (i >= 0) d.splice(i, 1);
    d.push([k, now]);
    while (d.length > 30 || (d.length && now - d[0]![1] > BRIEF_TURNS)) d.shift();
    return lately;
  }

  function describe(full: boolean, brief = false): Line[] {
    const [x, y, z] = pos(), rm = W.room(x, y, z), R = W.regionOf(x, y), k = key();
    if (version >= BRIEF_V) { const lately = describedLately(k); brief = brief && lately && !full; }
    else brief = false;
    q('describe(room ' + k + ')');
    const L: Line[] = [];
    const B = W.biomeDef(rm.biome);
    const sp = rm.setpiece ? reg.get<import('./types.js').SetpieceDef>('setpieces', rm.setpiece) : undefined;
    const v2title = rm.settlement ? (rm.settlement.square ? reg.require<GenreDef>('genres', rm.genre!).settlement.square + ' of ' + rm.settlement.name : reg.require<GenreDef>('genres', rm.genre!).settlement.street + ' in ' + rm.settlement.name)
      : rm.road ? reg.require<GenreDef>('genres', rm.genre!).road.title : undefined;
    const title = store.nameOf(k)?.text ?? sp?.title ?? v2title ?? cap(B.label);
    L.push({ t: 'title', s: title + ' · ' + (z < 0 ? 'beneath ' : '') + R.name });
    // version 19: a town's rooms are its streets, not the open country under them
    const TS = rm.v >= TOWN_V && rm.settlement && z === 0 ? reg.get<{ streets: string[] } & import('./packs.js').Entry>('townscapes', rm.genre!) : undefined;
    let text = TS ? (rm.settlement!.square ? '' : pick(W.streamFor('describe', rm.key, 'street'), TS.streets)) : rm.line + (rm.more ? ' ' + rm.more : '');
    if (rm.site && z === 0) text += ' ' + rm.site.desc;
    if (rm.v >= 2 && z === 0) text += describeV2(rm);
    text = text.trim();
    // version 30: a sentence that can't hold here now (a skylark at night, bees on roofs out on the heath) is left out
    if (version >= FIT_V) text = fitted(text, rm) || 'You are in ' + an(B.label) + '.';
    // version 30: a way down from the open country is in the room's words, not only in the list of exits
    if (version >= FIT_V && z === 0 && W.exits(x, y, z).d?.to && !W.phrases('way.down.words').some((w) => text.toLowerCase().includes(w))) text += ' ' + pick(W.streamFor('describe', rm.key, 'down'), W.phrases('way.down'));
    if (z === 0) { const ph = phase(); if (ph !== 'day') text += ' ' + W.phrases('phase.' + (ph === 'night' && version >= FIT_V && covered(x, y) ? 'night.covered' : ph))[0]; }
    // version 28: what the place's systems add (customs, music, a sickness, how rare it is) is a paragraph of its own,
    // so the place itself reads in a glance on a phone
    const added: string[] = [];
    ctx.looking = full;
    if (version >= 3 && !brief) for (const sys of opts.systems) for (const s of sys.describe?.(ctx) ?? []) { if (hush(sys.id, s, full)) continue; if (version >= PARA_V) added.push(s); else text += ' ' + s; }
    if (!brief) L.push({ t: 'text', s: text });
    if (added.length && !brief) { const a = version >= FIT_V ? fitted(added.join(' '), rm) : added.join(' '); if (a) L.push({ t: 'text', s: a }); }
    const dark = lightHere() === 'dark';
    if (z === 1 && !brief) {
      const sights: string[] = [];
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) sights.push(W.region(R.rx + dx, R.ry + dy).name + ' to the ' + compass(dx, dy));
      const lm = W.findSite(x, y, 'stones', 2) || W.findSite(x, y, 'tower', 2) || W.findSite(x, y, 'shrine', 2);
      L.push({ t: 'text', s: 'From up here you can see the lands around: ' + list(sights) + '.' + (lm && lm.d > 0 ? ' Far to the ' + compass(lm.x - x, lm.y - y) + ' you make out the ' + lm.name + ' of ' + lm.region + '.' : '') });
      q('vista(region ' + R.rx + ',' + R.ry + ' + 4 neighbours)');
    }
    const who = actorIn(rm);
    const aged = who?.age === undefined ? 'a ' : who.age >= ELDER ? 'an old ' : who.age < 25 ? 'a young ' : 'a ';
    if (who) L.push({ t: 'npc', s: who.name + ', ' + aged + who.trait + ' ' + who.role + (who.home && rm.settlement ? ' of ' + rm.settlement.name : '') + ', is here.' });
    else if (rm.actor && version >= GUEST_V && awayNow(store, rm.actor.id, clock.now())) {
      // version 51: someone gone to find the player is said to be on their way, not out until another hour
      L.push({ t: 'dim', s: 'Nobody is home. ' + personNow(ctx, rm.actor).name + ', the ' + rm.actor.role + ', has gone out to find you.' });
    }
    else if (rm.actor) {
      // version 32: an empty house says when its keeper is in, so the player knows to come back
      const back = version >= QUIET_V ? (['dawn', 'day', 'dusk', 'night'] as const).find((p) => { const w = whereabouts(reg, rm.actor!.person, p); return w === 'home' || w === 'work'; }) : undefined;
      const when = back ? ' Back ' + (back === 'day' ? 'during the day' : back === 'night' ? 'after dark' : 'at ' + back) + '.' : '';
      L.push({ t: 'dim', s: 'Nobody is home. ' + (version >= 6 ? personNow(ctx, rm.actor).name : rm.actor.name) + ', the ' + rm.actor.role + ', is ' + awayWord(whereabouts(reg, rm.actor.person, phase())) + '.' + when });
    }
    // version 7: other players standing here (a shared world)
    const others = version >= 7 ? opts.peers?.here() ?? [] : [];
    if (others.length) L.push({ t: 'npc', s: list(others.map((p) => p.name)) + (others.length > 1 ? ' are' : ' is') + ' here.' });
    const objs = roomThings(k);
    if (dark) L.push({ t: 'dim', s: version >= NIGHT_V ? W.phrases('dark.shapes')[0]! : 'It is too dark to make anything out. A light would help.' });
    else {
      // version 22: what you can carry, then what stands here, so nobody tries to take a brick terrace
      const loose = version >= SCENERY_V ? objs.filter((o) => o.portable) : objs, fixed = version >= SCENERY_V ? objs.filter((o) => !o.portable) : [];
      if (loose.length) L.push({ t: 'text', s: 'You notice ' + things(loose) + '.' });
      if (fixed.length && !brief) L.push({ t: 'text', s: 'Fixed in place here: ' + things(fixed) + '.' });
      for (const o of objs) if (o.container && isOpen(o)) { const c = contentsOf(o); if (c.length || full || version < ECHO_V) L.push({ t: 'dim', s: (version >= GRAVE_V && ownGrave(ctx, o) ? 'In your grave' : 'In the ' + o.name) + ': ' + (c.length ? things(c) : 'nothing') + '.' }); }
    }
    if (version >= 3) for (const sys of opts.systems) L.push(...(sys.present?.(ctx) ?? []).filter((l) => l.t !== 'dim' || typeof l.s !== 'string' || (version >= WARN_V && warnings.has(l)) || !hush(sys.id, l.s, full)));
    for (const c of store.carvings(k)) L.push({ t: 'dim', s: 'Carved here: "' + c.text + '"' + (c.by === player.id ? ' (your carving)' : '') });
    const ex = W.exits(x, y, z);
    q('exits(room ' + k + ')');
    const dirs = reg.all<import('./types.js').DirectionDef>('directions');
    const name = (id: string) => dirs.find((d) => d.id === id)!.name;
    const open = Object.keys(ex).filter((d) => ex[d]!.to).map(name);
    const blocked = Object.keys(ex).filter((d) => ex[d]!.blocked);
    L.push({ t: 'exits', s: open.length ? 'You can go ' + list(open) + '.' : 'There is no obvious way on.' });
    if (full) blocked.forEach((d) => L.push({ t: 'dim', s: ex[d]!.blocked + ' lies ' + name(d) + '.' }));
    return L;
  }

  /** What version 2 adds to a room's description: settlement, road, force and air, all read from the room's facts. */
  /** Version 44: these words were said lately (and are noted as said now, so they come again only after a while). */
  function echoed(s: string): boolean {
    if (version < ECHO_V) return false;
    const h = h32(s, 0).toString(36), now = player.turn, e = (player.echo ??= []);
    const i = e.findIndex(([x]) => x === h), gap = version >= PLACE_V ? AWAY_TURNS : ECHO_TURNS;
    if (i >= 0 && now - e[i]![1] < gap) {
      // version 47: still true here, so still quiet: the line is noted as seen now, and comes again only after a while away
      if (version >= PLACE_V) { e.splice(i, 1); e.push([h, now]); }
      return true;
    }
    if (i >= 0) e.splice(i, 1);
    e.push([h, now]);
    while (e.length > 40 || (e.length && now - e[0]![1] >= gap)) e.shift();
    return false;
  }

  /** Leave out this system's words about the place, said lately? A look says them all, and from PLACE_V notes them as said. */
  function hush(sys: string, s: string, full: boolean): boolean {
    if (!(version >= LORE_ECHO_V ? ECHOED_51 : version >= PLACE_V ? ECHOED_47 : ECHOED).has(sys)) return false;
    if (!full) return echoed(s);
    if (version >= PLACE_V) echoed(s);
    return false;
  }

  function describeV2(rm: ReturnType<World['room']>): string {
    let t = '';
    const G = rm.genre ? reg.require<GenreDef>('genres', rm.genre) : null;
    if (!G) return t;
    if (rm.settlement) {
      const st = rm.settlement;
      if (st.square) t += ' ' + pick(W.streamFor('describe', rm.key, 'settlement'), G.settlement.lines) + ' This is ' + st.name + ', ' + (version >= TIDY_V ? an(st.word) : 'a ' + st.word) + ' known for its ' + st.trade + '.';
      else t += ' The houses of ' + st.name + ' stand close around you.';
    }
    if (rm.road) {
      const dirs = rm.road.links.map((c) => { const [x, y] = c.split(',').map(Number) as [number, number]; return compass(x - rm.x, y - rm.y); });
      t += ' ' + G.road.line.replace('{dirs}', list([...new Set(dirs)]));
    }
    if (rm.force) t += ' ' + reg.require<import('./types.js').ForceDef>('forces', rm.force).line;
    if (rm.air) {
      // version 30: an air line that can't hold here (a billboard out in the wild) gives way to one of the genre's that can
      let air = rm.air;
      // (version 44: with the genre's open-country lines too, for a genre whose own lines all need houses or water)
      const lines = [...(G.air ?? []), ...(version >= GRAMMAR_V ? reg.get<{ options: string[] } & import('./packs.js').Entry>('phrases', 'air.wild.' + rm.genre)?.options ?? [] : [])];
      if (version >= FIT_V && !fitted(air, rm)) air = lines.map((a) => fitted(a, rm)).find((a) => a === a.trim() && a.length > 0 && lines.includes(a)) ?? air;
      t += ' ' + air;
    }
    return t;
  }

  /** quiet (version 28, a walk): only the step and what happened on it, not the room's description. */
  function move(d: string, quiet = false): Line[] {
    // version 42: a death ends the turn: a flee or a walk that was under way when it came goes no further
    if (diedNow()) return [];
    const ex = W.exits(...pos());
    q('exits(room ' + key() + ')');
    let e = ex[d];
    if (version >= 5) for (const h of moveHooks.exit) e = h(ctx, d, e) ?? e;
    const from = [...pos()] as [number, number, number];
    const dname = reg.require<import('./types.js').DirectionDef>('directions', d).name;
    if (!e) return [{ t: 'text', s: d === 'u' ? 'There is nothing to climb here.' : d === 'd' ? 'There is no way down here.' : 'You can\'t go that way.' }];
    // version 40: a hook's whole sentence is said as it is
    if (e.blocked) return [{ t: 'text', s: version >= FLOW_V && /[.!]$/.test(e.blocked) ? e.blocked : e.blocked + ' blocks the way ' + dname + '.' }];
    player.pos = [...e.to!] as [number, number, number];
    const k = key(), again = !!player.seen[k];
    player.seen[k] = 1;
    const extra = version >= 5 ? moveHooks.after.flatMap((h) => h(ctx, d, from)) : [];
    // version 30: stepping out from under a weather front (or in under one) is said, so the sky doesn't just change
    if (version >= FIT_V && from[2] === 0 && player.pos[2] === 0 && phase() !== 'night') {
      const was = covered(from[0], from[1]), now = covered(player.pos[0], player.pos[1]);
      if (was !== now) extra.push({ t: 'text', s: W.phrases(now ? 'front.in' : 'front.out')[0]! });
    }
    return [{ t: 'dim', s: 'You go ' + dname + '.' + (again ? ' This place is familiar.' : '') } as Line].concat(extra, quiet ? [] : describe(false, again));
  }

  // ---- world events: the only way new content reaches places already seen ----
  function fireEvents(): Line[] {
    const out: Line[] = [];
    for (const ev of reg.at<EventDef>('events', version)) {
      if (store.fired(ev.id) || player.turn < ev.trigger.turn) continue;
      record({ op: 'event', event: ev.id, turn: player.turn }, 'event:' + ev.id);
      q('event(' + ev.id + ')');
      out.push({ t: 'event', s: ev.message });
      for (const eff of ev.effects) {
        const h = disabled.has(eff.type) ? undefined : effects.get(eff.type);
        if (h) out.push(...h.fn(ctx, eff, ev));
      }
    }
    return out;
  }

  /** Is this player held still by an operator? The latest freeze delta for them decides. */
  function frozen(): boolean {
    let on = false;
    for (const d of store.log) if (d.op === 'freeze' && (d as { player?: string }).player === player.id) on = !!(d as { on?: boolean }).on;
    return on;
  }

  /** Live events an operator ran in character (as a deity or a faction). Canon: recorded in the log; each player hears each once. */
  function liveEvents(): Line[] {
    const out: Line[] = [];
    for (const d of store.log) {
      if (d.op !== 'live' || !d.did || player.heard?.[d.did]) continue;
      if (typeof d.t === 'number' && clock.now() - d.t > realMsFor(LIVE_HEARD_FOR)) continue;
      const e = d as unknown as { voice: string; text: string };
      (player.heard ??= {})[d.did] = 1;
      out.push({ t: 'event', s: e.voice + ': "' + e.text + '"' });
    }
    return out;
  }

  /** Rooms the player has seen at ground level, in a fixed order (oldest regions first). */
  function seenGroundRooms(): string[] {
    return Object.keys(player.seen).filter((k) => k.endsWith(',0')).sort();
  }

  /** Write to the gap log: something a player typed or asked that the game could not answer well. */
  function gap(kind: Gap['kind'], text: string): void {
    gaps.push({ kind, text: text.slice(0, 120), at: key(), v: W.room(...pos()).v, turn: player.turn });
    if (gaps.length > GAP_LIMIT) gaps.splice(0, gaps.length - GAP_LIMIT);
  }
  /** Remember that the player now knows of a place (told, or read). */
  function learn(ids: string[]): void {
    if (!ids.length) return;
    player.known ??= {};
    for (const id of ids) player.known[id] = 1;
  }

  // ---- player aliases: a phrase a player confirmed maps to a command, for them only ----
  let aliasMemo: { n: number; map: Map<string, string> } | null = null;
  function aliases(): Map<string, string> {
    if (aliasMemo && aliasMemo.n === store.log.length) return aliasMemo.map;
    const map = new Map<string, string>();
    for (const d of store.log) {
      if (d.op !== 'alias' || d.by !== player.id) continue;
      const a = d as unknown as { phrase: string; command: string };
      if (a.command) map.set(a.phrase, a.command); else map.delete(a.phrase);
    }
    aliasMemo = { n: store.log.length, map };
    return map;
  }
  const aliasKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();

  const ctx = {
    world: W, store, player, registry: reg, version, parser, clock, secrets, invKey,
    q, key, pos, hour, phase, record, transfer, nameOfPlayer,
    roomThings, contentsOf, isOpen, inventory, scope, resolve, describe, move, diedNow, actorHere, phrase, awakeLatents, seenGroundRooms,
    regionSize: REGION_SIZE, thing, gap, learn, aliases, aliasKey, calendar, lightHere, creatures, chronicle, disasters, travellers,
    actorMemory: opts.actorMemory === true,
    /** Version 32: true while a full look describes the room (systems say the sky then, not on every step). */
    looking: false,
    /** Stage 7: the other players of a shared world (null when playing alone). */
    peers: opts.peers ?? null,
  };

  function act(intent: Intent): Line[] {
    if (disabled.has(intent.verb)) return [{ t: 'text', s: 'That is switched off for now.' }];
    const h = handlerFor(combined, opts.systems, intent.verb, reg);
    if (!h) return [{ t: 'text', s: 'You can\'t do that yet.' }];
    return h(ctx, intent);
  }

  /**
   * The world clock (stage 4): write the chronicle of every realm in play up
   * to now. It runs at most once per world day per game (the server also calls
   * it on a timer for games nobody is playing); doing it more or less often
   * writes the same history.
   */
  let tickedDay = -1;
  function worldTick(force = false): number {
    if (version < 4 || (opts.worldTicks === false && !force)) return 0;
    const day = Math.floor(worldMinutes(clock.now()) / 1440);
    if (!force && day === tickedDay) return 0;
    tickedDay = day;
    return chronicle.worldTick(store, clock.now(), version);
  }

  /** Version 30: the stats and the most health the body holds, to tell the player when either changes. */
  function selfNow(): { hp: number; st: Record<string, number> } { return { hp: limits(ctx).hp, st: lifeStats(ctx) }; }
  function selfChanged(a: { hp: number; st: Record<string, number> }, b: { hp: number; st: Record<string, number> }, said: Line[]): Line[] {
    const out: Line[] = [], told = said.map((l) => String(l.s ?? '').toLowerCase()).join(' ');
    for (const k of Object.keys(b.st)) {
      const was = a.st[k] ?? b.st[k]!, now = b.st[k]!;
      if (was === now || told.includes(k + ' rises') || told.includes(k + ' falls')) continue;
      out.push({ t: 'event', s: 'Your ' + k + ' ' + (now > was ? 'rises' : 'falls') + ' to ' + now + '.' });
    }
    if (b.hp !== a.hp && !/most health|health now/.test(told)) out.push({ t: 'event', s: (b.hp > a.hp ? 'You feel hardier' : 'You feel frailer') + ': the most health you can have is now ' + b.hp + '.' });
    return out;
  }

  /** Version 32: small slips mended in what is said ("a useful scrap", "two pieces of driftwood"). */
  function tidy(out: Line[]): void {
    if (version < QUIET_V) return;
    for (const l of out) if (typeof l.s === 'string') l.s = tidyText(l.s);
  }
  function tidyText(s: string): string {
    if (version >= GRAMMAR_V) s = agree(s);
    if (version >= AGREE_V) s = agree47(s);
    if (version >= WORDS50_V) s = words50(reg, s);
    return s.replace(/\b([Aa])n (us[eu]|uni(?:corn|form|on|que|t|vers)|eu)/g, '$1 $2').replace(/\b(\w+) (driftwood|firewood|kindling|deadwood)s\b/g, '$1 pieces of $2');
  }
  /** Version 42: the player died during the command now being carried out. */  /** Version 42: the player died during the command now being carried out. */
  let deaths0 = 0;
  function diedNow(): boolean { return version >= REVIVE_V && (player.deaths ?? 0) > deaths0; }
  function command(input: string): { lines: Line[]; queries: string[] } {
    Q = [];
    deaths0 = player.deaths ?? 0;
    worldTick();
    const alias = aliases().get(aliasKey(input));
    if (alias) { q('alias(' + aliasKey(input) + ' → ' + alias + ')'); input = alias; }
    const parsed = parser.parse(input);
    let out: Line[] = [];
    if (!player.woke) {
      player.woke = true;
      if (player.name && store.displayName(player.id) !== player.name) record({ op: 'ident', player: player.id, name: player.name });
      player.seen[key()] = 1;
      out.push({ t: 'dim', s: 'You open your eyes.' });
      const first = parsed[0];
      if (!first || isError(first) || first.verb === 'look') {
        out = out.concat(describe(true));
        player.turn++;
        if (version >= 2) out.push(...guideAfter(ctx, 'look', out));
        tidy(out);
        offerNext(ctx, null, out);
        return { lines: out, queries: Q };
      }
    }
    out.push(...liveEvents());
    let lastIntent: Intent | null = null;
    for (const p of parsed.slice(0, 5)) {
      if (!isError(p) && !p.meta && frozen() && !FROZEN_VERBS.has(p.verb)) {
        out.push({ t: 'dim', s: 'The world holds you still for a moment while its keepers look into something. You can look around, but not act.' });
        continue;
      }
      if (isError(p)) {
        out.push({ t: 'text', s: 'I don\'t know the word "' + p.word + '".' + (p.suggestions.length ? ' Did you mean ' + list(p.suggestions.map((s) => s.toUpperCase())).replace(' and ', ' or ') + '?' : ' Type help for ideas.') });
        if (version >= 2) { gap('unmatched', p.raw); out.push(...advise(ctx, p.raw, null)); }
        continue;
      }
      if (p.meta) { out.push({ t: 'meta', s: p.verb, arg: p.text.trim().split(/\s+/).join('-') }); continue; }
      const hp0 = player.body?.hp;
      const self0 = version >= FIT_V && player.body ? selfNow() : null;
      // version 46: the purse, to say it when the turn changes it
      const purse0 = version >= PURSE_V ? JSON.stringify(ctx.store.purse(playerAccount(player.id))) : null;
      noteBefore(ctx);
      deaths0 = player.deaths ?? 0;
      const res = act(p);
      out = out.concat(res);
      lastIntent = p;
      noteDone(ctx, p.raw);
      noteLooked(ctx, p);
      noteTalked(ctx, p);
      if (version >= 2) out.push(...advise(ctx, p.raw, { intent: p, result: res }));
      player.turn++;
      // version 42: a death ends the turn, so nothing more of it happens to the one brought back (no fine on the cot)
      if (version >= 3 && !TIMELESS.has(p.verb)) for (const sys of opts.systems) { if (diedNow()) break; out.push(...(sys.tick?.(ctx) ?? [])); }
      // a tick can lower the most the body holds (a curse, thirst, a fading power): keep hp, stamina and focus within it
      if (version >= 3 && !TIMELESS.has(p.verb)) clampBody(ctx);
      out = out.concat(fireEvents());
      // version 50 (#160): a health line said before the ticks (after a rest) says the health as the turn ends, so the
      // mend offer below it never names one more
      if (version >= HEALTH_NOW_V && player.body) for (const l of out) if (l.t === 'dim' && typeof l.s === 'string' && /^Health \d+ of \d+/.test(l.s)) {
        const m = limits(ctx).hp, h = player.body.hp;
        l.s = l.s.replace(/^Health \d+ of \d+(, whole again)?/, 'Health ' + h + ' of ' + m + (h >= m ? ', whole again' : ''));
      }
      // harm is always followed by where it leaves you, so a trap or a bite is never only a sentence
      const hp1 = player.body?.hp;
      if (hp0 !== undefined && hp1 !== undefined && hp1 < hp0 && hp1 > 0 && !out.some((l) => /\bHealth \d+ of \d+/.test(l.s))) out.push({ t: 'dim', s: 'Health ' + hp1 + ' of ' + limits(ctx).hp + (hp1 * 4 <= limits(ctx).hp ? '. You are badly hurt: rest, eat or find healing.' : '.') });
      // version 30: a stat or the most health you hold never changes without a word
      if (self0 && player.body) out.push(...selfChanged(self0, selfNow(), out));
      // version 46 (round 17, #100): a purse that changed is said, as one sum (round 17 showed it on turn 13 and never again)
      if (purse0 !== null && purse0 !== JSON.stringify(ctx.store.purse(playerAccount(player.id))) && !out.some((l) => /\ball told\b/.test(String(l.s ?? ''))) && purseWorthSaying(ctx)) out.push({ t: 'dim', s: purseTold(ctx) });
      if (version >= 2) out.push(...guideAfter(ctx, p.verb, out));
      // version 42: nothing typed after a death in the same go is carried out, and no tap offered before it stands
      if (diedNow()) { staleBeforeDeath(out); break; }
    }
    // version 5: a named thing already carries its article ("the Sword of Belo"), so drop the one put before it
    if (version >= 5) for (const l of out) if (typeof l.s === 'string' && / the [A-Z]/.test(l.s)) l.s = l.s.replace(/\b(?:[Tt]he|[Aa]n?) (?=the [A-Z])/g, '');
    // version 30: a name that already says "the" ("the grey cough") after a line that does too
    if (version >= FIT_V) for (const l of out) if (typeof l.s === 'string' && /\b[Tt]he the\b/.test(l.s)) l.s = l.s.replace(/\b([Tt]he) the\b/g, '$1');
    // version 32: "a useful scrap", not "an useful scrap"
    // and "two pieces of driftwood", not "two driftwoods"
    tidy(out);
    // version 44: a line said twice in one turn (five systems noting one quake, two looks in one go) is said once
    if (version >= ECHO_V) { const said = new Set<string>(); out = out.filter((l) => typeof l.s !== 'string' || l.t === 'title' || l.t === 'exits' || l.t === 'art' || !!l.opts?.length ? true : said.has(l.s) ? false : (said.add(l.s), true)); }
    // version 33: always at least one tap
    // (version 51: a timeless command's offers read only what is drawn already, so it never pins anything new)
    timeless = !!lastIntent && TIMELESS.has(lastIntent.verb);
    try { offerNext(ctx, lastIntent, out); } finally { timeless = false; }
    // version 47: the turn's offers are mended too, not only what came before them
    if (version >= AGREE_V) tidy(out);
    // version 30: a line of prose starts with a capital ("A rowboat costs …", not "a rowboat costs …")
    if (version >= FIT_V && !/^\s*(?:help|commands|\?)/i.test(input)) for (const l of out) if ((l.t === 'text' || l.t === 'dim' || l.t === 'hint' || l.t === 'event') && typeof l.s === 'string' && /^[a-z][^<]* [^<]*[.!?]$/.test(l.s)) l.s = cap(l.s);
    return { lines: out, queries: Q };
  }

  /** The structured scene every renderer draws from. Renderers may not invent facts. */
  function scene() {
    const [x, y, z] = pos(), rm = W.room(x, y, z), here = W.siteAt(x, y);
    const [rx, ry] = W.regionCoords(x, y);
    return {
      x, y, z, v: rm.v, biome: rm.biome,
      law: W.lawAt(x, y),
      site: rm.site && z === 0 ? rm.site.id : z === 0 ? null : here ? here.id : null,
      objs: roomThings(key()).map((o) => ({ id: o.id, kind: o.kind, adj: o.adj, art: W.kindDef(o.kind).art ?? null })),
      actor: actorIn(rm) ? { name: actorIn(rm)!.name, cloak: rm.actor!.cloak } : null,
      hour: hour(), minute: worldMinutes(clock.now()) % 1440, phase: phase(),
      regionSeed: h32('region:' + rx + ',' + ry, W.S),
      roomSeed: h32('room:' + key(), W.S),
      exits: W.exits(x, y, z),
      carved: store.carvings(key()).length > 0,
      art4: picture4(x, y, z, rm),
      // version 7: other players here, by name (read now, so renames show at once)
      ...(version >= 7 ? { players: (opts.peers?.here() ?? []).map((p) => p.name) } : {}),
    };
  }

  /** What a version 4 picture shows beyond the stage 1 scene (null before version 4, so old pictures never change). */
  function picture4(x: number, y: number, z: number, rm: ReturnType<typeof W.room>): Art4 | null {
    if (version < 4 || rm.v < 4) return null;
    const [rx, ry] = W.regionCoords(x, y);
    const C = z === 0 && W.society ? W.society.regionSociety(rx, ry).culture : null;
    const now = clock.now();
    const dark = lightHere() === 'dark';
    const a: Art4 = {
      genre: rm.genre ?? null,
      culture: C ? { roof: C.art.roof, pattern: C.art.pattern, tint: C.art.tint, wall: C.art.wall } : null,
      town: rm.settlement && z === 0 ? { square: !!rm.settlement.square } : null,
      weather: z >= 0 ? calendar.weather(rx, ry, now)?.id ?? null : null,
      things: dark ? [] : roomThings(key()).map((o) => {
        const K = W.kindDef(o.kind), st = store.prop(o.id, 'state');
        const hue = rm.v >= HUE_V ? hueOf(o.name + ' ' + (K.name ?? '')) : undefined;
        return { id: o.id, kind: o.kind, tags: o.tags, fixture: !K.portable, state: typeof st === 'string' ? st : null, marks: [] as string[], ...(hue ? { hue } : {}) };
      }),
      person: null, travellers: [], creatures: [], marks: [],
      rarity: rarityOf(W, x, y, z, creatures),
    };
    const who = actorIn(rm);
    if (who && !dark) a.person = { id: who.id, body: bodyOf(who.role, rm.genre), cloak: who.cloak, ill: false };
    if (!dark) a.creatures = creatures.creaturesAt(x, y, z, now).map((k) => ({ id: k.id, kind: k.def.id, tags: k.def.tags ?? [], boss: !!k.def.boss }));
    if (dark && rm.v >= STAGE_V) a.dark = true;
    // version 30: the room's own words, so the picture can show what they name
    if (rm.v >= MOTIF_V && !dark) { const said = [rm.line, rm.more].filter((l) => !!l).map((l) => fitted(l, rm)).filter((l) => !!l); if (said.length) a.said = said; }
    // version 30: under cloud the sky is drawn grey, with no sun, moon or stars
    if (rm.v >= FIT_V && z >= 0 && covered(x, y)) a.overcast = true;
    if (store.carvings(key()).length) a.marks.push('carved');
    // version 7: the other players here, as figures
    if (version >= 7 && opts.peers && !dark) a.players = opts.peers.here().map((p) => ({ id: p.id, body: bodyOf('traveller', rm.genre), cloak: h32('cloak:' + p.id, 0) % 8 }));
    // version 28: whoever walks with the player stands beside them
    if (version >= FOLLOW_V && !dark) for (const n of followersOf(ctx)) (a.players ??= []).push({ id: 'follow:' + n, body: bodyOf('traveller', rm.genre), cloak: h32('cloak:' + n, 0) % 8 });
    for (const sys of opts.systems) sys.picture?.(ctx, a);
    return a;
  }

  /** The picture in words: the same facts the picture is drawn from, for screen readers and text-only clients. */
  function sceneAlt(): string {
    const [x, y, z] = pos(), rm = W.room(x, y, z), B = W.biomeDef(rm.biome), ph = phase();
    let s = 'A picture of ' + (z < 0 ? 'a dark place underground' : B.label.toLowerCase()) + (z === 0 && ph !== 'day' ? ' at ' + ph : '');
    if (rm.site && z === 0) s += ', with ' + an(rm.site.name);
    if (rm.settlement) s += rm.settlement.square ? ', at the heart of ' + rm.settlement.name : ', among the houses of ' + rm.settlement.name;
    else if (rm.road) s += ', with a road running through';
    s += '.';
    // version 31: where it is too dark to see, the words for the picture are dark too
    if (version >= DARK_ALT_V && lightHere() === 'dark') return s + ' It is too dark to make out anything in it.';
    const objs = roomThings(key());
    if (objs.length) s += ' In it: ' + things(objs) + '.';
    if (actorIn(rm)) s += ' ' + actorIn(rm)!.name + ' stands there.';
    const others = version >= 7 ? opts.peers?.here() ?? [] : [];
    if (others.length) s += ' ' + list(others.map((p) => p.name)) + (others.length > 1 ? ' stand' : ' stands') + ' with you.';
    const walking = version >= FOLLOW_V && lightHere() !== 'dark' ? followersOf(ctx) : [];
    // version 46: someone found this turn is here; the words that find them come after the picture
    const joined = version >= JOINED_V ? new Set(joinHooks.flatMap((h) => h(ctx))) : new Set<string>();
    const met = walking.filter((n) => joined.has(n)), along = walking.filter((n) => !joined.has(n));
    if (along.length) s += ' ' + list(along) + (along.length > 1 ? ' walk' : ' walks') + ' beside you.';
    if (met.length) s += ' ' + list(met) + (met.length > 1 ? ' are' : ' is') + ' here.';
    // version 30: the creatures drawn are named too
    if (version >= FIT_V && rm.v >= 4 && lightHere() !== 'dark') {
      const cs = creatures.creaturesAt(x, y, z, clock.now()), ks = cs.map((k) => k.def.word);
      const one = [...new Set(ks)];
      // version 32: two deer are "Two deer", not "A deer are"
      const many = (w: string) => { const d = cs.find((k) => k.def.word === w)!.def as { plural?: string }; return d.plural ?? plural(w); };
      if (ks.length && version >= QUIET_V) s += ' ' + cap(list(one.map((w) => { const n = ks.filter((k) => k === w).length; return n > 1 ? (['two', 'three', 'four', 'five'][n - 2] ?? 'several') + ' ' + many(w) : an(w); }))) + (ks.length > 1 ? ' are' : ' is') + ' there too.';
      else if (ks.length) s += ' ' + cap(list(one.map((w) => an(w)))) + (ks.length > 1 ? ' are' : ' is') + ' there too.';
    }
    if (version >= FIT_V && rm.v >= FIT_V && z >= 0 && covered(x, y)) s += ' Cloud covers the sky.';
    return version >= QUIET_V ? tidyText(s) : s;
  }

  return {
    command, scene, sceneAlt, world: W, store, player, version, parser, ctx, seed: save.seed,
    deltaCount: () => store.changeCount(),
    address: () => { const [x, y, z] = pos(), R = W.regionOf(x, y); return { region: R.name, rx: R.rx, ry: R.ry, x, y, z, v: R.v }; },
    save: (): Save => ({ format: SAVE_FORMAT, seed: save.seed, player: structuredClone(player), deltas: store.toJSON(), ...(gaps.length ? { gaps: structuredClone(gaps) } : {}) }),
    gaps: () => gaps,
    act, worldTick,
  };
}

export type Game = ReturnType<typeof createGame>;
export type GameContext = Game['ctx'];

/** Version 42: taps and suggestions shown before a death in this turn were for a body and a place that are gone. */
export function staleBeforeDeath(out: Line[]): void {
  let i = -1;
  for (let j = out.length - 1; j >= 0; j--) if (out[j]!.t === 'event' && /^You die\b/.test(out[j]!.s)) { i = j; break; }
  for (let j = i - 1; j >= 0; j--) {
    if (out[j]!.t === 'suggest') out.splice(j, 1);
    else if (out[j]!.opts) delete out[j]!.opts;
  }
}

export type Scene = ReturnType<Game['scene']>;
export type { BiomeDef, LatentDef, TraitDef };
