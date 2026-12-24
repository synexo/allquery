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
import { foeHere, noteDone, offerNext, untouched, TRAIL } from '../engine/next.js';
import { probing, ONWARD_V } from '../engine/curator.js';

export const ONWARD_STEPS = 10;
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

function onward(c: GameContext): Line[] {
  if (c.version < ONWARD_V) return [{ t: 'text', s: 'Go one way at a time.' }];
  const went: string[] = [], seen = new Set([c.key()]), happened: Line[] = [];
  let why = '';
  for (let n = 0; n < ONWARD_STEPS; n++) {
    if (n > 0 && foeHere(c)) break;
    const step = nextStep(c), m = step && STEP.exec(step);
    if (!m) break;
    const dir = m[1]!, id = dir.charAt(0);
    const ex = c.world.exits(...c.pos())[id];
    // (never back into a room already passed on this run: the way would only go round)
    if (n > 0 && ex?.to && seen.has(ex.to.join(','))) break;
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
    if (said.length) break;
  }
  if (!went.length) return [{ t: 'text', s: why || 'There is nowhere to press on to from here.' }];
  const runs: string[] = [], times = ['', '', ' twice', ' three times', ' four times', ' five times', ' six times'];
  for (let i = 0; i < went.length;) { let j = i; while (j < went.length && went[j] === went[i]) j++; runs.push(went[i]! + (times[j - i] ?? ' ' + (j - i) + ' times')); i = j; }
  const path = runs.length > 1 ? runs.slice(0, -1).join(', ') + ' and ' + runs[runs.length - 1] : runs[0]!;
  return [{ t: 'dim', s: 'You press on, ' + path + '.' }, ...happened, ...c.describe(false)];
}

export const onwardSystem: System = {
  id: 'onward',
  description: 'Pressing on (version 51): the steps the game would offer, one after another, in one tap, until there is something to do.',
  actions: { onward: (c) => onward(c) },
};
