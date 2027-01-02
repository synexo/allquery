/**
 * Always a tap (generator version 33, review round 9).
 *
 * After every turn, the game offers at least one reasonable next command a player can tap, so that the whole game can
 * be played by tapping and a newcomer learns what can be done. It doesn't have to be the best move, only a sensible
 * one. When the turn already offers taps (a quest step, a way on, a near miss), nothing is added. Otherwise, first
 * match wins:
 *
 * 1. what the game just told you to try ("Try read note."): the line it is on gets the tap, and nothing is added;
 * 2. the natural next move from the last one (take what you examined, read what you picked up), or what a system
 *    offers through `nextHooks` (eat when hungry, an easy hunt, a shop's wares), each saying what it risks;
 * 3. something here worth a look: someone to talk to, a thing not yet examined;
 * 4. a way toward somewhere more interesting: the nearest town, landmark or way down not yet visited;
 * 5. a way not yet walked, and failing that any open way.
 *
 * It reads only: what it offers is a pure function of the room, the player and the turn, so a replay or another shard
 * offers the same. It never offers something just done (the last few commands), never a fight with another player or
 * an adventurer (it offers no fight but an easy hunt of a creature), and it points only at places the index names, as
 * the guide does.
 */
import { realMsFor, worldMinutes } from './clock.js';
import { awayNow, AWAY_OFFER_V, BRIEF_V, followHooks, GUEST_V, walkHooks, wayFor, type GameContext } from './game.js';
import type { Intent } from './grammar.js';
import type { Line } from './systems.js';
import { an, cap, compass, fill, step } from './text.js';
import type { Actor, Thing } from './world.js';
import { h32 } from './hash.js';
import { isIn } from './schedule.js';
import { FELL_NEAR, FELL_TURNS, FELL_V, gear, limits } from './life.js';
import { HOSTILE, WILDS_V } from './creatures.js';
import { barredTest, deadlyHooks, GIVE_UP, ROUTE_V, roundWhy, routeStep } from './route.js';
import { worth } from './economy.js';
import { curate, pressOn, probingNow, stake, CURATE_V, type Mode } from './curator.js';
import { stalled } from './story.js';
import { useAt, useHooks, USE_V } from './landmarks.js';

/** Rooms remembered for the walk: enough to work through a dungeon level. */
export const TRAIL = 30;
export const NEXT_V = 33;
/** Version 34: a place a few steps off is offered as one travel, not a step at a time. */
export const TRAVEL_V = 34;
/** How many recent commands count as just done. */
export const RECENT = 6;
/** Index regions searched for somewhere to head for. */
export const TOWARD_RAD = 2;

/** One offer: the command, and the sentence it goes in (the command alone when none). `note` says what it risks, and an
 * offer to fight or spend is made only with one. */
export interface Offer { cmd: string; say?: string; note?: string; about?: string; /** version 44: the name of where a step leads, said when the reason isn't */ to?: string; /** offered however often: the work of a trouble taken on */ keep?: boolean;
  /** Version 38, danger offers: about how many turns until this would kill (the soonest is offered first). */
  soon?: number;
  /** Version 51: where a step leads (the room it is a step toward), so pressing on can keep on toward it. */
  at?: [number, number] }

/** A system offers a natural next move here (step 2), given the last thing done. Must read only. */
/** Offers that come before everything else: getting out of a fight going badly. */
/** Version 36: a step offered keeps out of rooms a hook calls perilous (a creature there that would likely kill you), and
 * out of the room just fled from for FLED_TURNS, while another way is open. A hook must only read. */
export const PERIL_V = 36, FLED_TURNS = 30;
export const perilHooks: ((c: GameContext, to: [number, number, number]) => boolean)[] = [];

/** Version 44 (issue #66): the worst odds of a fight a room would bring (a creature there that would fight you), or
 * null for none. A hook must only read. Every step the game offers keeps out of a room where you would likely lose
 * (`RISK`), and no step a line offers goes where you would surely lose (`DEADLY`), whoever offered it. */
export const riskHooks: ((c: GameContext, to: [number, number, number]) => number | null)[] = [];
export const RISK = 0.6, DEADLY = 0.3;
/** Version 44: a step into this room is one the game shouldn't offer: a hazard (unless you are in one already: the way
 * out comes from the danger offers), the room just fled from, or a fight there you would likely lose (below `line`). */
export function unsafe(c: GameContext, to: [number, number, number], line = RISK): boolean {
  if (c.version < ROUTE_V) return false;
  if (c.calendar.hazardAt(to[0], to[1], to[2]) && !c.calendar.hazardAt(...c.pos())) return true;
  const fled = c.player.fled && c.player.turn - c.player.fled[1] < FLED_TURNS ? c.player.fled[0] : null;
  if (fled === to.join(',')) return true;
  // #452: nor a room the player would be turned back from (a town shut against their sickness)
  if (barredTest(c)?.(to)) return true;
  return riskHooks.some((h) => { const w = h(c, to); return w !== null && w < line; });
}
// version 48: routes go round a room where a line's step would be taken off as deadly (engine/route.ts)
deadlyHooks.push((c, to) => unsafe(c, to, DEADLY));
/** Version 44: the room a "go" command would step into from here, if it is a way. */
function stepInto(c: GameContext, cmd: string): [number, number, number] | undefined {
  const m = /^go (north|south|east|west|up|down|n|s|e|w|u|d)$/.exec(cmd);
  return m ? c.world.exits(...c.pos())[m[1]!.charAt(0)]?.to as [number, number, number] | undefined : undefined;
}

/** Version 49 (#143): a system that sized something up gives the line as it stands now, for a line it said earlier in
 * the turn, or null when the line isn't one of its own. Must only read. */
export const resizeHooks: ((c: GameContext, line: string) => string | null)[] = [];
export const SIZE_NOW_V = 49;
/** Version 50 (#353): a size-up is said once in a turn, even after it is said again as it stands now. */
export const SIZE_ONCE_V = 50;
export const dangerHooks: ((c: GameContext, last: Intent | null) => Offer | null)[] = [];
export const nextHooks: ((c: GameContext, last: Intent | null) => Offer | null)[] = [];
/** Version 37: a step toward what the player has set their heart on that can be taken now (a rank the court would give,
 * a choosing to stand at): offered before someone new to talk to (round 12: the court was offered at turn 39 and taken
 * at 561, side errands winning every time). Must read only. */
export const READY_V = 37;
/** Version 44: anything that says a weapon should stay slung here (a town's law), so it isn't offered in passing. Must only read. */
export const holsterHooks: ((c: GameContext) => boolean)[] = [];
/** Version 47: would this walk (a `travel to`) stop here before its first step? Then it isn't offered. Must only read. */
export const haltHooks: ((c: GameContext, cmd: string) => boolean)[] = [];
const haltSeen = new WeakMap<object, { turn: number; at: string; got: Map<string, boolean> }>();
/** A walk offered from here that would stop at once (from SHUT_V), worked out once a turn. */
function halts(c: GameContext, cmd: string): boolean {
  if (c.version < SHUT_V || !/^travel to /.test(cmd)) return false;
  let h = haltSeen.get(c.player);
  if (!h || h.turn !== c.player.turn || h.at !== c.key()) haltSeen.set(c.player, h = { turn: c.player.turn, at: c.key(), got: new Map() });
  let v = h.got.get(cmd);
  if (v === undefined) h.got.set(cmd, v = haltHooks.some((f) => f(c, cmd)));
  return v;
}
export const readyHooks: ((c: GameContext) => Offer | null)[] = [];
/** Version 51 (the core loop, a day with a shape): true while something the player set out to do holds a kind of thing back
 * (systems/day.ts: nobody comes to a wait while the day's place lies elsewhere). A hook must only read. */
export const holdHooks: ((c: GameContext, what: string) => boolean)[] = [];
export const held = (c: GameContext, what: string): boolean => holdHooks.some((h) => h(c, what));
/** Version 51 (the core loop): lines that put a choice of their own to the turn (systems/day.ts: the morning's choices),
 * asked only when nothing is pressing and no line of the turn already offers a choice, so they never push a decision off. */
export const cardHooks: ((c: GameContext) => Line[] | null)[] = [];
/** Version 47 (issue #213): a way to earn here and now (a day's work going, someone in town hiring), offered before
 * anything to look at or any sight to walk to, in the middle game (MIDDLE_TURNS on). Must read only. */
export const EARN_V = 47;
export const earnHooks: ((c: GameContext) => Offer | null)[] = [];
/** Version 49 (round 28, #319): the director. A hook names the one aim the run should be following now, when it has
 * drifted from it (a destiny that has not moved in a while), with its reason. Its offer comes after danger and before
 * the systems' own taps, which keep their words but are taken off, so the turn has one way on. A hook must only read
 * what it doesn't keep for itself, and must stop pressing an aim that isn't coming nearer. */
export const DIRECT_V = 49;
export const aimHooks: ((c: GameContext) => Offer | null)[] = [];
/** Version 48 (#219, #259): steps only ever offered beside the turn's offer, among the other ways on, never as the offer
 * itself (a book of power to learn from). A hook must only read. */
export const asideHooks: ((c: GameContext) => Offer | null)[] = [];
/** Version 51 (the tap curator): where to head when nothing more pressing is on, before the old search for places not seen
 * yet (systems/circuit.ts: work waiting in the home country, then its towns in turn). A hook must only read. */
export const towardHooks: ((c: GameContext) => Offer | null)[] = [];
/** Version 51: false for a place the turn shouldn't lead to unasked (outside the home country, when no expedition is on).
 * A hook must only read. */
export const insideHooks: ((c: GameContext, x: number, y: number) => boolean)[] = [];
/** Version 51: more offers for the curator to choose a second option from (the circuit's work and towns). Must only read. */
export const poolHooks: ((c: GameContext) => (Offer | null)[])[] = [];
/** Version 43 (systems/quests.ts): a thing carried that a job is waiting for (a stolen heirloom brought back, the meat
 * asked for) is never offered to eat or sell (round 17: quest meat was offered to eat beside the one who asked for it).
 * A hook must only read, and says false in games before its version. */
export const promisedHooks: ((c: GameContext, o: Thing) => boolean)[] = [];
/** Not promised to anyone: free to eat, sell or use up. */
export const spare = (c: GameContext, o: Thing): boolean => !promisedHooks.some((h) => h(c, o));

/** Version 38 (round 14): dire conditions. A danger offer says how soon it would kill (`soon`) and the soonest is
 * offered first; a condition stays dire until well eased (each hook keeps `player.dire`), and an offer tapped that did
 * nothing twice in a day (a walk that can't go on, a give of something not found) isn't offered again that day. Round 13:
 * starving players walked between a shut food stall and a camp across a lake for hundreds of turns. */
export const DIRE_V = 38, FAIL_TURNS = 144, FAILS = 2;
/** Version 44: a tip's command ends before "for" (issue #115), and pray is offered only where prayer is heard (#119). */
export const HELP_TAP_V = 45;
/** Version 40 (round 15): the offers' loops are broken. Two offers that only walk the player back and forth between two
 * rooms (a way out of a hazard and a way back toward the stairs, two travels that each stop a step on) are both set
 * aside for the day, as offers that did nothing are; fights are weighed against what is left of a creature's health. */
export const FLOW_V = 40;
/** Version 41 (round 16): a fine that bars every trader is offered to be paid; loops of a few rooms are broken too. */
export const TIDY_V = 41;
/** Version 44 (round 17, #77): while something that fights is at you, only the fight or a way out is offered (round 17
 * offered rest, talk, disarm and a drink mid-fight, and some of those ended in death); with one here not yet at you,
 * rest and sleep (which it refuses) aren't offered. */
export const FOE_V = 44;
/** Version 46 (#177): while someone walks with you, a sight or a journey elsewhere waits: the way is theirs. */
export const LED_V = 46;
export const led = (c: GameContext) => c.version >= LED_V && followHooks.some((h) => h(c).length > 0);
const FIGHT_OR_FLIGHT = /^(?:attack|flee|back off|go (?:north|south|east|west|up|down)|wield|wear|call the guards) ?/;
/** Version 50 (#342): answering a creature's told move (`dodge`, `brace`) fits a fight too: the fight's own offer to dodge
 * a spring was taken off as not fight or flight, and `flee` offered in its place (round 29: 46 flees to 5 dodges). */
export const ANSWER_V = 50;
/** 'on' while something that fights is at you here, 'near' while one is here but not at you yet. */
export function foeHere(c: GameContext): 'on' | 'near' | null {
  if (c.version < FOE_V) return null;
  const ks = c.creatures.creaturesAt(...c.pos(), c.clock.now()).filter((k) => HOSTILE.has(k.def.behaviour) && !c.store.prop(k.id, 'dead'));
  return !ks.length ? null : ks.some((k) => c.store.prop(k.id, 'angry') === c.player.id) ? 'on' : 'near';
}
/** Version 51 (#174): creatures move on the world hour, so something that would fight that comes into this room when the
 * hour turns, within SOON_MIN world minutes, keeps rest and sleep from being offered now (round 30 offered rest, the hour
 * turned, and rest was refused: "Not with danger this close"). Reads only. */
export const SOON_V = 51, SOON_MIN = 20;
export function foeSoon(c: GameContext): boolean {
  if (c.version < SOON_V) return false;
  const now = c.clock.now(), left = 60 - (worldMinutes(now) % 60);
  if (left > SOON_MIN) return false;
  return c.creatures.creaturesAt(...c.pos(), now + realMsFor(left)).some((k) => HOSTILE.has(k.def.behaviour) && !c.store.prop(k.id, 'dead'));
}
/** Version 45 (#185): tired or hurt beside something that would fight, a step to a room next door with nothing that
 * fights in it, to rest there (round 23 offered nothing at all, so a tapper stood looking for a hundred turns). */
function restAway(c: GameContext, rest: string): Offer | null {
  const names: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
  const here = c.creatures.creaturesAt(...c.pos(), c.clock.now()).find((k) => HOSTILE.has(k.def.behaviour) && !c.store.prop(k.id, 'dead'));
  const ex = c.world.exits(...c.pos());
  for (const d of ['n', 'e', 's', 'w']) {
    const to = ex[d]?.to as [number, number, number] | undefined;
    if (!to || ex[d]?.blocked || unsafe(c, to)) continue;
    if (c.creatures.creaturesAt(...to, c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour) && !c.store.prop(k.id, 'dead'))) continue;
    const cmd = 'go ' + names[d];
    if (failed(c, cmd)) continue;
    const say = fill(phrase(c, 'next.rest.away') ?? "You can't {rest} with the {who} here. You could try: {cmd}, and {rest} there.", { cmd, rest, who: here?.def.word ?? 'creature' });
    return { cmd, say, to: 'somewhere to ' + rest };
  }
  return null;
}
/** Whether an offer fits with a foe here (always, with none). */
export function fitsFoe(foe: 'on' | 'near' | null, cmd: string, v = 0): boolean {
  return foe === 'on' ? FIGHT_OR_FLIGHT.test(cmd) || v >= ANSWER_V && /^(?:dodge|brace)$/.test(cmd) : foe === 'near' ? !/^(?:rest|sleep)\b/.test(cmd) : true;
}
/** Version 40: the steps (trail rooms, and commands) that make a back-and-forth loop. */
export const LOOP_STEPS = 6;
/** Version 50 (#340): two offers taken in turn between two rooms are set aside after four steps, not six (the pacing
 * director's way and a job's way took turns for six or seven steps at a time in round 29). */
