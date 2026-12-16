/**
 * Version 44 (round 17 playtest issues #78, #96, #97, #106): a town's laws warn before they fine. A weapon in hand is
 * slung on coming into a town that wants blades sheathed and taken in hand again on leaving; the curfew warns first and
 * fines only someone still walking the dark streets a while later; every fine, and every trader who won't deal over
 * one, comes with the way to settle it.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { CURFEW_GRACE, FINE_V, finesOwed, settleWay } from '../systems/society.js';
import { holsterHooks } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import { playerAccount } from '../engine/economy.js';
import type { GameContext } from '../engine/game.js';

type Game = ReturnType<typeof newGame>['game'];
const ctx = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctx(g), id = 'test:' + kind.replace(/\s/g, '-') + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
const grant = (g: Game, amount: number, cur: string) => ctx(g).record({ op: 'pay', from: 'faucet:test', to: playerAccount(g.player.id), amount, cur, why: 'test' });
const faction = (c: GameContext) => c.world.society.realmOf(...c.world.regionCoords(c.pos()[0], c.pos()[1])).faction;

/** A town square near the start of `seed` whose laws include `law`, and a room outside any town. */
function lawTown(seed: string, law: string, fixedVersion?: number) {
  const { game, clock } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), W = c.world, [sx, sy] = W.start();
  ensureLife(c);
  for (let d = 0; d < 200; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy;
    if (!W.room(x, y, 0).settlement || !W.places.settlementAt(x, y)) continue;
    if (!W.society.regionSociety(...W.regionCoords(x, y)).laws.some((l) => l.id === law)) continue;
    // a room in the wild beside the town, so stepping out leaves it
    for (const [ox, oy] of [[x + 6, y], [x - 6, y], [x, y + 6], [x, y - 6]] as const) {
      const o = W.room(ox, oy, 0);
      if (o.exists && !o.settlement) return { game, clock, c, town: [x, y, 0] as [number, number, number], out: [ox, oy, 0] as [number, number, number] };
    }
  }
  throw new Error('no town with ' + law + ' near ' + seed);
}

describe('version 44: the town warns before it fines', () => {
  it('gates at 44 and has its lines', () => {
    expect(FINE_V).toBe(44);
    const { c } = lawTown('fines-6', 'no-weapons');
    for (const id of ['law.curfew.warn', 'law.weapon.slung', 'law.weapon.drawn']) expect(c.world.phrases(id)[0]).toBeTruthy();
  });

  it('a weapon is slung coming into a town that wants blades sheathed, unfined, and taken in hand again outside', () => {
    const { game, c, town, out } = lawTown('fines-6', 'no-weapons');
    c.player.pos = out;
    const spear = give(game, 'spear');
    play(game, ['wield spear']);
    expect(c.player.equipped?.wield).toBe(spear);
    c.player.pos = town;
    const said = play(game, ['wait']).join('\n');
    expect(said).toMatch(/You sling the [a-z ]*spear/);
    expect(c.player.equipped?.wield).toBeUndefined();
    expect(finesOwed(c, faction(c))).toBe(0);
    // nothing offers the knife in hand again while the law holds here
    expect(holsterHooks.some((h) => h(c))).toBe(true);
    for (let i = 0; i < 5; i++) expect(game.command('wait').lines.flatMap((l) => l.opts ?? [])).not.toContain('wield spear');
    c.player.pos = out;
    expect(play(game, ['wait']).join('\n')).toMatch(/You take the [a-z ]*spear in hand again/);
    expect(c.player.equipped?.wield).toBe(spear);
  });

  it('taking the weapon in hand again in that town the same day is fined, with the way to pay', () => {
    const { game, c, town, out } = lawTown('fines-6', 'no-weapons');
    c.player.pos = out;
    give(game, 'spear');
    play(game, ['wield spear']);
    c.player.pos = town;
    play(game, ['wait']);
    grant(game, 50, c.world.society.realmOf(...c.world.regionCoords(town[0], town[1])).currency);
    const lines = game.command('wield spear').lines;
    expect(finesOwed(c, faction(c))).toBeGreaterThan(0);
    expect(lines.flatMap((l) => l.opts ?? [])).toContain('pay fine');
  });

  it('before version 44 the knife in hand is fined on arrival', () => {
    const { game, c, town, out } = lawTown('fines-6', 'no-weapons', 43);
    c.player.pos = out;
    give(game, 'spear');
    play(game, ['wield spear']);
    c.player.pos = town;
    play(game, ['wait']);
    expect(finesOwed(c, faction(c))).toBeGreaterThan(0);
  });

  it('the curfew warns, spares the one who stays put, and fines only someone still walking the dark streets', () => {
    const { game, clock, c, town } = lawTown('fines-6', 'curfew');
    c.player.pos = town;
    // a dark night (a moonlit one is light enough to walk by)
    for (let i = 0; i < 48 * 40 && !(c.phase() === 'night' && c.lightHere(true) === 'dark'); i++) clock.advance(30 * 60 * 1000 / 12);
    expect(c.lightHere(true)).toBe('dark');
    const first = play(game, ['wait']).join('\n');
    expect(first).toMatch(/The watch is about/);
    expect(finesOwed(c, faction(c))).toBe(0);
    for (let i = 0; i < CURFEW_GRACE + 2; i++) play(game, ['wait']);
    expect(finesOwed(c, faction(c))).toBe(0);
    // a step along the dark streets, after the warning and a while, is fined (once that night)
    const ways = Object.entries(c.world.exits(...c.pos())).filter(([, e]) => e.to && !e.blocked && c.world.room(...e.to).settlement);
    expect(ways.length).toBeGreaterThan(0);
    play(game, ['go ' + ways[0][0]]);
    const owed = finesOwed(c, faction(c));
    expect(owed).toBeGreaterThan(0);
    const back = Object.entries(c.world.exits(...c.pos())).find(([, e]) => e.to?.join() === town.join());
    if (back) play(game, ['go ' + back[0]]);
    expect(finesOwed(c, faction(c))).toBe(owed);
  });

  it('a fine that can\'t be paid points to work, and one that can offers pay fine', () => {
    const { game, c, town } = lawTown('fines-6', 'no-weapons');
    c.player.pos = town;
    const R = c.world.society.realmOf(...c.world.regionCoords(town[0], town[1]));
    c.record({ op: 'set', id: R.faction, prop: 'fine:' + c.player.id, value: 1000 });
    const broke = settleWay(c, R.faction);
    expect(broke.flatMap((l) => l.opts ?? [])).not.toContain('pay fine');
    grant(game, 2000, R.currency);
    expect(settleWay(c, R.faction).flatMap((l) => l.opts ?? [])).toContain('pay fine');
    const paid = play(game, ['pay fine']).join('\n');
    expect(paid).toMatch(/You pay your fine/);
    expect(finesOwed(c, R.faction)).toBe(0);
  });
});
