/**
 * Version 44 (issue #85): after the opening, the middle game points at people rather than sights and pebbles. Only things
 * worth a look (writing, a box, something of use or worth) are offered to examine; a sight is walked to first only when
 * someone is there, a town with someone not yet met comes before a sight, and a journey comes before a step toward
 * somewhere too far for one. A trouble where something would likely kill the player is said, not pressed, for a while.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { MIDDLE_TURNS, MIDDLE_V } from '../engine/next.js';
import type { Line } from '../engine/systems.js';

function tally(seed: string, turns: number) {
  const { game } = newGame(seed);
  const ctx = (game as unknown as { ctx: { key(): string } }).ctx;
  let cmd = 'look', people = 0;
  const n: Record<string, number> = {}, late = new Set<string>();
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as Line[];
    if (i >= MIDDLE_TURNS) n[cmd.split(' ')[0]!] = (n[cmd.split(' ')[0]!] ?? 0) + 1;
    if (i >= turns - 300) late.add(ctx.key());
    if (lines.some((l) => typeof l.s === 'string' && /that you haven't met yet/.test(l.s))) people++;
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return { n, people, late: late.size };
}

describe('version 45: the middle game', () => {
  it('gates at 45 and has its words', () => {
    expect(MIDDLE_V).toBe(45);
    const { game } = newGame('allquery-1');
    expect((game as unknown as { ctx: { world: { phrases(id: string): string[] } } }).ctx.world.phrases('next.people').length).toBeGreaterThan(0);
  });

  it('a player who only taps talks to people more than they examine things, and goes to meet people', () => {
    let talk = 0, examine = 0, people = 0;
    // (five seeds, from version 48: on three, one run walking off to do a job underground could tip the count either way)
    for (const seed of ['allquery-1', 'lantern', 'copper', 'playtest', 'moss']) {
      const r = tally(seed, 900);
      // (version 47: lending a hand in a town's event is time spent with its people too)
      const t = (r.n.talk ?? 0) + (r.n.ask ?? 0) + (r.n.lend ?? 0);
      talk += t; examine += r.n.examine ?? 0; people += r.people;
      // (version 48: every seed on its own, so one stuck run isn't carried by the others: after #269 a tapper went 750
      // turns among three rooms on the playtest seed, and the sum still passed)
      expect([seed, t > (r.n.examine ?? 0)]).toEqual([seed, true]);
      expect([seed, r.people > 0]).toEqual([seed, true]);
      expect([seed, r.late > 40]).toEqual([seed, true]);
    }
    // (round 17: 454 examines and 7 to 10 talks a thousand turns after the opening)
    expect(talk).toBeGreaterThan(examine * 2);
    expect(people).toBeGreaterThan(0);
  });
});
