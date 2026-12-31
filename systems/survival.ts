/**
 * Survival (stage 3): needs, weather on the skin, hazards, sleep and status.
 *
 * Needs rise with what you do (each acting turn), not with the wall clock, so
 * play is the same at any speed and replays the same way. Weather and hazards
 * come from the calendar (a function of place and world time). Clothing tags
 * and shelter answer the weather: warm against cold, waterproof against wet,
 * cool against heat.
 */
import { faceOf, LOOKS_V } from '../engine/looks.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { SeasonDef, HistoryDef } from '../engine/types.js';
import type { Thing } from '../engine/world.js';
import { ensureLife, GRAVE_V, hurt, heal, limits, ownGrave, phraseOf, protections, journalAdd, stats, vowed } from '../engine/life.js';
import { practise, needWord, skillLevel, NEED_MAX } from '../engine/body.js';
import { an, cap, compass, fill, list, theWord } from '../engine/text.js';
import { WAY_ON_V } from '../engine/guide.js';
import { backWay, call, dangerHooks, offerToward, DEADLY, dire, DIRE_V, FLOW_V, nextHooks, NEXT_V, readyHooks, failed, spare, unsafe, CROSS_TURNS, shutWay, type Offer } from '../engine/next.js';
import { ROUTE_V, routeStep } from '../engine/route.js';
import { ECHO_V, wayFor } from '../engine/game.js';
import { armedTrapAt, ownsHere, pastDream, takeCure, playerIllness } from './society.js';
/** Version 31: status names an illness the player has, and what would ease it. */
export const ILL_SHOWN_V = 31;
import { currencyOf, playerAccount, money, purseTold, PURSE_V, worthIn } from '../engine/economy.js';
import { HOSTILE, ROAM_MAX, WILDS_V } from '../engine/creatures.js';
import { pick } from '../engine/streams.js';
import { worldMinutes } from '../engine/clock.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
export const v3 = (c: GameContext) => c.version >= 3;

/** Round 34 (generator v51), danger with teeth: a fight that leaves you a third hurt or worse leaves a wound (`wound` on
 * the body: the turn it was taken; a new body on waking from death has none). While it is open, rest and the body's own
 * mending go only to WOUND_TOP of your health, and food heals no further; a night's sleep, medicine used or eaten, or a
 * healing ability closes it. Said in the health line and the mend offer. Player state only. The body's own mending
 * comes a point every MEND_SELF turns. */
export const WOUND_V = 51, WOUND_TOP = 2 / 3, MEND_SELF = 10;
type Wounded = { wound?: number };
export const isWounded = (c: GameContext): boolean => c.version >= WOUND_V && (c.player.body as Wounded | undefined)?.wound !== undefined;
/** The most health rest mends you to now: all of it, or (wounded) WOUND_TOP of it. */
export const woundCap = (c: GameContext): number => { const m = limits(c).hp; return isWounded(c) ? Math.ceil(m * WOUND_TOP) : m; };
/** Called after blows in a fight: badly hurt, and not wounded yet, a wound is taken and said. */
export function woundTaken(c: GameContext): Line[] {
  const b = c.player.body as (NonNullable<typeof c.player.body> & Wounded) | undefined, lim = limits(c);
  if (c.version < WOUND_V || !b || c.player.ended || b.hp <= 0 || b.hp * 3 > lim.hp || b.wound !== undefined) return [];
  b.wound = c.player.turn ?? 0;
  return [{ t: 'event', s: fill(phraseOf(c, 'wound.taken') ?? 'That one opened a wound.', { cap: String(woundCap(c)), max: String(lim.hp) }) }];
}
/** Closes an open wound (sleep, or a cure: medicine or a healing ability), saying so. */
export function closeWound(c: GameContext, how: 'sleep' | 'cure'): Line[] {
  if (!isWounded(c)) return [];
  delete (c.player.body as Wounded).wound;
  return [{ t: 'text', s: phraseOf(c, 'wound.closed.' + how) ?? 'Your wound is closed.' }];
}
/** Version 46 (#101). Kept here, not in town.ts (which re-exports it), so survival.ts never imports town.ts: that
 * cycle left finance.ts's sellHooks uninitialised when survival loaded first.
 * Version 46 (#101): a lasting thing worth SAVE_MIN or more, seen in a shop and not yet affordable, is remembered
 * (`player.saving`); status says how far off it is, and back at that shop with enough, buying it is offered. */
export const SAVE_V = 46, SAVE_MIN = 40;
/** The thing saved for and how much of its price the player has, or null. Reads only. */
export function savingFor(c: GameContext): { name: string; price: number; cur: string; have: number; at: string; who: string } | null {
  const s = c.version >= SAVE_V ? c.player.saving : undefined;
  return s ? { ...s, have: worthIn(c, playerAccount(c.player.id), s.cur) } : null;
}
/** Version 14: a need rises no faster than its pace (packs/paces), however many actions a player takes. */
export const PACE_V = 14;
/** Version 15: cold creeps in by the clock too, and a warning comes before it hurts. */
export const CHILL_V = 15;
export interface PaceDef { id: string; minutes: number; [k: string]: unknown }
/** Version 17: needs follow the world clock while you act (packs/rhythms), at most one point a turn. */
export const RHYTHM_V = 17;
const regionV = (c: GameContext) => { const [x, y] = c.pos(); return c.world.regionOf(x, y).v; };

/** Version 5: a built thing that gives no shelter to this player (a ruin, a home closed to them). */
/** Version 6: later systems that give water in a room (a working pump) say so here. */
export const waterHooks: ((c: GameContext) => boolean)[] = [];
export const shelterHooks: ((c: GameContext, o: Thing) => boolean)[] = [];

/** Shelter: underground, inside a settlement, or beside a building. */
export function sheltered(c: GameContext): boolean {
  const [x, y, z] = c.pos();
  if (z < 0) return true;
  const rm = c.world.room(x, y, z);
  if (rm.settlement) return true;
  if (ownsHere(c)) return true;
  return c.roomThings(c.key()).some((o) => (o.tags.includes('building') || o.tags.includes('built')) && !(c.version >= 5 && shelterHooks.some((h) => h(c, o))));
}

/** Warn once when a need crosses a line, and again only after it eases. */
function warn(c: GameContext, need: string, n: number, lines: [string, string], at: [number, number] = [70, 90]): Line[] {
  const b = c.player.body as unknown as { warned?: Record<string, number> };
  const w = (b.warned ??= {});
  const level = n >= at[1] ? 2 : n >= at[0] ? 1 : 0;
  const prev = w[need] ?? 0;
  w[need] = level;
  if (level > prev) return [{ t: 'dim', s: lines[level - 1]! }];
  return [];
}

