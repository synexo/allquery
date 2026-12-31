/**
 * Toward a 10 out of 10 over 5,000 turns, item 3: the story sends you below (generator v51).
 *
 * The 5,000-turn run spent 88 turns below ground, never deeper than the second level, and its lowest health was 20%:
 * there was no danger worth the name. Dungeons and their hoards (stage 9) were there all along; nothing led to them.
 *
 * Now, in the middle game, once every DEEP_TURNS turns, the people of a town the player is in talk of the nearest
 * dungeon whose hoard they haven't reached (`deep.told`: in this region or the next, or one the player has walked in within
 * DEEP_FAR, so nothing new is pinned): how deep it goes, and that something guards the hoard. The place
 * is learned, and from then the way to it is among the places to head for (a `towardHooks` entry, and a `walkHooks` one so
 * a journey there is a journey), the stairs down are offered at its mouth while the player carries a light and is fit
 * (`DEEP_FIT` of their health), and below, the way along each level to its stairs, and on the last level to the hoard, is
 * offered, step by step along the level's own links. Badly hurt (`DEEP_BACK`), the delve is set aside and the way up is
 * offered. Reaching the hoard is dungeons.ts's `delve` deed, as it always was; the hoard and its guardian are what the
 * world already drew. Nothing here changes a creature (Nemesis rules): the guardian is fought as any creature is.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { walkHooks } from '../engine/game.js';
import { readyHooks, towardHooks, nextHooks, backWay, carriesLight, isParked, foeHere, nearFell, offerToward, unsafe, call, failed, type Offer } from '../engine/next.js';
import { compass, fill } from '../engine/text.js';
import { limits, ownGrave } from '../engine/life.js';
import { HOSTILE } from '../engine/creatures.js';
import { odds } from './combat.js';
import { linkKey } from '../engine/dungeons.js';
import { isLocked } from './gear.js';
import { pastDoorHooks } from './dungeons.js';
import { backHome } from './quests.js';

export const DEEP_V = 51;
/** The odds at which a delve goes on past a lair: it would be beaten, and on the way out too. */
export const PASS_ODDS = 0.8;
/** The first turn a delve may be told of, the turns between, how near the dungeon must be, and the health to go and turn back. */
/** Round 34: no way down at the mouth while the delve's region below is parked. */
export const MOUTH_PARK_V = 51;
export const DEEP_START = 500, DEEP_TURNS = 450, DEEP_RETRY = 60, DEEP_NEAR = 1, DEEP_FAR = 3, DEEP_FIT = 0.7, DEEP_BACK = 0.35;

export interface Deep { id: string; name: string; rx: number; ry: number; x: number; y: number; depth: number; turn: number; done?: boolean; back?: boolean }
interface DeepState { now?: Deep; last?: number; reached?: string[]; tried?: string[]; /** Version 51 (bugs33): the hoard reached, while something of it is left to take. */ loot?: { id: string; at: string; turn: number; picks?: number; lastPick?: number } }
const st = (c: GameContext): DeepState => ((c.player as { deep?: DeepState }).deep ??= {});
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const DIRWORD: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
const fit = (c: GameContext, share: number) => { const b = c.player.body; return !!b && b.hp >= share * limits(c).hp; };

/** The first step from `from` to `to` along a level's own links (through an open door), or null. */
function along(c: GameContext, L: { cells: Set<string>; links: Set<string>; door: [string, string] | null }, z: number, from: string, to: string): string | null {
  if (from === to) return null;
  const door = L.door ? c.world.object(L.door[0] + ',' + z + '#dd') : null;
  const shut = L.door && (!door || isLocked(c, door)) ? linkKey(L.door[0], L.door[1]) : '';
  const first = new Map<string, string>([[from, '']]), q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]!.split(',').map(Number) as [number, number];
    for (const [dx, dy, d] of [[0, 1, 'n'], [0, -1, 's'], [1, 0, 'e'], [-1, 0, 'w']] as const) {
      const t = (x + dx) + ',' + (y + dy), k = linkKey(q[i]!, t);
      if (!L.cells.has(t) || !L.links.has(k) || k === shut || first.has(t)) continue;
      const f = first.get(q[i]!) || d;
      if (t === to) return f;
      first.set(t, f); q.push(t);
    }
  }
  return null;
}