export const TURNS_V = 50, LOOP_STEPS_50 = 4;
/** Is this need dire for the player now: from `start`, until it falls below `ease` (version 38). */
export function dire(c: GameContext, need: string, value: number, start: number, ease: number): boolean {
  if (c.version < DIRE_V) return value >= start;
  const d = (c.player.dire ??= []), on = d.includes(need);
  if (!on && value >= start) d.push(need);
  else if (on && value < ease) d.splice(d.indexOf(need), 1);
  return d.includes(need);
}
const before = new WeakMap<object, { log: number; at: string }>();
/** The game calls this just before a command acts, so a tap that did nothing can be told (version 38). */
export function noteBefore(c: GameContext): void {
  if (c.version >= DIRE_V) before.set(c.player, { log: c.store.log.length, at: c.key() });
}
const REFUSED = /^(?:You (?:aren't|are not|don't|do not|can't|cannot|have no|see no|find no)\b|There(?:'s| is) no(?:body|thing| one)?\b|Nobody\b|No one\b|The [^.]+ (?:is|are) not\b)/;
/** Version 38: the last command, if it was offered and did nothing: a walk stopped with no way on, or a refusal with
 * nothing written and nowhere gone. */
function noteFailed(c: GameContext, out: Line[]): void {
  const b = before.get(c.player);
  before.delete(c.player);
  const cmd = (c.player.recent ?? []).slice(-1)[0];
  // (version 44: a tap any line offered counts, not only the ones offered here: a trouble's way was tapped to no effect for
  // hundreds of turns because its taps were never known as offers)
  if (!b || !cmd || /^go /.test(cmd) || !((c.player.offered ?? []).slice(-3).includes('+' + cmd) || c.version >= ROUTE_V && (c.player.shown ?? []).includes(cmd))) return;
  const said = out.filter((l) => typeof l.s === 'string').map((l) => l.s as string);
  // version 47 (issue #205): a walk that stopped here, for something ahead or with no way on, isn't offered again from here
  // for a while: tapped again, it would stop on the same spot (a sabre cat ahead stopped one travel 30 times)
  if (c.version >= SHUT_V && /^travel to /.test(cmd) && (c.key() === b.at || said.some((x) => /^You stop: (?:.+ is just ahead\b|it is too dark)/.test(x)))) {
    const s = c.player.stuck, now = c.player.turn ?? 0, keep = s && s[0] === c.key() && now - s[2] <= STUCK_TURNS ? s[1] : [];
    c.player.stuck = [c.key(), [...new Set([...keep, cmd])], now];
  }
  // (version 40: or a travel that left the player where they stood, whatever stopped it: round 15 tapped a travel a
  // quarantine guard turned back 283 times)
  const stuck = /^travel to /.test(cmd) && (said.some((s) => /The way on isn't clear from here|too dark to see the way on/.test(s)) || (c.version >= FLOW_V && c.key() === b.at));
  const refused = c.store.log.length === b.log && c.key() === b.at && !!said[0] && REFUSED.test(said[0]);
  // version 44: travels to one place that got no nearer three times running (systems/transport.ts keeps the count)
  const lost = c.version >= ROUTE_V && /^travel to /.test(cmd) && (c.player.goes?.[2] ?? 0) >= GIVE_UP;
  if (!stuck && !refused && !lost) return;
  const f = (c.player.failed ??= []), now = c.player.turn ?? 0;
  f.push([cmd, now]);
  if (lost) { f.push([cmd, now]); delete c.player.goes; }
  while (f.length && (f.length > 40 || now - f[0]![1] > FAIL_TURNS)) f.shift();
}
/** Version 40: the last LOOP_STEPS rooms went A, B, A, B and the last LOOP_STEPS commands were two, taken in turn: both
 * commands are set aside as failed, so whatever comes next is something else (round 15: a cure's two travels walked one
 * step each way between a town and a lakeshore 300 times, and the player starved on a street with shops). */
function noteLoop(c: GameContext): void {
  const steps = c.version >= TURNS_V ? LOOP_STEPS_50 : LOOP_STEPS;
  const trail = (c.player.trail ?? []).slice(-steps), cmds = (c.player.recent ?? []).slice(-steps);
  if (trail.length < steps || cmds.length < steps) return;
  const two = (xs: string[]) => new Set(xs).size === 2 && xs.every((x, i) => i < 2 || x === xs[i - 2]);
  // version 48: twelve steps among three rooms or fewer (each room offering a way into the next): a tight round. Steps
  // between its rooms aren't offered for a while, whoever offers them (a tapper's escort went 750 turns among three
  // rooms, each pointing on to the next, the way out through a room a line took off as deadly)
  if (c.version >= TIGHT_V) {
    const t12 = (c.player.trail ?? []).slice(-TIGHT_STEPS);
    // (or back and forth along a few more rooms with nothing new for a long while: a job's way that swung round a
    // creature roaming the road, one way then the other, for 700 turns)
    const t30 = (c.player.trail ?? []).slice(-TRAIL), now = c.player.turn ?? 0;
    const wide = t30.length >= TRAIL && new Set(t30).size <= WIDE_ROOMS && now - (c.player.tally?.['new-room'] ?? now) >= WIDE_TURNS;
    if (t12.length >= TIGHT_STEPS && new Set(t12).size <= 3) c.player.round = [[...new Set(t12)], now];
    else if (wide) c.player.round = [[...new Set(t30)], now];
  }
  // (the content round: two journeys taken in turn, with a scene or two between them, went between a town and an empty lair
  // at night four times running; journeys are counted apart from whatever is done between them)
  if (c.version >= TRIP_LOOP_V) {
    const last = (c.player.recent ?? []).slice(-1)[0] ?? '', tl = ((c.player as { trips?: [string, number][] }).trips ??= []), now = c.player.turn ?? 0;
    if (/^travel to /.test(last) && tl[tl.length - 1]?.[1] !== now) { tl.push([last, now]); if (tl.length > 4) tl.shift(); }
    const ts = tl.map((x) => x[0]);
    if (tl.length === 4 && now - tl[0]![1] <= TRIP_LOOP_TURNS && two(ts)) {
      const f = (c.player.failed ??= []);
      for (const cmd of new Set(ts)) for (let i = 0; i < FAILS; i++) f.push([cmd, now]);
      while (f.length > 40) f.shift();
      tl.length = 0;
    }
  }
  if (!two(trail) || !two(cmds)) return;
  const f = (c.player.failed ??= []), now = c.player.turn ?? 0;
  for (const cmd of new Set(cmds)) for (let i = 0; i < FAILS; i++) f.push([cmd, now]);
  while (f.length > 40) f.shift();
}
/** The content round (generator v51): four journeys within `TRIP_LOOP_TURNS` turns that went between two places in turn
 * set both aside for the day, whatever was done between them. */
export const TRIP_LOOP_V = 51, TRIP_LOOP_TURNS = 24;
/** Version 48: a tight round (`TIGHT_STEPS` steps among three rooms or fewer) is broken: for `TIGHT_TURNS` no step from
 * one of its rooms into another is offered. */
export const TIGHT_V = 48, TIGHT_STEPS = 12, TIGHT_TURNS = 30, WIDE_ROOMS = 15, WIDE_TURNS = 40;
export function intoRound(c: GameContext, cmd: string): boolean {
  const r = c.player.round;
  if (c.version < TIGHT_V || !r || (c.player.turn ?? 0) - r[1] > TIGHT_TURNS || !r[0].includes(c.key())) return false;
  const to = stepInto(c, cmd);
  return !!to && r[0].includes(to.join(','));
}
/** Offered and tried twice lately to no effect (version 38); from SHUT_V, or a walk that stopped here for something ahead
 * (or went nowhere) in the last STUCK_TURNS turns, while the player still stands here. */
export const failed = (c: GameContext, cmd: string) => c.version >= DIRE_V && ((c.player.failed ?? []).filter(([x, t]) => x === cmd && (c.player.turn ?? 0) - t <= FAIL_TURNS).length >= FAILS || stuckHere(c, cmd));
/** Version 47 (issue #205): turns a walk that stopped here is not offered again from here. */
export const STUCK_TURNS = 12;
const stuckHere = (c: GameContext, cmd: string) => { const s = c.player.stuck; return c.version >= SHUT_V && !!s && s[0] === c.key() && (c.player.turn ?? 0) - s[2] <= STUCK_TURNS && s[1].includes(cmd); };

const DIRS: Record<string, [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
const SKIP = new Set(['help', 'hints', 'quit', 'reset', 'seed', 'report', 'carve', 'name', 'alias', 'unalias', 'attack', 'shoot', 'steal', 'assassinate', 'sabotage', 'deface', 'insult', 'buy', 'pay', 'demolish', 'abdicate', 'wish', 'destiny']);

const phrase = (c: GameContext, id: string): string | undefined => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0];

/** Version 51 (Joseph: typed play meets what tap play meets): the verb of the last command done, however it was worded
 * ("z" and "wait a while" are a wait as much as "wait"). */
export const PARITY_V = 51;
export function lastVerb(c: GameContext): string {
  const raw = (c.player.recent ?? []).slice(-1)[0];
  if (!raw) return '';
  const p = c.parser.parse(raw).find((x) => !('error' in x)) as { verb?: string } | undefined;
  return p?.verb ?? '';
}
/** Whether the last command was a plain wait (not a rest, which is a wait word that mends). */
export const waited = (c: GameContext): boolean => lastVerb(c) === 'wait' && !/^rest\b/.test((c.player.recent ?? []).slice(-1)[0] ?? '');
/** The commands just typed, newest last (recorded by the game at version 33). */
export function noteDone(c: GameContext, raw: string): void {
  if (c.version < NEXT_V) return;
  const r = (c.player.recent ??= []);
  const w = raw.trim().toLowerCase();
  r.push(w);
  if (r.length > RECENT) r.splice(0, r.length - RECENT);
  // an offer taken is not one passed over: only offers the player let go by make an offer stale
  const o = c.player.offered;
  if (o?.length && o[o.length - 1] === w) o[o.length - 1] = '+' + w;
}

/** Does this command parse into a real, acting command? */
function parses(c: GameContext, cmd: string, risky = false): boolean {
  const p = c.parser.parse(cmd)[0];
  return !!p && !('error' in p) && !p.meta && (risky || !SKIP.has(p.verb));
}

const shutHere = (c: GameContext, d: string) => c.player.shut?.[0] === c.key() && c.player.shut[1].includes(d);
/** Version 47 (issue #226): a way that refused a step from here (a locked door, a cliff) is never offered again from here,
 * whoever offers it: a hazard's way out was offered into a locked door 32 times, until the player died. */
export const SHUT_V = 47;
/** Is `d` (n, s, e, w, u or d) a way that refused a step from this room (from SHUT_V)? */
export const shutWay = (c: GameContext, d: string) => c.version >= SHUT_V && shutHere(c, d);
const shutStep = (c: GameContext, cmd: string) => { const m = /^go (north|south|east|west|up|down)$/.exec(cmd); return !!m && shutWay(c, m[1]!.charAt(0)); };
const fresh = (c: GameContext, cmd: string) => !(c.player.recent ?? []).includes(cmd) || /^go /.test(cmd);
/** Turns a trouble too hard for now is left before it is offered again (as quests' PARK_TURNS). */
const PARK = 40;
/** Version 38: steps below ground with no new room before the level counts as gone round. */
const ROUND_BELOW = 12;
/** Offered three times in the last hundred turns and passed over each time: give the player something else to try. */
const STALE = 3, WINDOW = 40, MEMORY = 100;
const stale = (c: GameContext, cmd: string) => !/^go /.test(cmd) && (c.player.offered ?? []).filter((x) => x === cmd).length >= STALE;
/** Shown four times in the last hundred turns, taken or not: a fifth time reads as nagging (not for a trouble's own work). */
const often = (c: GameContext, cmd: string) => !/^go /.test(cmd) && (c.player.offered ?? []).filter((x) => x === cmd || x === '+' + cmd).length >= 4;
function noteOffered(c: GameContext, cmd: string): void {
  const o = (c.player.offered ??= []);
  o.push(cmd);
  if (o.length > MEMORY) o.splice(0, o.length - MEMORY);
}

/** How the turn's offer was made, for the curator (version 51). */
let turn: { mode: Mode; first: Offer | null } = { mode: 'none', first: null };
/** Version 51: a command that would parse now (for the curator, engine/curator.ts). */
export const parsesNow = (c: GameContext, cmd: string, risky = false) => parses(c, cmd, risky);
/** Version 51: offers the turn could have made instead, for the curator to pick a second option from. With a foe here,
 * only a fight's answers and the way out; in a danger, the other dangers' offers; else what the hooks would offer now,
 * looked for as the turn's own offers are (the player is left as they were). */
export function curationPool(c: GameContext, last: Intent | null, dangerOnly: boolean, foe: 'on' | 'near' | null): Offer[] {
  return untouched(c, () => {
    const out: Offer[] = [];
    const add = (o: Offer | null | undefined) => { if (o && !out.some((x) => x.cmd === o.cmd)) out.push(o); };
    if (c.version >= PERIL_V) for (const h of dangerHooks) add(h(c, last));
    if (foe === 'on') { if (parses(c, 'flee') && !failed(c, 'flee')) add({ cmd: 'flee', note: phrase(c, 'menu.flee') }); return out; }
    if (dangerOnly) return out;
    const dark = c.lightHere() === 'dark';
    if (!dark) {
      const a = c.actorHere();
      if (a && !(c.player.talked ?? []).includes(a.id)) add({ cmd: 'talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase() });
      add(journeyOn(c));
      add(kit(c));
      for (const h of readyHooks) add(h(c));
    }
    for (const h of nextHooks) add(h(c, last));
    if (!dark && middle(c)) for (const h of earnHooks) add(h(c));
    if (!dark) for (const h of asideHooks) add(h(c));
    if (!(c.pos()[2] === 0 && c.lightHere(true) === 'dark') && !led(c)) add(towardSomewhere(c));
    if (!dark) for (const h of poolHooks) for (const o of h(c)) add(o);
    return out;
  });
}

/** Add a tap to the turn when it has none. */
export function offerNext(c: GameContext, last: Intent | null, out: Line[]): void {
  // version 50: a tap set as the turn's own (riding what was just bought) goes last, where it is taken, whatever else
  // the turn offers (round 29's camel was bought as the destiny was fulfilled, and the road's step took the turn)
  const first = c.player.tapFirst;
  if (first && c.version >= FIRST_TAP_V) {
    delete c.player.tapFirst;
    const i = (c.player.turn ?? 0) - first[1] <= 1 ? out.findIndex((l) => l.opts?.includes(first[0])) : -1;
    if (i >= 0) { const [l] = out.splice(i, 1); l!.t = 'suggest'; l!.opts = [first[0], ...l!.opts!.filter((o) => o !== first[0])]; out.push(l!); }
  }
  turn = { mode: 'none', first: null };
  offer(c, last, out);
  // version 51: the curator looks over the turn's taps (engine/curator.ts)
  // (not while pressing on works out its next step: only the step is wanted, and the curator's search is dear)
  if (c.version >= CURATE_V && !probingNow()) curate(c, last, out, turn.mode, turn.first);
  if (c.version >= MENU_V) for (const l of out) turnAside(c, l);
  if (c.version < ROUTE_V || !c.player.pos) return;
  // version 44: what was offered, from every line, so a tap that did nothing is known next turn
  c.player.shown = [...new Set(out.flatMap((l) => l.opts ?? []))].slice(0, 12);
  // and a step offered from safe ground into a hazard (every way on goes through it) is a crossing: the way out of the
  // hazard then leads on, not back (systems/survival.ts)
  const tap = [...out].reverse().find((l) => l.t === 'suggest' && l.opts?.length)?.opts?.[0], to = tap ? stepInto(c, tap) : undefined;
  if (to && !c.calendar.hazardAt(...c.pos()) && c.calendar.hazardAt(to[0], to[1], to[2])) c.player.crossing = [c.key(), c.player.turn];
  // version 51, phase 2: a lone step is pressing on, once every line is mended
  if (c.version >= CURATE_V) pressOn(c);
}
/** Version 50 (#311): a sight whose room hurts now is never the walk offered. */
export const HOT_SIGHT_V = 50;
/** Version 50 (#350): after dark with no light, in a town with no lit street to go on to, the stroll stays. */
export const STAY_LIT_V = 50;
/** Version 50: a tap set as the turn's own (`player.tapFirst`) is the turn's tap. */
export const FIRST_TAP_V = 50;
/** Version 49 (#319): the director's turn. When an aim hook names an aim the run has drifted from, and the turn offers
 * nothing to do here (only walks elsewhere: a job's way, a sight, a journey on), the aim is the turn's one tap: the other
 * lines keep their words and lose their taps. Anything to do here (a find on the way, someone to talk to, a job to take,
 * a fight) is the turn's own choice, and the aim waits for it. Returns whether it took the turn. */
export function direct(c: GameContext, out: Line[]): boolean {
  if (c.player.ended || c.lightHere() === 'dark') return false;
  const walk = (o: string) => /^(?:go|travel to) /.test(o);
  // (the storyteller, Part 5: with the aim stalled, the mover takes the turn over filler too: a look, a chat with a
  // stranger, a scene of no account. Never over a job to take or hand in, a fight, or anything else with real stakes)
  const filler = (o: string) => walk(o) || (stalled(c) && stake(c, { cmd: o }) < 60);
  if (out.some((l) => l.opts?.some((o) => !filler(o)))) return false;
  for (const h of aimHooks) {
    const o = h(c);
    if (!acceptable(c, o)) continue;
    // (version 50: never the journey just taken, kept or not: the journey's own stop or way on is the turn's offer)
    if (c.version >= SAFEST_V && /^travel /.test(o.cmd) && (c.player.recent ?? []).slice(-1)[0] === o.cmd) continue;
    for (let i = out.length - 1; i >= 0; i--) {
      const l = out[i]!;
      if (!l.opts?.length) continue;
      delete l.opts;
      if (l.t === 'suggest') l.t = 'dim';
    }
    noteOffered(c, o.cmd);
    out.push({ t: 'suggest', s: o.say || fill(phrase(c, 'next.try') ?? 'You could try: {cmd}.', { cmd: o.cmd }), opts: [o.cmd] });
    return true;
  }
  return false;
}
/** Version 44 (issue #84): every step offered says why (where it leads, or the reason for a stroll). */
export const WHY_V = 45;
/** The phrase for a step's reason from WHY_V, else the bare "You could try". */
function why(c: GameContext, id: string): string | undefined { return phrase(c, c.version >= WHY_V ? id : 'next.try'); }
/** Version 44 (issue #64): a danger's offer is the only one shown. */
export const ONE_LINE_V = 45;
/** Takes every walk (go, travel), or in a fight every tap, but `cmd` off the turn's lines, so no other line pulls the player another way; what the
 * lines say stays (where water is, a trouble's way), and a suggestion left with no tap is said as plain text. */
export function oneLine(c: GameContext, out: Line[], cmd: string): void {
  // (in a fight, nothing else: no talk or job while something is at you)
  const fight = /^(?:attack|flee)\b/.test(cmd) || c.version >= ANSWER_V && /^(?:dodge|brace)$/.test(cmd);
  const walk = (o: string) => o !== cmd && (fight || /^(?:go|travel to) /.test(o));
  for (const l of out) {
    if (!l.opts?.some(walk)) continue;
    const keep = l.opts.filter((o) => !walk(o));
    if (keep.length) l.opts = keep;
    else { delete l.opts; if (l.t === 'suggest') l.t = 'dim'; }
  }
}
/** Version 44: turns a crossing of hazardous ground is remembered. */
export const CROSS_TURNS = 8;

/** Version 44: taps the systems' own lines offer that were tapped twice to no effect, or are half of a back-and-forth
 * (noteLoop), are taken off; a suggestion left with none is dropped, so the turn's offer comes from here instead. */
function dropFailed(c: GameContext, out: Line[]): void {
  for (let i = out.length - 1; i >= 0; i--) {
    const l = out[i]!;
    if (!l.opts?.length) continue;
    const keep = l.opts.filter((o) => { const to = stepInto(c, o); return !failed(c, o) && !shutStep(c, o) && !halts(c, o) && !(to && unsafe(c, to, DEADLY)) && !intoRound(c, o); });
    if (keep.length === l.opts.length) continue;
    // (version 50: a line left with only the journey just taken has nothing new to offer: round33's tapper was offered
    // "travel to phaliia" straight after it, once the step beside it was taken off)
    if (c.version >= SAFEST_V && keep.length === 1 && /^travel /.test(keep[0]!) && (c.player.recent ?? []).slice(-1)[0] === keep[0]) keep.length = 0;
    if (keep.length) {
      // the sentence said the taps taken off too: say just the one left
      if (l.t === 'suggest' && typeof l.s === 'string' && keep.length === 1) { const to = /, toward ([^,.]+)/.exec(l.s)?.[1]; l.s = fill(phrase(c, 'next.try') ?? 'You could try: {cmd}.', { cmd: keep[0]! + (to && !(c.version >= MENU_V && keep[0]!.toLowerCase().includes(to.toLowerCase())) ? ', toward ' + to : '') }); }
      l.opts = keep;
    } else if (l.t === 'suggest') out.splice(i, 1);
    else delete l.opts;
  }
}

function offer(c: GameContext, last: Intent | null, out: Line[]): void {
  if (c.version < NEXT_V || !c.player.pos) return;
  if (c.version >= DIRE_V) noteFailed(c, out);
  const trail = (c.player.trail ??= []);
  const moved = trail[trail.length - 1] !== c.key();
  if (moved) {
    // version 36: a flight remembers where it fled from
    if (c.version >= PERIL_V && last?.verb === 'flee' && trail.length) c.player.fled = [trail[trail.length - 1]!, c.player.turn];
    trail.push(c.key()); if (trail.length > TRAIL) trail.shift();
    if (c.version >= FLOW_V) noteLoop(c);
    // version 38: when a room not seen before was last reached (below ground, a level with nothing new is a round)
    if (c.version >= DIRE_V) { const t = (c.player.tally ??= {}), n = Object.keys(c.player.seen).length; if (n !== t['seen-rooms']) { t['seen-rooms'] = n; t['new-room'] = c.player.turn; } }
  }
  // a way that just refused a step (a locked door, a cliff) is not offered again from here
  if (!moved && last?.verb === 'go' && last.object[0]) {
    const d = last.object[0]!.charAt(0);
    const shut = c.player.shut?.[0] === c.key() ? c.player.shut[1] : [];
    if (!shut.includes(d)) c.player.shut = [c.key(), [...shut, d]];
  }
  // the way back: rooms walked through, with steps back taken off, so it always leads back the way you came
  const path = (c.player.path ??= []);
  if (path[path.length - 1] !== c.key()) {
    if (path[path.length - 2] === c.key()) path.pop(); else { path.push(c.key()); if (path.length > 40) path.shift(); }
  }
  if (c.version >= ROUTE_V) dropFailed(c, out);
  // version 49 (#143): a size-up said before the turn's blows is said as it stands at the end of the turn, so a creature
  // is never "no match for you" and "too much for you" in one turn
  const redone: Line[] = [];
  if (c.version >= SIZE_NOW_V) for (const l of out) if (l.t === 'text' && typeof l.s === 'string') for (const h of resizeHooks) { const r = h(c, l.s); if (r) { l.s = r; redone.push(l); break; } }
  // version 50 (#353): a size-up said again as it stands now can match the room's own later in the turn: said once
  if (c.version >= SIZE_ONCE_V) for (const l of redone) for (let i = out.length - 1; i > out.indexOf(l); i--) { const o = out[i]!; if (o.s === l.s && !o.opts?.length) out.splice(i, 1); }
  // version 36: something that could kill you now (a fight going badly, a hazard, thirst, wounds) comes before what
  // the turn already offered or said to try, as the newest offer
  const foe = foeHere(c);
  // (version 51, #174: one about to come in as the hour turns counts as near for rest and sleep)
  const wary = foe ?? (foeSoon(c) ? 'near' : null);
  if (wary) {
    // version 44: taps a turn's lines offered that don't fit with a foe here are taken off (a suggestion with none left goes)
    for (let i = out.length - 1; i >= 0; i--) {
      const l = out[i]!;
      if (!l.opts?.length) continue;
      l.opts = l.opts.filter((o) => fitsFoe(wary, o, c.version));
      if (!l.opts.length) { if (l.t === 'suggest') out.splice(i, 1); else delete l.opts; }
    }
  }
  if (c.version >= PERIL_V && !c.player.ended) {
    const d = danger(c, last, wary);
    if (d) {
      // version 44 (issue #64): what could kill you is the one thing offered; another line's taps that lead elsewhere are
      // taken off (and a suggestion left with none goes), so two lines don't pull opposite ways turn after turn. While
      // the danger stays dire it is held; once it eases, the rest come back.
      if (c.version >= ONE_LINE_V) oneLine(c, out, d.cmd);
      if (!out.some((l) => l.opts?.[0] === d.cmd)) { noteOffered(c, d.cmd); out.push({ t: 'suggest', s: d.say || fill(phrase(c, 'next.try') ?? 'You could try: {cmd}.', { cmd: d.cmd + (c.version >= WILDS_V && d.note ? ' (' + d.note + ')' : '') }), opts: [d.cmd] }); }
      turn = { mode: 'danger', first: d };
      return;
    }
  }
  // (the core loop: a card of the day's choices, when no line of the turn offers one already and nothing is at you)
  if (!wary && !out.some((l) => l.opts?.length)) for (const h of cardHooks) { const ls = h(c); if (ls?.length) { out.push(...ls); turn = { mode: 'lines', first: null }; return; } }
  // version 49 (#319): an aim the run has drifted from comes before what the systems offer this turn
  if (c.version >= DIRECT_V && !foe && direct(c, out)) { turn = { mode: 'direct', first: null }; return; }
  if (out.some((l) => l.opts?.length)) { turn = { mode: 'lines', first: null }; return; }
  // 1. what the game just said to try
  for (const l of out) {
    if (!['hint', 'text', 'dim', 'suggest', 'npc'].includes(l.t) || typeof l.s !== 'string') continue;
    // (version 44, issue #115: "Type map for the rooms around you" offers map, not "map for the rooms around you")
    const m = (c.version >= HELP_TAP_V ? /\b(?:[Tt]ry:?|[Tt]ype|[Yy]ou could try:?|for example) ([a-z][a-z' -]*?[a-z])(?=[.,!;:]|$| to | and | or | if | for )/ : /\b(?:[Tt]ry:?|[Tt]ype|[Yy]ou could try:?|for example) ([a-z][a-z' -]*?[a-z])(?=[.,!;:]|$| to | and | or | if )/).exec(l.s)
      // a tip that names a command at its end: "See what you carry with inventory, or just i."
      ?? (l.t === 'hint' ? /\bwith ([a-z]+)(?=[.,])/.exec(l.s) : null);
    const cmd = m?.[1]?.replace(/^(?:typing|saying) /, '');
    // (version 39: nor a step into a hazard, which the line's own pointer doesn't know about: round 14 went back and
    // forth into scorched ground on the way to a trouble)
    if (cmd && fitsFoe(wary, cmd, c.version) && parses(c, cmd) && fresh(c, cmd) && !stale(c, cmd) && !often(c, cmd) && !failed(c, cmd) && !halts(c, cmd) && !(c.version >= WILDS_V && intoHazard(c, cmd))) { l.opts = [cmd]; noteOffered(c, cmd); turn = { mode: 'tip', first: { cmd } }; return; }
  }
  const p = pick(c, last);
  // version 44: with something at you and no fight or way out offered, the way out
  const o = p && fitsFoe(wary, p.cmd, c.version) ? p : foe === 'on' && parses(c, 'flee') && !failed(c, 'flee') ? { cmd: 'flee' } as Offer
    : foe === 'near' && p && c.version >= BRIEF_V && /^(?:rest|sleep)\b/.test(p.cmd) ? restAway(c, p.cmd.split(' ')[0]!) : null;
  if (!o) return;
  turn = { mode: hooked ? 'hook' : 'pick', first: o };
  noteOffered(c, o.cmd);
  const ph = phrase(c, 'next.try') ?? 'You could try: {cmd}.';
  // the long way to a place is said once; while the player keeps on toward it, just the step
  const said = c.player.aimed, now = c.player.turn ?? 0;
  const again = !!o.about && !!said && said[0] === o.about && now - said[1] < WINDOW;
  if (o.about && !again) c.player.aimed = [o.about, now];
  // a reason already given twice lately (a fight's odds, the dark, an unseen way) is not given again: just the tap
  const lines = (c.player.lines ??= []);
  // (version 44, issue #84: but a step keeps its reason, so a player can tell a goal from a wander)
  const say = !again && o.say && (lines.filter((x) => x === o.say).length < 2 || c.version >= WHY_V && /^go /.test(o.cmd)) ? o.say : null;
  if (say) { lines.push(say); if (lines.length > 30) lines.splice(0, lines.length - 30); }
  // version 44 (issue #84): a step whose reason isn't said again still says where it leads
  const toward = !say && c.version >= WHY_V && o.to && /^go /.test(o.cmd) ? phrase(c, 'next.toward') : undefined;
  const text = say || (toward ? fill(toward, { cmd: o.cmd + (o.note ? ' (' + o.note + ')' : ''), place: o.to! }) : fill(ph, { cmd: o.cmd + (o.note ? ' (' + o.note + ')' : '') }));
  // version 44 (issue #67): in town, other kinds of next step beside it
  const agenda = c.version >= AGENDA_V && !inTownNow(c);
  let alts = o.keep ? [] : agenda ? (turning(c, o) ? untouched(c, () => choices(c, last, o)) : []) : choices(c, last, o);
  // version 50 (#347): looking for the other ways on can teach a place (and is put back), so a journey there is checked
  // again as the player is now: "travel to risill (a town)" was offered, and then travel knew of no Risill
  if (agenda && c.version >= KNOWN_V && alts.some((a) => /^travel to /.test(a.cmd))) { haltSeen.delete(c.player); alts = alts.filter((a) => !halts(c, a.cmd)); }
  const or = alts.length ? phrase(c, agenda ? 'menu.or' : 'next.or') : undefined;
  const more = or ? ' ' + fill(or, { cmd: alts.map((a) => a.cmd + ((n) => n ? ' (' + n + ')' : '')(c.version >= AGENDA_V ? stakeOf(c, a) : a.note)).join(', or ') }) : '';
  out.push({ t: 'suggest', s: text + more, opts: [o.cmd, ...(or ? alts.map((a) => a.cmd) : [])] });
}

/** Version 36: a step back into the room just left, when the last turns have gone only between those two rooms. Such a
 * step is no way on, whatever offered it (a hazard's or a fight's way out comes from dangerHooks, which this doesn't touch). */
function bounce(c: GameContext, cmd: string): boolean {
  if (c.version < PERIL_V || !/^go (north|south|east|west|up|down)$/.test(cmd)) return false;
  const trail = c.player.trail ?? [], last = trail.slice(-6);
  if (last.length < 6 || new Set(last).size > 2) return false;
  const ex = c.world.exits(...c.pos()), to = ex[cmd.charAt(3)]?.to;
  return !!to && to.join(',') === trail[trail.length - 2];
}

/** The first offer a danger hook makes that would parse. */
/** Version 50: a journey that came to its place is over (`journeyOn`). */
export const ARRIVED_V = 50;
function danger(c: GameContext, last: Intent | null, foe: 'on' | 'near' | null = null): Offer | null {
  if (c.version < DIRE_V) {
    for (const h of dangerHooks) { const o = h(c, last); if (o && parses(c, o.cmd, true)) return o; }
    return null;
  }
  // version 38: every danger is weighed, and the one that would kill soonest comes first (a fight before hunger)
  let best: Offer | null = null;
  for (const h of dangerHooks) {
    const o = h(c, last);
    if (o && parses(c, o.cmd, true) && fitsFoe(foe, o.cmd, c.version) && !failed(c, o.cmd) && !shutStep(c, o.cmd) && !(o.soon && (intoHazard(c, o.cmd) || bounce(c, o.cmd)))
      // version 44: no way out of one danger straight into a fight you would surely lose
      && !(c.version >= ROUTE_V && ((t) => !!t && unsafe(c, t, DEADLY))(stepInto(c, o.cmd)))
      && (!best || (o.soon ?? 0) < (best.soon ?? 0))) best = o;
  }
  return best;
}
/** Version 38 (round 14): runs passed four in five useful things and never wielded a weapon they carried. The best
 * melee weapon carried is wielded, armour carried is worn, and a useful thing lying here (outside towns, where things
 * may be someone's) is picked up when the player lacks it: food or drink below three, a light, a cure, a better
 * weapon, armour of a new kind, or something worth selling of a kind not carried yet. */
export const KIT_FOOD = 3, KIT_SELL = 5, KIT_MAX = 30;
function kit(c: GameContext): Offer | null {
  const inv = c.inventory(), g = gear(c), K = (o: { kind: string }) => c.world.kindDef(o.kind);
  const melee = (o: { kind: string }) => { const w = K(o).weapon; return w && !w.ranged ? w.damage : 0; };
  const wielded = g.weapon ? melee(g.weapon) : 0;
  const best = inv.filter((o) => melee(o) > 0).sort((a, b) => melee(b) - melee(a))[0];
  if (best && melee(best) > wielded && best.id !== g.weapon?.id && !holsterHooks.some((h) => h(c))) return { cmd: 'wield ' + call(c, best), say: fill(phrase(c, 'kit.wield') ?? 'You could try: {cmd}.', { cmd: 'wield ' + call(c, best), it: 'the ' + best.name }) };
  const arm = inv.find((o) => K(o).armour && !g.worn.some((w) => w.id === o.id || w.kind === o.kind));
  if (arm) return { cmd: 'wear ' + call(c, arm), say: fill(phrase(c, 'kit.wear') ?? 'You could try: {cmd}.', { cmd: 'wear ' + call(c, arm), it: 'the ' + arm.name }) };
  const [x, y, z] = c.pos();
  if (c.world.room(x, y, z).settlement || inv.length >= KIT_MAX) return null;
  const food = (o: Thing) => !!K(o).nourish?.hunger || o.tags.includes('food');
  const drink = (o: Thing) => !!K(o).nourish?.thirst && !food(o);
  const light = (o: Thing) => o.tags.includes('light-source') || o.tags.includes('torch');
  const cure = (o: Thing) => o.tags.includes('cure');
  const useful = (o: Thing): boolean =>
    (food(o) && inv.filter(food).length < KIT_FOOD) || (drink(o) && inv.filter(drink).length < KIT_FOOD)
    || (light(o) && !inv.some(light)) || (cure(o) && !inv.some(cure))
    || melee(o) > Math.max(wielded, best ? melee(best) : 0)
    || (!!K(o).armour && !inv.some((i) => i.kind === o.kind))
    || ((K(o).value ?? 0) >= KIT_SELL && !inv.some((i) => i.kind === o.kind));
  const it = c.roomThings(c.key()).find((o) => o.portable && useful(o));
  if (!it) return null;
  const cmd = 'take ' + call(c, it);
  // (version 44, issue #116: "some ripe berries", never "a ripe berries")
  return { cmd, say: fill(phrase(c, 'kit.take') ?? 'You could try: {cmd}.', { cmd, it: c.version >= HELP_TAP_V && it.mass ? 'some ' + it.name : an(it.name) }) };
}
/** Version 38 (round 14): a step into a room with a hazard on it now. A need's way (to water, to food) never takes it,
 * and neither does any other offer: round 14's players walked from bog gas to a marsh and back until they died. */
function intoHazard(c: GameContext, cmd: string): boolean {
  const m = /^go (north|south|east|west|up|down|n|s|e|w|u|d)$/.exec(cmd);
  if (!m) return false;
  const t = c.world.exits(...c.pos())[m[1]!.charAt(0)]?.to;
  return !!t && !!c.calendar.hazardAt(t[0], t[1], t[2]);
}

/** An offer that may be made now: it parses, isn't stale, failed, a bounce or a step into harm. */
/** Version 49 (#319): a hook's offer (a job's way past something that fights, kept) is never a step that just refused:
 * the beat pointed a tapper at a job whose way went into a locked door, tapped 740 times. */
export const SHUT_ALL_V = 49;
export function acceptable(c: GameContext, o: Offer | null | undefined): o is Offer {
  return !!o && parses(c, o.cmd, !!o.note) && !(c.version >= SHUT_ALL_V && shutStep(c, o.cmd)) && (!!o.keep || (fresh(c, o.cmd) && !often(c, o.cmd))) && !stale(c, o.cmd) && !bounce(c, o.cmd) && !failed(c, o.cmd) && !halts(c, o.cmd) && !intoRound(c, o.cmd) && !(c.version >= DIRE_V && intoHazard(c, o.cmd))
    // version 44: nor a step into a fight you would likely lose, or back where you fled from (a fight's own offers say what they risk)
    && !(c.version >= ROUTE_V && !o.note && ((t) => !!t && unsafe(c, t))(stepInto(c, o.cmd)))
    // version 51: nor a way to someone's door while they are out on their way to find the player
    && !(c.version >= AWAY_OFFER_V && !!o.about?.startsWith('person:actor@') && awayNow(c.store, o.about.slice('person:'.length), c.clock.now()))
    // check 51f: nor, unless kept, a journey away while someone is on their way here to find the player
    && !(c.version >= STAY_HOOK_V && !o.keep && /^travel to /.test(o.cmd) && stayHooks.some((h) => h(c)));
}
/** Check 51f: hooks that say the player is waited for where they are (a visitor on their way), so no journey away is
 * offered unless it is kept. A hook must only read. */
export const stayHooks: ((c: GameContext) => boolean)[] = [];
export const STAY_HOOK_V = 51;

/** Version 44 (issue #67): in a town, beside the offer made, up to two more of other kinds (someone to talk to, work, a
 * job, a lesson, a trouble's way), so the player has a real choice. A walk and a travel are one kind. Reads only. */
export const CHOICE_V = 45, CHOICES = 2;
export const kindOf = (cmd: string) => /^(?:go|travel to) /.test(cmd) ? 'walk' : cmd.split(' ')[0]!;
/** Version 48 (issue #219): out of town too, in the middle game, the offer comes with other kinds of step beside it, each
 * with a few words on what it is for (`stakeOf`). Only beside the game's own offer, never beside a system's line, and the
 * other steps are never noted as offered, so what is offered next doesn't change (both swung tap-only runs and the
 * adventurer's brain when tried at v47). */
export const AGENDA_V = 48;
/** Version 50 (#347): a journey among the other ways on goes to a place the player knows now, not one only the looking taught. */
export const KNOWN_V = 50;
function choices(c: GameContext, last: Intent | null, first: Offer): Offer[] {
  const [x, y, z] = c.pos();
  const out48 = c.version >= AGENDA_V && middle(c);
  if (c.version < CHOICE_V || z !== 0 || !(c.world.room(x, y, z).settlement || out48) || c.lightHere() === 'dark' || c.player.ended) return [];
  const kinds = new Set([kindOf(first.cmd)]), out: Offer[] = [];
  const add = (o: Offer | null | undefined) => {
    if (out.length >= CHOICES || !acceptable(c, o) || o.cmd === first.cmd || kinds.has(kindOf(o.cmd))) return;
    kinds.add(kindOf(o.cmd)); out.push(o);
  };
  const a = c.actorHere();
  if (a && !(c.player.talked ?? []).includes(a.id)) add({ cmd: 'talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase() });
  if (c.version >= AGENDA_V) for (const h of asideHooks) add(h(c));
  for (const h of readyHooks) add(h(c));
  for (const h of nextHooks) add(h(c, last));
  // version 48 (#219): a way to earn is one of the kinds of step
  if (c.version >= AGENDA_V && middle(c)) for (const h of earnHooks) add(h(c));
  add(towardSomewhere(c));
  return out;
}
/** Version 48 (#219): looking for the other steps leaves the player as they were (some hooks keep notes as they look,
 * and a note kept for a step not taken changed what was offered next). */
/** Out of town the other ways on come at turning points only: the first turn of a day, or once `AGENDA_GAP` turns have
 * gone by without them, and never beside a step on a way already chosen (a walk needs no question). Looking for them is
 * as dear as the turn's own offer, so this keeps long walks quick. */
export const AGENDA_GAP = 12;
function turning(c: GameContext, o: Offer): boolean {
  if (/^go /.test(o.cmd) || !middle(c)) return false;
  const p = c.player as { agenda?: [number, number] }, now = c.player.turn ?? 0, day = Math.floor(c.clock.now() / realMsFor(1440));
  const [at, d] = p.agenda ?? [-1e9, -1];
  if (day === d && now - at < AGENDA_GAP) return false;
  p.agenda = [now, day];
  return true;
}
const inTownNow = (c: GameContext) => { const [x, y, z] = c.pos(); return z === 0 && !!c.world.room(x, y, z).settlement; };
export function untouched<T>(c: GameContext, f: () => T): T {
  const kept = JSON.stringify(c.player);
  try { return f(); } finally { restore(c.player as unknown as Record<string, unknown>, JSON.parse(kept) as Record<string, unknown>); }
}
/** Puts an object back as it was, in place, so anything holding a part of it still holds the same part. */
function restore(to: Record<string, unknown> | unknown[], from: Record<string, unknown> | unknown[]): void {
  const t = to as Record<string, unknown>, f = from as Record<string, unknown>;
  if (Array.isArray(to) && Array.isArray(from)) to.length = from.length;
  else for (const k of Object.keys(t)) if (!(k in f)) delete t[k];
  for (const k of Object.keys(f)) {
    const a = t[k], b = f[k];
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) restore(a as Record<string, unknown>, b as Record<string, unknown>);
    else t[k] = b;
  }
}
/** Version 48 (#219): a few words on what a step beside the offer is for: its own note (a risk, a cost), where it leads,
 * or what its kind of step gets you (`menu.<verb>`). */
export function stakeOf(c: GameContext, o: Offer): string | undefined {
  if (o.note) return o.note;
  // a journey names its place already, so it says what kind of place: a job's, a town, a sight, a way below
  if (/^travel /.test(o.cmd)) return o.about ? phrase(c, 'menu.at.' + o.about.split(':')[0]!) : /\bwork\b/.test(o.say ?? '') ? phrase(c, 'menu.work') : undefined;
  if (o.to) return fill(phrase(c, 'menu.toward') ?? 'toward {place}', { place: o.to });
  // (version 51, check 51d: someone already talked with is not "someone not yet met")
  if (c.version >= MET_V && /^talk to /.test(o.cmd)) {
    const a = c.actorHere(), who = o.cmd.slice('talk to '.length), circ = (c.player as { circuit?: { met?: Record<string, number> } }).circuit;
    if (!a || (c.player.talked ?? []).includes(a.id) || circ?.met?.[a.id] !== undefined || (c.player.recent ?? []).includes('call on ' + who)) return phrase(c, 'menu.talk.known');
  }
  return phrase(c, 'menu.' + o.cmd.split(' ')[0]!);
}
/** Version 51 (check 51d): the few words beside a talk say whether the person has been met. */
export const MET_V = 51;
/** Version 47: what the turn's offers say. */
export const MENU_V = 47;
/** Version 47 (issue #208): a suggestion whose words put a place one way ("Naenmi is to the north") and whose step goes
 * another says the way there turns aside, so the step reads as the way and not a slip. */
function turnAside(c: GameContext, l: Line): void {
  if (l.t !== 'suggest' || typeof l.s !== 'string' || !l.opts?.length) return;
  const go = /^go (north|south|east|west)$/.exec(l.opts[0]!)?.[1];
  // (version 51: only the line's own words, not the second option's, which may say "the country around you")
  const own = c.version >= MET_V ? l.s.split(' Or you could:')[0]! : l.s;
  if (!go || /\bgoes (?:north|south|east|west)\b|\baround\b|\bthe way round\b/.test(own)) return;
  const m = /([^.]*?\b(?:is|are|lies|lie)\b[^.]*?\bto the (north(?:east|west)?|south(?:east|west)?|east|west)\b[^.]*?)\./.exec(l.s);
  if (!m || m[2]!.includes(go)) return;
  const ph = phrase(c, 'route.turn');
  if (ph) l.s = l.s.slice(0, m.index) + m[1] + fill(ph, { dir: go }) + '.' + l.s.slice(m.index + m[0].length);
}

/** Whether the last pick came from a system's hook (a reason of its own), not the turn's filler (version 51). */
let hooked = false;
function pick(c: GameContext, last: Intent | null): Offer | null {
  hooked = false;
  const o = pickOne(c, last);
  return o;
}
function pickOne(c: GameContext, last: Intent | null): Offer | null {
  const ok = (o: Offer | null | undefined): o is Offer => acceptable(c, o);
  const d = danger(c, last);
  if (d) return d;
  // version 50 (#350): in the dark with something to light and a way to light it, lighting it comes first
  if (c.version >= STAY_LIT_V && c.lightHere() === 'dark') {
    const inv = c.inventory();
    const lamp = inv.find((o) => (o.tags.includes('light-source') || o.tags.includes('torch')) && !o.tags.includes('fire') && !o.tags.includes('lit'));
    if (lamp && inv.some((o) => o.tags.includes('fire-starter') || o.tags.includes('fire')) && ok({ cmd: 'light ' + call(c, lamp), keep: true })) return { cmd: 'light ' + call(c, lamp), keep: true };
  }
  // below ground in the dark with nothing to light: back the way you came, toward daylight
  if (c.pos()[2] < 0 && c.lightHere() === 'dark') {
    const back = backWay(c);
    if (back) return back;
  }
  // an offer that risks something (a fight, money) must say so: a hook's `note`
  const dark = c.lightHere() === 'dark';
  // 2. the natural next move
  if (last && !dark) {
    const named = (words: string[]) => c.scope().find(({ o }) => words.length && words.every((w) => o.name.toLowerCase().includes(w) || o.noun.includes(w)));
    const it = named(last.object);
    // take what you examined, unless you carry one like it already
    if (it && (last.verb === 'examine' || last.verb === 'look') && it.o.portable && it.where !== 'inv' && !c.inventory().some((o) => o.kind === it.o.kind)) {
      const o = { cmd: 'take ' + call(c, it.o) };
      if (ok(o)) return o;
    }
    // writing on something you looked at, or just picked up: read it
    if (it && it.o.readable && (last.verb === 'take' ? it.where === 'inv' : last.verb === 'examine' && (!it.o.portable || it.where === 'inv' || c.inventory().some((o) => o.kind === it.o.kind)))) {
      const o = { cmd: 'read ' + call(c, it.o) };
      if (ok(o)) return o;
    }
  }
  // version 41: gone round the same few rooms above ground: somewhere else, before anything that would lead round again
  // (round 16: 2,570 turns round three rooms of one town, 1,036 between two rooms of a forest)
  if (c.version >= TIDY_V && !led(c)) { const o = outOfRound(c); if (o && ok(o)) return o; }
  // version 38: what anyone would do in passing: wield and wear the best carried, pick up what's useful and lacking
  if (c.version >= DIRE_V && !dark) { const o = kit(c); if (o && ok(o)) return o; }
  if (c.version >= READY_V && !dark) for (const h of readyHooks) { const o = h(c); if (o && ok(o)) { hooked = true; return o; } }
  // someone here not yet spoken to comes first: a person who was sent to them, or just met them, says hello
  if (!dark) {
    const a = c.actorHere();
    if (a && !(c.player.talked ?? []).includes(a.id)) {
      // by name, so talking to the next person is never taken for the talk just had
      const o = { cmd: 'talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase() };
      if (ok(o)) return o;
    }
  }
  // version 34: once, a little way in, how the character is doing (health, needs, skills), if they haven't looked
  if (c.version >= TRAVEL_V && (c.player.turn ?? 0) >= 15 && !(c.player.tally ??= {})['offered-status'] && !(c.player.recent ?? []).includes('status')) {
    c.player.tally['offered-status'] = c.player.turn;
    const o = { cmd: 'status', say: 'You haven\'t looked at how you are faring yet. You could try: status.' };
    if (ok(o)) return o;
  }
  // version 48 (#251): a journey that stopped for something on the way (a find, someone, a sight) goes on once that is
  // seen to, before another job's way, a sight or work elsewhere (round 27: the way to a named teacher gave way to cabins and shrines,
  // and a job's journey to another job's or to a day's work)
  if (c.version >= AIM_V && !dark) { const o = journeyOn(c); if (o && ok(o)) { hooked = true; return o; } }
  for (const h of nextHooks) { const o = h(c, last); if (ok(o)) { hooked = true; return o; } }
  // version 47: a way to earn comes before anything to look at or a sight (round 26: between jobs, a wealth run walked to
  // shrines and cabins for 540 turns and earned 78 coin)
  // (the sight is looked for first all the same: looking teaches the player the place, earning or not)
  const towardNow = () => c.pos()[2] === 0 && c.lightHere(true) === 'dark' || led(c) ? null : towardSomewhere(c);
  // (only when an earn hook offers something: a search for a sight every turn made tap-only runs three times as slow)
  if (c.version >= EARN_V && !dark && middle(c)) for (const h of earnHooks) { const o = h(c); if (ok(o)) { towardNow(); hooked = true; return o; } }
  // 3. something here
  const seen = (c.player.looked ??= []);
  if (!dark) {
    // a kind of thing not looked at yet (one feather is enough to know feathers), carryable first
    const things = c.roomThings(c.key()).filter((t) => !seen.includes(t.kind) && (!middle(c) || worthALook(c, t)));
    const t = things.find((x) => x.portable) ?? things[0];
    if (t) { const o = { cmd: 'examine ' + call(c, t) }; if (ok(o)) return o; }
  }
  // 4. toward somewhere more interesting
  // (after dark with no light of your own, a sight is for the morning: not a walk out into the dark)
  const toward = towardNow();
  if (ok(toward)) return toward;
  // 5. a way not walked yet, else any open way
  // (version 51, phase 3: in the middle game in the home country, never a stroll: the day goes on in town, or the way to
  // one of its towns)
  if (c.version >= DWELL_V && !dark) for (const h of idleHooks) { const o = h(c); if (o && acceptable(c, o)) return o; }
  return wander(c);
}

/** Remember what was examined, so it isn't offered again. */
export function noteLooked(c: GameContext, last: Intent | null): void {
  if (c.version < NEXT_V || !last || !['examine', 'look', 'take', 'read'].includes(last.verb) || !last.object.length) return;
  const it = c.scope().find(({ o }) => last.object.every((w) => o.name.toLowerCase().includes(w) || o.noun.includes(w)));
  if (!it) return;
  const s = (c.player.looked ??= []);
  if (!s.includes(it.o.kind)) s.push(it.o.kind);
  if (s.length > 60) s.splice(0, s.length - 60);
}

/** Remember who was talked to, so talking to them isn't offered again (version 33). */
export function noteTalked(c: GameContext, last: Intent | null): void {
  if (c.version < NEXT_V || !last || !['talk', 'ask', 'give', 'accept', 'work', 'wares', 'buy', 'sell', 'train'].includes(last.verb)) return;
  const a = c.actorHere();
  if (!a) return;
  const t = (c.player.talked ??= []);
  if (!t.includes(a.id)) t.push(a.id);
  // version 51 (#398): everyone talked to is kept (40 was too few: a long run met 111 people and was told of "people you
  // haven't met yet" by the names of ones it had)
  const keep = c.version >= TALKED_V ? TALKED_KEEP : 40;
  if (t.length > keep) t.splice(0, t.length - keep);
}
export const TALKED_V = 51, TALKED_KEEP = 2000;

/** What to call a thing so the parser finds just it: its noun, or its adjective too when another thing shares the noun. */
export function call(c: GameContext, t: { id: string; noun: string; adj: string }): string {
  const same = c.scope().filter(({ o }) => o.noun === t.noun && o.id !== t.id);
  return same.length && t.adj ? t.adj + ' ' + t.noun : t.noun;
}

/** Step 4: in a town, the nearest person not yet talked to; else the nearest town (when not in one), landmark or way
 * down that this player hasn't stood at. */
function towardSomewhere(c: GameContext): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const inTown = !!c.world.room(x, y, z).settlement;
  const st = inTown ? c.world.places.settlementAt(x, y)?.s : undefined;
  if (st) {
    let best: { name: string; d: number; cx: number; cy: number } | null = null;
    for (const cell of st.cells) {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      const rm = c.world.room(cx, cy, 0), a = rm.actor;
      const d = Math.abs(cx - x) + Math.abs(cy - y);
      // only someone who is in now
      if (!a?.person || d === 0 || (c.player.talked ?? []).includes(a.id) || !isIn(c.registry, a, c.phase(), rm.v, c.version)) continue;
      // (version 51: someone gone out to find the player isn't at home to be walked to)
      if (c.version >= GUEST_V && awayNow(c.store, a.id, c.clock.now())) continue;
      // (version 51, phase 3: in the middle game, in the home country, only someone a step is worth: one of its people, or
      // someone with work; a stranger met for a hello was a walk round every square)
      if (c.version >= DWELL_V && middle(c) && meetHooks.some((h) => !h(c, a))) continue;
      if (!best || d < best.d) best = { name: a.name.split(',')[0]!, d, cx, cy };
    }
    const dir = best && way(c, best.cx - x, best.cy - y);
    if (best && dir) {
      const cmd = 'go ' + dir, toward = compass(best.cx - x, best.cy - y);
      const ph = phrase(c, toward.includes(dir) ? 'next.person' : 'next.round');
      return { cmd, about: 'person:' + best.name, to: best.name, at: [best.cx, best.cy], say: ph ? cap(fill(ph, { who: best.name, place: best.name, dir: toward, step: dir, cmd })) : undefined };
    }
  }
  // version 51: the home country first (systems/circuit.ts)
  if (c.version >= CURATE_V) for (const h of towardHooks) { const o = h(c); if (o && acceptable(c, o)) return o; }
  const inside = (e: { x: number; y: number }) => c.version < CURATE_V || insideHooks.every((h) => h(c, e.x, e.y));
  const seen = c.player.seen;
  const been = (e: { type: string; x: number; y: number }) => seen[e.x + ',' + e.y + ',0']
    || (e.type === 'settlement' && !!c.world.places.settlementAt(e.x, e.y)?.s.cells.some((k) => seen[k + ',0']));
  const gave = (c.player.gaveUp ??= []), trail = c.player.trail ?? [];
  const D: Record<string, [number, number]> = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] };
  const scan = (strict: boolean, walkOnly = false, stepMax = Infinity): Offer | null => {
    for (const e of c.world.places.near(x, y, TOWARD_RAD)) {
      if (e.d === 0 || !(e.type === 'landmark' || (e.type === 'settlement' && !inTown)) || been(e) || gave.includes(e.id) || !inside(e)) continue;
      // version 44 (issue #85): in the middle game a sight is first worth the walk only with someone there
      if (strict && e.type === 'landmark' && !newFace(c, e.x, e.y)) continue;
      // version 50 (#311): nor a sight whose room hurts now (killing wind, bitter cold)
      if (c.version >= HOT_SIGHT_V && e.type === 'landmark' && c.calendar.hazardAt(e.x, e.y, 0)) continue;
      // version 51 (#432): a landmark is walked to only when it holds something for this player now
      const use = c.version >= USE_V && e.id.startsWith('lm:') ? useAt(c, e.x, e.y) : null;
      if (c.version >= USE_V && e.id.startsWith('lm:') && useHooks.length && !use) continue;
      const dir = way(c, e.x - x, e.y - y);
      if (!dir) continue;
      // the way leads back where we just were (water or rock between): give this place up and try the next
      const to = (x + D[dir]![0]) + ',' + (y + D[dir]![1]) + ',0';
      if (trail.slice(-6, -1).includes(to)) { gave.push(e.id); if (gave.length > 20) gave.shift(); continue; }
      c.learn([e.id]);
      // version 34: a place a few steps off is walked to in one go (travel stops for anything worth stopping for), not step by step
      // (only where a walk can set off toward it, and not again straight after a walk there that couldn't)
      const tcmd = 'travel to ' + e.name.toLowerCase();
      if (c.version >= TRAVEL_V && e.d >= 3 && walkable(c, e) && (c.player.recent ?? []).slice(-1)[0] !== tcmd && parses(c, tcmd)) {
        const cmd = 'travel to ' + e.name.toLowerCase(), ph = phrase(c, use ? 'use.sight' : e.type === 'settlement' ? 'next.town' : 'next.place');
        return { cmd, about: e.id, to: e.name, say: ph ? cap(fill(ph, { place: e.name, dir: compass(e.x - x, e.y - y), step: dir, cmd, what: use?.what ?? '' })) : undefined };
      }
      // (version 44: a journey somewhere is taken before a step toward somewhere too far for one)
      if (walkOnly || e.d > stepMax) continue;
      const cmd = 'go ' + dir, toward = compass(e.x - x, e.y - y);
      // the way round (water or rock between) is said as such, so the step never seems to go the wrong way
      const ph = phrase(c, !toward.includes(dir) ? 'next.round' : use ? 'use.sight' : e.type === 'settlement' ? 'next.town' : 'next.place');
      return { cmd, about: e.id, to: e.name, at: [e.x, e.y], say: ph ? cap(fill(ph, { place: e.name, dir: toward, step: dir, cmd, what: use?.what ?? '' })) : undefined };
    }
    return null;
  };
  // version 44 (issue #85): in the middle game, a town (one seen before too) where someone in now hasn't been met yet
  const people = (): Offer | null => {
    const here = inTown ? c.world.places.settlementAt(x, y)?.s.id : undefined;
    for (const e of c.world.places.near(x, y, 1)) {
      if (e.type !== 'settlement' || e.d < 3 || gave.includes(e.id) || !inside(e)) continue;
      const s2 = c.world.places.settlementAt(e.x, e.y)?.s;
      if (!s2 || s2.id === here) continue;
      const who = s2.cells.map((k) => k.split(',').map(Number) as [number, number]).map(([cx, cy]) => newFace(c, cx, cy)).find(Boolean);
      const tcmd = 'travel to ' + e.name.toLowerCase();
      if (!who || !walkable(c, e) || failed(c, tcmd) || !parses(c, tcmd)) continue;
      // offered once in a while: again only to go on with a walk there that stopped short, at most twice
      const turn = c.player.turn ?? 0, po = (c.player.peopleOffered ??= {}), was = po[e.id];
      const goingOn = (c.player.recent ?? []).slice(-1)[0] === tcmd;
      if (was && turn - was[0] < PEOPLE_AGAIN && !(goingOn && was[1] < 3)) continue;
      po[e.id] = was && turn - was[0] < PEOPLE_AGAIN ? [was[0], was[1] + 1] : [turn, 1];
      const ph = phrase(c, 'next.people');
      return { cmd: tcmd, about: e.id, to: e.name, say: ph ? cap(fill(ph, { place: e.name, who, dir: compass(e.x - x, e.y - y), cmd: tcmd })) : undefined };
    }
    return null;
  };
  // (sights with no one there come after a town with people, and before wandering)
  // version 51: a place too far for one journey isn't stepped toward room by room (round 30's tappers spent a third of
  // their turns so); a town of the home country is travelled to instead, and only somewhere near is stepped to
  if (c.version >= NEAR_STEP_V && (middle(c) || c.version >= DWELL_V && idleHooks.some((h) => !!h(c)))) {
    const roam = (): Offer | null => { for (const h of roamHooks) { const o = h(c); if (o && acceptable(c, o)) return o; } return null; };
    // (phase 3: a town of the home country where something waits comes before any sight; a sight is scenery, not a reason)
    if (c.version >= DWELL_V) {
      // (sights are filler only when the home country has nothing at all: never in the middle game of tap play)
      const sights = !idleHooks.some((h) => !!h(c)) && !sightHooks.some((h) => !h(c));
      return roam() ?? people() ?? (sights ? scan(true, true) ?? scan(false, true) ?? scan(true, false, STEP_NEAR) ?? scan(false, false, STEP_NEAR) : idleHooks.map((h) => h(c)).find((o) => o && acceptable(c, o)) ?? null);
    }
    return scan(true, true) ?? people() ?? scan(false, true) ?? roam() ?? scan(true, false, STEP_NEAR) ?? scan(false, false, STEP_NEAR);
  }
  return middle(c) ? scan(true, true) ?? people() ?? scan(false, true) ?? scan(true) ?? scan(false) : scan(false);
}
/** Version 51: filler steps go only toward places this near; beyond, a journey (`roamHooks`) or a wander. */
export const NEAR_STEP_V = 51, STEP_NEAR = 6;
/** Version 51, phase 3: a journey to the home country's people before a sight; in the home country, people worth a step
 * (`meetHooks`), whether sights are filler at all (`sightHooks`), and what to do with nothing anywhere (`idleHooks`).
 * Hooks must only read. */
export const DWELL_V = 51;
export const meetHooks: ((c: GameContext, a: Actor) => boolean)[] = [];
export const sightHooks: ((c: GameContext) => boolean)[] = [];
export const idleHooks: ((c: GameContext) => Offer | null)[] = [];
/** Version 51: a journey somewhere worth going when nothing walkable is near (systems/circuit.ts: a town of the home
 * country). Must only read. */
export const roamHooks: Array<(c: GameContext) => Offer | null> = [];

/** Version 35: an offer to head for a place the player wants to reach (a town, a court): travel there when a walk sets off
 * toward it, else a step its way. Used by systems that steer toward a goal (systems/destiny.ts). Reads only. */
/** Version 48 (#184): a place within FELL_NEAR rooms of where you fell, a little while ago (not offered as a way). */
export function nearFell(c: GameContext, x: number, y: number): boolean {
  const f = c.player.fell;
  if (c.version < FELL_V || !f || c.player.turn - f[1] > FELL_TURNS) return false;
  const [fx, fy] = f[0].split(',').map(Number) as [number, number];
  return Math.max(Math.abs(fx - x), Math.abs(fy - y)) <= FELL_NEAR;
}
export function offerToward(c: GameContext, e: { id: string; name: string; x: number; y: number; type: string }, why: string): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0 || (e.x === x && e.y === y)) return null;
  if (nearFell(c, e.x, e.y)) return null;
  const d = Math.abs(e.x - x) + Math.abs(e.y - y);
  const tcmd = 'travel to ' + e.name.toLowerCase();
  if (d >= 3 && walkable(c, { ...e, d }) && (c.player.recent ?? []).slice(-1)[0] !== tcmd && parses(c, tcmd)) return { cmd: tcmd, about: e.id, to: e.name, say: why + ' You could try: ' + tcmd + '.' };
  const dir = way(c, e.x - x, e.y - y);
  if (!dir) return null;
  // version 47: a step that isn't the way they lie says why (the way goes round), not "It lies to the west. go south"
  const round = c.version >= EARN_V ? roundWhy(c, e.name, e.x, e.y, dir.charAt(0)) : null;
  return { cmd: 'go ' + dir, about: e.id, to: e.name, at: [e.x, e.y], say: why + (round ? ' ' + round : ' It lies to the ' + compass(e.x - x, e.y - y) + '.') + ' You could try: go ' + dir + '.' };
}

/** The open way that leads most toward (dx, dy), or null when every way is shut. */
/** Ways the game warned of (a trap's sign one room before it) and a hazard's ground are left out, while another way is open (version 33). */
function safer(c: GameContext, ex: ReturnType<GameContext['world']['exits']>, open: string[]): string[] {
  const ok = open.filter((d) => !c.player.signs?.[ex[d]!.to!.join(',')]);
  // and out of a hazard's ground (a killing wind, grave-cold air) rather than on through it
  const clear = ok.filter((d) => { const t = ex[d]!.to!; return !c.calendar.hazardAt(t[0], t[1], t[2]); });
  const best = clear.length ? clear : ok.length ? ok : open;
  if (c.version < PERIL_V) return best;
  // version 36: and not into a creature that would likely kill you, or back where you just fled from
  const fled = c.player.fled && c.player.turn - c.player.fled[1] < FLED_TURNS ? c.player.fled[0] : null;
  const safe = best.filter((d) => { const t = ex[d]!.to!; return t.join(',') !== fled && !perilHooks.some((h) => h(c, t)) && !unsafe(c, t as [number, number, number]); });
  if (safe.length) return safe;
  // version 47 (#196): with no way that is safe, still never straight back into the room just fled from
  const away = c.version >= FLED_BACK_V ? best.filter((d) => ex[d]!.to!.join(',') !== fled) : [];
  return away.length ? away : best;
}

/** Version 51 (#299): a route into a room left out as unsafe is searched again round it, and kept. */
export const ROUND_KEPT_V = 51;
/** Version 51 (#414): below ground with nothing new, the way up found by a search is the step, kept to one way. */
export const UP_SEARCH_V = 51;
/** Version 47 (#196): a stroll with no safe way left still doesn't lead back into the room just fled from. */
export const FLED_BACK_V = 47;

function way(c: GameContext, dx: number, dy: number): string | null {
  const ex = c.world.exits(...c.pos());
  const open = safer(c, ex, Object.keys(DIRS).filter((d) => ex[d]?.to && !ex[d]!.blocked && !shutHere(c, d)));
  if (!open.length) return null;
  const name = (d: string) => ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d]!;
  // the way travel would walk, round a coast or a thicket, so the offers never lead back and forth
  const [x, y, z] = c.pos();
  let w = c.version >= ROUTE_V ? routeStep(c, x + dx, y + dy) : wayFor(c.version, c.world, x, y, z, x + dx, y + dy);
  // version 51 (#299): a route whose next room was left out as unsafe is searched again round it, and kept, so the next
  // room's step goes on round too (a bounty's way went north "around what blocks the way", then straight back south)
  if (c.version >= ROUND_KEPT_V && w && !open.includes(w)) {
    const left = Object.keys(DIRS).filter((d) => ex[d]?.to && !open.includes(d)).map((d) => ex[d]!.to!.join(','));
    // (and the place itself left out, as the room just fled from, is no way to offer: round bugs-1229 stepped north and
    // south beside a boar's room for five turns after fleeing it)
    if (left.includes(ex[w]?.to?.join(',') ?? '') && ex[w]!.to![0] === x + dx && ex[w]!.to![1] === y + dy) return null;
    const round = routeStep(c, x + dx, y + dy, (r) => left.includes(r.join(',')));
    if (round) w = round;
  }
  if (w && open.includes(w)) return name(w);
  const want = step(dx, dy);
  if (open.some((d) => name(d) === want)) return want;
  const far = (d: string) => Math.abs(dx - DIRS[d]![0]) + Math.abs(dy - DIRS[d]![1]);
  return name(open.reduce((a, d) => (far(d) < far(a) ? d : a)));
}

