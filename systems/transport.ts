/**
 * Transports (stage 5, version 5 games).
 *
 * A horse, a rowboat, a hoverbike or a shuttle is a thing with a movement
 * ability (land, water, air, space) and a fuel or stamina cost
 * (packs/transports), sold in towns whose genre suits it (paid to
 * sink:property). You ride one (it moves to 'riding:<player>' and goes where
 * you go) and dismount to leave it in a room.
 *
 * - Water carries you over deep water to the far shore; air and space carry
 *   you over water, rock faces and thorns too. A body with gills swims a
 *   single stretch of water without help.
 * - Land, air and space take you straight to a place you know (travel to):
 *   land within LAND_REACH regions, air AIR_REACH, space SPACE_REACH.
 * - Every move costs fuel; living mounts get their strength back by resting
 *   (a pure function of the time since they last worked), machines only from
 *   fuel you feed them. A rowboat is rowed with your own stamina; a sloop
 *   sails for nothing.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import { GAP, aimNow, lets, noteBeat, phaseOf, storyOf, storyOn } from '../engine/story.js';
/** Check 51f: no creature beside the way stops a trip in the dark. */
export const DARK_STOP_V = 51;
/** The storyteller: with no fight for this many turns, easy prey beside the way is worth a stop. */
export const FIGHT_GAP = 20;
import type { Entry } from '../engine/packs.js';
import type { Exit, Thing } from '../engine/world.js';
import type { Art4 } from '../engine/art/scene.js';
import type { Creature } from '../engine/creatures.js';
import type { KindDef } from '../engine/types.js';
import { BRIEF_TURNS, BRIEF_V, crossHooks, moveHooks, placeHooks, WALK_V, wayFor, walkHooks } from '../engine/game.js';
/** Version 51: places a walk can go to beyond its reach (`placeHooks`). */
export const PLACES_V = 51;
import { ensureLife, journalAdd, limits, protections } from '../engine/life.js';
import { selfTags } from '../engine/body.js';
import { localCurrency, money, pay, playerAccount, worth, worthIn } from '../engine/economy.js';
import { realMsFor, worldMinutes } from '../engine/clock.js';
import { cap, fill, list } from '../engine/text.js';
import { v5 } from '../engine/powerplay.js';
import { buyHooks } from './town.js';
import { FINE_V } from './society.js';
import { call, DIRE_V, FAIL_TURNS, failed, haltHooks, nextHooks, NEXT_V, TRAVEL_V, WHY_V } from '../engine/next.js';
import { BARRED_V, barredTest, GIVE_UP, ROUTE_V, routeStep } from '../engine/route.js';
import { ANCHOR_V, BUSY, farFromAnchor, needOf, swapFor } from './quests.js';

/** Version 36: a person a walk stopped for doesn't stop another for this many turns (a world day). */
export const PASS_V = 36, PASS_TURNS = 144;
import { odds, sizeUp } from './combat.js';
import { isWounded } from './survival.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

export interface TransportDef extends Entry { ability: ('land' | 'water' | 'air' | 'space')[]; feeds: string[]; max: number; cost: number; genres: string[]; price: number }
export interface Fuel { n: number; t: number }

/** Regions a transport reaches in one journey. Cells crossed over water or rock at most. A mount regains this share of its strength a world day. */
export const LAND_REACH = 3, AIR_REACH = 5, SPACE_REACH = 8, CROSS_MAX = 8, REST_PER_DAY = 0.5;
/** What one piece of food gives a mount; a piece of fuel fills a machine. */
export const FEED_GIVES = 12;

const defOf = (c: GameContext, kind: string) => c.registry.get<TransportDef>('transports', kind) ?? null;
const ridingKey = (c: GameContext) => 'riding:' + c.player.id;
/** What you ride, if anything. */
export function riding(c: GameContext): { o: Thing; T: TransportDef } | null {
  const id = c.player.riding;
  if (!id) return null;
  const o = c.thing(id);
  const T = o ? defOf(c, o.kind) : null;
  return o && T ? { o, T } : null;
}

/** Fuel or strength left. Living mounts rest back to full; machines keep what they had. */
export function fuelOf(c: GameContext, o: Thing, T: TransportDef, now = c.clock.now()): number {
  if (!T.max) return 0;
  const f = c.store.prop(o.id, 'fuel') as Fuel | undefined;
  if (!f) return T.max;
  if (!o.tags.includes('mount')) return f.n;
  const days = (now - f.t) / realMsFor(1440);
  return Math.min(T.max, Math.floor(f.n + days * T.max * REST_PER_DAY));
}

/** Spend fuel (or the rider's own strength, for a rowed boat). False when there isn't enough. */
function burn(c: GameContext, o: Thing, T: TransportDef, k: number): boolean {
  if (k <= 0) return true;
  if (!T.max) {
    if (!T.cost) return true;
    const b = ensureLife(c);
    if (b.stamina < k) return false;
    b.stamina -= k;
    return true;
  }
  const n = fuelOf(c, o, T);
  if (n < k) return false;
  c.record({ op: 'set', id: o.id, prop: 'fuel', value: { n: n - k, t: c.clock.now() } satisfies Fuel });
  return true;
}

/** #451 (version 51): out of fuel, "Type refuel" is said only when something carried would fill it (the tip is a tap,
 * refused six times in a run with no fuel carried); otherwise the line says what it runs on, any one of them. */
export const FUEL_TIP_V = 51;
const fuelWord = (t: string) => t === 'fuelled' ? 'a can of fuel' : t === 'charged' ? 'a power cell' : t;
const anyOf = (ws: string[]) => ws.length <= 1 ? (ws[0] ?? '') : ws.slice(0, -1).join(', ') + ' or ' + ws[ws.length - 1];
const fuelCarried = (c: GameContext, T: TransportDef) => c.inventory().filter((o) => T.feeds.some((t) => o.tags.includes(t)) && c.player.equipped?.wield !== o.id);
function outOf(o: Thing, c?: GameContext, T?: TransportDef): string {
  if (o.tags.includes('mount')) return 'The ' + o.name + ' is too tired to go on. Let it rest, or feed it.';
  if (!c || !T || c.version < FUEL_TIP_V) return 'The ' + o.name + ' is out of fuel. Type refuel with fuel in your pack.';
  return fuelCarried(c, T).length ? 'The ' + o.name + ' is out of fuel. Type refuel to fill it from your pack.'
    : 'The ' + o.name + ' is out of fuel, and you carry nothing it runs on (' + anyOf([...new Set(T.feeds.map(fuelWord))]) + ').';
}
/** Version 51 (bugs33, #2): a mount too tired to carry you is led on foot until it has rested to LEAD_UNTIL of its
 * strength. Led, it carries nothing and tires no more (a camel led on foot was spent again by every eight rooms, so it
 * never got past 1 of 60, and "too tired to carry you" was said 255 times); the leading is said once, and so is its end. */
export const LEAD_REST_V = 51, LEAD_UNTIL = 0.25;
type Leads = { leading?: string };
/** Whether the mount ridden is being led until it has rested (and the end of it, once rested). */
function leadingNow(c: GameContext, r: { o: Thing; T: TransportDef }, end = true): boolean {
  if (c.version < LEAD_REST_V || !r.o.tags.includes('mount') || !r.T.max) return false;
  const p = c.player as Leads;
  if (p.leading !== r.o.id) return false;
  // (rested: the leading ends where travel says so, never silently on a step)
  if (fuelOf(c, r.o, r.T) >= Math.max(r.T.cost, Math.ceil(r.T.max * LEAD_UNTIL))) { if (end) delete p.leading; return false; }
  return true;
}
/** Starts leading the mount on foot; true when this is the start (say so then, and only then). */
function startLeading(c: GameContext, r: { o: Thing }): boolean {
  if (c.version < LEAD_REST_V) return true;
  const p = c.player as Leads;
  if (p.leading === r.o.id) return false;
  p.leading = r.o.id;
  return true;
}
const pending = new WeakMap<GameContext, string>();
/**
 * Version 6: later systems that can keep a transport from going (a holed hull, broken sails) say why here,
 * or return null. Checked before a crossing and before travel.
 */
export const fitHooks: ((c: GameContext, o: Thing) => string | null)[] = [];
/** Out of fuel, with nothing carried to feed it (a machine; a mount rests back instead). */
const dry = (c: GameContext, o: Thing, T: TransportDef) => !!T.max && fuelOf(c, o, T) < T.cost && !c.inventory().some((x) => T.feeds.some((t) => x.tags.includes(t)));
/** Version 51 (#400, #401): a vehicle that can't go is never offered to ride; a place a way names in full is gone to on foot. */
export const DRY_V = 51, OWN_WAY_V = 51;
/** Version 51 (#407): a journey stops once, with a word, before a border whose guards would take something carried. */
export const CROSS_WALK_V = 51;
const plain = (t: string) => t.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9 -]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
const unfit = (c: GameContext, o: Thing) => { if (c.version < 6) return null; for (const h of fitHooks) { const w = h(c, o); if (w) return w; } return null; };

/** Open a blocked way (water, rock, thorns) for what you ride, or for gills. */
function crossing(c: GameContext, dir: string, e: Exit | undefined): Exit | null {
  if (!e?.blocked || e.blocked === 'The edge of the world') return null;
  const D = c.registry.get<{ id: string; dx: number; dy: number; dz?: number }>('directions', dir);
  const [x, y, z] = c.pos();
  if (!D || D.dz || z !== 0) return null;
  const water = e.blocked === 'Deep water';
  const r = riding(c);
  const can = (r && (r.T.ability.includes('air') || r.T.ability.includes('space') || (water && r.T.ability.includes('water'))));
  const gills = !r && water && selfTags(c.registry, c.player, c.player.turn).includes('gills');
  if (!can && !gills) return null;
  const why = r ? unfit(c, r.o) : null;
  if (why) return { blocked: e.blocked + ', and ' + why + ', which' };
  // the far side: the first room that exists in that direction
  for (let k = 1; k <= CROSS_MAX; k++) {
    const nx = x + D.dx * k, ny = y + D.dy * k;
    if (!c.world.room(nx, ny, 0).exists) continue;
    if (gills) {
      if (k > 2) return { blocked: 'Deep water too wide to swim' };
      pending.set(c, 'You dive in and swim, breathing the water, and climb out on the far side.');
      return { to: [nx, ny, 0] };
    }
    const cost = r!.T.cost * (k - 1);
    if (!burn(c, r!.o, r!.T, cost)) return { blocked: e.blocked + ', and ' + (r!.T.max ? outOf(r!.o, c, r!.T).toLowerCase().replace(/\.$/, ',') : 'you are too tired to row,') + ' which' };
    pending.set(c, water && !r!.T.ability.includes('air') ? 'You take the ' + r!.o.name + ' across the water to the far side.' : 'You rise over ' + (water ? 'the water' : 'the way') + ' on your ' + r!.o.name + ' and come down beyond it.');
    return { to: [nx, ny, 0] };
  }
  return null;
}

