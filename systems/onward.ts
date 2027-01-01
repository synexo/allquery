/**
 * Pressing on (generator v51, phase 2 of the tap curator, docs/tap-curator.md): a run of steps in one tap.
 *
 * A player who only taps walked room by room: round 31's checks spent half their turns on single `go` steps (strolls,
 * the way toward a place, the way along a level below ground), each a turn of nothing. `press on` takes the step the game
 * offers, then the next one it would offer from there, and so on, until the game offers something that isn't a step
 * (someone here, something to take, a job, a fight, a choice), something happens on the way, the way doubles back, or
 * ONWARD_STEPS steps are taken. Empty rooms are skipped; the room it stops in is described as any arrival is.
 *
 * It plans nothing of its own: each step is the one a normal turn would offer there (worked out without leaving any trace,
 * `untouched`), and each is an ordinary move, so every move hook, trap sign and danger applies. Typed play is unchanged.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import { coreSystem } from './core.js';
import { backHome } from './quests.js';
import { armedTrapAt } from './society.js';
import { foeHere, noteDone, offerNext, poolHooks, shutWay, unsafe, untouched, TRAIL } from '../engine/next.js';
import { worth } from '../engine/economy.js';
import { probing, ONWARD_V, type Onward } from '../engine/curator.js';
import { routeStep } from '../engine/route.js';

export const ONWARD_STEPS = 30;
export const STEP = /^go (north|south|east|west|up|down)$/;

/** The first tap a turn would offer here and now, worked out without changing anything. */
export function nextStep(c: GameContext): string | undefined {
  return untouched(c, () => {
    const lines = c.describe(false);
    probing(true);
    try { offerNext(c, null, lines); } finally { probing(false); }
    const main = [...lines].reverse().find((l) => l.opts?.length);
    return main?.opts?.[0];
  });
}

/** Version 51, phase 3: below ground, pressing on is a delve: the way along the level's own passages to the nearest room
 * that holds something (a creature, a thing worth taking, the way on down to a job below, a job's place), past empty
 * rooms, never into a room warned of or one where something would likely win. With nothing left, the way up. */
export const DELVE_V = 51, DELVE_NODES = 600;
const holds = (c: GameContext, k: [number, number, number], below: boolean, target: string | undefined): boolean => {
  const key = k.join(',');
  if (key === target) return true;
  if (((c.player as { delved?: string[] }).delved ?? []).includes(key)) return false;
  if (c.creatures.creaturesAt(k[0], k[1], k[2], c.clock.now()).some((x) => ['predator', 'territorial'].includes(x.def.behaviour) && !c.store.prop(x.id, 'dead'))) return true;
  const looked = c.player.looked ?? [];
  if (c.roomThings(key).some((o) => o.portable && !looked.includes(o.kind) && (o.tags.some((g) => ['light-source', 'torch', 'cure', 'medicine', 'key', 'vessel', 'currency'].includes(g)) || worth(c.registry, c.world.kindDef(o.kind), o.tags) >= 5))) return true;
  const ex = c.world.exits(...k);
  return below ? !!ex.d?.to && !ex.d.blocked : false;
};
function delvePath(c: GameContext, out = false): string[] | null {
  const [x0, y0, z0] = c.pos();
  if (z0 >= 0) return null;
  const jobs = (c.player.quests ?? []).filter((q) => q.state === 'open' && q.target);
  const deeper = jobs.find((q) => Number(q.target!.split(',')[2]) < z0);
  const here = jobs.find((q) => Number(q.target!.split(',')[2]) === z0)?.target;
  const o = (c.player as { onward?: Onward }).onward;
  const homeward = out || (c.player.quests ?? []).some((q) => q.state === 'open' && backHome(c, q)) || !!o?.up && o.from === c.key();
  if (homeward && c.world.exits(x0, y0, z0).u?.to && !c.world.exits(x0, y0, z0).u!.blocked) return ['u'];
  const start = c.key(), prev = new Map<string, [string, string]>([[start, ['', '']]]), q: [number, number, number][] = [c.pos()];
  const seen = c.player.seen;
  let goal: string | undefined, fresh: string | undefined;
  for (let i = 0; i < q.length && prev.size < DELVE_NODES; i++) {
    const k = q[i]!, key = k.join(',');
    // (with a job's thing in hand, or its work done, the delve is the way up and home)
    if (i > 0 && (homeward ? !!c.world.exits(...k).u?.to && !c.world.exits(...k).u!.blocked : holds(c, k, !!deeper, here))) { goal = key; break; }
    if (i > 0 && !fresh && !seen[key] && !homeward) fresh = key;
    const ex = c.world.exits(...k);
    for (const d of ['n', 's', 'e', 'w']) {
      const to = ex[d]?.to;
      if (!to || ex[d]!.blocked || to[2] !== z0 || prev.has(to.join(',')) || i === 0 && shutWay(c, d)) continue;
      if (c.player.signs?.[to.join(',')] || unsafe(c, to as [number, number, number])) continue;
      prev.set(to.join(','), [key, d]); q.push(to as [number, number, number]);
    }
  }
  // (nothing left on the level worth going to: the nearest way up)
  let up: string | undefined;
  if (!goal && !fresh) for (const k of prev.keys()) { if (k === start) continue; const ex = c.world.exits(...(k.split(',').map(Number) as [number, number, number])); if (ex.u?.to && !ex.u.blocked) { up = k; break; } }
  const end = goal ?? fresh ?? up;
  if (!end) return null;
  const path: string[] = [];
  for (let k = end; k !== start;) { const [p, d] = prev.get(k)!; path.unshift(d); k = p; }
  return path;
}