/** A delve given up (no way on along a level, a round below parked, its days gone): not told of again. */
function giveUp(c: GameContext): void {
  const s = st(c);
  if (!s.now) return;
  (s.tried ??= []).push(s.now.id);
  delete s.now; s.last = c.player.turn ?? 0;
}
// a delve to this dungeon is a reason to get past its door (the key, the unlock: dungeons.ts)
pastDoorHooks.push((c, rx, ry) => { const d = st(c).now; return c.version >= DEEP_V && !!d && !d.back && d.rx === rx && d.ry === ry && !jobFirst(c); });
/** In the tick: a town talks of the nearest dungeon not yet delved; the delve ends at its hoard. */
function tick(c: GameContext): Line[] {
  if (c.version < DEEP_V) return [];
  const s = st(c), [x, y, z] = c.pos(), t = c.player.turn ?? 0, rm = c.world.room(x, y, z);
  if (s.now && rm.dungeon?.hoard && rm.dungeon.id === s.now.id) {
    (s.reached ??= []).push(s.now.id);
    if (c.version >= HOARD_TAKE_V) s.loot = { id: s.now.id, at: c.key(), turn: t };
    const name = s.now.name;
    delete s.now; s.last = t;
    return [{ t: 'event', s: phrase(c, 'deep.reached', { name }) }];
  }
  if (s.now && t - s.now.turn > DEEP_TURNS * 2) giveUp(c);
  if (s.now || z !== 0 || !rm.settlement || t < DEEP_START || t - (s.last ?? -1e9) < DEEP_TURNS || !fit(c, DEEP_FIT)) return [];
  const [rx, ry] = c.world.regionCoords(x, y);
  let best: Deep | null = null, bd = 1e9;
  const walked = new Set<string>();
  for (const k of Object.keys(c.player.seen ?? {})) { const [a, b] = k.split(',').map(Number) as [number, number]; walked.add(c.world.regionCoords(a, b).join(',')); }
  for (let dx = -DEEP_FAR; dx <= DEEP_FAR; dx++) for (let dy = -DEEP_FAR; dy <= DEEP_FAR; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) > DEEP_NEAR && !walked.has((rx + dx) + ',' + (ry + dy))) continue;
    const D = c.world.dungeons.inRegion(rx + dx, ry + dy);
    if (!D || (s.reached ?? []).includes(D.id) || (s.tried ?? []).includes(D.id)) continue;
    const d = Math.max(Math.abs(D.x - x), Math.abs(D.y - y));
    if (d < bd) { bd = d; best = { id: D.id, name: D.name, rx: rx + dx, ry: ry + dy, x: D.x, y: D.y, depth: D.depth, turn: t }; }
  }
  if (!best) { s.last = t - DEEP_TURNS + DEEP_RETRY; return []; }
  s.last = t;
  s.now = best;
  c.learn(['dg:' + best.id]);
  return [{ t: 'event', s: phrase(c, 'deep.told', { town: rm.settlement.name, name: best.name, dir: compass(best.x - x, best.y - y), depth: String(best.depth) }) }];
}

/** Round 34 (systems/spine.ts): a late spine hands its source to the delve (the dungeon it grows out of), reads what was
 * reached or given up, and words the way there in its own terms (`deepSayHooks`: the delve's id and 'way' or 'down',
 * or null to keep the delve's own words). */