/** Version 44 (issue #85): after the opening, the middle game. Only things worth a look are offered to examine, a sight
 * is walked to only when someone is there, and a town with people not yet met is offered instead. */
export const MIDDLE_V = 45, MIDDLE_TURNS = 150, PEOPLE_AGAIN = 120;
const middle = (c: GameContext) => c.version >= MIDDLE_V && (c.player.turn ?? 0) >= MIDDLE_TURNS;
/** A thing worth examining in the middle game: writing, a box, something of use or of worth. */
function worthALook(c: GameContext, t: Thing): boolean {
  if (t.readable || t.container) return true;
  const K = c.world.kindDef(t.kind);
  if (K.weapon || K.armour || K.nourish) return true;
  if (t.tags.some((g) => ['light', 'cure', 'vessel', 'tool', 'key', 'currency'].includes(g))) return true;
  return worth(c.registry, K, t.tags) >= KIT_SELL;
}
/** Someone in now, not yet talked to, at a room (version 44). */
function newFace(c: GameContext, x: number, y: number): string | undefined {
  const rm = c.world.room(x, y, 0), a = rm.actor;
  return a?.person && !(c.player.talked ?? []).includes(a.id) && isIn(c.registry, a, c.phase(), rm.v, c.version) ? a.name.split(',')[0]! : undefined;
}