/** Riding over land costs what you ride a little; a boat dragged overland costs nothing. */
function after(c: GameContext): Line[] {
  const out: Line[] = [];
  const p = pending.get(c);
  if (p) { pending.delete(c); out.push({ t: 'text', s: p }); return out; }
  const r = riding(c);
  if (r && r.T.ability.includes('land') && r.T.max && c.pos()[2] === 0) {
    const p = c.player as { tired?: [string, number] }, t = c.player.turn ?? 0;
    // version 45 (#185): a mount too tired to go on is said once in a while, not on every step it is led on
    // version 49 (#305): a mount ridden a step at a time tires as a ride does, by every eight rooms, not by every room
    // (round 28's camel was spent six turns after it was bought, on a journey's steps)
    // (version 51, bugs33 #2: led on foot, the mount carries nothing and rests as you walk)
    if (leadingNow(c, r, false)) return out;
    const pace = c.version >= MOUNT_PACE_V && r.o.tags.includes('mount');
    const step = pace ? ((c.player.tally ??= {}).rideSteps = ((c.player.tally.rideSteps ?? 0) + 1) % 8) : 0;
    if (pace && step !== 0) return out;
    if (!burn(c, r.o, r.T, r.T.cost)) { if (c.version >= LEAD_REST_V && r.o.tags.includes('mount')) { if (startLeading(c, r)) out.push({ t: 'dim', s: fill(c.world.phrases('ride.lead')[0] ?? 'The {it} is too tired to carry you, so you lead it on foot.', { it: r.o.name }) }); return out; }
      if (c.version < BRIEF_V || !p.tired || p.tired[0] !== r.o.id || t - p.tired[1] >= BRIEF_TURNS) { out.push({ t: 'dim', s: outOf(r.o, c, r.T) }); p.tired = [r.o.id, t]; } }
  }
  return out;
}

function transportsHere(c: GameContext): Thing[] { return c.roomThings(c.key()).filter((o) => o.tags.includes('transport')); }

function ride(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('There is nothing here to ride.');
  if (c.player.riding) return say('You are already riding.');
  const here = transportsHere(c);
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const r = words.length ? c.resolve(words, here.map((o) => ({ o, where: 'room' as const }))) : here.length ? { list: [{ o: here[0]! }] } : { err: 'none' };
  if ('err' in r) {
    if (words.length && c.creatures.creaturesAt(...c.pos(), c.clock.now()).length) return say('It won\'t let you ride it. Buy a mount in a town, or tame a companion.');
    return say(here.length ? 'There is nothing like that here to ride.' : 'There is nothing here to ride. Towns sell mounts and vehicles that suit their world.');
  }
  const o = r.list[0]!.o;
  const own = c.store.prop(o.id, 'owner') as string | undefined;
  if (own && own !== c.player.id) return say('The ' + o.name + ' isn\'t yours.');
  if (!c.transfer(o.id, c.key(), ridingKey(c))) return say('It is gone.');
  c.player.riding = o.id;
  const T = defOf(c, o.kind)!;
  const what = T.ability.includes('space') ? 'Wherever you have been or been told of, it can take you: type travel to and the place.' : T.ability.includes('air') ? 'It flies over water and rock, and can take you to places you know: type travel to and the place.' : T.ability.includes('water') && !T.ability.includes('land') ? 'It takes you across deep water; on land you drag it along.' : 'It can take you to places you know nearby: type travel to and the place.';
  const on = (o.tags.includes('mount') ? 'You mount the ' : 'You climb aboard the ') + o.name + '. ';
  // version 48 (#169): "type travel to and the place" was read as a tap on bare `travel` (a step with no way: "Go which
  // way?"); the line now names a real place to go, the way the game is showing first, as its tap
  if (c.version >= RIDE_TAP_V) {
    const to = rideTo(c, T);
    const plain = what.replace(/: type travel to and the place\.$/, '.');
    if (!to) return say(on + plain);
    const cmd = 'travel to ' + to.toLowerCase(), ph = c.world.phrases('ride.where')[0] ?? 'It could take you to {place}: {cmd}.';
    return [{ t: 'text', s: on + plain }, { t: 'suggest', s: fill(ph, { place: to, cmd }), opts: [cmd] }];
  }
  return say(on + what);
}

/** Version 48 (#169): mounted, the line names a place to travel to (and taps it), never bare `travel`. */
export const RIDE_TAP_V = 48;
/** A place to name on mounting: where the game is showing the way, else the nearest place it can ride to. */
function rideTo(c: GameContext, T: TransportDef): string | undefined {
  if (T.ability.includes('water') && !T.ability.includes('land') && !T.ability.includes('air') && !T.ability.includes('space')) return undefined;
  const way = walkHooks.flatMap((h) => h(c)).find((w) => w.at !== c.key());
  const name = way?.name ?? destinations(c, T)[0]?.name;
  const p = name ? c.parser.parse('travel to ' + name.toLowerCase())[0] : undefined;
  return p && !('error' in p) && p.verb === 'travel' ? name : undefined;
}

function dismount(c: GameContext): Line[] {
  const r = riding(c);
  if (!r) return say('You aren\'t riding anything.');
  if (c.pos()[2] !== 0 && !r.o.tags.includes('mount') && !r.T.ability.includes('land')) return say('There is nowhere to leave it here.');
  c.transfer(r.o.id, ridingKey(c), c.key());
  delete c.player.riding;
  return say('You get off and leave the ' + r.o.name + ' here.');
}

function refuel(c: GameContext): Line[] {
  if (!v5(c)) return say('You have nothing to refuel.');
  const r = riding(c) ?? (() => { const o = transportsHere(c).find((t) => (c.store.prop(t.id, 'owner') as string | undefined) === c.player.id); const T = o ? defOf(c, o.kind) : null; return o && T ? { o, T } : null; })();
  if (!r) return say('You have nothing here to refuel.');
  if (!r.T.max) return say('The ' + r.o.name + (r.T.cost ? ' runs on your own arms.' : ' runs on the wind.'));
  const n = fuelOf(c, r.o, r.T);
  if (n >= r.T.max) return say('The ' + r.o.name + ' is full.');
  const food = fuelCarried(c, r.T);
  if (!food.length) return say('You have nothing the ' + r.o.name + ' can take. It needs ' + (c.version >= FUEL_TIP_V ? anyOf([...new Set(r.T.feeds.map(fuelWord))]) : list(r.T.feeds.map(fuelWord))) + '.');
  let m = n, used = 0;
  for (const o of food) {
    if (m >= r.T.max) break;
    c.transfer(o.id, c.invKey, r.o.tags.includes('mount') ? 'eaten' : 'used');
    m = Math.min(r.T.max, m + (r.o.tags.includes('mount') ? FEED_GIVES : r.T.max));
    used++;
  }
  c.record({ op: 'set', id: r.o.id, prop: 'fuel', value: { n: m, t: c.clock.now() } satisfies Fuel });
  return say(r.o.tags.includes('mount') ? 'The ' + r.o.name + ' eats ' + (used > 1 ? used + ' pieces' : 'it') + ' gladly.' : 'You fuel the ' + r.o.name + '. It is ' + (m >= r.T.max ? 'full.' : 'part full.'));
}

/** Places you could travel to: known or seen, within the reach of what you ride, nearest first. */
function destinations(c: GameContext, T: TransportDef) {
  const [x, y] = c.pos();
  const reach = T.ability.includes('space') ? SPACE_REACH : T.ability.includes('air') ? AIR_REACH : T.ability.includes('land') ? LAND_REACH : 0;
  if (!reach) return [];
  return c.world.places.near(x, y, reach).filter((e) => (e.type === 'settlement' || e.type === 'landmark') && e.d > 0 && (c.player.known?.[e.id] || c.player.seen[e.x + ',' + e.y + ',0']) && c.world.room(e.x, e.y, 0).exists);
}

/** Version 48 (#146): a vehicle that can't go is left where it stands, and travel goes on foot. */
export const LEAVE_V = 48;
/** Version 49 (#298): no way round a creature in the room a journey is going to or first step into it; no "long way"
 * for a walk that ended where it began. */
export const AROUND_V = 49;
/** Version 50 (#311): a journey to a sight stops short of it while its room hurts. */
export const HOT_END_V = 50;
/** Version 50: a journey doesn't stop for a find of a kind carried, a light with one carried, or a weapon no better. */
export const HAVE_V = 50;
/** Version 50: a long journey says in one line what it passed (towns gone through, sights by the way), at most LOG_MAX. */
export const LOG_V = 50, LOG_MAX = 3;
/** Version 50 (#344): a journey of this many rooms or more names the country it went through. */
export const ROAD_LOG_V = 50, ROAD_LOG_ROOMS = 20;
/** Version 50 (#351): riding a mount just bought is the turn's tap, a mount of yours here is offered before a long
 * journey on foot, and the first ride on it says what it saved. */
export const RIDE_NOW_V = 50, RIDE_FAR = 8;
/** Version 50 (#339): with a full hand, a journey doesn't stop for people in trouble. */
export const FULL_HAND_V = 50;
/** Version 50 (#338): a journey never steps straight back into the room it just left, and one that ends where it began
 * is set aside as failed, not told as a walk. */