function tick(c: GameContext): Line[] {
  if (!v3(c) || c.player.ended) return [];
  const b = ensureLife(c), t = c.player.turn, lim = limits(c), out: Line[] = [];
  // whatever lowered the most (a curse, a change of body) the body never holds more than it
  b.hp = Math.min(b.hp, lim.hp);
  b.focus = Math.min(b.focus, lim.focus);
  const [x, y, z] = c.pos();
  // needs rise with effort: a few hundred actions before thirst turns dangerous, longer for hunger
  // version 14: no faster than a body tires in a day, so a quick player isn't starved by the clock (packs/paces)
  /** May this need rise now? Not if its pace (an entry no newer than the game) says it rose too lately. */
  const entry = (kind: string, need: string, from: number): PaceDef | undefined => {
    const P = c.version >= from ? c.registry.get<PaceDef>(kind, need) : undefined;
    return P && (P as unknown as { since: number }).since <= c.version ? P : undefined;
  };
  // version 17: a need with a rhythm rises by the clock alone (each turn may be its turn), paced by the rhythm
  const rhythm = (need: string) => entry('rhythms', need, RHYTHM_V);
  const due = (need: string): boolean => {
    const P = rhythm(need) ?? entry('paces', need, PACE_V);
    if (!P) return true;
    const now = worldMinutes(c.clock.now()), paced = ((b as unknown as { paced?: Record<string, number> }).paced ??= {});
    if (paced[need] !== undefined && now - paced[need]! < P.minutes) return false;
    paced[need] = now;
    return true;
  };
  const rise = (need: 'hunger' | 'thirst' | 'fatigue', every: number) => {
    if ((!rhythm(need) && t % every) || !due(need)) return;
    b[need] = Math.min(NEED_MAX, b[need] + 1);
  };
  rise('hunger', 8);
  rise('thirst', 5);
  rise('fatigue', 6);
  // weather on the skin
  const prot = protections(c);
  const [rx, ry] = c.world.regionCoords(x, y);
  const w = z === 0 ? c.calendar.weather(rx, ry, c.clock.now()) : null;
  const ex = w && !sheltered(c) ? w.exposure ?? [] : [];
  let chill = -4;
  if (ex.includes('cold') && !prot.has('warm')) chill = 1;
  else if (ex.includes('wet') && !prot.has('waterproof')) chill = prot.has('warm') || t % 2 ? 0 : 1;
  if (ex.includes('hot') && !prot.has('cool') && t % 5 === 2) b.thirst = Math.min(NEED_MAX, b.thirst + 1);
  // version 15: the body cools no faster than the clock allows (warming up is never paced)
  if (chill > 0 && !due('cold')) chill = 0;
  // a sanctuary is no shelter, but its cold never quite kills: newcomers start somewhere safe
  b.cold = Math.max(0, Math.min(c.world.lawAt(x, y) === 'sanctuary' ? 55 : NEED_MAX, b.cold + chill));
  // recovery when the body is looked after
  b.stamina = Math.min(lim.stamina, b.stamina + 1);
  if (t % 2 === 0) b.focus = Math.min(lim.focus, b.focus + 1);
  const ok = b.hunger < 70 && b.thirst < 70 && b.fatigue < 80 && b.cold < 50;
  // (round 34: from v51 the body mends itself a point every MEND_SELF turns, not every five, so a hard fight is felt)
  if (ok && t % (c.version >= WOUND_V ? MEND_SELF : 5) === 0 && b.hp < woundCap(c)) heal(c, 1);
  out.push(...warn(c, 'hunger', b.hunger, ['You are getting hungry.', 'You are starving. You need to eat soon.']));
  out.push(...warn(c, 'thirst', b.thirst, ['Your mouth is dry. You need water.', 'Your thirst is desperate. Find water.']));
  out.push(...warn(c, 'fatigue', b.fatigue, ['You are tired. Rest or sleep would help.', 'You are exhausted and stumbling.']));
  // version 15: the cold warns before it hurts (it hurts from 60), and says where warmth is
  if (c.version >= CHILL_V) out.push(...warn(c, 'cold', b.cold, ['You are cold. Shelter, a town or something warm would help.', 'You are cold to the bone and soon it will hurt. Get under a roof or below ground, or wrap up in something warm.'], [30, 50]));
  else out.push(...warn(c, 'cold', b.cold, ['You are cold to the bone. Find shelter or something warm.', 'You are freezing.']));
  // what hurts
  if (b.hunger >= NEED_MAX && t % 3 === 0) out.push(...hurt(c, 1, 'of hunger'));
  if (b.thirst >= NEED_MAX && t % 3 === 0) out.push(...hurt(c, 1, 'of thirst'));
  if (b.cold >= 60 && t % 4 === 0) out.push(...hurt(c, 1, 'of cold'));
  const hz = c.calendar.hazardAt(...c.pos());
  if (hz && !hz.protect.some((p) => prot.has(p))) {
    const firstHere = (c.player.body as unknown as { hz?: string }).hz !== c.key();
    (c.player.body as unknown as { hz?: string }).hz = c.key();
    if (firstHere) out.push({ t: 'dim', s: hz.warn });
    if (t % hz.every === 0) out.push(...hurt(c, hz.amount, 'of ' + hz.word));
  }
  return out;
}

/** Version 32: the sky and the season are said on a look, when they change, or once in this many turns. */
export const SKY_V = 32, SKY_TURNS = 10;

/** What the sky, the season and any hazard add to a room's description. */
function describe(c: GameContext): string[] {
  if (!v3(c) || regionV(c) < 3) return [];
  const [x, y, z] = c.pos(), out: string[] = [];
  if (z === 0) {
    const [rx, ry] = c.world.regionCoords(x, y);
    const w = c.calendar.weather(rx, ry, c.clock.now());
    // version 31: rain and storms over a snowfield fall as sleet and blizzard
    const coldHere = c.version >= ILL_SHOWN_V && w && ['rain', 'storm'].includes(w.id) && c.world.biomeDef(c.world.room(x, y, z).biome).tags?.includes('cold');
    const s = c.calendar.season(c.clock.now());
    // version 32: the sky is said when you look, when it changes, or every so often, not on every step
    const body = c.player.body as unknown as { sky?: { id: string; t: number } } | undefined;
    if (c.version >= SKY_V && body && !c.looking) {
      const id = (w?.id ?? '') + '/' + (s?.id ?? ''), last = body.sky;
      if (last && last.id === id && c.player.turn - last.t < SKY_TURNS) { const hz0 = c.calendar.hazardAt(x, y, z); return hz0 ? [hz0.line] : []; }
      body.sky = { id, t: c.player.turn };
    } else if (c.version >= SKY_V && body) body.sky = { id: (w?.id ?? '') + '/' + (s?.id ?? ''), t: c.player.turn };
    if (w) out.push(pick(c.world.streamFor('weather', c.key(), 'line:' + w.id), coldHere ? c.world.phrases('weather.cold.' + w.id) : w.lines));
    if (s && w?.id === 'clear') out.push(pick(c.world.streamFor('season', c.key(), s.id), (s as SeasonDef).lines));
  }
  const hz = c.calendar.hazardAt(x, y, z);
  if (hz) out.push(hz.line);
  return out;
}

// ---------- verbs ----------

/** Version 5: drinking a brew (alchemy): null when the thing isn't one. */
export const brewHooks: { quaff?: (c: GameContext, o: Thing, from: string) => Line[] | null; find?: (c: GameContext, words: string[]) => Thing | null } = {};

/** Version 36: a drink with nothing to eat in it (a waterskin) can be drunk. */
export const DRINK_V = 36;