const fresh0 = (c: GameContext) => { const o = (c.player as { onward?: Onward }).onward; return !!o && o.from === c.key() && (c.player.turn ?? 0) - o.turn <= 1; };
function onward(c: GameContext): Line[] {
  if (c.version < ONWARD_V) return [{ t: 'text', s: 'Go one way at a time.' }];
  // (below ground, from version 51's third phase: the way to the next room that holds something, in one go)
  // (a way up or down offered is taken as it is: the delve is along a level)
  const stairs = fresh0(c) && /^(?:up|down)$/.test((c.player as { onward?: Onward }).onward!.dir);
  const led0 = fresh0(c) && !!(c.player as { onward?: Onward }).onward!.led && !(c.player as { onward?: Onward }).onward!.up;
  const delve = c.version >= DELVE_V && c.pos()[2] < 0 && !stairs && !led0 ? delvePath(c) : null;
  const went: string[] = [], seen = new Set([c.key()]), happened: Line[] = [];
  // the step the tap was offered with, and where it leads (engine/curator.ts keeps them)
  const o = (c.player as { onward?: Onward }).onward;
  const fresh = !!o && o.from === c.key() && (c.player.turn ?? 0) - o.turn <= 1;
  const at = fresh && c.pos()[2] === 0 ? o!.at : undefined;
  for (let n = 0; n < ONWARD_STEPS; n++) {
    if (n > 0 && foeHere(c)) break;
    let dir: string | undefined;
    if (delve) { const d = delve[n]; if (!d) break; dir = NAMES[d]; }
    else if (n === 0 && fresh) dir = o!.dir;
    else if (at) {
      const [x, y] = c.pos();
      if (x === at[0] && y === at[1]) break;
      const r = routeStep(c, at[0], at[1]);
      dir = r ? NAMES[r] : undefined;
    } else { const step = nextStep(c), m = step && STEP.exec(step); dir = m?.[1]; }
    if (!dir) break;
    const id = dir.charAt(0);
    const ex = c.world.exits(...c.pos())[id];
    // (never back into a room already passed on this run: the way would only go round)
    if (n > 0 && ex?.to && seen.has(ex.to.join(','))) break;
    // (version 51: a step quietly taken shows no sign, so the run stops short of a room a sign would warn of, and this
    // room says it)
    if (n > 0 && c.version >= SIGN_STOP_V && ex?.to && warned(c, ex.to.join(','))) break;
    const before = c.key();
    const res = c.move(id, true);
    if (c.diedNow()) return [...happened, ...res];
    if (c.key() === before) { if (!went.length) return res; happened.push(...res.slice(1)); break; }
    went.push(dir);
    seen.add(c.key());
    // the step is remembered as a turn's would be (the trail and the commands just done), so the next offer reads it
    noteDone(c, 'go ' + dir);
    const trail = (c.player.trail ??= []);
    trail.push(c.key()); if (trail.length > TRAIL) trail.shift();
    // anything said on the way (a sign, a creature showing itself, an event) ends the run where it is
    const said = res.slice(1).filter((l) => l.t !== 'dim');
    happened.push(...res.slice(1));
    if (said.length && !(delve && said.every((l) => l.t === 'text' && !l.opts?.length))) break;
  }
  if (!went.length) return [{ t: 'text', s: 'There is nowhere to press on to from here.' }];
  // (a room a delve came to isn't a place to delve to again: what is there has been seen)
  if (delve) { const dv = ((c.player as { delved?: string[] }).delved ??= []); dv.push(c.key()); if (dv.length > 40) dv.shift(); }
  if (delve && went.length > 1) return [{ t: 'dim', s: (c.world.phrases('onward.delve')[0] ?? 'You go on through {n} empty rooms.').replace('{n}', String(went.length - 1)) }, ...happened.filter((l) => l.t !== 'text'), ...c.describe(false)];
  const runs: string[] = [], times = ['', '', ' twice', ' three times', ' four times', ' five times', ' six times'];
  for (let i = 0; i < went.length;) { let j = i; while (j < went.length && went[j] === went[i]) j++; runs.push(went[i]! + (times[j - i] ?? ' ' + (j - i) + ' times')); i = j; }
  const path = runs.length > 1 ? runs.slice(0, -1).join(', ') + ' and ' + runs[runs.length - 1] : runs[0]!;
  return [{ t: 'dim', s: 'You press on, ' + path + '.' }, ...happened, ...c.describe(false)];
}
/** Round 36 (generator v51): below ground, heading back is a real second choice beside pressing on deeper: the way up,
 * level by level, to daylight, in one tap (round 36's blind scorers: the second tap below ground was nearly always a
 * lesson). Each step is an ordinary move; it stops as pressing on does (a foe, a sign, anything said). */