export const BACKSTEP_V = 50;
/** Fun across 5,000 turns: a journey's first step isn't back into the room the turn before came from either. */
export const TURN_BACK_V = 51;
/** Version 50 (#347): a `travel to` whose place travel wouldn't find isn't offered. */
export const FOUND_V = 50;
/** Would what is ridden find this place among where it goes (as `travel to` does while riding)? Reads only. */
function rideFinds(c: GameContext, text: string): boolean {
  const r = riding(c);
  if (!r) return false;
  const words = text.toLowerCase().replace(/^to\s+/, '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  return !!words.length && destinations(c, r.T).some((k) => words.every((w) => k.words.includes(w) || k.name.toLowerCase().includes(w)));
}
/** Version 49 (#305): a mount tires by every eight rooms led or ridden a step at a time, as a ride does; too tired to
 * carry you, travel leads it on foot (it rests as time passes; feeding is never offered, since it eats your food). */
export const MOUNT_PACE_V = 49;
/** Version 48 (#255): a journey never stops to ask on ground that hurts. */
export const HAZARD_STOP_V = 48;
/** Version 47: riding, `travel to` a trouble, a quarry or a person (not a place you know) walks there as on foot. */
export const RIDE_WAY_V = 47;

function travel(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You go on foot.');
  const r = riding(c);
  if (!r && c.version >= WALK_V) return walk(c, i);
  // version 35: what can't carry you over land (a boat) is dragged along, so travel walks there instead of refusing
  if (r && c.version >= DRAG_V && !r.T.ability.some((a) => a !== 'water')) return walk(c, i);
  if (!r) return say('On foot, you go one way at a time. Ride something to travel far.');
  if (c.pos()[2] !== 0) return say('Not from under the ground.');
  const why = unfit(c, r.o);
  // version 48 (#146): a vehicle that can't go (broken, or out of fuel with none carried) is left where it stands, and the
  // journey goes on foot; round 18 refused travel 285 times beside a holed steam carriage
  const stuck = c.version >= LEAVE_V && !r.o.tags.includes('mount') && (why || dry(c, r.o, r.T));
  if (stuck) {
    c.transfer(r.o.id, ridingKey(c), c.key());
    delete c.player.riding;
    const said = fill(c.world.phrases('ride.leave')[0] ?? 'The {it} can go no further ({why}), so you leave it here and go on foot.', { it: r.o.name, why: why || (c.version >= FUEL_TIP_V ? 'out of fuel' : outOf(r.o).replace(/\.$/, '').toLowerCase()) });
    return [{ t: 'event', s: said }, ...walk(c, i)];
  }
  if (why) return say('You can\'t: ' + why + '.');
  // version 51 (bugs33 #2): led until it has rested: on foot, said once; rested, said once, and ridden again
  const wasLed = c.version >= LEAD_REST_V && (c.player as Leads).leading === r.o.id;
  if (leadingNow(c, r)) return walk(c, i);
  const rested: Line[] = wasLed ? [{ t: 'dim', s: fill(c.world.phrases('ride.rested')[0] ?? 'The {it} has rested and can carry you again.', { it: r.o.name }) }] : [];
  // version 49 (#305): a mount too tired to carry you is led on foot meanwhile (it rests as time passes), never a refusal
  if (c.version >= MOUNT_PACE_V && r.o.tags.includes('mount') && !!r.T.max && fuelOf(c, r.o, r.T) < r.T.cost) {
    if (!startLeading(c, r)) return walk(c, i);
    const said = fill(c.world.phrases('ride.lead')[0] ?? 'The {it} is too tired to carry you, so you lead it on foot.', { it: r.o.name });
    return [{ t: 'dim', s: said }, ...walk(c, i)];
  }
  // version 51 (#401): a place the walk's ways name in full ("my house", someone's home, a trouble) is gone to as on foot,
  // the mount along with you, before any place one of whose words it holds (round 30 rode for "my house" to three
  // abandoned cabins and never slept in the house)
  if (c.version >= OWN_WAY_V && r.T.ability.some((a) => a !== 'water')) {
    const said = plain(i.text.replace(/^\s*to\s+/i, ''));
    if (said && walkHooks.some((h) => h(c).some((w) => w.at !== c.key() && plain(w.name) === said))) return [...rested, ...walk(c, i)];
  }
  const words = i.text.toLowerCase().replace(/^to\s+/, '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const all = destinations(c, r.T);
  const ride0 = words.length ? all.find((k) => words.every((w) => k.words.includes(w) || k.name.toLowerCase().includes(w))) : undefined;
  // version 47 (round 26, #169): riding, a trouble, a quarry or someone you are going back to (the walk's ways, not a
  // place you know) is gone to as on foot, the mount along with you; after a mount was bought every such tap was refused
  if (!ride0 && c.version >= RIDE_WAY_V && words.length && r.T.ability.some((a) => a !== 'water')) return [...rested, ...walk(c, i)];
  if (!all.length) return say(r.T.ability.some((a) => a !== 'water') ? 'You know of nowhere near enough to travel to. Find places, or ask people about them.' : 'A boat only takes you across water.');
  const e = ride0;
  if (!e) return say('You could travel to ' + list(all.slice(0, 5).map((k) => k.name)) + '.');
  const cost = r.T.cost * Math.max(1, Math.ceil(e.d / 8));
  if (!burn(c, r.o, r.T, cost)) {
    // (second plan: a mount with too little left for the whole ride is led there on foot, as one too tired for a step is;
    // the refusal came 275 times in a 5,000-turn run, the camel tired and every travel turned down)
    if (c.version >= LEAD_REST_V && r.o.tags.includes('mount')) return startLeading(c, r) ? [{ t: 'dim', s: fill(c.world.phrases('ride.lead')[0] ?? 'The {it} is too tired to carry you, so you lead it on foot.', { it: r.o.name }) }, ...walk(c, i)] : walk(c, i);
    if (c.version >= LEAD_FAR_V && r.o.tags.includes('mount')) return [{ t: 'dim', s: fill(c.world.phrases('ride.lead')[0] ?? 'The {it} is too tired to carry you, so you lead it on foot.', { it: r.o.name }) }, ...walk(c, i)];
    return say(outOf(r.o, c, r.T));
  }
  c.player.pos = [e.x, e.y, 0];
  c.player.seen[c.key()] = 1;
  c.player.turn += Math.max(1, Math.ceil(e.d / 8));
  // version 50 (#351): the first ride on what you bought says what it saved
  const tally = (c.player.tally ??= {}), seenKey = 'saved:' + r.o.id;
  const saved = c.version >= RIDE_NOW_V && !tally[seenKey] && e.d >= 4 ? fill(c.world.phrases('ride.saved')[0] ?? 'On foot that would have been {n} rooms of walking.', { n: String(e.d), it: r.o.name }) : undefined;
  if (saved) tally[seenKey] = 1;
  const how = r.T.ability.includes('space') ? 'The ' + r.o.name + ' lifts, arcs over the world and sets you down at ' : r.T.ability.includes('air') ? 'You fly high over the land and come down at ' : 'You ride hard and come to ';
  return [...rested, { t: 'text', s: how + e.name + '.' }, ...(saved ? [{ t: 'dim', s: saved } as Line] : []), ...journalAdd(c, 'travel', 'Travelled to ' + e.name + ' by ' + r.o.name + '.'), ...c.describe(true)];
}

/** Version 28: how far a walk looks for places you know (cells), and the most steps one travel on foot takes. */
/** Version 29: a walk stops short of any creature ahead that would fight, not only a strong one, so the player chooses. */
export const WARY_WALK_V = 29;
export const WALK_REACH = 24, WALK_STEPS = 6;
/** Version 30: a walk goes past creatures that would be easy for you (it stops for a fair match or worse), keeps out of
 * hazards when there is another way, and when it can't move at all it offers the way to face what is ahead or go around it. */
export const CLEAR_WALK_V = 30;
/** Version 31: a walk goes on until it gets there or something stops it, and says what stopped it: the people of a
 * town you walk through, the weather and a passing ache don't. */
export const FAR_WALK_V = 31;
/** Version 35: travel on something that only crosses water walks you there, dragging it along. */
export const DRAG_V = 35;
/** Version 44: a boat dragged over land isn't said on every step. */
export const BOAT_V = 44;
/** Version 47 (#195): travel to a place named in full goes there before any place whose name only holds the words. */
export const WHOLE_PLACE_V = 47;
/** Version 47 (#220): travel is a journey. A walk keeps out of rooms where something that would fight waits when there is
 * a way round (and says what it skirted), goes on up to JOURNEY_STEPS steps, stops for a creature only when it is in the
 * way with no way round or is at you, and a walk stopped by one offers the choice of facing it or waiting. */
export const JOURNEY_V = 47, JOURNEY_STEPS = 72, PASSED = 30;
/** Version 51 (#394): a journey a few rooms short (END_NEAR) of its place, or on ground that hurts, goes on up to END_STEPS more,
 * and one told as a journey, or stopped by what was said on the way (a raid), says no bearings line besides. */
export const END_V = 51, END_NEAR = 3, END_STEPS = 8;
/** The last word of a place's name that isn't a way to go, for a short "travel around" tap (a way in it would make the
 * words a step that way). */
const endWord = (n: string) => n.toLowerCase().replace(/'/g, '').split(/[^a-z0-9-]+/).filter((w) => w && !['north', 'south', 'east', 'west', 'up', 'down', 'northeast', 'northwest', 'southeast', 'southwest', 'n', 's', 'e', 'w', 'u', 'd', 'the', 'of'].includes(w)).pop() ?? 'it';
/** Version 51 (#412): a place's whole name for a "travel ... around" tap, unless a word of it is a way to go. */
export const ROUND_NAME_V = 51;
const WAYS = new Set(['north', 'south', 'east', 'west', 'up', 'down', 'northeast', 'northwest', 'southeast', 'southwest', 'n', 's', 'e', 'w', 'u', 'd']);
export const roundName = (n: string) => { const ws = n.toLowerCase().split(/[^a-z0-9'-]+/).filter(Boolean); return ws.some((w) => WAYS.has(w)) ? endWord(n) : ws.join(' '); };
/** The journey under way (set out within JOURNEY_KEEP turns), if any. */
const journey0 = (c: GameContext) => { const j = c.player.journey; return c.version >= JOURNEY_V && j && c.player.turn - j.turn <= JOURNEY_KEEP && j.name ? j : undefined; };
export const JOURNEY_KEEP = 40;
/** Version 47 (#239): a find by the way worth stopping for: of use (light, cure, vessel) or worth something. */
function worthTaking(c: GameContext, o: Thing): boolean {
  if (o.tags.some((g) => ['light-source', 'torch', 'cure', 'medicine', 'vessel', 'key'].includes(g))) return true;
  return worth(c.registry, c.world.kindDef(o.kind), o.tags) >= FIND_WORTH;
}
export const FIND_WORTH = 5;
/** Version 49 (Joseph, "only real decisions"): a journey stops for a find only when it is something the player lacks
 * (a light, a cure while sick, something to carry water in, a key) or worth REAL_WORTH or more; never for a sight. */
export const REAL_V = 49, REAL_WORTH = 10;
function worthStop(c: GameContext, o: Thing): boolean {
  const inv = c.inventory(), has = (ts: string[]) => inv.some((x) => x.tags.some((t) => ts.includes(t)));
  if (o.tags.includes('key')) return true;
  if (o.tags.some((t) => t === 'light-source' || t === 'torch') && !has(['light-source', 'torch'])) return true;
  if (o.tags.some((t) => t === 'cure' || t === 'medicine') && !!c.player.sick && !has(['cure', 'medicine'])) return true;
  if (o.tags.includes('vessel') && !has(['vessel'])) return true;
  // (something written is picked up in passing and read, not a choice: round 28's walks stopped for every data chip)
  if (c.world.kindDef(o.kind).writing || o.tags.includes('readable')) return false;
  // version 50: nothing of a kind already carried, no light with one carried, and no weapon no better than the best
  // carried (round 29 stopped for six rusty crude blades with one in hand, and four lanterns after one was bought)
  if (c.version >= HAVE_V) {
    const melee = (x: Thing) => { const w = c.world.kindDef(x.kind).weapon; return w && !w.ranged ? w.damage : 0; };
    if (inv.some((x) => x.kind === o.kind)) return false;
    if (o.tags.some((t) => t === 'light-source' || t === 'torch') && has(['light-source', 'torch'])) return false;
    if (melee(o) && melee(o) <= Math.max(0, ...inv.map(melee))) return false;
  }
  return worth(c.registry, c.world.kindDef(o.kind), o.tags) >= REAL_WORTH;
}


/** Where `travel to <text>` would walk, and every place it could (reads only). */
function walkTarget(c: GameContext, text: string): { t?: { name: string; at: string }; all: { name: string; at: string }[]; around?: string } {
  const [x0, y0] = c.pos();
  const words = text.toLowerCase().replace(/^to\s+/, '').replace(/'/g, '').replace(/[^a-z0-9 -]/g, ' ').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  // version 47 (#239): "travel to X around the wolf" carries on round the creature the journey last stopped for (X is a
  // word of the journey's place; the words after "around" name the creature)
  const around = c.version >= JOURNEY_V && words.includes('around') && c.player.journey ? (words.splice(0), c.player.journey.avoid) : undefined;
  const places = c.world.places.near(x0, y0, 1).filter((e) => (e.type === 'settlement' || e.type === 'landmark') && e.d > 0 && e.d <= WALK_REACH && (c.player.known?.[e.id] || c.player.seen[e.x + ',' + e.y + ',0']) && c.world.room(e.x, e.y, 0).exists)
    .map((e) => ({ name: e.name, at: e.x + ',' + e.y + ',0' }));
  const ways = walkHooks.flatMap((h) => h(c)).filter((w) => w.at !== c.key());
  // version 51: and the towns of the home country, from anywhere in it (systems/circuit.ts)
  if (c.version >= PLACES_V) for (const p of placeHooks.flatMap((h) => h(c))) if (p.at !== c.key() && !places.some((e) => e.at === p.at)) places.push(p);
  const all = [...ways, ...places];
  const fits = (n: string) => { const ws = n.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9 -]/g, ' ').split(/\s+/).filter(Boolean); return words.every((w) => ws.includes(w) || ws.some((v) => v.startsWith(w) && w.length >= 3)) || ws.every((w) => words.includes(w)); };
  // version 47 (round 25, #195): a place named in full comes first ("home" is your own, never "Lelian's home")
  const whole = (n: string) => n.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9 -]/g, ' ').split(/\s+/).filter(Boolean).join(' ') === words.join(' ');
  // version 47: the place a journey set out for stays one to travel to while the trip goes on (a person the way was
  // shown to may drop out of the ways once you are near)
  const jn = journey0(c);
  if (jn && !all.some((e) => e.at === jn.to)) all.push({ name: jn.name!, at: jn.to });
  const t = around ? all.find((e) => e.at === c.player.journey!.to) : words.length ? (c.version >= WHOLE_PLACE_V ? all.find((e) => whole(e.name)) : undefined) ?? all.find((e) => fits(e.name)) : ways[0];
  return { t, all, around };
}

/** Version 28: on foot, travel to a place you know (or the one the game is showing you the way to) walks a few steps toward it,
 * and stops early when something is worth stopping for: a person, a creature, a town, something that happened on the way,
 * or the dark. Each step is an ordinary move (its hooks and dangers all apply); only the description is kept for the end. */
function walk(c: GameContext, i: Intent): Line[] {
  if (c.pos()[2] !== 0) return say('Not from under the ground. Go one way at a time here.');
  const [x0, y0] = c.pos();
  const { t, all, around } = walkTarget(c, i.text);
  if (!t) return say(all.length ? 'You could travel to ' + list([...new Set(all.slice(0, 5).map((e) => e.name))]) + '.' : 'On foot, you can travel only to places you know nearby. Find places, or ask people about them.');
  const [tx, ty] = t.at.split(',').map(Number) as [number, number];
  const been = new Set([c.key()]), went: string[] = [], happened: Line[] = [], trail: string[] = [c.key()], passedBy: string[] = [];
  let halted = false;
  const crossed: string[] = [];
  const darkAtStart = c.lightHere() === 'dark';
  let why = '';
  const far = c.version >= FAR_WALK_V;
  const told = (id: string, fill: Record<string, string> = {}) => { const o = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0]; return o ? Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), o) : ''; };
  const startTown = c.world.room(x0, y0, 0).settlement?.id;
  const passing = far ? ['front.in', 'front.out'].flatMap((id) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options ?? []) : [];
  const journey = c.version >= JOURNEY_V;
  // (version 51: a trip that already stopped once for something on its way keeps that, so going on goes the rest of the way)
  const was = c.player.journey, kept = c.version >= TRIP_V && was?.to === t.at && was.stopped === t.at && c.player.turn - was.turn <= JOURNEY_KEEP;
  if (journey) c.player.journey = { to: t.at, avoid: was?.to === t.at ? was.avoid : '', turn: c.player.turn, name: t.name, ...(kept ? { stopped: t.at, ...(was?.stops ? { stops: was.stops } : {}) } : {}) };
  // the tap that carries the journey on after a stop
  const onward = 'travel to ' + t.name.toLowerCase();
  // version 50 (#351): on foot beside a mount or land vehicle of your own that can go, before a long journey, riding it comes first
  if (journey && c.version >= RIDE_NOW_V && !c.player.riding && Math.max(Math.abs(tx - x0), Math.abs(ty - y0)) >= RIDE_FAR) {
    // (version 51, #400: never one that can't go, out of fuel with none carried: round 30 left a dry carriage, was offered
    // to ride it again, and left it again, fourteen times)
    const mine = transportsHere(c).find((o) => c.store.prop(o.id, 'owner') === c.player.id && !!defOf(c, o.kind)?.ability.includes('land') && !unfit(c, o) && !(c.version >= DRY_V && !o.tags.includes('mount') && dry(c, o, defOf(c, o.kind)!)));
    const ride = mine && 'ride ' + (defOf(c, mine.kind)?.id ?? mine.name);
    if (ride && !failed(c, ride)) return [{ t: 'suggest', s: fill(told('ride.here') || 'Your {it} is here, and it is a long way to {place}.', { it: mine.name, place: t.name }), opts: [ride, onward] }];
  }
  const stopAt = (k: string) => { const p = (c.player.passed ??= []); p.push(k); if (p.length > PASSED) p.shift(); };
  // version 51 (phase 3 of the tap curator): a trip stops at most once for something on its way; going on after the stop
  // goes the rest of the way (a creature in the way, or at you, still stops it: that is safety, not an encounter)
  const trip = journey && c.version >= TRIP_V;
  // (the core loop, item 4: between two towns of the home country a journey is one tap, with nothing to stop for but
  // safety; an expedition out past it may stop twice, for what is drawn from the country it crosses)
  const homeRoad = trip && c.version >= HOME_ROAD_V && homeRoadHooks.some((h) => h(c, x0, y0, tx, ty));
  const most = c.version >= HOME_ROAD_V ? Math.max(1, ...tripStopHooks.map((h) => h(c, t.at))) : 1;
  const stopped = trip && (homeRoad || c.player.journey?.stopped === t.at && (c.version < HOME_ROAD_V || (c.player.journey?.stops ?? 1) >= most));
  const d0 = Math.max(Math.abs(tx - x0), Math.abs(ty - y0));
  const markStop = () => { if (trip && c.player.journey) { c.player.journey.stopped = t.at; if (c.version >= HOME_ROAD_V) c.player.journey.stops = (c.player.journey.stops ?? 0) + 1; } if (trip) { const tl = (c.player.tally ??= {}); tl['trip-stop'] = (tl['trip-stop'] ?? 0) + 1; } };
  if (trip && !stopped && d0 >= TRIP_MIN) { const tl = (c.player.tally ??= {}); tl['trip'] = (tl['trip'] ?? 0) + 1; }
  // version 51 (#394): a journey that would run out of steps a few rooms short of its place, or on ground that hurts, goes
  // on (at most END_STEPS more): round 30 stopped "to get its bearings" close by the goal and in a killing wind
  const limit = journey ? JOURNEY_STEPS : far ? WALK_REACH : WALK_STEPS;
  // #455 (version 51): every creature this journey is going round, not just the last one stopped for
  const roundKeys = new Set(around ? [around, ...(c.version >= ROUND_ALL_V ? c.player.journey?.also ?? [] : [])] : []);
  const isRound = (r: [number, number, number]) => roundKeys.has(r.join(','));
  for (let n = 0; n < limit + (journey && c.version >= END_V ? END_STEPS : 0); n++) {
    const [x, y, z] = c.pos();
    if (x === tx && y === ty) break;
    if (n >= limit && !(Math.max(Math.abs(tx - x), Math.abs(ty - y)) <= END_NEAR || c.calendar.hazardAt(x, y, z))) break;
    const ex = c.world.exits(x, y, z);
    // the way around a coast or a thicket, never a step that only leads back (version 28)
    const hot = c.version >= CLEAR_WALK_V && !c.calendar.hazardAt(x, y, z) ? (to: [number, number, number]) => !!c.calendar.hazardAt(...to) : undefined;
    // version 44: the route kept to the place, followed step by step, rather than a new search at every step (a walk
    // that searched afresh circled twenty rooms back to the town it set out from: issue #63)
    // version 47: round rooms where something that would fight waits, when there is a way round
    // version 47 (#239): planned only on what the player could know (the ground and its hazards); round the one creature
    // the last stop was for when the player chose to go round it
    let dir = journey ? (around ? routeStep(c, tx, ty, isRound) : routeStep(c, tx, ty)) : c.version >= ROUTE_V ? routeStep(c, tx, ty) : (hot && wayFor(c.version, c.world, x, y, z, tx, ty, (_d, to) => been.has(to.join(',')), hot)) || wayFor(c.version, c.world, x, y, z, tx, ty, (_d, to) => been.has(to.join(',')));
    // version 50 (#311): a sight whose room hurts now (killing wind, bitter cold) is stopped short of, from safe ground,
    // and said so; not for a trouble's place or someone's home (round 28 walked eight journeys into such rooms)
    if (journey && dir && c.version >= HOT_END_V && ex[dir]?.to && ex[dir]!.to![0] === tx && ex[dir]!.to![1] === ty && !c.calendar.hazardAt(x, y, z)) {
      const n = ex[dir]!.to!, hz = c.calendar.hazardAt(n[0], n[1], n[2]), prot = protections(c);
      const aim = walkHooks.some((h) => h(c).some((w) => w.at === t.at));
      if (hz && !hz.protect.some((p) => prot.has(p)) && !aim) {
        const f = (c.player.failed ??= []);
        f.push([onward, c.player.turn], [onward, c.player.turn]);
        why = fill(told('walk.stop.hazard') || '{place} is just ahead, but the {hazard} there would hurt you, so you stop short of it.', { place: t.name, hazard: hz.word });
        break;
      }
    }
    // version 50 (#338): a journey never steps straight back into the room it just left; another way on is taken, and
    // with none it stops (round 29 walked west and east 72 times between a room and one beside a deadly one)
    // (fun across 5,000 turns: nor, on the first step of a way round a creature, into the room the last turn came from: two
    // journeys round two creatures in turn went back and forth between two rooms)
    const pt = c.player.trail ?? [], came = n === 0 && !!around && c.version >= TURN_BACK_V ? (pt[pt.length - 1] === c.key() ? pt[pt.length - 2] : pt[pt.length - 1]) : undefined;
    const back0 = trail.length >= 2 ? trail[trail.length - 2] : came;
    if (journey && dir && c.version >= BACKSTEP_V && back0 && ex[dir]?.to?.join(',') === back0) {
      const prev = back0;
      dir = routeStep(c, tx, ty, (r) => r.join(',') === prev || isRound(r));
      if (dir && ex[dir]?.to?.join(',') === prev) dir = undefined;
      if (!dir) { why = told('walk.stop.lost', { place: t.name }) || 'The way on isn\'t clear from here.'; break; }
    }
    if (!dir) { why = 'The way on isn\'t clear from here.'; break; }
    // a creature ahead that would fight and is more than a fair match: stop short, say so, and let the player choose
    let next = ex[dir]!.to!;
    let foe = c.creatures.creaturesAt(next[0], next[1], next[2], c.clock.now()).find((k) => worthStopping(c, k));
    // (#255: standing on ground that hurts, a journey doesn't stop to ask; it goes round what waits ahead when it can)
    if (foe && journey && c.version >= HAZARD_STOP_V && c.calendar.hazardAt(x, y, z)) {
      const key = next.join(','), round = routeStep(c, tx, ty, (r) => r.join(',') === key);
      const to = round && ex[round]?.to;
      if (to && !c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now()).some((k) => worthStopping(c, k))) { dir = round; next = to; foe = undefined; }
    }
    // #455 (version 51): already going round a creature, one more that the walk would stop for is gone round too when
    // there is a way round them all (a way round a wendigo stopped for a second, and offered only to turn back)
    if (foe && journey && around && c.version >= ROUND_ALL_V) {
      const key = next.join(','), keys = new Set([...roundKeys, key]);
      const round = routeStep(c, tx, ty, (r) => keys.has(r.join(',')));
      const to = round && ex[round]?.to;
      if (to && !keys.has(to.join(',')) && to.join(',') !== back0 && !c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now()).some((k) => worthStopping(c, k))) {
        roundKeys.add(key);
        if (c.player.journey) c.player.journey.also = [...(c.player.journey.also ?? []), key];
        dir = round; next = to; foe = undefined;
      }
    }
    if (foe) {
      const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'walk.ahead')?.options[0];
      const dname = c.registry.require<{ name: string } & Entry>('directions', dir).name;
      if (ph) { happened.push({ t: 'text', s: ph.replace('{it}', an(foe.def.word)).replace('{dir}', dname) }); const sz = sizeUp(c, foe); if (sz) happened.push({ t: 'text', s: sz }); }
      // (likely to win or worse, as the size-up says it: from 0.6 down, "would likely hurt you badly")
      const deadly = journey && (odds(c, foe) ?? 1) < 0.6;
      // version 47 (#239): a creature come into view ahead stops the journey with a choice: go round it (when there is a
      // way round, and first when it would likely win, the size-up saying so) or face it; going round carries on in one tap
      if (journey) {
        const key = next.join(','), name = dname;
        const also = c.version >= ROUND_ALL_V && around ? [...roundKeys] : [];
        c.player.journey = { to: t.at, avoid: key, turn: c.player.turn, name: t.name, ...(trip ? { stopped: t.at } : {}), ...(also.length ? { also } : {}), ...(c.player.journey?.stops ? { stops: c.player.journey.stops } : {}) };
        let round = routeStep(c, tx, ty, (r) => r.join(',') === key || also.includes(r.join(',')));
        // version 49 (#298): no way round a creature in the very room the journey is going to (its lair, the quarry), and
        // none whose first step is into its room; with no way round from something that would likely win, no tap into it
        const goal = next[0] === tx && next[1] === ty;
        if (c.version >= AROUND_V && round && (goal || ex[round]?.to?.join(',') === key)) round = undefined;
        // (version 49: already going round, a second way round isn't offered: the same tap would be taken off as just done,
        // leaving only the step into it)
        if (c.version >= REAL_V && around && deadly) round = undefined;
        // (version 51, #412: named by the place in full when no word of it is a way to go, never by a stray word of it
        // such as "trouble" or "home")
        const face = 'go ' + name, roundCmd = 'travel to ' + (c.version >= ROUND_NAME_V ? roundName(t.name) : endWord(t.name)) + ' around the ' + foe.def.word;
        const opts = round ? (deadly ? [roundCmd, face] : [face, roundCmd]) : c.version >= AROUND_V && deadly && !goal ? [] : [face];
        // version 49: with no way round something that would likely win, the choice is to turn back the way you came
        const BACK: Record<string, string> = { north: 'south', south: 'north', east: 'west', west: 'east', up: 'down', down: 'up' };
        // (even where it is the journey's goal, such as a trouble at its lair: the fight is offered there only when it isn't likely lost)
        if (c.version >= REAL_V && deadly && !round && went.length) opts.length = 0;
        const back = c.version >= REAL_V && !opts.length && went.length ? BACK[went[went.length - 1]!] : undefined;
        // (and the journey there is set aside for now, so the next tap doesn't walk straight back to it)
        if (back) { const f = (c.player.failed ??= []); for (const cmd of [onward, 'travel to ' + t.name.toLowerCase()]) f.push([cmd, c.player.turn], [cmd, c.player.turn]); }
        // (version 50: and the step into it is set aside too, so no other way-shower taps it; round 29's escort way did)
        if (c.version >= BACKSTEP_V && deadly && !round) { const f = (c.player.failed ??= []); f.push([face, c.player.turn], [face, c.player.turn]); }
        if (back) happened.push({ t: 'suggest', s: fill(told('walk.back') || 'You could turn back {dir} and leave it be.', { dir: back }), opts: ['go ' + back] });
        if (opts.length) happened.push({ t: 'suggest', s: fill(told(round ? (deadly ? 'walk.choice.round' : 'walk.choice.both') : 'walk.choice') || 'You could go {dir} to face it.', { dir: name }), opts });
        if (went.length) break;
        return happened;
      }
      if (!went.length) {
        // version 30: nothing moved, so say what can be done: step up to it, or a way round it
        if (c.version >= CLEAR_WALK_V) {
          const around = wayFor(c.version, c.world, x, y, z, tx, ty, (d, to) => d === dir || been.has(to.join(',')));
          const name = (d: string) => c.registry.require<{ name: string } & Entry>('directions', d).name;
          // version 34: when it is more than an even fight, the way around comes first
          // version 38: unless it is plainly a fight you'd win (round 14 walked into the same boar again and again)
          if (c.version >= TRAVEL_V && around && (odds(c, foe) ?? 1) < (c.version >= DIRE_V ? 0.6 : 0.45)) {
            happened.push({ t: 'suggest', s: 'You could go ' + name(around) + ' to go around it, or ' + name(dir) + ' to face it.', opts: c.version >= WHY_V ? ['go ' + name(around), 'go ' + name(dir)] : ['go ' + around, 'go ' + dir] });
            return happened;
          }
          // (version 44: the ways named in full on the taps, as in the words)
          const full = (d: string) => (c.version >= WHY_V ? name(d) : d);
          const opts = ['go ' + full(dir), ...(around ? ['go ' + full(around)] : [])];
          happened.push({ t: 'suggest', s: 'You could go ' + name(dir) + ' to face it' + (around ? ', or ' + name(around) + ' to go around it.' : '.'), opts });
        }
        return happened;
      }
      break;
    }
    // version 51 (#407): a word before a border whose guards would take something carried, once a realm a day; going on
    // after it crosses
    if (journey && c.version >= CROSS_WALK_V) {
      const w = crossHooks.map((h) => h(c, next)).find(Boolean), p = c.player as { borderSaid?: string };
      if (w && p.borderSaid !== w.key) { p.borderSaid = w.key; why = w.say; break; }
    }
    const before = c.key(), wasNew = !c.player.seen[next.join(',')];
    const res = c.move(dir, true);
    // version 42: a death on the way ends the walk where it is: what happened, and where you wake, and nothing more
    if (c.diedNow()) return [{ t: 'dim', s: (c.world.phrases('walk.fell')[0] ?? 'You set off for {place}.').replace('{place}', t.name) } as Line, ...happened, ...res];
    if (c.key() === before) { happened.push(...res); break; }
    been.add(c.key());
    trail.push(c.key());
    went.push(c.registry.require<{ name: string } & Entry>('directions', dir).name);
    const extra = res.slice(1);
    // leaving an old fight behind is said, but it doesn't stop the walk
    const leave = (c.registry.get<{ id: string; options: string[] }>('phrases', 'fight.leave')?.options ?? []).map((o) => new RegExp('^' + o.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{it}', '.+') + '$'));
    // version 31: the weather changing and a passing ache are told, and the walk goes on
    // version 49 (#257): walking in or out from under a weather front is told, not a stop (round 28 stopped for it and said
    // "You stop to get your bearings")
    const fronts = c.version >= REAL_V ? ['front.in', 'front.out'].flatMap((id) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options ?? []) : [];
    const halts = extra.filter((l) => !('s' in l && (leave.some((r) => r.test(String(l.s))) || fronts.includes(String(l.s)))) && !(far && (l.t === 'dim' || passing.includes(String(l.s)))));
    happened.push(...extra);
    if (halts.length) { halted = true; break; }
    const [nx, ny, nz] = c.pos(), rm = c.world.room(nx, ny, nz);
    // version 50: what a journey passes (the towns it goes through, the sights by the way) is told in one line at its end
    if (journey && c.version >= LOG_V && !(nx === tx && ny === ty)) {
      const name = rm.settlement && rm.settlement.id !== startTown && rm.settlement.name !== t.name ? 'the streets of ' + rm.settlement.name : !rm.settlement && rm.site ? an(rm.site.name) : undefined;
      if (name && !passedBy.includes(name)) passedBy.push(name);
      // (version 50, #344: and the country it crosses)
      if (c.version >= ROAD_LOG_V) { const RN = c.world.regionOf(nx, ny).name; if (!crossed.includes(RN)) crossed.push(RN); }
    }
    // version 47: a creature in the room stops a journey only when it is at you
    const who = c.actorHere(), beast = c.creatures.creaturesAt(nx, ny, nz, c.clock.now()).find((k) => c.version < CLEAR_WALK_V || worthStopping(c, k) && (!journey || c.store.prop(k.id, 'angry') === c.player.id));
    // version 47: a journey goes on through the towns on its way
    const intoTown = !journey && rm.settlement && !c.world.room(x, y, z).settlement && !(far && rm.settlement.name === t.name), darkNow = !darkAtStart && c.lightHere() === 'dark';
    // version 31: the people of the town you set out from, or walk through, don't stop you; someone met in the wild does
    let person = who && (!far || !rm.settlement || rm.settlement.id !== startTown && !c.world.room(x, y, z).settlement);
    // version 47: on a journey, only someone with a need of their own is worth stopping for
    // (and not in the streets of the place you are going to, nearly there)
    if (person && journey && (!needOf(c, who!) || rm.settlement?.name === t.name)) person = false;
    // version 50: kept near home (a married lineage player), not for someone whose job lies far from it
    if (person && journey && c.version >= ANCHOR_V) { const n = needOf(c, who!); if (n && farFromAnchor(c, n)) person = false; }
    // version 50 (#339): with a full hand (BUSY jobs open), a journey passes people in trouble: stopping only led a player
    // who taps to give up a job for the stranger's (round 29: 46 jobs given up across six runs); it stops only when theirs
    // could be taken instead of one held, and the choice is then to keep on or to swap
    if (person && journey && c.version >= FULL_HAND_V && (c.player.quests ?? []).filter((q) => q.state === 'open').length >= BUSY && !swapFor(c, who!)) person = false;
    // version 36: someone a walk already stopped for lately doesn't stop the next one (a walk that met the same pedlar
    // every time it set out went back and forth past them all morning)
    if (person && c.version >= PASS_V) {
      const sf = c.player.stoppedFor;
      if (sf && sf[0] === who!.id && c.player.turn - sf[1] < PASS_TURNS) person = false;
      else if (far && !(nx === tx && ny === ty)) c.player.stoppedFor = [who!.id, c.player.turn];
    }
    // version 47 (#239): what the generators put on the way is a stop with a choice: someone with a need, a find worth
    // taking, a sight not seen before; each once (`passed`), never at the end of the journey
    // (#255: never in a hazard, where waiting to choose hurts: round 27 stopped for a thistle in wild magic)
    if (journey && !(nx === tx && ny === ty) && !beast && !darkNow && !(c.version >= HAZARD_STOP_V && c.calendar.hazardAt(...c.pos())) && !(c.player.passed ?? []).includes(c.key())) {
      const key = c.key(), first = (n: string) => n.split(/[ ,]/)[0]!.toLowerCase();
      if (person && !stopped) { stopAt(key); markStop(); happened.push({ t: 'suggest', s: fill(told('walk.meet') || '{who} is here, and could use a hand.', { who: who!.name }), opts: ['talk to ' + first(who!.name), onward] }); break; }
      // version 49 (Joseph: "only real decisions"): a find stops the journey only when taking it is a choice worth a
      // stop (something you lack, or worth a good deal), and a new sight no longer does
      const find = c.lightHere() !== 'dark' ? c.roomThings(key).find((o) => o.portable && (c.version >= REAL_V ? worthStop(c, o) : worthTaking(c, o))) : undefined;
      if (find && !stopped) { stopAt(key); markStop(); happened.push({ t: 'suggest', s: fill(told('walk.find') || 'You spot {it} by the way.', { it: an(find.name) }), opts: ['take ' + call(c, find), onward] }); break; }
      const sight = rm.site && !rm.settlement && wasNew && c.version < REAL_V ? rm.site : undefined;
      if (sight) { stopAt(key); happened.push({ t: 'suggest', s: fill(told('walk.sight') || 'You come upon {it}.', { it: an(sight.name) }), opts: [onward, 'search'] }); break; }
      // version 51: one encounter drawn from the route, a while into the trip and a while short of its end: a creature
      // beside the way to hunt or leave be, or a traveller on the road with a problem of their own (systems/scenes.ts)
      if (trip && !stopped && went.length >= TRIP_AT && Math.max(Math.abs(tx - nx), Math.abs(ty - ny)) >= 3 && !rm.settlement) {
        const e = encounter(c, onward, t.name, tx, ty);
        if (e.length) { stopAt(key); markStop(); happened.push(...e); break; }
      }
    }
    if (person && journey) person = false;
    if (person || beast || intoTown || darkNow) {
      if (far && !(nx === tx && ny === ty)) why = beast ? told('walk.stop.beast', { it: an(beast.def.word) }) : intoTown ? told('walk.stop.town', { town: rm.settlement!.name }) : darkNow ? told('walk.stop.dark') : told('walk.stop.person', { who: who!.name });
      // (round 34: stopped by the dark on the way out of a town, the town is noted, so no other journey out of it is offered
      // into the same night: a run went out and back seven times between a lit town and the dark)
      if (darkNow && startTown && c.version >= DARK_OUT_V) (c.player as { darkOut?: { town: string; turn: number } }).darkOut = { town: startTown, turn: c.player.turn };
      break;
    }
  }
  if (!went.length) return happened.length ? happened : say(why || 'You are already there.');
  const there = c.pos()[0] === tx && c.pos()[1] === ty;
  // runs of one way read as a count: "west three times and north twice"
  const runs: string[] = [], times = ['', '', ' twice', ' three times', ' four times', ' five times', ' six times'];
  for (let i = 0; i < went.length;) { let j = i; while (j < went.length && went[j] === went[i]) j++; runs.push(went[i]! + (times[j - i] ?? ' ' + (j - i) + ' times')); i = j; }
  const path = runs.length > 1 ? runs.slice(0, -1).join(', ') + ' and ' + runs[runs.length - 1] : runs[0]!;
  // version 47: a long walk is told as a journey, not as a list of steps
  const moved = !(c.pos()[0] === x0 && c.pos()[1] === y0);
  // (version 50: a journey that came back to where it set out is set aside for now and said plainly, not as a walk)
  if (journey && !moved && c.version >= BACKSTEP_V) {
    const f = (c.player.failed ??= []);
    for (const cmd of [onward, 'travel to ' + t.name.toLowerCase()]) f.push([cmd, c.player.turn], [cmd, c.player.turn]);
    // (version 51, #412: a stop that says why on its own, a creature ahead, is not also told as no way on: "You can't
    // find a way on to Nininia from here" and then "You stop: a wild boar is just ahead")
    const kept = happened.filter((l) => l.t !== 'dim');
    if (c.version >= STOP_SAID_V && kept.some((l) => l.t === 'suggest' && l.opts?.length)) return kept;
    return [{ t: 'text', s: why || told('walk.stop.lost', { place: t.name }) || 'The way on isn\'t clear from here.' }, ...kept];
  }
  const head = homeRoad && there && went.length > 2 ? fill(told('walk.home.' + partOfDay(c)) || 'You spend the day on the road to {place}.', { place: String(('arrive' in t && t.arrive) || t.name) })
    : journey && went.length > 6 && (c.version < AROUND_V || moved)
    ? fill(told(there ? 'walk.journey.there' : 'walk.journey') || 'You walk a long way toward {place}.', { place: String(('arrive' in t && t.arrive) || t.name), n: String(went.length) })
    : 'You walk ' + path + (there ? ' and come to ' + (('arrive' in t && t.arrive) || t.name) + '.' : ', on your way to ' + t.name + '.');
  // version 31: a walk cut short says why
  // (version 49: not when a stop's choice already says why; round 27
  // said "You stop to get your bearings" 225 times)
  // (version 51, #394: nor when the journey's own line already says the rest of the way is ahead)
  if (far && !there && !why && !(c.version >= REAL_V && happened.some((l) => l.t === 'suggest')) && !(c.version >= END_V && ((journey && went.length > 6) || halted))) why = told('walk.stop.far');
  // version 44: travels to one place that get it no nearer, three times running, are given up for now, and said so once
  // (round 17 tapped one travel 202 times for "a short walk": issue #63)
  if (c.version >= ROUTE_V && !there) {
    const d = Math.abs(tx - c.pos()[0]) + Math.abs(ty - c.pos()[1]), g = c.player.goes;
    c.player.goes = g && g[0] === t.at ? (d < g[1] ? [t.at, d, 0] : [t.at, g[1], g[2] + 1]) : [t.at, d, 0];
    if (c.player.goes[2] >= GIVE_UP) why = told('walk.stop.lost', { place: t.name });
  } else if (c.version >= ROUTE_V) delete c.player.goes;
  // version 51: a journey that keeps ending at the same place (three arrivals within ARRIVE_SPAN turns) is set aside for
  // a while: round 31's checks went back to one door twenty times with nothing to do there
  if (trip && there) {
    const a = ((c.player as { arrivals?: [string, number][] }).arrivals ??= []), now = c.player.turn;
    // (set aside for ARRIVE_REST turns only: entries are dated so that they fall out of the failed window then)
    if (a.filter(([k, n]) => k === t.at && now - n <= ARRIVE_SPAN).length >= 2) { const f = (c.player.failed ??= []), at = now - (FAIL_TURNS - ARRIVE_REST); f.push([onward, at], [onward, at]); }
    a.push([t.at, now]); if (a.length > 12) a.shift();
  }
  const desc = c.describe(false);
  // version 47 (#239): a stop with a choice is the turn's one choice: the place's own lines don't offer another way to walk
  if (journey && happened.some((l) => l.t === 'suggest' && l.opts?.length)) for (const l of desc) {
    if (!l.opts?.length) continue;
    const keep = l.opts.filter((o) => !/^(?:go|travel to) /.test(o));
    if (keep.length) l.opts = keep; else { delete l.opts; if (l.t === 'suggest') l.t = 'dim'; }
  }
  // (version 50: one line on what was passed, for a journey long enough to be told as one)
  let log = journey && c.version >= LOG_V && went.length > 6 && passedBy.length ? fill(told('walk.passed') || 'On the way you pass {what}.', { what: list(passedBy.slice(0, LOG_MAX)) }) : '';
  // version 50 (#344): a long journey names the country it went through, besides where it set out and where it ends
  if (journey && c.version >= ROAD_LOG_V && went.length >= ROAD_LOG_ROOMS) {
    const ends = new Set([c.world.regionOf(x0, y0).name, c.world.regionOf(...(c.pos().slice(0, 2) as [number, number])).name]);
    const lands = crossed.filter((n) => !ends.has(n)).slice(0, 2);
    if (lands.length) log = passedBy.length ? fill(told('walk.through.passed') || 'On the way through {lands} you pass {what}.', { lands: list(lands), what: list(passedBy.slice(0, LOG_MAX)) }) : fill(told('walk.through') || 'Your way goes through {lands}.', { lands: list(lands) });
  }
  // (#455, version 51: the line that closes the walk comes before the choice it leaves, not after it)
  const close: Line[] = why && !there ? [{ t: 'dim', s: why }] : [];
  const choice = c.version >= ROUND_ALL_V ? happened.findIndex((l) => l.t === 'suggest') : -1;
  const told2 = choice >= 0 ? [...happened.slice(0, choice), ...close, ...happened.slice(choice)] : [...happened, ...close];
  return [{ t: 'dim', s: head }, ...(log ? [{ t: 'dim', s: log } as Line] : []), ...told2, ...desc];
}