/** Version 34: the most rooms a walk on foot looks for places to go (transport's WALK_REACH; engine can't import systems). */
const WALK_REACH = 24;
/** Version 34: a known place that travel to will walk toward from here (near enough, known, and a way sets off toward it). */
export function walkable(c: GameContext, e: { id: string; x: number; y: number; d: number }): boolean {
  const [x, y, z] = c.pos();
  // (a walk looks for places in this region and the next ones only, as travel to does)
  return z === 0 && e.d <= WALK_REACH && c.world.places.near(x, y, 1).some((p) => p.id === e.id) && (!!c.player.known?.[e.id] || !!c.player.seen[e.x + ',' + e.y + ',0']) && c.world.room(e.x, e.y, 0).exists && !!wayFor(c.version, c.world, x, y, z, e.x, e.y);
}

/** Version 48 (#255): a stroll never walks into a way the game warned of without saying so. */
export const SIGNED_V = 48;
/** Version 49 (#299): with every way warned of, the step taken is the way on (toward the way up below ground), never
 * back into the room just left. */
export const ONWARD_V = 49;
/** Version 50 (#299): the way to stairs down already found is offered below ground only, never on the surface. */
export const STAIRS_BELOW_V = 50;
/** Version 50 (#297): a warned way is taken "carefully" only where nothing would likely win (odds of LIKELY_LOSE or more). */
export const SAFEST_V = 50, LIKELY_LOSE = 0.45;
/** Version 48 (#251): a journey stopped short goes on. */
export const AIM_V = 48, ON_TURNS = 4;
/** The journey set out on in the last ON_TURNS turns, not yet at its end, as an offer to go on with it (read only). */
export function journeyOn(c: GameContext): Offer | null {
  const j = c.player.journey, turn = c.player.turn ?? 0;
  if (!j?.name || c.pos()[2] !== 0 || c.key() === j.to || turn - j.turn > ON_TURNS) return null;
  // version 50: a journey that came to its place is over, though the player has stepped on since (round 29 went home, took
  // a step to a sight, and was offered the way home again: "You were on your way to home")
  if (c.version >= ARRIVED_V && (c.player.trail ?? []).slice(-(turn - j.turn) - 1).includes(j.to)) return null;
  const recent = c.player.recent ?? [];
  // (stopped, and something else done since: a travel straight after is the walk going on already)
  if (/^travel to /.test(recent.slice(-1)[0] ?? '') || !recent.slice(-ON_TURNS).some((x) => /^travel to /.test(x))) return null;
  const cmd = 'travel to ' + j.name.toLowerCase();
  // (only a journey to an aim the game is showing the way to, a job, a teacher, a hand-in: a sight can wait)
  if (!parses(c, cmd) || !walkHooks.some((h) => h(c).some((w) => w.at === j.to))) return null;
  const ph = phrase(c, 'next.journey.on');
  // (kept: the travel was just tapped, and going on with it is the point)
  return { cmd, to: j.name, keep: true, say: ph ? cap(fill(ph, { place: j.name, cmd })) : undefined };
}

