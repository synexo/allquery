/**
 * Version 44 (playtest issues #61, #63, #65): one route to a place, kept and followed.
 *
 * Before, every step toward a place (a walk's next step, the step a trouble's way offers, the step toward a town) was
 * searched afresh from where the player stood, over the regions around them. As the player crossed into another region
 * the search window moved, the target fell in or out of it, and the first step changed: walks circled for twenty steps
 * and came back to the town they left, and the step offered pointed back the way the last walk came.
 *
 * Now the way to a place is searched once, as a whole route (rooms, in order), and kept on the player. Every step toward
 * that place follows the route while the player is on it and its next way is open; it is searched again only when the
 * player has left it, its way is shut, it is old, or its end (the edge of what the search could see) is reached. Hazards
 * are kept out of a route whenever there is a way round them. Pure in the world: the same player state gives the same step.
 */
import { wayFor, type GameContext } from './game.js';
import { REGION_SIZE, type World } from './world.js';
import { compass, fill } from './text.js';

export const ROUTE_V = 45;
/** Version 48: a route's next step into a room a `deadlyHooks` entry calls deadly is gone round when it can be. */
export const DETOUR_V = 48;
/** Rooms where something would surely kill the player (engine/next.ts fills this; a hook must only read). */
export const deadlyHooks: ((c: GameContext, to: Room) => boolean)[] = [];
/** #452 (version 51): rooms the player would be turned back from now (a town shut against the sickness they have). A
 * hook gives a test for this call, or null when nothing bars the player (so most calls cost nothing); it must only read.
 * Routes keep out of them when there is a way round, and steps into them are not offered (engine/next.ts). */
export const BARRED_V = 51;
export const barredHooks: ((c: GameContext) => ((to: Room) => boolean) | null)[] = [];
/** The test for rooms barred to the player now, or null when none are. */
export function barredTest(c: GameContext): ((to: Room) => boolean) | null {
  if (c.version < BARRED_V) return null;
  const ts = barredHooks.map((h) => h(c)).filter((t): t is (to: Room) => boolean => !!t);
  return ts.length ? (to) => ts.some((t) => t(to)) : null;
}
/** Routes kept at once (a trouble's way, a town, water...), and how many turns one is trusted before it is searched again. */
export const ROUTES = 4, ROUTE_AGE = 300;
/** Travels to one place that get it no nearer, after the first, before that travel is given up for now (systems/transport.ts). */
export const GIVE_UP = 2;
/** The most rooms a route search looks at. */
const NODES = 3000;

type Room = [number, number, number];
const DIRS = ['n', 'e', 's', 'w'] as const;

/**
 * The whole route (room keys, from here to the last room) from (x, y, z) toward (tx, ty), over this region and the eight
 * around it, as `wayFar` searches: the shortest way to the place when it is in reach; else the way to the room on the
 * search's outer edge nearest it; else to the nearest room. With `avoid`, a place in reach only through what is avoided
 * gives undefined. Reads only.
 */
export function routeFar(world: World, x: number, y: number, z: number, tx: number, ty: number, avoid?: (to: Room) => boolean): string[] | undefined {
  const S = REGION_SIZE;
  const rx = Math.floor(x / S), ry = Math.floor(y / S);
  const x0 = (rx - 1) * S, x1 = (rx + 2) * S - 1, y0 = (ry - 1) * S, y1 = (ry + 2) * S - 1;
  const inside = (a: number, b: number) => a >= x0 && a <= x1 && b >= y0 && b <= y1;
  const rim = (a: number, b: number) => a === x0 || a === x1 || b === y0 || b === y1;
  const dist = (a: number, b: number) => Math.abs(tx - a) + Math.abs(ty - b);
  const start = x + ',' + y + ',' + z;
  const parent = new Map<string, string>([[start, '']]), depth = new Map<string, number>([[start, 0]]);
  const q: Room[] = [[x, y, z]];
  const back = (k: string) => { const out: string[] = []; for (let c = k; c; c = parent.get(c)!) out.push(c); return out.reverse(); };
  let near = '', nearD = dist(x, y), nearN = 0, edge = '', edgeD = Infinity, edgeN = 0;
  for (let i = 0; i < q.length && i < NODES; i++) {
    const [cx, cy, cz] = q[i]!, ck = cx + ',' + cy + ',' + cz, ex = world.exits(cx, cy, cz);
    for (const d of DIRS) {
      const to = ex[d]?.to;
      if (!to || ex[d]!.blocked || to[2] !== z || !inside(to[0], to[1])) continue;
      const k = to.join(',');
      if (parent.has(k)) continue;
      const there = to[0] === tx && to[1] === ty;
      if (avoid && !there && avoid(to as Room)) continue;
      const n = depth.get(ck)! + 1;
      parent.set(k, ck); depth.set(k, n);
      if (there) return back(k);
      const dd = dist(to[0], to[1]);
      if (dd < nearD || dd === nearD && near && n < nearN) { near = k; nearD = dd; nearN = n; }
      if (rim(to[0], to[1])) { if (dd < edgeD || dd === edgeD && n < edgeN) { edge = k; edgeD = dd; edgeN = n; } continue; }
      q.push(to as Room);
    }
  }
  if (avoid && inside(tx, ty)) return undefined;
  const end = edge || near;
  return end ? back(end) : undefined;
}

