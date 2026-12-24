/**
 * Version 50 (#350): a torch is lit in the dark when there is a way to light it; after dark with no light, in a town with
 * no lit street to go on to, the night is waited out there; a job is never offered the player's only light.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { realMsFor } from '../engine/clock.js';
import { STAY_LIT_V } from '../engine/next.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { s?: string; opts?: string[] };
const tap = (ls: L[]) => ls.filter((l) => l.opts?.length).pop()?.opts?.[0];

function atNight(seed: string, fixedVersion?: number) {
  const r = newGame(seed, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game);
  let k = 0;
  while (c.phase() !== 'night' && k++ < 400) r.clock.advance(realMsFor(20));
  return { ...r, c };
}

/** The tap in each lone town square (no street beyond it) on a dark night, with no light and its keeper spoken to. */
function loneTaps(fixedVersion: number): (string | undefined)[] {
  const out: (string | undefined)[] = [];
  for (const seed of ['lantern', 'copper', 'moss', 'salt', 'allquery-1', 'playtest']) {
    const { game, c, clock } = atNight(seed, fixedVersion);
    const [sx, sy] = c.pos();
    for (const e of c.world.places.near(sx, sy, 2).filter((p) => p.type === 'settlement')) {
      const ex = c.world.exits(e.x, e.y, 0);
      if (!Object.values(ex).every((w) => !w?.to || w.blocked || !c.world.room(w.to[0], w.to[1], 0).settlement)) continue;
      c.player.pos = [e.x, e.y, 0];
      for (let k = 0; k < 2000 && !(c.phase() === 'night' && c.lightHere(true) === 'dark'); k++) clock.advance(realMsFor(30));
      if (c.lightHere(true) !== 'dark') continue;
      for (let n = 0; n < 6; n++) {
        const a = c.actorHere();
        if (a) (c.player.talked ??= []).push(a.id);
        const t = tap(game.command('wait').lines as L[]);
        out.push(t);
        if (/^go /.test(t ?? '')) break;
      }
    }
  }
  return out;
}

describe('version 50: a torch and the dark', () => {
  it('gates at 50', () => expect(STAY_LIT_V).toBe(50));

  it('a torch and a tinderbox carried into the dark: the tap is to light the torch', () => {
    const { game, c } = atNight('lantern');
    for (const [id, kind] of [['test:torch', 'torch'], ['test:tinder', 'tinderbox']] as const) {
      c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
      c.transfer(id, c.key(), c.invKey);
    }
    // somewhere dark: a cave below
    const [x, y] = c.pos();
    let below: [number, number, number] | undefined;
    for (let dx = -12; dx <= 12 && !below; dx++) for (let dy = -12; dy <= 12 && !below; dy++) { const d = c.world.exits(x + dx, y + dy, 0).d; if (d?.to && !d.blocked) below = d.to as [number, number, number]; }
    c.player.pos = below!;
    expect(c.lightHere()).toBe('dark');
    expect(tap(game.command('look').lines as L[])).toBe('light torch');
  });

  it('in a town square with only the dark beyond and no light, the stroll stays', () => {
    const now = loneTaps(STAY_LIT_V), old = loneTaps(STAY_LIT_V - 1);
    expect(now.length).toBeGreaterThan(0);
    expect(now.filter((t) => /^go (?:north|south|east|west)$/.test(t ?? ''))).toEqual([]);
    expect(old.filter((t) => /^go (?:north|south|east|west)$/.test(t ?? '')).length).toBeGreaterThan(0);
  });;
});