export function deepFor(c: GameContext, D: { id: string; name: string; rx: number; ry: number; x: number; y: number; depth: number }): void {
  const s = st(c);
  if (s.now?.id === D.id) { s.now.turn = c.player.turn ?? 0; return; }
  s.now = { id: D.id, name: D.name, rx: D.rx, ry: D.ry, x: D.x, y: D.y, depth: D.depth, turn: c.player.turn ?? 0 };
  c.learn(['dg:' + D.id]);
}
export const deepRecord = (c: GameContext): { now?: string; reached: string[]; tried: string[] } => { const s = st(c); return { now: s.now?.id, reached: s.reached ?? [], tried: s.tried ?? [] }; };
/** A delve given up, opened again (the spine, once, a while later: the player may be stronger now). */
export function deepRetry(c: GameContext, id: string): void { const s = st(c); if (s.tried) s.tried = s.tried.filter((x) => x !== id); }
export const deepNow = (c: GameContext): Readonly<Deep> | undefined => st(c).now;
export const deepSayHooks: ((c: GameContext, id: string, at: 'way' | 'down') => string | false | null)[] = [];
/** The words for the way there or down, or false when the way there is not to be offered now (it would only be walked
 * back from: the spine knows the mouth was just stood at with nothing to take the player down). */
const deepSay = (c: GameContext, id: string, at: 'way' | 'down'): string | false | null => { for (const h of deepSayHooks) { const w = h(c, id, at); if (w !== null) return w; } return null; };
// the dungeon told of, as somewhere a walk sets off for
walkHooks.push((c) => { const d = st(c).now; return c.version >= DEEP_V && d && !d.back ? [{ name: d.name, at: d.x + ',' + d.y + ',0' }] : []; });
// on the surface, the way to it, when nothing more pressing is on
towardHooks.push((c): Offer | null => {
  const d = st(c).now, [x, y, z] = c.pos();
  if (c.version < DEEP_V || !d || d.back || z !== 0 || (x === d.x && y === d.y) || !fit(c, DEEP_FIT)) return null;
  const cmd = 'travel to ' + d.name.toLowerCase(), said = deepSay(c, d.id, 'way');
  if (said === false) return null;
  return { cmd, to: d.name, say: (said || phrase(c, 'deep.way', { name: d.name, dir: compass(d.x - x, d.y - y) })) + ' You could try: ' + cmd + '.' };
});
/** A job leads instead: one only left to take home, or one whose place lies below in this region (the two would pull the
 * player up and down one stair: check 51f). */
export function jobFirst(c: GameContext): boolean {
  const [x, y] = c.pos(), r = c.world.regionCoords(x, y).join(',');
  return (c.player.quests ?? []).some((q) => q.state === 'open' && (backHome(c, q) || (!!q.target && Number(q.target.split(',')[2]) < 0 && c.world.regionCoords(...(q.target.split(',').map(Number) as [number, number])).join(',') === r)));
}
// at its mouth and below: down, along each level to its stairs, and at last to the hoard; badly hurt, back up
readyHooks.push((c): Offer | null => {
  const s = st(c), d = s.now, [x, y, z] = c.pos();
  if (c.version < DEEP_V || !d || jobFirst(c)) return null;
  if (z === 0) {
    if (x !== d.x || y !== d.y) return null;
    // (round 34: gone round below and led out, the way down isn't offered again at once: a run went down and up one stair
    // five times, between this offer and the way out of the round)
    if (c.version >= MOUTH_PARK_V && isParked(c, 'below:' + d.rx + ',' + d.ry)) return null;
    if (d.back) { if (fit(c, DEEP_FIT)) delete d.back; return null; }
    if (!carriesLight(c)) return null;
    if (!fit(c, DEEP_FIT)) return null;
    return { cmd: 'go down', keep: true, say: (deepSay(c, d.id, 'down') || phrase(c, 'deep.down', { name: d.name, depth: String(d.depth) })) + ' You could try: go down.' };
  }
  const rm = c.world.room(x, y, z);
  if (rm.dungeon?.id !== d.id) return null;
  // (gone round below, or the way set aside past something that would fight: the delve is over; the way out leads)
  if (isParked(c, 'below:' + d.rx + ',' + d.ry)) { giveUp(c); return null; }
  if (!fit(c, DEEP_BACK) || d.back) {
    d.back = true;
    const o = backWay(c);
    return o ? { ...o, keep: true, say: phrase(c, 'deep.back', { name: d.name, cmd: o.cmd }) } : null;
  }
  const dg = c.world.dungeons.at(x, y, z);
  if (!dg) return null;
  const L = dg.L, here = x + ',' + y;
  if (L.down === here) return { cmd: 'go down', keep: true, say: phrase(c, 'deep.on', { level: String(rm.dungeon.level + 1) }) + ' You could try: go down.' };
  const goal = L.hoard ?? L.down;
  if (!goal) return null;
  const step = along(c, L, z, here, goal);
  // (no way along: the door's key is the way, and dungeons.ts leads to it; with no door, the delve is over)
  if (!step) { if (!L.door) giveUp(c); return null; }
  // (never on past a lair that would fight, short of the hoard itself: what is passed on the way in must be passed again on
  // the way out, and a bog lurker passed so kept a player between it and the hoard's guardians until thirst)
  const [dx, dy] = ({ n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] } as Record<string, [number, number]>)[step]!;
  // (second plan, item 3: a lair the player would surely beat is gone on past; the fight is part of the delve)
  if ((x + dx) + ',' + (y + dy) !== L.hoard && c.creatures.creaturesAt(x + dx, y + dy, z, c.clock.now()).some((k) => HOSTILE.has(k.def.behaviour) && (odds(c, k) ?? 0) < PASS_ODDS)) { giveUp(c); return null; }
  const cmd = 'go ' + DIRWORD[step];
  return { cmd, keep: true, say: phrase(c, L.hoard ? 'deep.hoard' : 'deep.stairs', { dir: DIRWORD[step]! }) + ' You could try: ' + cmd + '.' };
});