/** Version 34: going round the same few rooms above ground: a journey to a known place out of them, the nearest first. */
function outOfRound(c: GameContext, stroll = false): Offer | null {
  const [x, y, z] = c.pos(), last = (c.player.trail ?? []).slice(-16);
  // (version 44, for a stroll in the middle game: or twelve steps without a room not seen before, the country round
  // about is walked out; a playtest strolled twenty turns round a dozen known rooms with a boar across the way on)
  const stale = stroll && middle(c) && c.player.turn - (c.player.tally?.['new-room'] ?? c.player.turn) >= ROUND_BELOW;
  if (c.version < TRAVEL_V || z !== 0 || last.length < 16 || new Set(last).size > 6 && !stale) return null;
  const town = c.world.room(x, y, 0).settlement?.id;
  for (const e of c.world.places.near(x, y, 1)) {
    if (!(e.type === 'settlement' || e.type === 'landmark') || e.d < 3 || last.includes(e.x + ',' + e.y + ',0')) continue;
    if (town && e.type === 'settlement' && c.world.room(e.x, e.y, 0).settlement?.id === town) continue;
    const cmd = 'travel to ' + e.name.toLowerCase();
    // (version 44: nor a journey given up as lost for now: round 18 offered one again every seven turns for a hundred)
    if (!walkable(c, e) || !parses(c, cmd) || c.version >= ROUTE_V && failed(c, cmd)) continue;
    const ph = phrase(c, e.type === 'settlement' ? 'next.town' : 'next.place');
    return { cmd, about: e.id, to: e.name, say: ph ? cap(fill(ph, { place: e.name, dir: compass(e.x - x, e.y - y), step: '', cmd })) : undefined };
  }
  return null;
}