export function eat(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('You think better of it.');
  const b = ensureLife(c);
  if (!i.object.length) return say('Eat what?');
  const r = c.resolve(i.object, c.scope());
  if ('err' in r) return say(r.err);
  const s = r.list[0]!, o = s.o, K = c.world.kindDef(o.kind);
  if (c.version >= 5 && o.tags.includes('brew')) { const q = brewHooks.quaff?.(c, o, s.where === 'in' ? s.parent!.id : s.where === 'inv' ? c.invKey : c.key()); if (q) return q; }
  // version 36: a drink (a waterskin) is drunk, not refused as no food
  const drunk = c.version >= DRINK_V && !K.nourish?.hunger && !!K.nourish?.thirst && !o.tags.includes('food');
  if (!drunk && !K.nourish?.hunger && !o.tags.includes('food') && !(c.version >= 4 && o.tags.includes('cure'))) return say('The ' + o.name + ' is not food.');
  const from = s.where === 'in' ? s.parent!.id : s.where === 'inv' ? c.invKey : c.key();
  if (!c.transfer(o.id, from, 'eaten')) return say('The ' + o.name + ' is gone.');
  if (drunk) { b.thirst = Math.max(0, b.thirst - K.nourish!.thirst!); practise(c.registry, c.player, 'survival'); return say('You drink the ' + o.name.replace(/^full /, '') + ' dry.'); }
  b.hunger = Math.max(0, b.hunger - (K.nourish?.hunger ?? 20));
  if (K.nourish?.thirst) b.thirst = Math.max(0, b.thirst - K.nourish.thirst);
  // (round 34: medicine closes a wound; other food mends no further than an open wound lets rest)
  const closed = o.tags.includes('medicine') ? closeWound(c, 'cure') : [];
  const healed = K.nourish?.heal ? heal(c, isWounded(c) ? Math.max(0, Math.min(K.nourish.heal, woundCap(c) - b.hp)) : K.nourish.heal) : 0;
  practise(c.registry, c.player, 'survival');
  const cured = c.version >= 4 ? takeCure(c, o.tags) : null;
  const ate = say('You eat the ' + o.name + '.' + (healed ? ' You feel stronger for it.' : '') + (b.hunger < 20 ? ' You are full.' : '') + (cured ? ' ' + cured : ''));
  return closed.length ? [...ate, ...closed] : ate;
}

/** Is there water to drink in this room (the biome, a site, a well or a pump)? Reads only. */
function waterHere(c: GameContext): boolean {
  const [x, y, z] = c.pos();
  const rm = c.world.room(x, y, z), B = c.world.biomeDef(rm.biome);
  return !!(B.water || (rm.site && rm.site.water && z === 0) || c.roomThings(c.key()).some((o) => o.tags.includes('water-source')) || c.version >= 6 && waterHooks.some((h) => h(c)));
}

/** Version 36: standing on a hazard's ground that hurts (a killing wind, poison air), the tap is the nearest way off it. */
export const OUT_V = 36;

/** The first step of the shortest way, on this level, to a room the hazard doesn't reach (null when none is near). Reads only.
 * Version 40: up and down count, and the room just left is no way out while another is (round 15: a dormitory full of
 * radiation sent the player east into a dead-end mess hall, whose only way on was back through the dormitory, for 1,500
 * turns, when the way up was the way out). */
function wayOut(c: GameContext): string | null {
  if (c.version >= ROUTE_V) return wayOutKept(c);
  if (c.version >= FLOW_V) return wayOut3(c);
  const [x0, y0, z] = c.pos(), start = x0 + ',' + y0;
  const first = new Map<string, string>([[start, '']]), queue: [number, number][] = [[x0, y0]];
  for (let i = 0; i < queue.length && i < 200; i++) {
    const [x, y] = queue[i]!, ex = c.world.exits(x, y, z);
    for (const d of ['n', 'e', 's', 'w']) {
      const t = ex[d]?.to;
      if (!t || ex[d]!.blocked || t[2] !== z) continue;
      const tk = t[0] + ',' + t[1];
      if (first.has(tk)) continue;
      const f = i === 0 ? d : first.get(x + ',' + y)!;
      if (!c.calendar.hazardAt(t[0], t[1], z)) return f;
      first.set(tk, f);
      queue.push([t[0], t[1]]);
    }
  }
  return null;
}
function wayOut3(c: GameContext): string | null {
  const trail = c.player.trail ?? [], back = trail[trail.length - 1] === c.key() ? trail[trail.length - 2] : undefined;
  const search = (skip?: string): string | null => {
    const start = c.pos(), first = new Map<string, string>([[start.join(','), '']]), queue: [number, number, number][] = [start];
    for (let i = 0; i < queue.length && i < 400; i++) {
      const at = queue[i]!, ex = c.world.exits(...at), k = at.join(',');
      for (const d of ['n', 'e', 's', 'w', 'u', 'd']) {
        const t = ex[d]?.to;
        if (!t || ex[d]!.blocked) continue;
        const tk = t.join(',');
        if (first.has(tk) || (i === 0 && tk === skip)) continue;
        const f = i === 0 ? d : first.get(k)!;
        if (!c.calendar.hazardAt(t[0], t[1], t[2])) return f;
        first.set(tk, f);
        queue.push(t);
      }
    }
    return null;
  };
  return (back ? search(back) : null) ?? search();
}

/** Version 44 (issue #62): the nearest way out of a hazard, never into a fight you would surely lose while there is
 * another; crossing hazardous ground from a pocket ringed by it (engine/next.ts notes the crossing), the way on, not back
 * into the pocket. Round 17 went round four rooms of wild magic for 500 turns: each way out led into more of it, because
 * the room just left was always passed over. */
/** Every open way from here leads to ground that hurts or a room the game warned of a trap in (at least one warned). */
function warnedAround(c: GameContext): boolean {
  const ex = c.world.exits(...c.pos());
  const to = Object.values(ex).filter((e) => e?.to && !e.blocked).map((e) => e!.to!);
  const warned = to.filter((t) => c.player.signs?.[t.join(',')]);
  return warned.length > 0 && to.every((t) => c.player.signs?.[t.join(',')] || !!c.calendar.hazardAt(...t));
}
/** Version 48 (#255): a way out of a hazard keeps out of rooms with a trap still set while there is another. */
export const TRAP_OUT_V = 48;
function wayOutKept(c: GameContext): string | null {
  const cr = c.player.crossing, from = cr && c.player.turn - cr[1] <= CROSS_TURNS ? cr[0] : undefined;
  const search = (no: string | undefined, careful: boolean, level = false): string | null => {
    const start = c.pos(), first = new Map<string, string>([[start.join(','), '']]), queue: [number, number, number][] = [start];
    for (let i = 0; i < queue.length && i < 400; i++) {
      const at = queue[i]!, ex = c.world.exits(...at), k = at.join(',');
      for (const d of level ? ['n', 'e', 's', 'w'] : ['n', 'e', 's', 'w', 'u', 'd']) {
        const t = ex[d]?.to;
        if (!t || ex[d]!.blocked) continue;
        const tk = t.join(',');
        if (first.has(tk) || tk === no || (i === 0 && shutWay(c, d))) continue;
        const f = i === 0 ? d : first.get(k)!;
        // (version 48, #255: nor, while there is another, into a room with a trap still set; round 27 fled bog gas down
        // into a cave ringed by traps and died in one)
        if (!c.calendar.hazardAt(t[0], t[1], t[2]) && !(careful && (unsafe(c, t as [number, number, number], DEADLY) || (c.version >= TRAP_OUT_V && armedTrapAt(c, tk))))) return f;
        first.set(tk, f);
        queue.push(t as [number, number, number]);
      }
    }
    return null;
  };
  // version 50: on the surface, out across the surface first; a cave below is no way out of the cold, and round 29's
  // tapper went down into one, was led up out of it and went down again for 300 turns
  const level = c.version >= LEVEL_OUT_V && c.pos()[2] === 0 ? (from ? search(from, true, true) : null) ?? search(undefined, true, true) : null;
  return level ?? (from ? search(from, true) ?? search(from, false) : null) ?? search(undefined, true) ?? search(undefined, false);
}
/** Version 50: a way out of a hazard on the surface keeps to the surface when it can. */
export const LEVEL_OUT_V = 50;