/** Version 51 (bugs33, #4): the hoard reached, what it holds is offered to take (what lies in its room, then its chest opened
 * and what is in it), and below on its level, fit and with nothing at you, the way back to it, for HOARD_TURNS turns. A run reached
 * the hoard in a fight, backed off badly hurt, mended and was led out: its star chart and torc were never offered. */
export const HOARD_TAKE_V = 51, HOARD_TURNS = 200;
/** Tries at a locked hoard chest's lock with a pick before it is left be. */
export const HOARD_PICKS = 3;
function hoardLeft(c: GameContext, l: { at: string; picks?: number }): { cmd: string } | null {
  const at = l.at, here = c.roomThings(at), chest = here.find((o) => o.id === at + '#dt');
  const loose = here.filter((o) => o.id.startsWith(at + '#dl.') && o.portable);
  if (loose.length) return { cmd: 'take ' + call(c, loose[0]!) };
  if (!chest || !c.contentsOf(chest).length) return null;
  // (the chest opened first: a closed one refuses the take; a locked one, unlocked with its key or a pick, a few tries)
  if (isLocked(c, chest)) {
    const K = c.world.kindDef(chest.kind).lock, inv = c.inventory();
    const can = !!K && (inv.some((t) => t.tags.includes(K.key)) || inv.some((t) => t.tags.includes('lockpick')) && (l.picks ?? 0) < HOARD_PICKS);
    return can ? { cmd: 'unlock ' + call(c, chest) } : null;
  }
  return { cmd: (c.isOpen(chest) ? 'take all from ' : 'open ') + call(c, chest) };
}
readyHooks.push((c): Offer | null => {
  const s = st(c), l = s.loot, [x, y, z] = c.pos();
  if (c.version < HOARD_TAKE_V || !l) return null;
  const [hx, hy, hz] = l.at.split(',').map(Number) as [number, number, number];
  // (a try at the chest's lock just made counts toward the few it gets)
  if (/^unlock /.test((c.player.recent ?? []).slice(-1)[0] ?? '') && c.key() === l.at && l.lastPick !== c.player.turn) { l.picks = (l.picks ?? 0) + 1; l.lastPick = c.player.turn; }
  const left = hoardLeft(c, l);
  const over = (c.player.turn ?? 0) - l.turn > HOARD_TURNS;
  // (taken, out in the open again, or a while gone by: the hoard is done with)
  if (!left || z === 0 || over || failed(c, left.cmd)) { delete s.loot; return null; }
  if (z !== hz) return null;
  if (foeHere(c) === 'on') return null;
  if (c.key() === l.at) return { cmd: left.cmd, keep: true, say: phrase(c, 'deep.loot.take', { cmd: left.cmd }) };
  const here = c.world.dungeons.at(x, y, z);
  if (!here || here.D.id !== l.id || !fit(c, DEEP_FIT) || unsafe(c, [hx, hy, hz])) return null;
  const step = along(c, here.L, z, x + ',' + y, hx + ',' + hy);
  if (!step) return null;
  const [dx, dy] = ({ n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] } as Record<string, [number, number]>)[step]!;
  const to: [number, number, number] = [x + dx, y + dy, z];
  if (c.calendar.hazardAt(...to) || unsafe(c, to)) return null;
  const cmd = 'go ' + DIRWORD[step];
  return { cmd, keep: true, say: phrase(c, 'deep.loot.way', { dir: DIRWORD[step]!, cmd }) };
});