export const OUT_V = 51;
function headBack(c: GameContext): Line[] {
  if (c.version < OUT_V || c.pos()[2] >= 0) return [{ t: 'text', s: c.world.phrases('out.above')[0] ?? 'You are not below ground.' }];
  const went: string[] = [], seen = new Set([c.key()]), happened: Line[] = [];
  let path: string[] | null = null, at = 0;
  for (let n = 0; n < ONWARD_STEPS && c.pos()[2] < 0; n++) {
    if (n > 0 && foeHere(c)) break;
    if (!path || at >= path.length) { path = delvePath(c, true); at = 0; }
    const d = path?.[at++];
    if (!d) break;
    const ex = c.world.exits(...c.pos())[d];
    if (n > 0 && ex?.to && (seen.has(ex.to.join(',')) || warned(c, ex.to.join(',')))) break;
    const before = c.key(), res = c.move(d, true);
    if (c.diedNow()) return [...happened, ...res];
    if (c.key() === before) { if (!went.length) return res; happened.push(...res.slice(1)); break; }
    went.push(NAMES[d]!);
    seen.add(c.key());
    noteDone(c, 'go ' + NAMES[d]);
    const trail = (c.player.trail ??= []); trail.push(c.key()); if (trail.length > TRAIL) trail.shift();
    happened.push(...res.slice(1));
    if (res.slice(1).some((l) => l.t !== 'dim' && !(l.t === 'text' && !l.opts?.length))) break;
  }
  if (!went.length) return [{ t: 'text', s: c.world.phrases('out.none')[0] ?? 'You can see no way up from here.' }];
  const head = c.pos()[2] >= 0 ? c.world.phrases('out.daylight')[0] ?? 'You make your way back up to daylight.' : c.world.phrases('out.partway')[0] ?? 'You make your way back toward the way up.';
  return [{ t: 'dim', s: head }, ...happened, ...c.describe(false)];
}
/** The offer to head back, below ground: only when the way up can be found, nothing is at you and the turn's own offer
 * isn't already the way up (systems' pool of other ways on, so it is a second tap, never the first). */