/** Version 34: the player carries a light they can use below ground (a lamp, something lit, or a torch and a way to light it). */
export function carriesLight(c: GameContext): boolean {
  const inv = c.inventory(), fire = inv.some((o) => o.tags.includes('fire-starter') || o.tags.includes('fire'));
  return inv.some((o) => o.tags.includes('light-source') || o.tags.includes('lit') || o.tags.includes('fire') || (o.tags.includes('torch') && fire));
}

/** Version 38: a trouble's place is parked (left a while): the one place parked, or (from version 38) any place below
 * ground in the region whose depths were parked. Round 14: two troubles on one dungeon level took turns pulling a
 * player back down as soon as the other was parked, and they went up and down the stairs for a hundred turns. */
export function isParked(c: GameContext, at: string | undefined, window = PARK): boolean {
  const p = c.player.parked;
  if (!at || !p || c.player.turn - p[1] >= window) return false;
  if (p[0] === at) return true;
  if (c.version < DIRE_V || !p[0].startsWith('below:')) return false;
  const [x, y, z] = at.split(',').map(Number) as [number, number, number];
  return z < 0 && p[0] === 'below:' + c.world.regionCoords(x, y).join(',');
}
/** Version 47 (#218): turned back below ground by what lies ahead, the offer says so (not "nothing new down here"). */
export const FEARED_V = 47;
/** Gone round the same rooms below ground: the trouble below (this region's first) is left a while; from version 38,
 * every trouble below this region. */
