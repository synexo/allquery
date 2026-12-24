/**
 * Version 50 (round 29, #347): taps that are refused. Of several things alike, the one whose whole name is the words is
 * the one meant, so a sale offered as "sell rune blade" beside an old and a slender rune blade sells the plain one; and a
 * `travel to` whose place travel wouldn't find is never offered.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { EXACT_V, type GameContext } from '../engine/game.js';
import { shopOf } from '../systems/town.js';
import { whereabouts } from '../engine/schedule.js';
import { haltHooks, nextHooks } from '../engine/next.js';
import { FOUND_V } from '../systems/transport.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

function atKeeper(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const a = c.world.room(sx + dx, sy + dy, 0).actor;
    if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, c };
  }
  return null;
}
/** Three rune blades carried: a plain one, an old one and a slender one. */
function blades(c: GameContext) {
  for (const [i, adj] of ['', 'old', 'slender'].entries()) {
    const id = 'test:blade:' + i;
    c.record({ op: 'spawn', id, kind: 'rune blade', at: c.key(), v: c.version, source: 'faucet:test', props: { adj } } as never);
    c.transfer(id, c.key(), c.invKey);
  }
  return c.inventory().filter((o) => o.kind === 'rune blade');
}

describe('version 50: a name that is the whole name means that one', () => {
  it('gates at 50', () => expect(EXACT_V).toBe(50));

  it('"rune blade" is the plain one of three, and a sale offered by that name goes through', () => {
    let tried = 0;
    for (const seed of ['exact-1', 'exact-2', 'exact-3', 'exact-4']) {
      const k = atKeeper(seed);
      if (!k) continue;
      const { game, c } = k, mine = blades(c);
      const names = new Set(mine.map((o) => o.name));
      if (names.size < 3) continue;
      const plain = mine.find((o) => o.name.toLowerCase() === o.noun)!;
      const r = c.resolve(['rune', 'blade'], c.inventory().map((o) => ({ o, where: 'inv' as const })));
      expect('list' in r && r.list[0]!.o.id).toBe(plain.id);
      for (const h of nextHooks) {
        const o = h(c, null);
        if (!o?.cmd.startsWith('sell ')) continue;
        expect(play(game, [o.cmd]).join('\n'), o.cmd).toMatch(/You sell the /);
      }
      tried++;
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('before version 50 the plain name was asked about', () => {
    const k = atKeeper('exact-1', EXACT_V - 1)!;
    const mine = blades(k.c);
    if (new Set(mine.map((o) => o.name)).size < 3) return;
    expect('err' in k.c.resolve(['rune', 'blade'], k.c.inventory().map((o) => ({ o, where: 'inv' as const })))).toBe(true);
  });
});

describe('version 50: no travel offered to a place travel would not find', () => {
  it('gates at 50', () => expect(FOUND_V).toBe(50));
  it('a travel to a name no place has halts (so it is never offered), and did not before', () => {
    const { game } = newGame('found-1', { startInTown: false });
    play(game, ['look']);
    const c = ctx(game);
    expect(haltHooks.some((h) => h(c, 'travel to qqzzxx'))).toBe(true);
    const old = newGame('found-1', { startInTown: false, fixedVersion: FOUND_V - 1 }).game;
    play(old, ['look']);
    expect(haltHooks.some((h) => h(ctx(old), 'travel to qqzzxx'))).toBe(false);
  });
});