/** The way (n, e, s or w) from one room to the next on a route, if it is open. */
function stepBetween(c: GameContext, from: string, to: string): string | undefined {
  const [x, y, z] = from.split(',').map(Number) as Room, ex = c.world.exits(x, y, z);
  const shut = c.player.shut?.[0] === from ? c.player.shut[1] : [];
  return DIRS.find((d) => ex[d]?.to?.join(',') === to && !ex[d]!.blocked && !shut.includes(d));
}

/**
 * The next step from here toward (tx, ty): on the route kept for that place when the player is on it, else on a new one
 * (kept). Hazards are walked round when there is a way round; `avoid` names more rooms to keep out of (a creature that
 * would fight), and with it a place in reach only through them gives undefined, so the caller can ask again without.
 * Before version 44, the old search from here (`wayFor`).
 */
export function routeStep(c: GameContext, tx: number, ty: number, avoid?: (to: Room) => boolean): string | undefined {
  const [x, y, z] = c.pos();
  if (c.version < ROUTE_V) return wayFor(c.version, c.world, x, y, z, tx, ty, undefined, avoid);
  if (x === tx && y === ty) return undefined;
  const here = c.key(), to = tx + ',' + ty + ',' + z, now = c.player.turn ?? 0;
  const routes = (c.player.routes ??= []);
  const kept = routes.find((r) => r[0] === to);
  // version 48: a next step where something would surely kill you (a risk hook says so) is gone round when there is a
  // way round; the kept route led a tapper's escort into a deadly room that every line then took off, and the rooms
  // around kept sending them back to it (750 turns among three rooms)
  const barred = barredTest(c);
  const deadly = (n: Room) => c.version >= DETOUR_V && !(n[0] === tx && n[1] === ty) && (!!barred?.(n) || deadlyHooks.some((h) => h(c, n)));
  if (kept && now - kept[1] < ROUTE_AGE) {
    const i = kept[2].indexOf(here);
    if (i >= 0 && i < kept[2].length - 1) {
      const next = kept[2][i + 1]!, d = stepBetween(c, here, next);
      const n = next.split(',').map(Number) as Room;
      if (d && !(avoid && !(n[0] === tx && n[1] === ty) && avoid(n)) && !deadly(n)) return d;
    }
  }
  const hot = (r: Room) => !!c.calendar.hazardAt(r[0], r[1], r[2]) || (!!barred && !(r[0] === tx && r[1] === ty) && barred(r));
  let rooms = routeFar(c.world, x, y, z, tx, ty, (r) => hot(r) || !!avoid?.(r))
    ?? (avoid ? routeFar(c.world, x, y, z, tx, ty, avoid) : routeFar(c.world, x, y, z, tx, ty));
  if (!rooms || rooms.length < 2) return undefined;
  const n1 = rooms[1]!.split(',').map(Number) as Room;
  if (deadly(n1)) {
    const k1 = rooms[1]!;
    const round = routeFar(c.world, x, y, z, tx, ty, (r) => r.join(',') === k1 || hot(r) || !!avoid?.(r));
    if (round && round.length >= 2) rooms = round;
  }
  const d = stepBetween(c, here, rooms[1]!);
  if (!d) return undefined;
  if (kept) routes.splice(routes.indexOf(kept), 1);
  routes.push([to, now, rooms]);
  if (routes.length > ROUTES) routes.shift();
  return d;
}

/** The rooms left on the kept route to (tx, ty) from here, or undefined when the player isn't on one (version 44). */
export function routeLeft(c: GameContext, tx: number, ty: number): number | undefined {
  const r = c.player.routes?.find((x) => x[0] === tx + ',' + ty + ',' + c.pos()[2]);
  const i = r ? r[2].indexOf(c.key()) : -1;
  return r && i >= 0 ? r[2].length - 1 - i : undefined;
}

const NAMES: Record<string, string> = { n: 'north', e: 'east', s: 'south', w: 'west' };
/**
 * Version 44 (issue #65): when the step toward a place (n, e, s or w) is not a way it lies, the sentence that says why:
 * "The way to Naenmi goes east from here, around dangerous ground." Null when the step leads the way the place lies.
 */
export function roundWhy(c: GameContext, place: string, tx: number, ty: number, dir: string): string | null {
  if (c.version < ROUTE_V) return null;
  const [x, y, z] = c.pos(), toward = compass(tx - x, ty - y), step = NAMES[dir.charAt(0)] ?? dir;
  if (toward === 'here' || toward.includes(step)) return null;
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'route.round')?.options[0];
  if (!ph) return null;
  // what is in the way: dangerous ground on the straight way, or else the lie of the land (water, rock, a wall)
  const ex = c.world.exits(x, y, z);
  const straight = DIRS.filter((d) => toward.includes(NAMES[d]!)).map((d) => ex[d]?.to).filter((t): t is Room => !!t);
  const hot = straight.some((t) => !!c.calendar.hazardAt(t[0], t[1], t[2]));
  const why = c.registry.get<{ id: string; options: string[] }>('phrases', hot ? 'route.why.hazard' : 'route.why.land')?.options[0] ?? '';
  return fill(ph, { place, step, why });
}
