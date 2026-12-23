/**
 * Version 47 (#220, #239): travel is a journey. One tap walks on toward the place, planned only on what the player could
 * know, and stops on the way, each time with a choice, for what comes into view: a creature ahead (go round it or face
 * it, going round first when it would likely win), someone in trouble, a find worth taking or a sight not seen before.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { AROUND_V, JOURNEY_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };
/** Tap the game's own offer each turn; record each travel's words and the choices it stopped with. */
function trips(seed: string, turns: number, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  let cmd = 'look';
  const out: { cmd: string; text: string; opts: string[][] }[] = [];
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as L[];
    if (/^travel to /.test(cmd)) out.push({ cmd, text: lines.map((l) => l.s ?? '').join(' '), opts: lines.filter((l) => l.opts?.length).map((l) => l.opts!) });
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return out;
}

describe('version 47: travel is a journey with stops on the way', () => {
  it('a journey stops on the way with a choice, and carries on in one tap', () => {
    let stops = 0, onward = 0, travels = 0;
    for (const seed of ['lantern', 'copper', 'moss']) {
      const t = trips(seed, 300);
      travels += t.length;
      for (const x of t) {
        const choice = x.opts.find((o) => o.length > 1);
        if (!choice) continue;
        stops++;
        if (choice.some((o) => /^travel to /.test(o))) onward++;
      }
    }
    expect(travels).toBeGreaterThan(20);
    expect(stops).toBeGreaterThan(3);
    expect(onward).toBeGreaterThan(0);
  });

  it('a foe ahead that would likely win is offered as going round first, with the size-up', () => {
    for (const seed of ['lantern', 'copper', 'moss', 'allquery-1']) {
      for (const x of trips(seed, 300)) {
        if (!/would surely kill you|likely hurt you badly/.test(x.text)) continue;
        const choice = x.opts.find((o) => o.some((c) => /^travel to .* around /.test(c)));
        if (choice) expect(choice[0], seed).toMatch(/^travel to .* around /);
      }
    }
  });

  it('going round walks round: never first into the room the journey stopped short of', () => {
    let rounds = 0;
    for (const seed of ['lantern', 'copper', 'moss', 'allquery-1']) {
      const { game } = newGame(seed);
      let cmd = 'look';
      for (let i = 0; i < 300; i++) {
        const c = (game as unknown as { ctx: { player: { journey?: { avoid: string } }; key(): string; parser: { parse(s: string): { verb: string }[] } } }).ctx;
        if (/^travel to .* around /.test(cmd)) {
          rounds++;
          expect(c.parser.parse(cmd)[0]!.verb, cmd).not.toBe('go');
          const avoid = c.player.journey?.avoid, before = c.key();
          const r = game.command(cmd).lines as L[];
          if (c.key() !== before) expect(/You go /.test(r.map((l) => l.s ?? '').join(' ')) ? c.key() : '', cmd).not.toBe(avoid);
          const w = r.filter((l) => l.opts?.length);
          cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
          continue;
        }
        const w = (game.command(cmd).lines as L[]).filter((l) => l.opts?.length);
        cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
      }
    }
    expect(rounds).toBeGreaterThan(0);
  });

  it('version 49 (#298): a stop for something that would likely win never taps the step into it', () => {
    expect(AROUND_V).toBe(49);
    const D: Record<string, string> = { north: 'north', south: 'south', east: 'east', west: 'west' };
    let seen = 0;
    for (const seed of ['lantern', 'copper', 'moss', 'allquery-1']) {
      for (const x of trips(seed, 300)) {
        const m = /just ahead to the (north|south|east|west)\./.exec(x.text);
        if (!m || !/would surely kill you|likely hurt you badly/.test(x.text)) continue;
        seen++;
        for (const o of x.opts) expect(o[0], seed + ': ' + x.text.slice(0, 200)).not.toBe('go ' + D[m[1]!]);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('older games walk as before', () => {
    const t = trips('lantern', 200, JOURNEY_V - 1);
    expect(t.some((x) => x.opts.some((o) => o.some((c) => /^travel to .* around /.test(c))))).toBe(false);
  });
});