export function outOffer(c: GameContext): { cmd: string; note: string } | null {
  if (c.version < OUT_V || c.pos()[2] >= 0 || foeHere(c)) return null;
  const o = (c.player as { onward?: Onward }).onward;
  if (o?.up || (c.player.quests ?? []).some((q) => q.state === 'open' && backHome(c, q))) return null;
  if (!c.world.exits(...c.pos()).u?.to && !delvePath(c, true)?.length) return null;
  return { cmd: 'head back', note: c.world.phrases('menu.outward')[0] ?? 'the way up and out' };
}
export const SIGN_STOP_V = 51;
const warned = (c: GameContext, key: string) => armedTrapAt(c, key) && !c.player.traps?.[key];
const NAMES: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };

/** Version 51, phase 3: calling on someone in this town walks to them and has a word with them, in one tap (the steps
 * there are ordinary moves; a scene at their door comes before the word). */
export const MEET_V = 51, MEET_STEPS = 12;
function meet(c: GameContext, i: Intent): Line[] {
  const words = i.text.toLowerCase().replace(/^(?:on|to)\s+/, '').trim();
  const [x0, y0, z0] = c.pos();
  const st = z0 === 0 ? c.world.places.settlementAt(x0, y0)?.s : undefined;
  if (c.version < MEET_V || !st || !words) return [{ t: 'text', s: 'Call on someone in the town you are in.' }];
  const cells = st.cells.map((k) => k.split(',').map(Number) as [number, number]);
  const hit = cells.map(([cx, cy]) => ({ cx, cy, a: c.world.room(cx, cy, 0).actor })).find(({ a }) => a?.person && a.name.toLowerCase().split(/[ ,]/)[0] === words.split(' ')[0]);
  if (!hit) return [{ t: 'text', s: 'You don\'t know anyone of that name in ' + st.name + '.' }];
  const went: string[] = [], happened: Line[] = [];
  for (let n = 0; n < MEET_STEPS; n++) {
    const [x, y] = c.pos();
    if (x === hit.cx && y === hit.cy) break;
    if (n > 0 && foeHere(c)) break;
    const d = routeStep(c, hit.cx, hit.cy);
    if (!d) break;
    const before = c.key(), res = c.move(d, true);
    if (c.diedNow()) return [...happened, ...res];
    if (c.key() === before) { happened.push(...res.slice(1)); break; }
    went.push(NAMES[d]!);
    noteDone(c, 'go ' + NAMES[d]);
    const trail = (c.player.trail ??= []); trail.push(c.key()); if (trail.length > TRAIL) trail.shift();
    happened.push(...res.slice(1));
    if (res.slice(1).some((l) => l.t === 'event' || !!l.opts?.length)) break;
  }
  const [x, y] = c.pos();
  if (!(x === hit.cx && y === hit.cy)) return [...(went.length ? [{ t: 'dim', s: 'You set off to find ' + hit.a!.name.split(/[ ,]/)[0] + '.' } as Line] : []), ...happened, ...c.describe(false)];
  const desc = c.describe(false);
  const head: Line = { t: 'dim', s: (c.world.phrases('meet.found')[0] ?? 'You go and find {who}.').replace('{who}', hit.a!.name.split(/[ ,]/)[0]!) };
  // (a scene waiting at their door is played first; the word with them comes after it)
  if (desc.some((l) => l.t === 'suggest' && l.opts?.some((o) => o.startsWith('choose ')))) return [head, ...happened, ...desc];
  const talk = coreSystem.actions?.talk?.(c, { verb: 'talk', object: [], text: '' } as unknown as Intent) ?? [];
  return [head, ...happened, ...desc.filter((l) => !l.opts?.length), ...talk];
}

export const onwardSystem: System = {
  id: 'onward',
  description: 'Pressing on (version 51): the steps the game would offer, one after another, in one tap, until there is something to do.',
  actions: { onward: (c) => onward(c), meet: (c, i) => meet(c, i), outward: (c) => headBack(c) },
};

// round 36: below ground, the way up and out is one of the other ways on
poolHooks.push((c) => [outOffer(c)]);