dangerHooks.push((c) => {
  if (c.version < OUT_V || !c.player.body || c.player.ended) return null;
  const hz = c.calendar.hazardAt(...c.pos());
  if (!hz) return null;
  const prot = protections(c);
  if (hz.protect.some((p) => prot.has(p))) return null;
  // a trouble taken on here is worth a little hurt: leave once half your health is gone
  const busy = (c.player.quests ?? []).some((q) => q.state === 'open' && q.target === c.key());
  if (busy && c.player.body.hp * 2 > limits(c).hp) return null;
  const d = wayOut(c);
  if (!d) return null;
  const dir = ({ n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' } as Record<string, string>)[d]!;
  // version 47: a way that refused a step from here is said, so the different way out reads as a reason, not a whim
  const NAMES: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };
  const shut = Object.keys(NAMES).filter((w) => shutWay(c, w)).map((w) => NAMES[w]!);
  const again = shut.length ? c.world.phrases('out.again')[0] : undefined;
  const ph = again ?? c.world.phrases('out.hazard')[0] ?? '{it} here will kill you if you stay. You could try: go {dir}, out of it.';
  return { cmd: 'go ' + dir, keep: true, say: ph.replace('{it}', cap(theWord(hz.word))).replace('{shut}', shut.join(' or ')).replace('{dir}', dir) };
});

/** Version 36: badly thirsty, the tap is to drink, or the way toward the nearest water: water remembered, else water
 * near enough to find. Thirst came before anything a destiny or a trouble asked for. */
export const THIRST_AT = 60;
function canDrink(c: GameContext): boolean {
  return waterHere(c) || c.inventory().some((o) => (o.tags.includes('vessel') && o.tags.includes('water-source')) || (c.version >= SIP_V ? isDrink(c, o) : !!c.world.kindDef(o.kind).nourish?.thirst));
}
/** Version 37: `drink` drinks only a drink (it quenches and doesn't feed); food that also quenches is eaten as food
 * (round 12: a tapped `drink` ate a nutrient cube, seven times in one run). */
export const SIP_V = 37;
export function isDrink(c: GameContext, o: Thing): boolean {
  const n = c.world.kindDef(o.kind).nourish;
  return !!n?.thirst && !n.hunger && !o.tags.includes('food');
}
/** Version 37: something hostile here is fighting you. */
export function beset(c: GameContext): boolean {
  return c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour) && c.store.prop(k.id, 'angry') === c.player.id);
}
/** Food that quenches thirst too, for when there is nothing to drink (version 37). */
function juicy(c: GameContext): Thing | undefined {
  // (version 51, #355: never dry food, which feeds far more than it quenches: "the pale nutrient cube would quench you")
  const wet = (n: { hunger?: number; thirst?: number }) => c.version < JUICY_V || (n.thirst ?? 0) * 3 >= (n.hunger ?? 0);
  return c.inventory().find((o) => { const n = c.world.kindDef(o.kind).nourish; return !!n?.thirst && wet(n) && spare(c, o); });
}
/** Version 51 (#355): a food is offered for thirst only when it quenches at least a third as much as it feeds. */
export const JUICY_V = 51;
function waterWay(c: GameContext): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  let best: { x: number; y: number; d: number; name: string } | null = null;
  for (const k of Object.keys(c.player.seen)) {
    const [sx, sy, sz] = k.split(',').map(Number) as [number, number, number];
    const d = Math.max(Math.abs(sx - x), Math.abs(sy - y));
    if (sz !== 0 || d === 0 || d > 30 || (best && d >= best.d) || (c.version >= DIRE_V && c.calendar.hazardAt(sx, sy, 0))) continue;
    const B = c.world.biomeDef(c.world.biomeAt(sx, sy)), site = c.world.siteAt(sx, sy);
    if (B.water || site?.water) best = { x: sx, y: sy, d, name: 'the ' + (site?.water ? site.name : B.label) };
  }
  const near = best ? null : c.world.findWater(x, y, 16);
  // version 38: never water in a hazard, and never a way through one (round 14 walked into falling ash and back)
  const hazard = (to: [number, number, number]) => c.version >= DIRE_V && !!c.calendar.hazardAt(to[0], to[1], to[2]);
  const t = best ?? (near && near.d > 0 && !hazard([near.x, near.y, 0]) ? { x: near.x, y: near.y, d: near.d, name: an(near.what) } : null);
  if (!t) return null;
  const d = wayFor(c.version, c.world, x, y, z, t.x, t.y, undefined, c.version >= DIRE_V ? hazard : undefined);
  if (!d) return null;
  const dir = ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d]!;
  const ph = c.world.phrases('need.water')[0] ?? 'You need water. There is {place} to the {where}. You could try: go {dir}.';
  return { cmd: 'go ' + dir, keep: true, say: ph.replace('{place}', t.name).replace('{where}', compass(t.x - x, t.y - y)).replace('{dir}', dir) };
}
dangerHooks.push((c) => {
  if (c.version < OUT_V || !c.player.body || c.player.ended) return null;
  // version 38: dire from THIRST_AT until drunk back below QUENCHED_AT, and weighed by how soon it would kill
  const t = c.player.body.thirst, soon = c.version >= DIRE_V ? (NEED_MAX - t) * 5 + c.player.body.hp * 3 : undefined;
  if (!dire(c, 'thirst', t, THIRST_AT, QUENCHED_AT)) return null;
  // version 37: not with something at you (the fight, or getting away, comes first)
  if (c.version >= SIP_V && beset(c)) return null;
  const o = thirstStep(c);
  return o && soon !== undefined ? { ...o, soon } : o;
});
/** Version 38: thirsty enough to be dire until drunk back down to this. */
export const QUENCHED_AT = 25;
/** Version 38: something to drink to be had right here (a shop), for a thirsty player with nothing to drink. */
export const drinkHooks: ((c: GameContext) => Offer | null)[] = [];
function thirstStep(c: GameContext): Offer | null {
  if (canDrink(c)) return { cmd: 'drink', keep: true };
  // version 37: nothing to drink, but food that quenches: eat it, and say so
  const j = c.version >= SIP_V ? juicy(c) : undefined;
  if (j) { const cmd = 'eat ' + call(c, j); return { cmd, keep: true, say: (c.world.phrases('need.juicy')[0] ?? 'You could try: {cmd}.').replace('{it}', 'the ' + j.name).replace('{cmd}', cmd) }; }
  // version 38: a drink sold right here (earn.ts: a shop at work with a drink you can pay for)
  if (c.version >= DIRE_V) for (const h of drinkHooks) { const o = h(c); if (o) return o; }
  // below ground there is no water to walk to: back up toward daylight first
  if (c.pos()[2] < 0) { const up = backWay(c); return up ? { ...up, keep: true, say: undefined } : null; }
  return waterWay(c);
}

