/**
 * Version 44 (round 17 playtest issue #113): word from home when a child is born or comes of age, the way home shown,
 * meeting them there as a scene, and an heir come of age counted only once met at home.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { CHILD_DAYS, GROW_DAYS, HOME_V, type Household } from '../systems/household.js';
import { type DestinyState } from '../systems/destiny.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { KEEP_V } from '../systems/homes.js';
import { playerAccount, localCurrency } from '../engine/economy.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const DAY = realMsFor(24 * 60);
type P = { household?: Household; destiny?: DestinyState };

/** Wed to someone in the start town, standing a few rooms away from their home. */
function wedAway(seed = 'allquery-1', fixedVersion?: number) {
  const { game, clock } = newGame(seed, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
  const C = ctx(game);
  play(game, ['hints off']);
  for (let i = 0; i < 200 && !C.actorHere()?.person; i++) {
    const r = game.command('look');
    const o = r.lines.filter((l) => (l as { opts?: string[] }).opts?.length) as { opts: string[] }[];
    game.command(o.length ? o[o.length - 1]!.opts[0]! : 'go north');
  }
  const a = C.actorHere()!;
  expect(a?.person).toBeTruthy();
  const day = Math.floor(worldDay(C.clock.now()));
  C.record({ op: 'set', id: a.id, prop: 'spouse', value: { pid: C.player.id, day } });
  (C.player as P).household = { spouse: { actor: a.id, name: a.name, gen: a.gen ?? 0, day, at: C.key() } };
  const home = C.key();
  const [x, y] = C.pos();
  let away: [number, number] | null = null;
  for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [5, 5], [-5, -5], [3, 3], [-3, 3]] as const) {
    if (C.world.room(x + dx, y + dy, 0).exists && !C.world.room(x + dx, y + dy, 0).actor) { away = [x + dx, y + dy]; break; }
  }
  expect(away).toBeTruthy();
  C.player.pos = [away![0], away![1], 0];
  C.player.seen[away![0] + ',' + away![1] + ',0'] = 1;
  return { game, clock, C, a, home };
}