function parkBelow(c: GameContext, x: number, y: number): void {
  if (c.version >= DIRE_V) { const k = 'below:' + c.world.regionCoords(x, y).join(','); if (c.player.parked?.[0] !== k || c.player.turn - c.player.parked[1] >= PARK) c.player.parked = [k, c.player.turn]; return; }
  const sunkAll = (c.player.quests ?? []).filter((q) => q.state === 'open' && !!q.target && Number(q.target.split(',')[2]) < 0);
  const inHere = (q: { target?: string }) => c.world.regionCoords(...(q.target!.split(',').map(Number) as [number, number])).join(',') === c.world.regionCoords(x, y).join(',');
  const sunk = c.version >= TRAVEL_V ? sunkAll.find(inHere) ?? sunkAll[0] : sunkAll[0];
  if (sunk && !(c.player.parked?.[0] === sunk.target && c.player.turn - c.player.parked![1] < PARK)) c.player.parked = [sunk.target!, c.player.turn];
}

/** Version 50 (#307): ringed below by what you were warned of, the way up is said as a way out. */
export const RINGED_V = 50;
/** Version 51 (bugs33, #1): every way warned of and none safe to take, a way left out only for a trap's sign is the way on
 * (toward the way up below ground), not a wait for ever. */
export const WARNED_OUT_V = 51;
/** Round 34: cornered between things that would likely win, the lesser danger once mended and waited a while. */
export const CORNER_V = 51, CORNER_WAITS = 6, CORNER_LONG = 30;
/** Round 35: how many rooms on the search for the way up keeps out of a room where something would surely kill you. */
export const UP_SAFE_DEPTH = 4;
/** Step 5: a way to a place not yet seen (a road first), else any open way; picked by the player's own hash. */
export function wander(c: GameContext): Offer | null {
  const out = outOfRound(c, true);
  if (out) return out;
  const [x, y, z] = c.pos(), ex = c.world.exits(x, y, z);
  const named: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };
  const raw = Object.keys(named).filter((d) => ex[d]?.to && !ex[d]!.blocked && !shutHere(c, d));
  let open = safer(c, ex, raw);
  if (!open.length) return null;
  // version 48 (#255): every way left is one the game warned of (a trap's sign, a hazard, something that would likely
  // win): not a stroll into it. Hurt, rest here; else wait for the way to clear; and if neither will do, the step is
  // offered saying what it walks into (round 27: at 8 of 22 health, a stroll tap led into a signed steam jet)
  // version 50 (#350): in a town after dark with no light of your own and no lit street to go on to, the night is
  // waited out here (round 29 stepped out of a one-square town into the dark and was brought back seven times), before any way out into the dark (warned of or not) is offered
  if (c.version >= STAY_LIT_V && z === 0 && c.world.room(x, y, z).settlement && c.lightHere(true) === 'dark' && !open.some((d) => { const t = ex[d]!.to!; return t[2] === 0 && !!c.world.room(t[0], t[1], 0).settlement; })) {
    const cmd = (c.player.body?.fatigue ?? 0) >= 25 ? 'sleep' : 'wait';
    return { cmd, keep: true, say: fill(phrase(c, 'next.night.stay') ?? 'The way on is dark, and you have no light. You could try: {cmd}.', { cmd }) };
  }
  const warned = (d: string) => { const t = ex[d]!.to!; return !!c.player.signs?.[t.join(',')] || !!c.calendar.hazardAt(t[0], t[1], t[2]) || unsafe(c, t as [number, number, number]); };
  if (c.version >= SIGNED_V && open.every(warned)) {
    const hurt = (c.player.body?.hp ?? 1) * 2 <= limits(c).hp, cmd = hurt ? 'rest' : 'wait';
    const ph = phrase(c, hurt ? 'next.warned.rest' : 'next.warned.wait');
    if (!c.calendar.hazardAt(x, y, z) && parses(c, cmd) && fresh(c, cmd) && !failed(c, cmd)) return { cmd, say: ph ? fill(ph, { cmd }) : undefined };
    // version 49 (#299): which warned way. Below ground, the way toward the way up, as the line that leads out says; else
    // not back into the room just left, nor into a round: round 28 (and main after it) was led out one way and sent
    // "carefully" back the other, 213 steps between two rooms of a mine
    // version 50 (#297): never "carefully" into a room where something would likely win; with every way like that, the
    // wait goes on (round 29 was sent south into a bear's room, then told to step back out, again and again)
    let ways = open;
    if (c.version >= SAFEST_V) {
      const worst = (k: string) => { const t = ex[k]!.to! as [number, number, number]; let w = 1; for (const h of riskHooks) { const r = h(c, t); if (r !== null && r < w) w = r; } return w; };
      ways = open.filter((k) => worst(k) >= LIKELY_LOSE);
      // (toward a 10 over 5,000 turns, item 3: not "carefully" back into the room just fled while another warned way is
      // open: a delve's last level kept a player between a bog lurker and a trap for a thousand turns, until thirst)
      if (c.version >= FLED_WAY_V && c.player.fled && c.player.turn - c.player.fled[1] < FLED_WAY_TURNS) {
        const left = ways.filter((k) => ex[k]!.to!.join(',') !== c.player.fled![0]);
        if (left.length) ways = left;
      }
      // (bugs33, #1: a way left out only for a trap's sign counts too: a delve's third level kept a player waiting 293 turns
      // between a signed snare, the way back, and a bear the other way; on your guard past the sign, toward the way up)
      if (!ways.length && c.version >= WARNED_OUT_V) {
        const signed = raw.filter((k) => !open.includes(k) && !c.calendar.hazardAt(...ex[k]!.to!) && worst(k) >= LIKELY_LOSE && !fledLately(c, ex[k]!.to!.join(',')));
        if (signed.length) {
          const up = z < 0 ? upStep(c) : null, upD = up ? Object.keys(named).find((k) => named[k] === up) : undefined;
          ways = upD && signed.includes(upD) ? [upD] : signed;
          // (led out, not on: the trouble below this region is set aside a while, so nothing pulls the player back down)
          if (z < 0) parkBelow(c, x, y);
        }
      }
      // (round 34: cornered between things that would likely win, waiting clears nothing, since a lair never moves; mended,
      // after CORNER_WAITS waits here the way with the best odds is taken, never one you would surely lose in until
      // CORNER_LONG waits: a run waited 380 turns in a sea cave between drowned sailors and a crab's lair)
      if (!ways.length && c.version >= CORNER_V) {
        const k0 = c.key(), cn = ((c.player as { cornered?: { at: string; n: number; t?: number } }).cornered ??= { at: k0, n: 0 });
        if (cn.at !== k0) { cn.at = k0; cn.n = 0; }
        if (cn.t !== c.player.turn && ['wait', 'rest', 'sleep'].includes(lastVerb(c))) { cn.n++; cn.t = c.player.turn; }
        const mended = (c.player.body?.hp ?? 0) * 10 >= limits(c).hp * 9;
        const best = open.filter((k) => !c.calendar.hazardAt(...ex[k]!.to!)).sort((a, b) => worst(b) - worst(a))[0];
        if (best && mended && cn.n >= CORNER_WAITS && (worst(best) >= DEADLY || cn.n >= CORNER_LONG)) {
          const cmd2 = 'go ' + named[best]!;
          if (parses(c, cmd2)) return { cmd: cmd2, keep: true, to: named[best], say: fill(phrase(c, 'next.cornered') ?? 'Waiting will not clear the way. The way {dir} is the lesser danger. You could try: {cmd}.', { dir: named[best]!, cmd: cmd2 }) };
        }
      }
      if (!ways.length) {
        const ph4 = phrase(c, hurt ? 'next.warned.rest' : 'next.warned.wait');
        if (!c.calendar.hazardAt(x, y, z) && parses(c, cmd)) return { cmd, keep: true, say: ph4 ? fill(ph4, { cmd }) : undefined };
        ways = open;
      }
    }
    let d = ways[0]!;
    if (c.version >= ONWARD_V) {
      const up = z < 0 ? upStep(c) : null, upD = up ? Object.keys(named).find((k) => named[k] === up) : undefined;
      const back = (c.player.trail ?? [])[(c.player.trail ?? []).length - 2];
      const onward = ways.filter((k) => ex[k]!.to!.join(',') !== back && !intoRound(c, 'go ' + named[k]!));
      d = upD && ways.includes(upD) ? upD : onward[0] ?? d;
    }
    // version 50 (#307): the way up out of a level ringed by warnings is a way out, not a way on: said so, and the
    // trouble below set aside a while (round 28: "If you go on, go carefully: go up", then down and up again, three times)
    if (c.version >= RINGED_V && z < 0 && d === 'u') {
      parkBelow(c, x, y);
      const ph3 = phrase(c, 'next.warned.up');
      return { cmd: 'go up', say: ph3 ? fill(ph3, { cmd: 'go up' }) : undefined };
    }
    const step = 'go ' + named[d]!, ph2 = phrase(c, 'next.warned.go');
    return { cmd: step, say: ph2 ? fill(ph2, { dir: named[d]!, cmd: step }) : undefined };
  }
  // version 36: not back into the room just left, when the last turns went only between the two
  if (open.length > 1 && open.some((d) => bounce(c, 'go ' + named[d]!))) open = open.filter((d) => !bounce(c, 'go ' + named[d]!));
  // version 48: and out of a tight round, by a way that leaves it
  if (open.some((d) => intoRound(c, 'go ' + named[d]!))) { const outWay = open.filter((d) => !intoRound(c, 'go ' + named[d]!)); if (outWay.length) open = outWay; }
  // version 34: below ground, when the only ways not warned of lead back the way you came, the way on past the warning is
  // offered (walking in on your guard, you will most likely see what is there in time)
  if (c.version >= TRAVEL_V && z < 0) {
    const back = (c.player.trail ?? []).slice(-4);
    // (and when the last turns have gone round the same few rooms, the way past a warning, or else back out; a warned
    // way that is itself part of the round is no way out of it)
    const last = (c.player.trail ?? []).slice(-16), long = (c.player.trail ?? []).slice(-TRAIL);
    // (version 36: and a wider ring, thirty steps round no more than ten rooms)
    const round = last.length >= 16 && new Set(last).size <= 6 || last.length >= 5 && new Set(last.slice(-5)).size <= 2
      || c.version >= PERIL_V && long.length >= TRAIL && new Set(long).size <= 10
      // (version 38: or twelve steps below ground without a room not seen before: the level is done for now)
      || c.version >= DIRE_V && z < 0 && c.player.turn - (c.player.tally?.['new-room'] ?? c.player.turn) >= ROUND_BELOW;
    const signed = raw.filter((d) => !open.includes(d) && c.player.signs?.[ex[d]!.to!.join(',')] && !c.calendar.hazardAt(...ex[d]!.to!) && !(round && last.includes(ex[d]!.to!.join(','))));
    // (version 48, #255: never badly hurt: the way back, or a rest, comes first)
    const weak = c.version >= SIGNED_V && (c.player.body?.hp ?? 1) * 2 <= limits(c).hp;
    if (signed.length && !weak && (round || open.every((d) => back.includes(ex[d]!.to!.join(','))))) open = signed;
    // version 36: gone round the same rooms with no warned way to try: back up and out (the trouble below is parked)
    else if (round && c.version >= PERIL_V) {
      const up = upStep(c);
      if (up) { parkBelow(c, x, y); return { cmd: 'go ' + up, keep: true, say: why(c, 'next.below.round')?.replace('{cmd}', 'go ' + up) }; }
    }
    if (round) parkBelow(c, x, y);
  }
  // a way down into the dark is taken when there is a reason to (a trouble below), not on a stroll
  // (version 34: a trouble below in this region; one far off under some other ground is no reason to go down here)
  const here = c.world.regionCoords(x, y).join(',');
  const below = (c.player.quests ?? []).filter((q) => q.state === 'open' && !!q.target && Number(q.target.split(',')[2]) < z
    && (c.version < TRAVEL_V || c.world.regionCoords(...(q.target.split(',').map(Number) as [number, number])).join(',') === here));
  // driven back on the way down: too hard for now; leave it a while (as a trouble too hard to face is left)
  const flees = (c.player.recent ?? []).filter((r) => r === 'flee').length;
  const pk = c.player.parked;
  if (flees && below.length && !(pk && pk[0] === below[0]!.target && c.player.turn - pk[1] < PARK)) c.player.parked = [below[0]!.target!, c.player.turn];
  // version 34: and only with a light of your own: down in the dark without one the player is only sent back up
  let deeper = below.some((q) => !isParked(c, q.target)) && (c.version < TRAVEL_V || carriesLight(c));
  // version 34: below ground, every way on toward it warned of and only the way back up open: leave it for a while
  // (going up only to be sent straight back down is a loop, not a way)
  if (c.version >= TRAVEL_V && z < 0 && deeper && open.length === 1 && open[0] === 'u') {
    const q = below.find((b) => !isParked(c, b.target));
    if (q) { c.player.parked = [q.target!, c.player.turn]; deeper = false; }
  }
  const fled = flees > 0;
  // version 34: a cave mouth just come back up from (nothing on but the way back) isn't offered again straight away
  const justUp = c.version >= TRAVEL_V && z === 0 && open.includes('d') && (c.player.trail ?? []).slice(-10).includes(ex.d!.to!.join(','));
  if (justUp && open.length > 1) open.splice(open.indexOf('d'), 1);
  if (deeper && !fled && !justUp && open.includes('d')) return { cmd: 'go down', say: why(c, 'next.below.down')?.replace('{cmd}', 'go down') };
  if (!deeper && open.length > 1 && open.includes('d')) open.splice(open.indexOf('d'), 1);
  if (deeper && !fled) {
    // a trouble below: never back up and out, and head for stairs down already found on this level
    if (open.length > 1 && open.includes('u')) open.splice(open.indexOf('u'), 1);
    // (version 50, #299: below ground only; on the surface, a cave mouth just come up from sent the player to "the way
    // down you found" next door, which was this one: round 29 stepped south and north between them twelve times)
    const toStairs = c.version >= STAIRS_BELOW_V && z === 0 ? null : stairsWay(c);
    if (toStairs && open.includes(toStairs)) return { cmd: 'go ' + named[toStairs]!, keep: true, say: why(c, 'next.below.stairs')?.replace('{cmd}', 'go ' + named[toStairs]!) };
  }
  // in a town after dark with no light of your own: keep to the lamp-lit streets (where a light can be bought), not the dark beyond
  if (z === 0 && c.world.room(x, y, z).settlement && c.lightHere(true) === 'dark') {
    const inTown = open.filter((d) => { const t = ex[d]!.to!; return t[2] === 0 && !!c.world.room(t[0], t[1], 0).settlement; });
    if (inTown.length) open.splice(0, open.length, ...inTown);
  }
  // above ground, a climb (a tower, a rise) is for the view: not in the dark, and not twice
  if (z >= 0 && open.length > 1 && open.includes('u') && (c.lightHere() === 'dark' || c.player.seen[ex.u!.to!.join(',')])) open.splice(open.indexOf('u'), 1);
  const unseen = open.filter((d) => !c.player.seen[ex[d]!.to!.join(',')]);
  // below ground with nothing to go deeper for and nothing new here: back up the way out, not round the maze again
  if (z < 0 && !deeper && !unseen.length) {
    // version 47 (#218): ways not yet seen left out only for what lies in them say so, not "nothing new"
    const feared = c.version >= FEARED_V && raw.some((d) => !open.includes(d) && !c.player.seen[ex[d]!.to!.join(',')]);
    if (open.includes('u')) return { cmd: 'go up', say: why(c, feared ? 'next.below.feared' : 'next.below.up')?.replace('{cmd}', 'go up') };
    const out = stairsWay(c, 'u');
    if (out && open.includes(out)) return { cmd: 'go ' + named[out]!, say: why(c, feared ? 'next.below.feared' : 'next.below.out')?.replace('{cmd}', 'go ' + named[out]!) };
    // version 51 (#414): else the way up found by a search, when its first step is into a room with nothing to fear (round
    // 30 was told "toward the way up you found" in one room and strolled the other way in the next, three rooms round)
    if (c.version >= UP_SEARCH_V) {
      const up = upStep(c), d = up && Object.keys(named).find((k) => named[k] === up), to = d && ex[d]?.to;
      if (d && to && raw.includes(d) && !c.calendar.hazardAt(...to) && !unsafe(c, to as [number, number, number]) && !fledLately(c, to.join(','))) {
        // (a trap's sign on the way up is walked into on your guard, as the way past a warning is: warned, you most likely
        // see it in time)
        if (c.player.signs?.[to.join(',')]) { const ph = phrase(c, 'next.warned.go'); return { cmd: 'go ' + up, keep: true, say: ph ? fill(ph, { dir: up, cmd: 'go ' + up }) : undefined }; }
        return { cmd: 'go ' + up, keep: true, say: why(c, feared ? 'next.below.feared' : 'next.below.out')?.replace('{cmd}', 'go ' + up) };
      }
    }
  }
  // every way seen: the one stood in longest ago (or never lately), so a walk drifts on and works through a maze
  // rather than going back and forth
  const trail = c.player.trail ?? [];
  const last = (d: string) => trail.lastIndexOf(ex[d]!.to!.join(','));
  const oldest = Math.min(...open.map(last));
  let pool = unseen.length ? unseen : open.filter((d) => last(d) === oldest);
  // (round 34: a round just broken isn't walked again because a way into it was gone longest ago: a mine's two rooms were
  // stepped between sixty times, "gone round these rooms enough" in one and "the way you went longest ago" in the other)
  if (c.version >= CORNER_V && !unseen.length) {
    const back = trail[trail.length - 2];
    const off = open.filter((d) => !intoRound(c, 'go ' + named[d]!) && ex[d]!.to!.join(',') !== back);
    const boxed = pool.every((d) => intoRound(c, 'go ' + named[d]!) || ex[d]!.to!.join(',') === back);
    // (below ground the way up comes first, round or not: the round was broken toward it in the room before)
    const upD = boxed && z < 0 ? (() => { const u = upStep(c); return u ? Object.keys(named).find((k) => named[k] === u) : undefined; })() : undefined;
    if (upD && open.includes(upD)) pool = [upD];
    else if (off.length && boxed) pool = off.filter((d) => last(d) === Math.min(...off.map(last)));
    // with no other way, the room fled from is gone back into when what is there is one you would beat: fled from at a
    // tap, a clockwork hound held the only way out of two rooms of a mine
    else if (boxed && (c.player.fled || z < 0)) {
      const odds = (t: [number, number, number]) => { let w = 1; for (const h of riskHooks) { const r = h(c, t); if (r !== null && r < w) w = r; } return w; };
      // (below ground, every way on held by something that would likely win counts the same, fled from lately or not: the
      // way up first, else the one with the best odds)
      const held = raw.filter((d) => !open.includes(d) && !c.calendar.hazardAt(...ex[d]!.to!)).sort((a, b) => odds(ex[b]!.to! as [number, number, number]) - odds(ex[a]!.to! as [number, number, number]));
      const fd = (upD && held.includes(upD) ? upD : undefined) ?? raw.find((d) => ex[d]!.to!.join(',') === c.player.fled?.[0] && !c.calendar.hazardAt(...ex[d]!.to!)) ?? (z < 0 ? held[0] : undefined);
      const w = fd ? odds(ex[fd]!.to! as [number, number, number]) : 0;
      if (fd && w >= RISK) {
        const cmd2 = 'go ' + named[fd]!;
        return { cmd: cmd2, keep: true, to: named[fd], say: fill(phrase(c, 'next.face') ?? 'The only way on is back {dir}, past what you fled from, and you should win. You could try: {cmd}.', { dir: named[fd]!, cmd: cmd2 }) };
      }
      // (below ground, the way up held by something you fled from: walking the dead end to and fro clears nothing (a delve
      // went 480 turns between two rooms of an undercity). Mend first; then past it, the lesser danger, once waited a while)
      if (fd && z < 0) {
        const k0 = c.key(), cn = ((c.player as { cornered?: { at: string; n: number; t?: number; hp?: number; flat?: boolean } }).cornered ??= { at: k0, n: 0 });
        if (cn.at !== k0) { cn.at = k0; cn.n = 0; cn.hp = undefined; cn.flat = false; }
        const hp = c.player.body?.hp ?? 0;
        if (cn.t !== c.player.turn && ['wait', 'rest', 'sleep'].includes(lastVerb(c))) { cn.n++; cn.t = c.player.turn; cn.flat = cn.hp !== undefined && hp <= cn.hp; cn.hp = hp; }
        // (mended as far as rest here will mend: a wound holds health at two thirds until it is slept off or seen to)
        const mended = hp * 10 >= limits(c).hp * 9 || !!cn.flat;
        if (!mended || cn.n < CORNER_WAITS || (w < DEADLY && cn.n < CORNER_LONG)) return { cmd: 'rest', keep: true, say: fill(phrase(c, 'next.cornered.rest') ?? 'The way back up is held, and this end goes nowhere. You could try: {cmd}.', { cmd: 'rest' }) };
        const cmd2 = 'go ' + named[fd]!;
        return { cmd: cmd2, keep: true, to: named[fd], say: fill(phrase(c, 'next.cornered') ?? 'Waiting will not clear the way. The way {dir} is the lesser danger. You could try: {cmd}.', { dir: named[fd]!, cmd: cmd2 }) };
      }
    }
  }
  const roads = pool.filter((d) => { const t = ex[d]!.to!; return t[2] === 0 && !!c.world.places.roadAt(t[0], t[1]); });
  const from = roads.length ? roads : pool;
  const d = from[h32(c.player.id + ':' + c.player.turn) % from.length]!;
  const cmd = 'go ' + named[d]!;
  // version 44 (issue #84): a stroll over ways already walked says why this one: the road, or the way gone longest ago
  const ph = phrase(c, unseen.length ? 'next.unseen' : c.version < WHY_V ? 'next.try' : roads.length ? 'next.road' : 'next.longest');
  return { cmd, say: ph ? fill(ph, { dir: named[d]!, cmd }) : undefined };
}

