/**
 * Version 50 (round 29, #349): a bounty on a creature that would surely kill you is told of, not walked to, and a job
 * only left to hand in comes before a bounty.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Settlement } from '../engine/places.js';
import { worldDay } from '../engine/calendar.js';
import { walkHooks } from '../engine/game.js';
import { bountyOf, huntNow, QUARRY_FAIR_V, type BountyDef } from '../systems/earn.js';
import { odds } from '../systems/combat.js';
import { ensureLife } from '../engine/life.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const at = (g: G, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };

function told(seed: string, version?: number) {
  const { game, clock } = newGame(seed, version ? { fixedVersion: version } : {});
  const c = ctxOf(game);
  play(game, ['look']);
  const [rx, ry] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  for (let d = 0; d <= 5; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
    const s: Settlement | null = c.world.places.settlement(rx + dx, ry + dy);
    if (!s) continue;
    at(game, s.x, s.y);
    const a = c.actorHere();
    const ok = a?.person && c.registry.all<BountyDef>('bounties').some((B) => B.people.includes(a.person!) && B.genres.includes(a.genre ?? ''));
    if (!ok || !bountyOf(c, s, Math.floor(worldDay(clock.now()) / 7))) continue;
    play(game, ['bounties']);
    if (huntNow(c)?.alive.length) return { game, c };
  }
  throw new Error('no bounty to hunt near the start of ' + seed);
}
const quarryWay = (c: GameContext) => walkHooks.flatMap((h) => h(c)).some((w) => w.name === 'the ' + huntNow(c)!.h.word);

describe('version 50: no bounty walked to that would surely kill you', () => {
  it('gates at 50', () => expect(QUARRY_FAIR_V).toBe(50));

  for (const v of [QUARRY_FAIR_V, QUARRY_FAIR_V - 1]) it('at ' + v + ', badly hurt against the quarry, its way is ' + (v >= QUARRY_FAIR_V ? 'not shown' : 'still shown'), () => {
    const { c } = told('bounty-50', v);
    ensureLife(c).hp = 9999;
    expect(quarryWay(c)).toBe(true);
    ensureLife(c).hp = 1;
    expect(huntNow(c)!.alive.every((k) => (odds(c, k) ?? 1) < 0.3)).toBe(true);
    expect(quarryWay(c)).toBe(v < QUARRY_FAIR_V);
  });
});