/** Version 39: with more that fights in the wild, a room is no place to rest when something that fights lives within
 * roaming reach of it (round 14 rested beside a rats' nest and was bitten awake, again and again). */
export function exposed(c: GameContext): boolean {
  const [x, y, z] = c.pos();
  if (c.world.room(x, y, z).settlement) return false;
  const now = c.clock.now();
  for (let dx = -ROAM_MAX; dx <= ROAM_MAX; dx++) for (let dy = -ROAM_MAX; dy <= ROAM_MAX; dy++) {
    for (const L of c.creatures.lairsAt(x + dx, y + dy, z)) {
      if (!HOSTILE.has(L.def.behaviour) || Math.max(Math.abs(dx), Math.abs(dy)) > L.def.range) continue;
      if (c.creatures.individuals(L.id, L.def, now).length) return true;
    }
  }
  return false;
}
/** How far (in steps) a town the player has seen may be, to be worth walking to before resting. */
export const MEND_TOWN = 12;
/** Version 39: the way toward the nearest town the player has seen, around hazards and anything that fights. */
function townToMend(c: GameContext): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  let best: { x: number; y: number; d: number; name: string } | undefined;
  for (const k of Object.keys(c.player.seen)) {
    const [sx, sy, sz] = k.split(',').map(Number) as [number, number, number];
    const d = Math.max(Math.abs(sx - x), Math.abs(sy - y));
    if (sz !== 0 || d === 0 || d > MEND_TOWN || (best && d >= best.d)) continue;
    const s = c.world.room(sx, sy, 0).settlement;
    if (s) best = { x: sx, y: sy, d, name: s.name };
  }
  if (!best) return null;
  const now = c.clock.now();
  const avoid = (to: [number, number, number]) => !!c.calendar.hazardAt(to[0], to[1], to[2]) || c.creatures.creaturesAt(to[0], to[1], to[2], now).some((k) => HOSTILE.has(k.def.behaviour));
  // (version 44: along one kept route, and a town three or more rooms off is walked to in one go; round 18's runs went
  // sixty steps a tap at a time, the way changing as they went)
  const d = c.version >= ROUTE_V ? routeStep(c, best.x, best.y, avoid) : wayFor(c.version, c.world, x, y, z, best.x, best.y, undefined, avoid);
  if (!d) return null;
  const dir = ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[d]!;
  let cmd = 'go ' + dir;
  if (c.version >= ROUTE_V && best.d >= 3) {
    const e = c.world.places.near(x, y, 1).find((p) => p.type === 'settlement' && p.name === best!.name);
    const go = e && 'travel to ' + e.name.toLowerCase();
    // (a walk just taken there and stopped short goes on a step at a time, so it isn't pressed again and again)
    // (version 47: a journey stops for what it meets on the way, so one stopped short is set off on again; a walk that
    // got nowhere is failed, and that still holds it back)
    const just = c.version < MEND_GO_V && (c.player.recent ?? []).slice(-3).includes(go ?? '');
    if (go && !just && !failed(c, go) && wayFor(c.version, c.world, x, y, z, e.x, e.y)) cmd = go;
  }
  const ph = c.world.phrases('mend.town')[0] ?? 'You are badly hurt, and it isn\'t safe to rest here. {place} is to the {where}. You could try: {cmd}.';
  return { cmd, keep: true, say: ph.replace('{place}', best.name).replace('{where}', compass(best.x - x, best.y - y)).replace('{cmd}', cmd) };
}

/** Version 47: the way to mend in town goes on as a journey after one stopped short. */
export const MEND_GO_V = 47;

/** Version 36: badly hurt (a third of your health or less) with nothing at you, the tap is to rest (or sleep, when tired)
 * until you are two thirds well again. */
dangerHooks.push((c) => {
  if (c.version < OUT_V || !c.player.body || c.player.ended) return null;
  const b = c.player.body, lim = limits(c), m = b as unknown as { mending?: boolean };
  // version 48 (#255): hurt to half or less where every way on that isn't hazardous ground was warned of, mend before
  // going on (round 27 strolled at 8 of 22 into a signed steam jet and died)
  const ringed = c.version >= TRAP_OUT_V && b.hp * 2 <= lim.hp && warnedAround(c);
  if (b.hp * 3 <= lim.hp || ringed) m.mending = true; else if (b.hp * 3 >= lim.hp * 2) m.mending = false;
  if (!m.mending || c.calendar.hazardAt(...c.pos()) || b.thirst >= THIRST_AT || b.hunger >= NEED_MAX - 10) return null;
  // (round 33: a rest that hunger or thirst would cut short at once mends nothing, so food and drink come first; a run
  // rested 66 times in a row at 3 of 22, each rest stopped by hunger)
  if (c.version >= MEND_FED_V && (b.hunger >= MEND_NEED || b.thirst >= MEND_NEED)) return null;
  if (c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour))) return null;
  // version 50: a house of yours within a journey is the place to mend (a night there heals you whole)
  const home = toHouse(c, 'mend');
  if (home) return { ...home, soon: b.hp * 4 };
  // version 39: something that fights lives within reach of here, and a town is near: mend there
  if (c.version >= WILDS_V && exposed(c)) { const o = townToMend(c); if (o) return { ...o, soon: b.hp * 4 }; }
  // (round 34: wounded, medicine carried is the mend: it heals and closes the wound; the offer says rest's limit)
  const med = isWounded(c) ? medicineCarried(c) : undefined;
  const cmd = med ? 'use ' + call(c, med) : b.fatigue >= 25 ? 'sleep' : 'rest';
  if (isWounded(c)) return { cmd, keep: true, soon: b.hp * 4, say: fill(phraseOf(c, 'wound.mend') ?? 'You are badly hurt and wounded: health {hp} of {max}. You could try: {cmd}.', { hp: String(b.hp), max: String(lim.hp), cap: String(woundCap(c)), cmd }) };
  // version 44 (round 17, #98): the offer says how hurt, so "badly hurt" can be weighed
  const ph = c.version >= REST_V ? fill(phraseOf(c, 'mend.health') ?? 'You are badly hurt: health {hp} of {max}. You could try: {cmd}, and mend.', { hp: String(b.hp), max: String(lim.hp), cmd }) : (c.world.phrases('mend')[0] ?? 'You are badly hurt. You could try: {cmd}, and mend.').replace('{cmd}', cmd);
  return { cmd, keep: true, say: ph, ...(c.version >= DIRE_V ? { soon: b.hp * 4 } : {}) };
});