/** The content round's first check (generator v51): the way to stairs keeps out of rooms left out as unsafe. */
export const HELD_WAY_V = 51;
/** The first step, over rooms already seen on this level, toward the nearest way down (or up) (version 33). */
function stairsWay(c: GameContext, v: 'u' | 'd' = 'd'): string | null {
  const [x0, y0, z] = c.pos(), start = x0 + ',' + y0;
  const first = new Map<string, string>([[start, '']]), queue: [number, number][] = [[x0, y0]];
  for (let i = 0; i < queue.length && i < 300; i++) {
    const [x, y] = queue[i]!, ex = c.world.exits(x, y, z);
    const k = x + ',' + y;
    if (k !== start && ex[v]?.to && !ex[v]!.blocked) return first.get(k)!;
    for (const d of ['n', 's', 'e', 'w']) {
      const t = ex[d]?.to;
      if (!t || ex[d]!.blocked || t[2] !== z || !c.player.seen[t.join(',')]) continue;
      if (k === start && shutHere(c, d)) continue;
      const tk = t[0] + ',' + t[1];
      if (first.has(tk)) continue;
      // (the content round's first check: never a way through a room you would be turned from. The way up from a sea cave
      // led through a room with something that would likely win; the room before it took another way, and press on went
      // between the two rooms that pointed to it for 410 turns)
      if (c.version >= HELD_WAY_V && (c.calendar.hazardAt(...t) || unsafe(c, t as [number, number, number]))) continue;
      first.set(tk, k === start ? d : first.get(k)!);
      queue.push([t[0], t[1]]);
    }
  }
  return null;
}

/** Below ground in the dark: the step back toward where you came in (version 33). */
/** The first step of the shortest way, below ground, to a room with a way up (a refused step here is left out). */
/** Round 33 (generator v51): the way up never starts with a step into a room you would surely lose in. */
export const UP_SAFE_V = 51;
export function upStep(c: GameContext): string | null {
  const named: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };
  const start = c.pos(), seen = new Set([start.join(',')]);
  let frontier: { at: [number, number, number]; first: string }[] = [{ at: start, first: '' }];
  for (let n = 0, lvl = 0; frontier.length && n < 2000; lvl++) {
    const next: typeof frontier = [];
    for (const f of frontier) {
      const ex = c.world.exits(...f.at), here = f.first === '';
      // (round 35: nor a step a few rooms on into one: a first step round it led back into the room it came from, and the
      // way out said south in one room and north in the next, four times over)
      const near = c.version >= CORNER_V && lvl > 0 && lvl <= UP_SAFE_DEPTH;
      for (const d of ['u', 'n', 's', 'e', 'w']) {
        const e = ex[d];
        if (!e?.to || e.blocked || (here && shutHere(c, d))) continue;
        // (round 33: never a first step into a room where something would surely kill you; two deaths in a 5,000-turn run
        // came of a round broken by "press on toward the way out" into a bear's and a bog lurker's room)
        if ((here || near) && c.version >= UP_SAFE_V && d !== 'u' && unsafe(c, e.to as [number, number, number], DEADLY)) continue;
        if (here && c.version >= UP_SAFE_V && d === 'u' && unsafe(c, e.to as [number, number, number], DEADLY)) continue;
        const first = here ? named[d]! : f.first;
        if (d === 'u') return first;
        const k = e.to.join(',');
        if (seen.has(k)) continue;
        seen.add(k); n++;
        next.push({ at: e.to as [number, number, number], first });
      }
    }
    frontier = next;
  }
  return null;
}

/** The way back up toward daylight from below ground: up if it is here, else (v36) the shortest way to a way up, else the room you came from. */
/** Toward a 10 over 5,000 turns: every way warned of, the room just fled is not the way taken carefully while another is. */
export const FLED_WAY_V = 51, FLED_WAY_TURNS = 200;
const fledLately = (c: GameContext, k: string) => c.version >= FLED_WAY_V && !!c.player.fled && c.player.fled[0] === k && c.player.turn - c.player.fled[1] < FLED_WAY_TURNS;
export function backWay(c: GameContext): Offer | null {
  const ex = c.world.exits(...c.pos());
  if (c.version >= PERIL_V && c.pos()[2] < 0) {
    // (round 12: the room you came from, step after step, walked a ring of a mine level for ever; search for the way up)
    const step = upStep(c);
    if (step) return { cmd: 'go ' + step, say: phrase(c, 'next.dark')?.replace('{cmd}', 'go ' + step) };
  }
  if (ex.u?.to && !ex.u.blocked && !shutHere(c, 'u')) return { cmd: 'go up', say: phrase(c, 'next.dark')?.replace('{cmd}', 'go up') };
  const prev = (c.player.path ?? [])[(c.player.path ?? []).length - 2];
  if (!prev) return null;
  const named: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };
  for (const d of Object.keys(named)) if (ex[d]?.to?.join(',') === prev && !ex[d]!.blocked && !shutHere(c, d)) return { cmd: 'go ' + named[d]!, say: phrase(c, 'next.dark')?.replace('{cmd}', 'go ' + named[d]!) };
  return null;
}
