/**
 * Version 50 (#311): a sight whose room hurts now is never the walk offered, and a journey to one stops short of it on
 * safe ground (round 28 walked eight journeys into killing wind and bitter cold).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { HOT_END_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };
const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

function arrivals(fixedVersion: number) {
  let hot = 0, travels = 0;
  for (const seed of ['lantern', 'copper', 'moss', 'salt', 'allquery-1', 'playtest']) {
    const { game } = newGame(seed, { fixedVersion });
    const c = ctx(game);
    let cmd = 'look';
    for (let i = 0; i < 500; i++) {
      const before = c.key();
      const lines = game.command(cmd).lines as L[];
      if (/^travel to (?:the )?(?:standing|ruined|old|barrow|hermit|stone|great|abandoned)/.test(cmd)) {
        travels++;
        const [x, y, z] = c.pos();
        if (c.key() !== before && c.calendar.hazardAt(x, y, z) && /come at last/.test(lines.map((l) => l.s ?? '').join(' '))) hot++;
      }
      const w = lines.filter((l) => l.opts?.length);
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
  }
  return { hot, travels };
}

describe('version 50: no journey into a hazard at a sight', () => {
  it('gates at 50', () => expect(HOT_END_V).toBe(50));
  it('a tapping player never arrives at a sight standing in a hazard', () => {
    const now = arrivals(HOT_END_V), old = arrivals(HOT_END_V - 1);
    expect(old.hot).toBeGreaterThan(0);
    expect(now.travels).toBeGreaterThan(10);
    expect(now.hot).toBe(0);
  }, 600_000);
});