/** The core loop, item 4 (expeditions, not trips): a journey between two places a hook calls the home country's goes in one
 * tap, told as the part of the day spent on the road, stopping only for safety; a journey a hook gives more stops to (an
 * expedition) may stop that many times for what it meets. Hooks must only read, and are pushed by systems loaded later
 * (transport.ts never imports the circuit: it would change the order every hook runs in). */
export const HOME_ROAD_V = 51;
export const homeRoadHooks: ((c: GameContext, x0: number, y0: number, tx: number, ty: number) => boolean)[] = [];
export const tripStopHooks: ((c: GameContext, at: string) => number)[] = [];
function partOfDay(c: GameContext): string {
  const h = Math.floor(worldMinutes(c.clock.now()) / 60) % 24, ph = c.phase();
  return ph === 'night' ? 'night' : ph === 'dusk' ? 'evening' : h < 12 ? 'morning' : 'afternoon';
}
/** Version 51 (phase 3 of the tap curator): a trip of TRIP_MIN rooms or more stops at most once for an encounter drawn
 * from what lies on its way, once TRIP_AT rooms are behind it; a journey that keeps ending at the same place, three times
 * within ARRIVE_SPAN turns, is set aside for a while. */
/** Fun across 5,000 turns, change 1: a stop for easy prey on a trip at most once in BEAST_GAP turns, unless worth it. */
export const BEAST_GAP_V = 51, BEAST_GAP = 120;
/** Toward a 10, second plan, item 3: easy prey worth a stop only to the hungry or foodless, and otherwise once in BEAST_GAP_51. */
export const PREY_V = 51, BEAST_GAP_51 = 300;
/** Round 34 (generator v51), danger with teeth: a sure kill (odds SURE_W or more) beside the way stops a trip only for the
 * bounty's quarry, or for food needed and then once in BEAST_GAP_51 turns; a fight worth having (FAIR_W to SURE_W) stops
 * it once in FAIR_GAP turns, the hunt offered first while you are fit for it (most of your health, no open wound). */