/** Version 51 (bugs33, #3): your grave below ground in a dungeon, still holding what you carried, is offered the way back to,
 * as one on the surface is (survival.ts, GRAVE_WAY_V): from within GRAVE_BELOW_NEAR rooms of its mouth, down the stairs
 * and along each level's own links, only with a light, fit (GRAVE_FIT of your health), nothing at you, the place you fell
 * left a while (nearFell), and no step (nor the grave's own room) into a fight you would likely lose (unsafe). A death on
 * a barrow's third level left the whole pack there for good: the way back was offered only for a grave above ground. */
export const GRAVE_BELOW_V = 51, GRAVE_BELOW_NEAR = 16, GRAVE_FIT = 0.7;
nextHooks.push((c): Offer | null => {
  const n = c.player.deaths ?? 0;
  if (c.version < GRAVE_BELOW_V || !n || foeHere(c) === 'on') return null;
  const at = c.store.spawn('grave:' + c.player.id + ':' + n)?.at;
  if (!at || at === c.key()) return null;
  const [gx, gy, gz] = at.split(',').map(Number) as [number, number, number];
  if (gz >= 0) return null;
  const g = c.roomThings(at).find((o) => ownGrave(c, o));
  const dg = g && c.contentsOf(g).length ? c.world.dungeons.at(gx, gy, gz) : null;
  if (!dg || !carriesLight(c) || !fit(c, GRAVE_FIT) || nearFell(c, gx, gy) || unsafe(c, [gx, gy, gz])) return null;
  const [x, y, z] = c.pos(), D = dg.D, levels = String(-gz);
  if (z === 0) {
    if (Math.max(Math.abs(D.x - x), Math.abs(D.y - y)) > GRAVE_BELOW_NEAR) return null;
    if (x === D.x && y === D.y) return { cmd: 'go down', keep: true, say: phrase(c, 'grave.below.down', { name: D.name, depth: levels, cmd: 'go down' }) };
    // (by the dungeon's own place in the index, so a journey there is a journey)
    const pl = c.world.places.near(x, y, 1).find((e) => e.id.startsWith('dg:') && e.x === D.x && e.y === D.y);
    return offerToward(c, { id: pl?.id ?? 'dg:' + D.id, name: D.name, x: D.x, y: D.y, type: 'landmark' }, phrase(c, 'grave.below', { name: D.name, depth: levels }));
  }
  const here = c.world.dungeons.at(x, y, z);
  if (!here || here.D.id !== D.id || z < gz) return null;
  const cell = x + ',' + y, goal = z === gz ? gx + ',' + gy : here.L.down;
  if (!goal) return null;
  if (cell === goal) return { cmd: 'go down', keep: true, say: phrase(c, 'grave.below.on', { cmd: 'go down' }) };
  const step = along(c, here.L, z, cell, goal);
  if (!step) return null;
  const [dx, dy] = ({ n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] } as Record<string, [number, number]>)[step]!;
  const to: [number, number, number] = [x + dx, y + dy, z];
  if (c.calendar.hazardAt(...to) || unsafe(c, to)) return null;
  const cmd = 'go ' + DIRWORD[step];
  return { cmd, keep: true, say: phrase(c, 'grave.below.on', { cmd }) };
});

export const delvesSystem: System = {
  id: 'delves',
  description: 'The story sends you below (version 51): a town talks of a dungeon\'s hoard, and the way down and along to it is offered.',
  tick: (c) => tick(c),
};
