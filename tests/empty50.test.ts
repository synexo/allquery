/**
 * Version 50 (issue #221): a captive found with the captors out is a choice, not a walk away: cut them loose and go now,
 * or (captors who keep records) go through their things first, which takes a while and is cut short if the captors would
 * be back by then. Where the captors will be is the world's own, read ahead, never changed.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, EMPTY_V, situationOf, type Need } from '../systems/quests.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { CreatureDef } from '../engine/types.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function find(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 20; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.N.type === 'rescue' && n.lair && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no rescue near the start of ' + seed);
}
const here = (c: Ctx, k: string, id: string, t = c.clock.now()) => c.creatures.creaturesAt(...xyz(k), t).some((x) => x.def.id === id);
/** At the lair with the job taken on, at an hour the captors are out (and, if asked, back or not within the search). */
function emptyCamp(seed: string, back?: boolean, fixedVersion?: number) {
  const r = find(seed, fixedVersion);
  const { game, c, a, clock } = r;
  goTo(game, keyOf(a));
  play(game, ['talk', 'accept']);
  const q = game.player.quests!.find((x) => x.type === 'rescue');
  if (!q) return null;
  ensureLife(c).hp = 9999;
  for (let m = 0; m < 24 * 60 * 6; m += 10) {
    const soon = here(c, q.target!, q.creature!, c.clock.now() + realMsFor(30));
    if (!here(c, q.target!, q.creature!) && (back === undefined || soon === back)) { goTo(game, q.target!); return { ...r, q }; }
    clock.advance(realMsFor(10)); q.until = c.clock.now() + realMsFor(24 * 60 * 3);
  }
  return null;
}
const SEEDS = ['lantern', 'moss', 'allquery-1', 'copper'];

describe('version 50: an empty camp is a choice', () => {
  it('gates at 50', () => expect(EMPTY_V).toBe(50));

  it('with the captors out, the scene and its ways; the captive comes only when freed', () => {
    let tried = 0;
    for (const seed of SEEDS) {
      const e = emptyCamp(seed);
      if (!e) continue;
      const { game, q } = e;
      const ls = game.command('sing').lines;
      expect(text(ls)).toMatch(/bound and alone/);
      const name = q.who!.split(' ')[0]!.toLowerCase();
      expect(taps(ls)[0]).toBe('free ' + name);
      expect(q.following ?? false).toBe(false);
      play(game, ['free ' + name]);
      expect([q.following, q.how]).toEqual([true, 'quiet']);
      tried++;
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('going through the camp: the ledger when there is time, cut short when the captors are on their way back', () => {
    let took = 0, cut = 0;
    for (const seed of SEEDS) for (const back of [false, true]) {
      const e = emptyCamp(seed, back);
      if (!e) continue;
      const { game, c, q } = e;
      const C = c.registry.get<CreatureDef>('creatures', q.creature!)!;
      if (!situationOf(c, q, C).talks) continue;
      expect(taps(game.command('sing').lines)).toContain('rifle camp');
      const out = play(game, ['rifle camp']).join(' ');
      if (back) { expect(out).toMatch(/empty-handed/); expect(q.following).toBe(true); cut++; }
      else { expect(c.inventory().some((o) => o.id === 'ledger:' + q.id)).toBe(true); expect(q.following ?? false).toBe(false); took++; }
    }
    expect([took > 0, cut > 0]).toEqual([true, true]);
  });

  it('before 50 the captive came away at once', () => {
    for (const seed of SEEDS) {
      const e = emptyCamp(seed, undefined, EMPTY_V - 1);
      if (!e) continue;
      play(e.game, ['sing']);
      expect(e.q.following).toBe(true);
      return;
    }
  });
});