export const SURE_STOP_V = 51, SURE_W = 0.9, FAIR_W = 0.55, FAIR_GAP = 60;
const fitFor = (c: GameContext): boolean => {
  const b = c.player.body;
  return !!b && b.hp * 5 >= limits(c).hp * 4 && !isWounded(c);
};
/** Second plan: a mount without enough for a whole ride is led on foot, never a refusal. */
export const LEAD_FAR_V = 51;
export const HUNT_TAP_V = 51, TRIP_V = 51, TRIP_MIN = 6, TRIP_AT = 3, ARRIVE_SPAN = 60, ARRIVE_REST = 30;
const STEP_NAMES: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
/** Content round, step 1: after a beast stopped a trip, a traveller is looked for first at the next stop. */
export const TAKE_TURNS_V = 51;
/** An encounter here, on a trip (reads the world; the traveller's problem is a scene: systems/scenes.ts). */
function encounter(c: GameContext, onward: string, place: string, tx: number, ty: number): Line[] {
  const [x, y, z] = c.pos(), now = c.clock.now();
  const ex = c.world.exits(x, y, z);
  const told = (id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
  // a creature that would fight, in a room beside the way and not the way on: hunt it, or leave it be
  // (check 51f: never in the dark with no light of your own, where it couldn't be seen)
  // (content round, step 1: after a beast, the road's next stop is a traveller when one comes, so the two take turns)
  const last = (c.player as { lastStop?: string }).lastStop;
  if (c.version >= TAKE_TURNS_V && last === 'beast' && !(storyOn(c) && !lets(c, 'choice', 'traveller'))) {
    const met = encounterHooks.meet?.(c, onward, place) ?? [];
    if (met.length) { (c.player as { lastStop?: string }).lastStop = 'traveller'; if (storyOn(c)) noteBeat(c, 'traveller', 'choice'); return met; }
  }
  for (const d of c.version >= DARK_STOP_V && c.lightHere() === 'dark' ? [] : ['n', 's', 'e', 'w']) {
    const to = ex[d]?.to;
    if (!to || ex[d]!.blocked || c.calendar.hazardAt(to[0], to[1], to[2])) continue;
    if (Math.max(Math.abs(tx - to[0]), Math.abs(ty - to[1])) < Math.max(Math.abs(tx - x), Math.abs(ty - y))) continue;
    const k = c.creatures.creaturesAt(to[0], to[1], to[2], now).find((k) => ['predator', 'territorial'].includes(k.def.behaviour) && !c.store.prop(k.id, 'dead'));
    if (!k || encounterHooks.met?.(c, k.id)) continue;
    const w = odds(c, k) ?? 1, dir = STEP_NAMES[d]!;
    // (the storyteller, Part 3: easy prey stops a trip only when the kill is worth something, food when hungry or a
    // bounty's quarry; a trip stop comes when the storyteller lets trouble build)
    // (for wealth, a sure kill whose yield sells serves the aim)
    const earns = storyOn(c) && w >= 0.7 && aimNow(c) === 'wealth' && !!k.def.yields?.length;
    if (storyOn(c) && (w >= 0.7 && !earns && !worthHunting(c, k) || !(lets(c, 'build', 'beast', earns) || w >= 0.7 && fightDue(c)))) continue;
    // (fun across 5,000 turns: easy prey stops a trip once in BEAST_GAP turns, unless it is worth the stop; between, the
    // road brings someone else, a traveller)
    const pl = c.player as { beastAt?: number };
    const since = (c.player.turn ?? 0) - (pl.beastAt ?? -1e9);
    // (round 34, danger with teeth: a sure kill stops a trip only for the bounty's quarry, or for food someone needs and
    // then once in BEAST_GAP_51 turns; the gap or the need alone was a boar hunt every 50 turns)
    const quarry = (c.player as { hunt?: { word: string } }).hunt?.word === k.def.word;
    if (c.version >= SURE_STOP_V && !storyOn(c) && w >= SURE_W && !quarry && !(preyWorth(c, k) && since >= BEAST_GAP_51)) continue;
    if (c.version >= BEAST_GAP_V && !storyOn(c) && w >= 0.7 && since < (c.version >= PREY_V ? BEAST_GAP_51 : BEAST_GAP) && !preyWorth(c, k)) continue;
    // (round 34: a fight worth having, about even or better and not sure, comes once in FAIR_GAP turns)
    const worth = c.version >= SURE_STOP_V && !storyOn(c) && w >= FAIR_W && w < SURE_W;
    if (worth && since < FAIR_GAP && !quarry) continue;
    if (c.version >= BEAST_GAP_V) pl.beastAt = c.player.turn ?? 0;
    if (c.version >= TAKE_TURNS_V) (c.player as { lastStop?: string }).lastStop = 'beast';
    if (storyOn(c)) noteBeat(c, 'beast', w >= 0.7 && !lets(c, 'build', 'beast') ? 'choice' : 'build');
    const lines: Line[] = [{ t: 'text', s: told('trip.beast', { it: cap(an(k.def.word)), dir }) }];
    const sz = sizeUp(c, k); if (sz) lines.push({ t: 'text', s: sz });
    // (from phase 3 the hunt is a choice too: the step and the first blow in one tap)
    const hunt = c.version >= HUNT_TAP_V ? 'choose hunt' : 'go ' + dir, leave = 'choose leave';
    encounterHooks.beside?.(c, onward, k.def.word, k.id, d);
    lines.push(w < 0.3 ? { t: 'suggest', s: told('trip.beast.leave', { place, it: k.def.word }), opts: [leave] }
      : { t: 'suggest', s: told('trip.beast.choice', { place, dir, it: k.def.word }), opts: w >= 0.7 || worth && fitFor(c) ? [hunt, leave] : [leave, hunt] });
    return lines;
  }
  if (storyOn(c) && !lets(c, 'choice', 'traveller')) return [];
  const met = encounterHooks.meet?.(c, onward, place) ?? [];
  if (met.length) { noteBeat(c, 'traveller', 'choice'); if (c.version >= TAKE_TURNS_V) (c.player as { lastStop?: string }).lastStop = 'traveller'; }
  return met;
}
/** Fun across 5,000 turns: easy prey worth a stop between the gaps (reads only): the bounty's quarry, or food for someone
 * hungry or short of it. */
function preyWorth(c: GameContext, k: Creature): boolean {
  const hunt = (c.player as { hunt?: { word: string } }).hunt;
  if (hunt && hunt.word === k.def.word) return true;
  const b = c.player.body, food = (k.def.yields ?? []).some((y) => /meat|fish|egg|fruit|honey/.test(y));
  // (toward a 10, second plan, item 3: food is worth the stop only to someone hungry or carrying none: with "fewer than
  // two" every boar on the way was worth it, and the late game was 88 boar hunts in 2,000 turns)
  if (c.version >= PREY_V) return !!b && food && (b.hunger >= 40 || !c.inventory().some((o) => o.tags.includes('food')));
  return !!b && food && (b.hunger >= 40 || c.inventory().filter((o) => o.tags.includes('food')).length < 2);
}
/** The storyteller: a kill worth a stop on a trip (reads only): food for someone hungry or short of it, or the bounty
 * they were told of. */
/** The storyteller: no fight for FIGHT_GAP turns and the stretch quiet, so a sure hunt beside the way may stop the trip
 * even between the beats it spaces (reads only). */
function fightDue(c: GameContext): boolean {
  const s = storyOf(c) as { lastFight?: number; kind?: string } | undefined, ph = phaseOf(c);
  const t = c.player.turn ?? 0;
  return !!s && (ph === 'quiet' || ph === 'build') && t - (s.lastFight ?? -1e9) >= FIGHT_GAP && t - ((s as { last?: number }).last ?? -1e9) >= GAP;
}
function worthHunting(c: GameContext, k: Creature): boolean {
  const hunt = (c.player as { hunt?: { word: string } }).hunt;
  if (hunt && hunt.word === k.def.word) return true;
  // (a fight now and then keeps the road from going soft: none for a while, and the hunt is worth the stop)
  const lastFight = (storyOf(c) as { lastFight?: number } | undefined)?.lastFight ?? -1e9;
  if ((c.player.turn ?? 0) - lastFight >= FIGHT_GAP) return true;
  const b = c.player.body, food = (k.def.yields ?? []).some((y) => /meat|fish|egg|fruit|honey/.test(y));
  // (food for someone hungry, or for someone with little to eat on the road)
  return !!b && food && (b.hunger >= 40 || c.inventory().filter((o) => o.tags.includes('food')).length < 3);
}

/** Whether a creature ahead stops a walk: one that would fight you; from version 29 any such, from version 30 only
 * a fair match or worse (easy prey is walked past). */
function worthStopping(c: GameContext, k: Creature): boolean {
  if (['wary', 'curious', 'tame'].includes(k.def.behaviour)) return false;
  const w = odds(c, k) ?? 1;
  if (c.version >= CLEAR_WALK_V) return w < 0.9;
  return c.version >= WARY_WALK_V || w < 0.6;
}

/** The nearest town you know within a walk, as a place travel to takes. Reads only. */
function knownTown(c: GameContext): { name: string; d: number } | null {
  const [x, y] = c.pos();
  const all = c.world.places.near(x, y, 1).filter((p) => p.type === 'settlement' && p.d > 0 && p.d <= WALK_REACH && (c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0']) && c.world.room(p.x, p.y, 0).exists);
  // version 44 (round 17, #106): sent in the dark to a town whose curfew then fined a player with no light; a town
  // without a curfew comes first (only the dark ways ask this, and they ask only for a player with no light)
  const curfew = (p: { x: number; y: number }) => c.world.regionOf(p.x, p.y).v >= 4 && c.world.society.regionSociety(...c.world.regionCoords(p.x, p.y)).laws.some((l) => l.act === 'break-curfew');
  const e = c.version >= FINE_V ? all.find((p) => !curfew(p)) ?? all[0] : all[0];
  return e ? { name: e.name, d: e.d } : null;
}

/** Version 28: in the dark outdoors with no light, the way to the nearest town you know, whose streets are lit. */
function darkWay(c: GameContext): Line[] {
  if (c.version < WALK_V || c.pos()[2] !== 0 || c.world.room(...c.pos()).settlement || c.lightHere() !== 'dark') return [];
  const t = knownTown(c), ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'dark.town')?.options[0];
  if (!t || !ph) return [];
  // version 30: said once, and again only after a while (every step in the dark was too many)
  if (c.version >= CLEAR_WALK_V) {
    const tally = (c.player.tally ??= {}), last = tally.darkWay ?? -Infinity;
    if (c.player.turn - last < DARK_AGAIN) return [];
    tally.darkWay = c.player.turn;
  }
  return [{ t: 'suggest', s: ph.replace('{town}', t.name), opts: ['travel to ' + t.name.toLowerCase()] }];
}
/** Version 47 (issue #205): would `travel to <text>` stop before its first step, for a creature just ahead that it stops
 * for? Then it isn't offered (power walked into the same stop for a wild boar or a clockwork hound 34 times in a run).
 * A journey round the creature (#239) is still offered. */
haltHooks.push((c, cmd) => {
  const m = /^travel (.+)$/.exec(cmd);
  if (!m || c.pos()[2] !== 0 || / around /.test(cmd)) return false;
  const { t } = walkTarget(c, m[1]!);
  // version 50 (#347): a travel whose place it wouldn't find is never offered ("travel to risill (a town)" answered with a
  // list of other places), unless what is ridden goes there
  if (!t) return c.version >= FOUND_V && !rideFinds(c, m[1]!);
  const [tx, ty] = t.at.split(',').map(Number) as [number, number];
  // #452 (version 51): nor a journey to a town the player would be turned back from, or whose first step is into one
  const barred = c.version >= BARRED_V ? barredTest(c) : null;
  if (barred?.([tx, ty, 0])) return true;
  const dir = routeStep(c, tx, ty), next = dir ? c.world.exits(...c.pos())[dir]?.to : undefined;
  if (next && barred?.(next as [number, number, number])) return true;
  // (round 34: out of a lit town into a night the dark just stopped a journey in, with no light of your own)
  const out = (c.player as { darkOut?: { town: string; turn: number } }).darkOut;
  if (c.version >= DARK_OUT_V && out && c.player.turn - out.turn < DARK_OUT_TURNS && c.lightHere(true) === 'dark' && c.lightHere() !== 'dark'
    && c.world.room(c.pos()[0], c.pos()[1], 0).settlement?.id === out.town && c.world.room(tx, ty, 0).settlement?.id !== out.town) return true;
  if (!next || (next[0] === tx && next[1] === ty)) return false;
  if (!c.creatures.creaturesAt(next[0], next[1], next[2], c.clock.now()).some((k) => worthStopping(c, k))) return false;
  // (the content round's second check, v51: with a way round what waits there, the journey is offered, and stops with the
  // choice of going round it or facing it; a lost child was led 170 turns from home while a shore crab beside the way
  // kept the journey home from ever being offered)
  if (c.version >= ROUND_HALT_V) {
    // (a look only: the routes kept on the player are put back as they were)
    const keptRoutes = c.player.routes ? JSON.stringify(c.player.routes) : undefined;
    const key = next.join(','), round = routeStep(c, tx, ty, (r) => r.join(',') === key), to = round ? c.world.exits(...c.pos())[round]?.to : undefined;
    if (keptRoutes === undefined) delete c.player.routes; else c.player.routes = JSON.parse(keptRoutes);
    if (to && to.join(',') !== key && !c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now()).some((k) => worthStopping(c, k))) return false;
  }
  return true;
});
/** The content round's second check (generator v51): a journey whose first step has something in it is still offered
 *  when there is a way round it. */
export const ROUND_HALT_V = 51;
/** #455 (version 51): a journey going round a creature goes round every one it would stop for when it can, keeps them
 * all out of its way (`journey.also`), and says why it stops before the choice it leaves. */
export const ROUND_ALL_V = 51;
/** Round 34: a journey stopped by the dark on its way out of a town sets aside the others out of it for DARK_OUT_TURNS. */
export const DARK_OUT_V = 51, DARK_OUT_TURNS = 40;
/** Version 51 (#412): a journey that didn't move and stopped with a choice says only the choice. */
export const STOP_SAID_V = 51;

// version 33: out in the dark with nothing to light, the tap is the way to a lit town you know (rather than a step into the dark)
nextHooks.push((c) => {
  if (c.version < NEXT_V || c.pos()[2] !== 0 || c.world.room(...c.pos()).settlement || c.lightHere() !== 'dark') return null;
  const inv = c.inventory();
  if (inv.some((o) => o.tags.includes('light-source') || o.tags.includes('torch')) && inv.some((o) => o.tags.includes('fire-starter') || o.tags.includes('fire'))) return null;
  const t = knownTown(c), ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'dark.town')?.options[0];
  if (!t || !ph) return null;
  return { cmd: 'travel to ' + t.name.toLowerCase(), keep: true, say: ph.replace('{town}', t.name) };
});

