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
import { readyHooks, towardHooks, backWay, carriesLight, isParked, type Offer } from '../engine/next.js';
import { compass, fill } from '../engine/text.js';
import { limits } from '../engine/life.js';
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
export const DEEP_START = 500, DEEP_TURNS = 450, DEEP_RETRY = 60, DEEP_NEAR = 1, DEEP_FAR = 3, DEEP_FIT = 0.7, DEEP_BACK = 0.35;

interface Deep { id: string; name: string; rx: number; ry: number; x: number; y: number; depth: number; turn: number; done?: boolean; back?: boolean }
interface DeepState { now?: Deep; last?: number; reached?: string[]; tried?: string[] }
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

// the dungeon told of, as somewhere a walk sets off for
walkHooks.push((c) => { const d = st(c).now; return c.version >= DEEP_V && d && !d.back ? [{ name: d.name, at: d.x + ',' + d.y + ',0' }] : []; });
// on the surface, the way to it, when nothing more pressing is on
towardHooks.push((c): Offer | null => {
  const d = st(c).now, [x, y, z] = c.pos();
  if (c.version < DEEP_V || !d || d.back || z !== 0 || (x === d.x && y === d.y) || !fit(c, DEEP_FIT)) return null;
  const cmd = 'travel to ' + d.name.toLowerCase();
  return { cmd, to: d.name, say: phrase(c, 'deep.way', { name: d.name, dir: compass(d.x - x, d.y - y) }) + ' You could try: ' + cmd + '.' };
});
/** A job leads instead: one only left to take home, or one whose place lies below in this region (the two would pull the
 * player up and down one stair: check 51f). */
function jobFirst(c: GameContext): boolean {
  const [x, y] = c.pos(), r = c.world.regionCoords(x, y).join(',');
  return (c.player.quests ?? []).some((q) => q.state === 'open' && (backHome(c, q) || (!!q.target && Number(q.target.split(',')[2]) < 0 && c.world.regionCoords(...(q.target.split(',').map(Number) as [number, number])).join(',') === r)));
}
// at its mouth and below: down, along each level to its stairs, and at last to the hoard; badly hurt, back up
readyHooks.push((c): Offer | null => {
  const s = st(c), d = s.now, [x, y, z] = c.pos();
  if (c.version < DEEP_V || !d || jobFirst(c)) return null;
  if (z === 0) {
    if (x !== d.x || y !== d.y) return null;
    if (d.back) { if (fit(c, DEEP_FIT)) delete d.back; return null; }
    if (!carriesLight(c)) return null;
    if (!fit(c, DEEP_FIT)) return null;
    return { cmd: 'go down', keep: true, say: phrase(c, 'deep.down', { name: d.name, depth: String(d.depth) }) + ' You could try: go down.' };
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

export const delvesSystem: System = {
  id: 'delves',
  description: 'The story sends you below (version 51): a town talks of a dungeon\'s hoard, and the way down and along to it is offered.',
  tick: (c) => tick(c),
};