// version 33: what the body asks for is a natural next move (engine/next.ts)
nextHooks.push((c) => {
  if (c.version < NEXT_V || !c.player.body) return null;
  const b = c.player.body, inv = c.inventory();
  if (b.thirst >= 50) {
    if (c.version >= SIP_V ? canDrink(c) : waterHere(c) || inv.some((o) => (o.tags.includes('vessel') && o.tags.includes('water-source')) || c.world.kindDef(o.kind).nourish?.thirst)) return { cmd: 'drink' };
    if (b.thirst >= 60) return { cmd: 'where is water' };
  }
  const food = inv.find((o) => (o.tags.includes('food') || c.world.kindDef(o.kind).nourish?.hunger) && spare(c, o));
  if (b.hunger >= 50 && food) return { cmd: 'eat ' + call(c, food) };
  if (c.lightHere() === 'dark') {
    const lamp = inv.find((o) => (o.tags.includes('light-source') || o.tags.includes('torch')) && !o.tags.includes('fire') && !o.tags.includes('lit'));
    if (lamp && inv.some((o) => o.tags.includes('fire-starter') || o.tags.includes('fire'))) return { cmd: 'light ' + call(c, lamp) };
  }
  if (b.fatigue >= 70) return toHouse(c, 'sleep') ?? { cmd: 'sleep' };
  return null;
});
/** Version 51: tired at your own house, its bed comes first (a job's way out of the door, and the tired offer back to it,
 * went back and forth between the door and the next room). */
export const BED_V = 51;
dangerHooks.push((c) => {
  if (c.version < BED_V || !c.player.body || c.player.ended || c.player.body.fatigue < 70 || !atHouse(c)) return null;
  const b = c.player.body;
  if (b.thirst >= THIRST_AT || b.hunger >= NEED_MAX - 10 || c.calendar.hazardAt(...c.pos())) return null;
  if (c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour))) return null;
  return { cmd: 'sleep', keep: true, say: phraseOf(c, 'house.bed') ?? 'You are tired, and your own bed is here. You could try: sleep.', soon: 500 };
});

export function drink(c: GameContext, _i: Intent): Line[] {
  if (c.version >= 5 && _i.text) {
    const words = _i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
    const o = brewHooks.find?.(c, words);
    if (o) return eat(c, { verb: 'eat', object: words, text: _i.text, raw: 'drink ' + _i.text });
  }
  const fromRoom = waterHere(c);
  if (!v3(c)) {
    if (fromRoom) return say('You drink. The water is cold and clean.');
    return say('There is no water here.');
  }
  const b = ensureLife(c);
  if (fromRoom) { b.thirst = 0; practise(c.registry, c.player, 'survival'); return say('You drink deep. The water is cold and good.'); }
  const flask = c.inventory().find((o) => o.tags.includes('vessel') && o.tags.includes('water-source'));
  if (flask) {
    c.record({ op: 'set', id: flask.id, prop: 'state', value: 'empty' });
    b.thirst = Math.max(0, b.thirst - 60);
    return say('You drink from the ' + flask.name.replace(/^full /, '') + ' until it is empty.');
  }
  const drinkable = c.inventory().find((o) => c.version >= SIP_V ? isDrink(c, o) : c.world.kindDef(o.kind).nourish?.thirst);
  if (drinkable) return eat(c, { verb: 'eat', object: drinkable.name.split(' '), text: drinkable.name, raw: 'drink ' + drinkable.name });
  // version 32: a dead end offers the way on
  if (c.version >= WAY_ON_V) return [{ t: 'text', s: 'There is no water here.' }, { t: 'suggest', s: c.world.phrases('way.water')[0]!, opts: ['where is water'] }];
  return say('There is no water here. Ask someone, or fill a flask where there is.');
}

/** Version 44 (round 17, #98): rest and sleep say how you are after them, and the mend offer says how hurt you are. */
export const REST_V = 44;
/** Version 46 (round 21, #178): one rest mends until whole (at most MEND_ROUNDS rests' worth), stopping when hunger
 * or thirst reaches MEND_NEED. */
export const MEND_V = 46, MEND_ROUNDS = 12, MEND_NEED = 75;
/** Round 33 (generator v51): no rest offered to mend while hunger or thirst would cut it short at once. */
export const MEND_FED_V = 51;
const healthLine = (c: GameContext): Line => {
  const b = ensureLife(c), m = limits(c).hp;
  // (round 34: an open wound is said, with how far rest will mend you)
  if (isWounded(c) && b.hp < m) return { t: 'dim', s: fill(phraseOf(c, 'wound.health') ?? 'Health {hp} of {max}, and wounded.', { hp: String(b.hp), max: String(m), cap: String(woundCap(c)) }) };
  return { t: 'dim', s: 'Health ' + b.hp + ' of ' + m + (b.hp >= m ? ', whole again.' : '.') };
};

/** Version 50 (purchases that change play): the nearest house of the player's (systems/homes.ts), to sleep and mend in. */
export const houseHooks: ((c: GameContext) => { at: string; town: string; d: number } | null)[] = [];
export const HOUSE_REST_V = 50;
const houseOf = (c: GameContext) => { for (const h of houseHooks) { const r = h(c); if (r) return r; } return null; };
/** The way to a house of yours within a journey, to sleep and mend in (version 50), when a walk can go there. */
function toHouse(c: GameContext, why: 'mend' | 'sleep'): Offer | null {
  if (c.version < HOUSE_REST_V || c.pos()[2] !== 0) return null;
  const h = houseOf(c);
  // (badly hurt, only as near as a town would be walked to, MEND_TOWN; tired, within a journey)
  if (!h || h.d === 0 || h.d > (why === 'mend' ? MEND_TOWN : WALK_REACH_HOUSE)) return null;
  const [x, y] = h.at.split(',').map(Number) as [number, number];
  if (!routeStep(c, x, y) || failed(c, 'travel to my house')) return null;
  const ph = c.world.phrases('house.' + why)[0] ?? 'Your house in {town} is {n} rooms off. You could try: travel to my house.';
  return { cmd: 'travel to my house', keep: true, say: fill(ph, { town: h.town, n: String(h.d) }) };
}
/** How far (rooms) a house of yours may be to be offered to sleep or mend in. */
export const WALK_REACH_HOUSE = 24;
const atHouse = (c: GameContext) => c.version >= HOUSE_REST_V && houseOf(c)?.d === 0 && houseOf(c)?.at === c.key();