/** Version 30: turns before the way to a lit town is suggested again in the dark. */
export const DARK_AGAIN = 20;

/** Transports a town sells: those whose genres include the town's. */
export function forSale(c: GameContext): TransportDef[] {
  const [x, y, z] = c.pos();
  const rm = c.world.room(x, y, z);
  if (!rm.settlement || z !== 0 || c.world.regionOf(x, y).v < 5) return [];
  const g = rm.genre ?? 'wild';
  return c.registry.all<TransportDef>('transports').filter((T) => T.genres.includes(g));
}

buyHooks.push({
  buy(c, words) {
    const T = forSale(c).find((t) => t.id === words.join(' ') || words.every((w) => t.id.split(/[\s-]+/).some((p) => p.startsWith(w))));
    if (!T) return null;
    const cur = localCurrency(c);
    if (!pay(c, playerAccount(c.player.id), 'sink:property', T.price, cur, 'transport ' + T.id)) return say(an(T.id) + ' costs ' + money(T.price, cur) + '. You don\'t have enough.');
    const n = (c.player.tally?.rides ?? 0) + 1;
    (c.player.tally ??= {}).rides = n;
    const id = 'ride:' + c.player.id + ':' + n;
    c.record({ op: 'spawn', id, kind: T.id, at: c.key(), v: c.version, source: 'stable' });
    c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
    c.player.last = id;
    // version 50 (#351): riding it is the turn's tap, whatever else the turn offers
    if (c.version >= RIDE_NOW_V) {
      c.player.tapFirst = ['ride ' + T.id, c.player.turn ?? 0];
      return [{ t: 'suggest', s: 'You pay ' + money(T.price, cur) + ' and the ' + T.id + ' is yours. It waits here for you to ride it.', opts: ['ride ' + T.id] }, ...journalAdd(c, 'property', 'Bought ' + an(T.id) + '.')];
    }
    return [{ t: 'text', s: 'You pay ' + money(T.price, cur) + ' and the ' + T.id + ' is yours. It waits here; type ride ' + T.id + '.' }, ...journalAdd(c, 'property', 'Bought ' + an(T.id) + '.')];
  },
  wares(c) {
    const ts = forSale(c);
    if (!ts.length) return [];
    const cur = localCurrency(c);
    // version 33: said in the first shop, not in every shop of the town after it
    if (c.version >= NEXT_V) { const tally = (c.player.tally ??= {}); if (c.player.turn - (tally.rideWares ?? -Infinity) < 50) return []; tally.rideWares = c.player.turn; }
    return [{ t: 'dim', s: 'In town you could also buy ' + list(ts.map((T) => an(T.id) + ' (' + money(T.price, cur) + ')')) + '.' }];
  },
});
/** Version 48 (#146): a town that sells a vehicle that burns fuel sells its fuel too; round 18 bought a steam carriage
 * and found no fuel anywhere. The fuel is the first portable kind (by id) with the first tag the vehicle feeds on, in its
 * own order (coal for a steam carriage, a power cell for a hoverbike), never a lamp, a book or anything magic. */