describe('version 44: a household you come home to', () => {
  it('gates at 44', () => {
    expect(HOME_V).toBe(44);
    const { game } = newGame('h44');
    play(game, ['look']);
    expect(ctx(game).version).toBeGreaterThanOrEqual(44);
  });

  it('a child born while you are away sends word home, the way home is shown, and you meet them there', () => {
    const { game, clock, C, a, home } = wedAway();
    let born = '';
    for (let d = 0; d <= CHILD_DAYS + 1 && !born; d++) { clock.advance(DAY); const t = play(game, ['wait']).join('\n'); if (/have a child/.test(t)) born = t; }
    expect(born).toContain(a.name + ' sends word: come home to meet them.');
    const h = (C.player as P).household!;
    expect(h.call?.kind).toBe('born');
    expect(walkHooks.flatMap((w) => w(C)).some((w) => w.name === 'home' && w.at === home)).toBe(true);
    expect(play(game, ['family']).join('\n')).toMatch(/sent word to come home/);
    // the way home is offered as a tap
    const r = game.command('wait');
    const opts = r.lines.flatMap((l) => (l as { opts?: string[] }).opts ?? []);
    expect(opts.some((o) => o === 'travel to home' || o.startsWith('go '))).toBe(true);
    // at home: the scene, once
    C.player.pos = home.split(',').map(Number) as [number, number, number];
    const t = play(game, ['wait']).join('\n');
    expect(t).toContain('puts ' + h.children![0]!.name + ' in your arms');
    expect(h.call).toBeUndefined();
    expect(play(game, ['wait']).join('\n')).not.toContain('in your arms');
  });

  it('an heir come of age counts for lineage only once met at home', () => {
    const { game, clock, C, home } = wedAway();
    (C.player as P).destiny = { id: 'lineage', marks: {} };
    for (let d = 0; d <= CHILD_DAYS + 1; d++) { clock.advance(DAY); play(game, ['wait']); }
    const h = (C.player as P).household!;
    const k = h.children![0]!;
    h.heir = k.name;
    delete h.call;
    expect(play(game, ['destiny']).join('\n')).toMatch(new RegExp(k.name + ' comes of age (in \\d+ days|tomorrow)'));
    let grown = '';
    for (let d = 0; d <= GROW_DAYS + 1 && !grown; d++) { clock.advance(DAY); const t = play(game, ['wait']).join('\n'); if (/come of age/.test(t)) grown = t; }
    expect(grown).toContain('News from home: ' + k.name + ' has come of age.');
    expect(grown).not.toMatch(/destiny is fulfilled/);
    expect(play(game, ['wait']).join('\n')).not.toMatch(/destiny is fulfilled/);
    C.player.pos = home.split(',').map(Number) as [number, number, number];
    const t = play(game, ['wait']).join('\n');
    expect(t).toContain(k.name + ' is at the door');
    expect(t).toMatch(/destiny is fulfilled/);
  });

  it('nothing is sent home in an older game', () => {
    const { game, clock, C } = wedAway('allquery-1', 43);
    for (let d = 0; d <= CHILD_DAYS + 1; d++) { clock.advance(DAY); play(game, ['wait']); }
    expect((C.player as P).household!.children?.length).toBe(1);
    expect((C.player as P).household!.call).toBeUndefined();
  });

  it('a house bought is remembered: upkeep told once a week, the way back offered before it is lost, paying at the door', () => {
    expect(KEEP_V).toBe(44);
    let found: { game: ReturnType<typeof newGame>['game']; clock: ReturnType<typeof newGame>['clock']; C: GameContext; at: [number, number] } | null = null;
    for (let k = 0; k < 12 && !found; k++) {
      const { game, clock } = newGame('keep44-' + k, { startInTown: true });
      play(game, ['look', 'hints off']);
      const C = ctx(game), [x, y] = C.pos();
      const S = C.world.places.settlementAt(x, y)?.s;
      for (const cell of S?.cells ?? []) {
        const [cx, cy] = cell.split(',').map(Number) as [number, number];
        if (C.roomThings(cx + ',' + cy + ',0').some((o) => o.kind === 'empty house')) { found = { game, clock, C, at: [cx, cy] }; break; }
      }
    }
    expect(found).toBeTruthy();
    const { game, clock, C, at } = found!;
    C.player.pos = [at[0], at[1], 0];
    C.record({ op: 'pay', from: 'faucet:test', to: playerAccount(C.player.id), amount: 400, cur: localCurrency(C) } as never);
    expect(play(game, ['buy house']).join('\n')).toMatch(/key is yours/);
    // away from it, a week on
    const S = C.world.places.settlementAt(at[0], at[1])!.s;
    const away = S.cells.map((cell) => cell.split(',').map(Number) as [number, number]).find(([cx, cy]) => Math.abs(cx - at[0]) + Math.abs(cy - at[1]) >= 3) ?? [at[0] + 6, at[1]];
    C.player.pos = [away[0], away[1], 0];
    clock.advance(DAY * 7);
    let t = play(game, ['wait']).join('\n');
    expect(t).toMatch(/Upkeep on your house in .+ is due: 1 week/);
    expect(play(game, ['wait']).join('\n')).not.toMatch(/Upkeep on your house/);
    clock.advance(DAY * 7);
    t = play(game, ['wait']).join('\n');
    expect(t).toMatch(/is due: 2 weeks/);
    expect(walkHooks.flatMap((w) => w(C)).some((w) => w.name === 'my house')).toBe(true);
    const r = game.command('wait');
    const opts = r.lines.flatMap((l) => (l as { opts?: string[] }).opts ?? []);
    expect(opts.some((o) => o === 'travel to my house' || o.startsWith('go '))).toBe(true);
    C.player.pos = [at[0], at[1], 0];
    const r2 = game.command('wait');
    expect(r2.lines.flatMap((l) => (l as { opts?: string[] }).opts ?? [])).toContain('pay upkeep');
    expect(play(game, ['pay upkeep']).join('\n')).toMatch(/house is yours, clear/);
    // three weeks unpaid: word that it is lost
    C.player.pos = [away[0], away[1], 0];
    clock.advance(DAY * 7 * 3);
    expect(play(game, ['wait']).join('\n')).toMatch(/squatters have moved into your house/);
  });

  it('version 47 (#195): travel to home goes to your own home, never to someone\'s home of the same word', () => {
    const { game, C, home } = wedAway();
    expect(C.version).toBeGreaterThanOrEqual(47);
    (C.player as P).household!.call = { kind: 'visit', name: '' };
    const [hx, hy] = home.split(',').map(Number) as [number, number];
    const [x, y] = C.pos();
    // someone else's home, the other way
    const other = [x + (x - hx), y + (y - hy)] as [number, number];
    const fake = () => [{ name: "Lelian's home", at: other[0] + ',' + other[1] + ',0' }];
    walkHooks.unshift(fake);
    try {
      const d0 = Math.abs(x - hx) + Math.abs(y - hy);
      game.command('travel to home');
      const [x1, y1] = C.pos();
      expect(Math.abs(x1 - hx) + Math.abs(y1 - hy)).toBeLessThan(d0);
    } finally { walkHooks.splice(walkHooks.indexOf(fake), 1); }
  });
});
