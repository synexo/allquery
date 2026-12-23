/**
 * Version 49 (round 28, #302): a power destiny's court is given up only when journeys toward it gain nothing on where
 * they set out from, and is sought again from a good deal nearer; a court that would no longer see the player is not
 * offered as one that "can raise you now"; and the next step's terms are told for the realm climbed.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { COURT_GAIN_V, COURT_TRIES, courtProgress, nextAsk, type DestinyState } from '../systems/destiny.js';
import { courtHere, courtSpot } from '../systems/throne.js';
import { honourOf } from '../systems/honours.js';
import { REALM_SIZE, type Realm } from '../engine/society.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const opts = (r: { lines: { opts?: string[] }[] }) => r.lines.flatMap((l) => l.opts ?? []);
const text = (r: { lines: { s?: string }[] }) => r.lines.map((l) => l.s ?? '').join('\n');
type Aim = { realm: string; name: string; x: number; y: number; rank: number; best: number; tried: number; last?: number };
type Me = { court?: Aim; courtsTried?: Record<string, number>; courtFar?: Record<string, number>; destiny?: DestinyState; honours?: Record<string, number>; recent?: string[] };

/** A game in a realm with honours, standing on the surface well away from its court. */
function awayFromCourt(v: number) {
  for (let s = 0; s < 40; s++) {
    const r = newGame('court49-' + s);
    play(r.game, ['look', 'destiny power']);
    const g = r.game, c = ctx(g), [sx, sy] = c.world.start(), R = c.world.society.realmOf(...c.world.regionCoords(sx, sy)) as Realm;
    if (!honourOf(c, R) || R.v < 5) continue;
    (c as { version: number }).version = v;
    const spot = courtSpot(c, R);
    for (const [dx, dy] of [[30, 0], [-30, 0], [0, 30], [0, -30], [20, 20], [-20, -20]] as const) {
      const x = spot.x + dx, y = spot.y + dy;
      if (!c.world.room(x, y, 0).exists) continue;
      g.player.pos = [x, y, 0];
      if (courtHere(c)) continue;
      return { g, c, R, spot, x, y };
    }
  }
  throw new Error('no realm with a court');
}
const aim = (R: Realm, spot: { x: number; y: number }, best: number): Aim => ({ realm: R.id, name: R.name, x: spot.x, y: spot.y, rank: 0, best, tried: 0 });

describe('version 49: the court is judged by the way gained', () => {
  it('gates at 49', () => expect(COURT_GAIN_V).toBe(49));

  it('journeys that close in are progress, even after a job took the player further off than they once stood', () => {
    const { c, R, spot, x, y } = awayFromCourt(COURT_GAIN_V);
    const me = c.player as Me, cmd = 'travel to the court of ' + R.name.toLowerCase();
    me.court = aim(R, spot, 1);
    courtProgress(c);
    // each journey ends a few rooms nearer than it set out, though never as near as the nearest once stood
    for (let i = 0; i < COURT_TRIES + 2; i++) {
      const k = COURT_TRIES + 2 - i;
      c.player.pos = [spot.x + Math.sign(x - spot.x) * k * 3, spot.y + Math.sign(y - spot.y) * k * 3, 0];
      me.recent = [...(me.recent ?? []), cmd];
      courtProgress(c);
    }
    expect(me.court).toBeDefined();
    expect(me.court!.tried).toBe(0);
  });

  it('older games count those journeys against the court, as before', () => {
    const { c, R, spot, x, y } = awayFromCourt(48);
    const me = c.player as Me, cmd = 'travel to the court of ' + R.name.toLowerCase();
    me.court = aim(R, spot, 1);
    const said: string[] = [];
    for (let i = 0; i < COURT_TRIES + 2 && me.court; i++) {
      const k = COURT_TRIES + 2 - i;
      c.player.pos = [spot.x + Math.sign(x - spot.x) * k * 3, spot.y + Math.sign(y - spot.y) * k * 3, 0];
      me.recent = [...(me.recent ?? []), cmd];
      said.push(...courtProgress(c).map((l) => l.s));
    }
    expect(me.court).toBeUndefined();
    expect(said.join('\n')).toContain("isn't getting any shorter");
  });

  it('journeys that gain nothing still give the court up, and it is sought again only from a good deal nearer', () => {
    const { c, R, spot, x, y } = awayFromCourt(COURT_GAIN_V);
    const me = c.player as Me, cmd = 'travel to the court of ' + R.name.toLowerCase();
    me.court = aim(R, spot, 1);
    for (let i = 0; i < COURT_TRIES + 1 && me.court; i++) { me.recent = [...(me.recent ?? []), cmd]; courtProgress(c); }
    expect(me.court).toBeUndefined();
    expect(me.courtFar?.[R.id]).toBe(Math.abs(spot.x - x) + Math.abs(spot.y - y));
  });

  it('a court sought that would no longer see the player is not said to raise them', () => {
    const { g, c, R, spot } = awayFromCourt(COURT_GAIN_V);
    const me = c.player as Me;
    // nothing done for the realm: no standing, no service, no rank to stand with
    me.court = aim(R, spot, 99);
    const r = g.command('wait');
    expect(text(r)).not.toMatch(/can raise you now/);
    expect(opts(r).some((o) => o.startsWith('travel to the court'))).toBe(false);
    expect(me.court).toBeUndefined();
  });

  it('the next step is told for the realm climbed, wherever the player stands', () => {
    const { c, R } = awayFromCourt(COURT_GAIN_V);
    const me = c.player as Me;
    // a rank held in a realm other than this one
    const [bx, by] = R.id.split(',').map(Number) as [number, number];
    let other: Realm | undefined;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]] as const) {
      const O = c.world.society.realmOf((bx + dx) * REALM_SIZE, (by + dy) * REALM_SIZE) as Realm;
      if (O.id !== R.id && O.v >= 5 && honourOf(c, O)) { other = O; break; }
    }
    expect(other).toBeDefined();
    if (!other) return;
    me.honours = { [other.id]: 1 };
    const ask = nextAsk(c, 'power');
    expect(ask).toContain(' of ' + other.name + ' needs standing');
    expect(ask).toContain('needs met in ' + other.name + ' are service');
  });
});