export const FUEL_V = 48;
const FUEL_TAGS = ['fuelled', 'charged', 'fuel'], NOT_FUEL = ['magic', 'light-source', 'readable', 'artifact', 'unique', 'quest'];
export function fuelFor(c: GameContext, T: TransportDef): KindDef | undefined {
  if (!T.max || !T.cost) return undefined;
  const ks = c.registry.at<KindDef>('kinds', c.version).filter((K) => K.portable && !(K.tags ?? []).some((t) => NOT_FUEL.includes(t)));
  for (const t of T.feeds) {
    if (!FUEL_TAGS.includes(t)) continue;
    const k = ks.filter((K) => (K.tags ?? []).includes(t)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
    if (k) return k;
  }
  return undefined;
}
/** Fuel sold in this town: for the vehicles sold here and the one ridden, with its price. */
function fuelsHere(c: GameContext): { K: KindDef; price: number }[] {
  if (c.version < FUEL_V) return [];
  const sold = forSale(c);
  if (!sold.length) return [];
  const r = riding(c), out: { K: KindDef; price: number }[] = [];
  for (const T of [...(r ? [r.T] : []), ...sold]) {
    const K = fuelFor(c, T);
    if (K && !out.some((x) => x.K.id === K.id)) out.push({ K, price: Math.max(2, Math.round(worth(c.registry, K, K.tags ?? []) * 3 / 2)) });
  }
  return out;
}
buyHooks.push({
  buy(c, words) {
    const f = fuelsHere(c).find((x) => x.K.id === words.join(' ') || words.every((w) => x.K.id.split(/[\s-]+/).some((p) => p.startsWith(w))));
    if (!f) return null;
    const cur = localCurrency(c);
    if (!pay(c, playerAccount(c.player.id), 'sink:property', f.price, cur, 'fuel ' + f.K.id)) return say(an(f.K.id) + ' costs ' + money(f.price, cur) + '. You don\'t have enough.');
    const n = (c.player.tally?.fuels ?? 0) + 1;
    (c.player.tally ??= {}).fuels = n;
    const id = 'fuel:' + c.player.id + ':' + n;
    c.record({ op: 'spawn', id, kind: f.K.id, at: c.key(), v: c.version, source: 'stable' });
    c.transfer(id, c.key(), c.invKey);
    c.player.last = id;
    const r = riding(c);
    return [{ t: 'text', s: 'You pay ' + money(f.price, cur) + ' for ' + an(f.K.id) + '.' }, ...(r && fuelFor(c, r.T)?.id === f.K.id ? [{ t: 'suggest' as const, s: 'You could try: refuel.', opts: ['refuel'] }] : [])];
  },
  wares(c) {
    const fs = fuelsHere(c);
    if (!fs.length || (c.player.tally?.rideWares ?? -Infinity) !== c.player.turn) return [];
    const cur = localCurrency(c);
    return [{ t: 'dim', s: 'The stable sells fuel too: ' + list(fs.map((f) => an(f.K.id) + ' (' + money(f.price, cur) + ')')) + '.' }];
  },
});
// riding a vehicle that is running low, with nothing carried to feed it, in a town that sells its fuel: buy some
nextHooks.push((c) => {
  if (c.version < FUEL_V) return null;
  const r = riding(c);
  if (!r || r.o.tags.includes('mount') || !r.T.max || fuelOf(c, r.o, r.T) * 2 > r.T.max || c.inventory().some((o) => r.T.feeds.some((t) => o.tags.includes(t)))) return null;
  const K = fuelFor(c, r.T), f = K && fuelsHere(c).find((x) => x.K.id === K.id);
  if (!f || worthIn(c, playerAccount(c.player.id), localCurrency(c)) < f.price) return null;
  return { cmd: 'buy ' + f.K.id, note: 'it costs ' + money(f.price, localCurrency(c)), say: 'The ' + r.o.name + ' is running low, and the stable here sells fuel for it. You could try: buy ' + f.K.id + '.' };
});
moveHooks.exit.unshift((c, d, e) => (v5(c) ? crossing(c, d, e) : null));
moveHooks.after.push((c) => (v5(c) ? after(c) : []));

// a journey stopped for an encounter goes on in the same tap that answers it (systems/scenes.ts)
/** Scenes on the way (systems/scenes.ts registers these; transport loads first, so it never imports scenes). */
export const encounterHooks: { beside?: (c: GameContext, onward: string, it: string, kid: string, dir: string) => void; meet?: (c: GameContext, onward: string, place: string) => Line[]; met?: (c: GameContext, kid: string) => boolean } = {};
/** A journey taken up again after a stop on the way. */
export const resumeTravel = (c: GameContext, onward: string): Line[] => walk(c, { verb: 'travel', object: [], text: onward.replace(/^travel\s+/, '') } as unknown as Intent);

export const transportSystem: System = {
  id: 'transport',
  description: 'Mounts and vehicles: buying, riding, fuel and stamina, crossing water and rock, and travel to known places (stage 5).',
  actions: { ride, dismount: (c) => dismount(c), refuel: (c) => refuel(c), travel },
  present(c) {
    const r = v5(c) ? riding(c) : null;
    if (!r) return darkWay(c);
    // version 44: a boat that only crosses water, dragged along on land, is said on a full look only (round 17: it was
    // said on half of all turns, in mines and tombs)
    if (c.version >= BOAT_V && !r.T.ability.some((a) => a !== 'water') && !c.looking) return [];
    const n = fuelOf(c, r.o, r.T);
    // version 45 (#185): what you ride is said on a look, on mounting, and when its strength or fuel falls by a quarter
    if (c.version >= BRIEF_V && !c.looking && r.T.max) {
      const p = c.player as { rideSaid?: string }, q = r.o.id + ':' + Math.ceil((n * 4) / r.T.max);
      if (p.rideSaid === q) return [];
      p.rideSaid = q;
    } else if (c.version >= BRIEF_V && !c.looking && !r.T.max) return [];
    return [{ t: 'dim', s: 'You are riding your ' + r.o.name + (r.T.max ? (r.o.tags.includes('mount') ? ' (strength ' : ' (fuel ') + n + ' of ' + r.T.max + ').' : '.') }];
  },
  picture(c, art: Art4) {
    const r = v5(c) ? riding(c) : null;
    if (r) art.marks.push('riding');
  },
};
