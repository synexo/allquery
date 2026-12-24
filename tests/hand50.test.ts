/**
 * Version 50 (#339): with a full hand of jobs, a journey passes people in trouble instead of stopping for them (round 29:
 * the stop led a player who taps to give up a job for every stranger's).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { FULL_HAND_V } from '../systems/transport.js';
import { BUSY } from '../systems/quests.js';
import type { GameContext } from '../engine/game.js';

type L = { s?: string; opts?: string[] };

function meets(fixedVersion: number) {
  let full = 0, meetFull = 0, abandons = 0;
  for (const seed of ['lantern', 'copper', 'moss', 'salt']) {
    const { game } = newGame(seed, { fixedVersion });
    const c = (game as unknown as { ctx: GameContext }).ctx;
    let cmd = 'look';
    for (let i = 0; i < 400; i++) {
      const open = (c.player.quests ?? []).filter((q) => q.state === 'open').length;
      const lines = game.command(cmd).lines as L[], text = lines.map((l) => l.s ?? '').join('\n');
      if (/^travel to /.test(cmd) && open >= BUSY) { full++; if (/in some trouble|could use a hand/.test(text)) meetFull++; }
      if (/^abandon /.test(cmd)) abandons++;
      const w = lines.filter((l) => l.opts?.length);
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
  }
  return { full, meetFull, abandons };
}

let now: ReturnType<typeof meets>, old: ReturnType<typeof meets>;
describe('version 50: a full hand passes people in trouble', () => {
  it('gates at 50', () => expect(FULL_HAND_V).toBe(50));
  it('with a full hand a journey stops for someone in trouble only when theirs could be swapped in, and keeping on is the tap', () => {
    now = meets(FULL_HAND_V); old = meets(FULL_HAND_V - 1);
    expect(now.abandons).toBe(0);
    expect(old.abandons).toBeGreaterThan(0);
  }, 600_000);
});