export function sleep(c: GameContext, deep: boolean): Line[] {
  if (!v3(c)) return say('Time passes.');
  const b = ensureLife(c), lim = limits(c);
  if (c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour))) return say('Not with danger this close.');
  if (deep && b.fatigue < 25) return say('You are not tired enough to sleep.');
  if (deep && vowed(c, 'sleep-out') && !sheltered(c)) return say('Your vow keeps you from sleeping in the open.');
  const outdoors = !sheltered(c);
  if (deep) {
    b.fatigue = 0; b.stamina = lim.stamina; b.focus = lim.focus;
    heal(c, 6);
    b.hunger = Math.min(NEED_MAX, b.hunger + 8);
    b.thirst = Math.min(NEED_MAX, b.thirst + 10);
    c.player.turn += 8;
    // (check 51f: when a sleep was slept, for what counts nights: systems/acts.ts)
    (b as { slept?: number }).slept = c.player.turn;
    // version 50: a night in your own house heals you whole
    const home = atHouse(c);
    if (home) b.hp = lim.hp;
    const out: Line[] = [{ t: 'text', s: home ? phraseOf(c, 'house.slept') ?? 'You sleep in your own bed.' : 'You sleep' + (outdoors ? ' rough, under the open sky' : '') + '.' }];
    // (round 34: a night's sleep closes a wound)
    out.push(...closeWound(c, 'sleep'));
    const dream = (c.version >= 4 ? pastDream(c) : null) ?? dreamOf(c);
    if (dream) out.push({ t: 'dim', s: dream });
    // version 44 (round 17, #98): waking says how you are, and doesn't call a badly hurt body only rested
    if (c.version >= REST_V) return [...out, { t: 'text', s: b.hp * 3 <= lim.hp ? phraseOf(c, 'sleep.hurt') ?? 'You wake rested, though still badly hurt.' : 'You wake rested.' }, healthLine(c)];
    out.push({ t: 'text', s: 'You wake rested.' });
    return out;
  }
  // version 46 (round 21, #178): hurt, one rest mends until whole, at most MEND_ROUNDS rests' worth, each costing its
  // hunger and thirst, and stops early when either grows pressing; the health is said once at the end
  // (round 34: an open wound lets rest mend only to woundCap; at it, a rest only rests)
  const top = woundCap(c);
  if (c.version >= MEND_V && b.hp < top) {
    let n = 0;
    while (n < MEND_ROUNDS && b.hp < top && b.hunger < MEND_NEED && b.thirst < MEND_NEED) {
      b.fatigue = Math.max(0, b.fatigue - 15);
      b.stamina = Math.min(lim.stamina, b.stamina + 4);
      heal(c, 1);
      c.player.turn += 2;
      if (++n % 3 === 0) { b.hunger = Math.min(NEED_MAX, b.hunger + 1); b.thirst = Math.min(NEED_MAX, b.thirst + 1); }
    }
    const why = b.hp >= top ? null : b.thirst >= MEND_NEED ? 'rest.thirst' : b.hunger >= MEND_NEED ? 'rest.hunger' : null;
    const out: Line[] = [{ t: 'text', s: n > 1 ? phraseOf(c, 'rest.long') ?? 'You rest a good while.' : 'You rest a while.' }];
    if (why) out.push({ t: 'dim', s: phraseOf(c, why) ?? 'You stop resting.' });
    return [...out, healthLine(c)];
  }
  b.fatigue = Math.max(0, b.fatigue - 15);
  b.stamina = Math.min(lim.stamina, b.stamina + 4);
  if (b.hp < top) heal(c, 1);
  c.player.turn += 2;
  if (c.version >= REST_V) return [{ t: 'text', s: 'You rest a while.' }, healthLine(c)];
  return say('You rest a while.');
}

/** Dreams are made from lore near where you sleep: a history event, or a place you have not been. */
function dreamOf(c: GameContext): string | null {
  const [x, y] = c.pos();
  const R = c.world.regionOf(x, y);
  const hs = c.world.places.history(R.v).slice().sort((a, b) => Math.max(Math.abs(a.rx - R.rx), Math.abs(a.ry - R.ry)) - Math.max(Math.abs(b.rx - R.rx), Math.abs(b.ry - R.ry)));
  const r = c.world.streamFor('dream', c.player.id, 'turn:' + c.player.turn);
  // (version 44, issue #88: a dream of the past already dreamt gives way to a place not yet seen)
  if (hs.length && r() < 0.6 && !(c.version >= ECHO_V && c.player.known?.['hist:' + hs[0]!.id])) { const h = hs[0]!; c.learn(['hist:' + h.id]); return 'You dream that ' + h.text + ', long ago.'; }
  const near = c.world.places.near(x, y, 2).filter((e) => e.d > 0 && !c.player.known?.[e.id]);
  if (near.length) { const e = pick(r, near); return 'You dream of ' + e.name + ', though you have never been there.'; }
  return null;
}

export function status(c: GameContext): Line[] {
  if (!v3(c)) return say('You feel well enough.');
  const b = ensureLife(c), lim = limits(c), st = stats(c), p = c.player, reg = c.registry;
  const out: Line[] = [];
  const O = p.origin ? reg.get('origins', p.origin) : undefined, Ro = p.role ? reg.get('roles', p.role) : undefined;
  const vows = (p.vows ?? []).length ? ' Vows: ' + list(p.vows!) + '.' : '';
  if (c.version >= LOOKS_V) {
    // version 6: no calling until you take one, and no face until you see it
    const calling = !p.role || p.role === 'drifter' ? 'with no calling yet' : 'a ' + ((Ro as { word?: string })?.word ?? p.role);
    const face = !p.look ? '' : p.look.seen ? ' You are ' + faceOf(c, p.look) + '.' : ' You have not seen your own face yet.';
    // version 26: an origin named by a noun reads "a wayfarer", not "wayfarer"
    const ow = (O as { word?: string })?.word ?? 'nobody in particular';
    const word = c.version >= 26 && !ow.includes('-') && !ow.includes(' ') && /(?:er|ant)$/.test(ow) ? 'a ' + ow : ow;
    out.push({ t: 'text', s: 'You are ' + word + ', ' + calling + '.' + face + vows });
  } else out.push({ t: 'text', s: 'You are ' + ((O as { word?: string })?.word ?? 'nobody in particular') + ', a ' + ((Ro as { word?: string })?.word ?? 'drifter') + '.' + vows });
  out.push({ t: 'text', s: 'Health ' + b.hp + ' of ' + lim.hp + ', stamina ' + b.stamina + ' of ' + lim.stamina + ', focus ' + b.focus + ' of ' + lim.focus + '.' });
  // (round 34: an open wound, and how far rest will mend you until it is closed)
  if (isWounded(c)) out.push({ t: 'text', s: fill(phraseOf(c, 'wound.status') ?? 'You carry an open wound.', { cap: String(woundCap(c)) }) });
  const needs = [needWord(b.hunger, ['fed', 'peckish', 'hungry', 'starving']), needWord(b.thirst, ['watered', 'thirsty', 'parched', 'desperate for water']), needWord(b.fatigue, ['fresh', 'weary', 'tired', 'exhausted'])];
  if (b.cold >= 30) needs.push(b.cold >= 60 ? 'freezing' : 'cold');
  out.push({ t: 'text', s: cap(list(needs)) + '.' });
  // version 31: an illness shows here, with what would ease it
  const ill = c.version >= ILL_SHOWN_V ? playerIllness(c) : null;
  if (ill) out.push({ t: 'text', s: 'You are sick with ' + theWord(ill.word) + '. ' + (ill.cure.includes('medicine') ? 'Medicine would ease it: a healer or a herbalist may have some.' : 'Something ' + list(ill.cure) + ' would ease it.') });
  out.push({ t: 'dim', s: 'Body ' + st.body + ', mind ' + st.mind + ', will ' + st.will + ', reflex ' + st.reflex + ', presence ' + st.presence + '.' });
  const sk = reg.all('skills').map((s) => ({ s, l: skillLevel(reg, p, s.id) })).filter((x) => x.l > 0);
  if (sk.length) out.push({ t: 'dim', s: 'Skills: ' + list(sk.map((x) => (x.s as { word?: string }).word + ' ' + x.l)) + '.' });
  const purse = c.store.purse(playerAccount(p.id));
  const coins = Object.entries(purse).map(([cur, n]) => money(n, cur));
  // version 46 (#100): more than one kind of coin is one sum here, with the coin it is made of (the largest three)
  if (c.version >= PURSE_V && coins.length > 1) {
    const top = Object.entries(purse).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]), more = top.length - 3;
    out.push({ t: 'dim', s: purseTold(c, 'purse.status').replace('{coins}', more > 0 ? top.slice(0, 3).map(([cur, n]) => money(n, cur)).join(', ') + ' and ' + more + ' other kinds of coin' : list(top.map(([cur, n]) => money(n, cur)))) });
  } else out.push({ t: 'dim', s: 'Purse: ' + (coins.length ? list(coins) : 'empty') + '.' });
  // version 46 (#101): what you are saving for, and how far off it is
  const sv = savingFor(c);
  if (sv) out.push({ t: 'dim', s: fill(phraseOf(c, sv.have >= sv.price ? 'save.status.ready' : 'save.status') ?? 'Saving for the {name}: {have} of {price}.', { name: sv.name, have: money(Math.min(sv.have, sv.price), sv.cur), price: money(sv.price, sv.cur), who: sv.who }) });
  if ((p.scars ?? []).length) out.push({ t: 'dim', s: 'Marked: ' + list(p.scars!) + '.' });
  void currencyOf;
  return out;
}

function journal(c: GameContext, i: Intent): Line[] {
  ensureLife(c);
  const j = c.player.journal ?? [];
  if (!j.length) return say('Your journal is empty.');
  const n = /\ball\b/i.test(i.text) ? 40 : 8;
  const out: Line[] = [{ t: 'title', s: 'Your story so far' }];
  if (c.player.journalFolded) out.push({ t: 'dim', s: '(' + c.player.journalFolded + ' older entries are folded away.)' });
  for (const e of j.slice(-n)) out.push({ t: 'text', s: e.text });
  if (j.length > n) out.push({ t: 'dim', s: 'Type journal all to read further back.' });
  return out;
}

export const survivalSystem: System = {
  id: 'survival',
  description: 'Needs, weather on the skin, hazard zones, sleep, status and the journal (stage 3).',
  actions: {
    sleep: (c) => sleep(c, true),
    status: (c) => status(c),
    journal: (c, i) => journal(c, i),
  },
  tick,
  describe,
  present: flaskAtStart,
};

/** Version 38 (round 14): every newcomer wakes with a full flask, made once by key, and a flask that is empty or
 * dry is offered a fill wherever there is water. Round 14's players set out with nothing to drink and died of thirst
 * walking to water they had passed. */
export const FLASK_V = 38;
/** Version 48 (#167): "the stoppered flask is empty", not "the empty stoppered flask is empty". */
export const KIT_NAME_V = 48;
function unstated(c: GameContext, o: Thing): string {
  const w = c.registry.get<{ id: string; word?: string }>('states', String(c.store.prop(o.id, 'state') ?? ''))?.word;
  return w && o.name.startsWith(w + ' ') ? o.name.slice(w.length + 1) : o.name;
}
function flaskAtStart(c: GameContext): Line[] {
  if (c.version < FLASK_V || (c.player.turn ?? 0) > 2 || !c.registry.get('kinds', 'flask')) return [];
  const id = 'flask:' + c.player.id;
  if (c.store.spawn(id)) return [];
  c.record({ op: 'spawn', id, kind: 'flask', at: c.key(), v: c.version, source: 'faucet:start' });
  c.record({ op: 'set', id, prop: 'state', value: 'full' });
  c.transfer(id, c.key(), c.invKey);
  return [];
}
readyHooks.push((c) => {
  if (c.version < FLASK_V || !c.player.body || !waterHere(c)) return null;
  const dry = c.inventory().find((o) => o.tags.includes('vessel') && !o.tags.includes('water-source') && !o.tags.includes('vessel-brew') && c.store.prop(o.id, 'state') !== 'full');
  if (!dry) return null;
  const cmd = 'fill ' + call(c, dry);
  return { cmd, say: (c.world.phrases('kit.fill')[0] ?? 'You could try: {cmd}.').replace('{it}', 'the ' + (c.version >= KIT_NAME_V ? unstated(c, dry) : dry.name)).replace('{cmd}', cmd) };
});

/** Round 34: medicine carried that `use` would take (it heals and closes a wound), never what a job waits for. */
function medicineCarried(c: GameContext): Thing | undefined {
  return c.inventory().find((o) => o.tags.includes('medicine') && !!c.world.kindDef(o.kind).nourish?.heal && spare(c, o));
}
// round 34 (danger with teeth): a wound still open once rest has done what it can: medicine carried, else a night's
// sleep when tired enough for one (a shop's medicine is offered by systems/earn.ts)
readyHooks.push((c) => {
  if (!isWounded(c) || !c.player.body || c.player.ended || beset(c) || c.calendar.hazardAt(...c.pos())) return null;
  const b = c.player.body;
  if (b.hp * 3 <= limits(c).hp) return null;
  const med = medicineCarried(c);
  if (med) { const cmd = 'use ' + call(c, med); return { cmd, say: fill(phraseOf(c, 'wound.dress') ?? 'You could try: {cmd}.', { it: 'the ' + med.name, cmd }) }; }
  if (b.fatigue < 25 || failed(c, 'sleep') || c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour))) return null;
  if (vowed(c, 'sleep-out') && !sheltered(c)) return null;
  return { cmd: 'sleep', say: fill(phraseOf(c, 'wound.sleep') ?? 'You could try: {cmd}.', { cmd: 'sleep' }) };
});

// version 44 (round 17, #94): standing at your own grave with things still in it, take them back
readyHooks.push((c) => {
  if (c.version < GRAVE_V || beset(c)) return null;
  const g = c.roomThings(c.key()).find((o) => ownGrave(c, o) && c.contentsOf(o).length);
  if (!g) return null;
  const cmd = 'take all from ' + call(c, g);
  return { cmd, say: fill(phraseOf(c, 'grave.yours') ?? 'Your grave is here, with what you carried. You could try: {cmd}.', { cmd }) };
});

// version 50 (#151): your grave a few rooms off with things still in it: the way back to it (once the place you fell
// is safe to go back to: offerToward keeps away from it for a while)
nextHooks.push((c) => {
  if (c.version < GRAVE_WAY_V || beset(c) || c.pos()[2] !== 0) return null;
  const n = c.player.deaths ?? 0;
  if (!n) return null;
  const id = 'grave:' + c.player.id + ':' + n, at = c.store.spawn(id)?.at;
  if (!at || at === c.key()) return null;
  const [gx, gy, gz] = at.split(',').map(Number) as [number, number, number], [x, y] = c.pos();
  if (gz !== 0 || Math.max(Math.abs(gx - x), Math.abs(gy - y)) > GRAVE_NEAR) return null;
  const g = c.roomThings(at).find((o) => ownGrave(c, o));
  if (!g || !c.contentsOf(g).length) return null;
  return offerToward(c, { id: 'grave', name: 'your grave', x: gx, y: gy, type: 'grave' }, phraseOf(c, 'grave.near') ?? 'Your grave is near, with what you carried.');
});
/** Version 50 (#151): how near (rooms) your grave may be to be offered the way back to. */
export const GRAVE_WAY_V = 50, GRAVE_NEAR = 8;

export { journalAdd };
export type { HistoryDef };
