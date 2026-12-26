/**
 * Version 51, the bug pass after the tap curator: everyone talked to is remembered (#398), a vehicle that can't go is
 * never offered to ride (#400), "travel to my house" on a mount goes to the house (#401), and a captive whose captors
 * fall in the fight comes away at once (#405).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { noteTalked, TALKED_V } from '../engine/next.js';
import { DRY_V, OWN_WAY_V, riding } from '../systems/transport.js';
import { FREED_V, needOf } from '../systems/quests.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { walkHooks } from '../engine/game.js';

type Game = ReturnType<typeof newGame>['game'];
type L = { s?: string; opts?: string[] };
const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];

describe('version 51: the bug pass', () => {
  it('gates at the open version', () => { for (const v of [TALKED_V, DRY_V, OWN_WAY_V, FREED_V]) expect(v).toBe(51); });

  it('everyone talked to is remembered, not only the last forty (#398)', () => {
    const fake = (version: number) => {
      let id = '';
      const c = { version, player: { talked: [] as string[] }, actorHere: () => ({ id }) } as unknown as GameContext;
      for (let k = 0; k < 60; k++) { id = 'actor@' + k; noteTalked(c, { verb: 'talk' } as never); }
      return c.player.talked!;
    };
    expect(fake(51)).toContain('actor@0');
    expect(fake(51)).toHaveLength(60);
    expect(fake(50)).toHaveLength(40);
    expect(fake(50)).not.toContain('actor@0');
  });

  it('a dry vehicle left behind is not offered to ride again (#400)', () => {
    for (const v of [DRY_V, DRY_V - 1]) {
      const { game } = newGame('leave-48', { startInTown: false, fixedVersion: v });
      play(game, ['look', 'hints off']);
      const c = ctxOf(game), id = 'test:buggy';
      c.record({ op: 'spawn', id, kind: 'dune buggy', at: c.key(), v: c.version, source: 'faucet:test' });
      c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
      c.record({ op: 'set', id, prop: 'fuel', value: { n: 0, t: c.clock.now() } });
      const [x, y] = c.pos();
      let to: string | undefined;
      for (const [dx, dy] of [[12, 0], [-12, 0], [0, 12], [0, -12], [10, 0], [-10, 0]]) if (c.world.room(x + dx!, y + dy!, 0).exists) { to = x + dx! + ',' + (y + dy!) + ',0'; break; }
      const hook = () => [{ name: 'Testa\'s trouble', at: to! }];
      walkHooks.push(hook);
      try {
        const lines = game.command('travel to testas trouble').lines as L[];
        const taps = lines.flatMap((l) => l.opts ?? []);
        if (v >= DRY_V) expect(taps).not.toContain('ride dune buggy');
        else expect(taps).toContain('ride dune buggy');
      } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
    }
  });

  it('on a mount, travel to my house goes to the house, not to a cabin (#401)', () => {
    // (worlds where version 50 rode to an abandoned cabin for "my house")
    for (const seed of ['house-6', 'house-7']) for (const v of [OWN_WAY_V, OWN_WAY_V - 1]) {
      const { game } = newGame(seed, { startInTown: true, fixedVersion: v });
      play(game, ['look', 'hints off']);
      const C = ctxOf(game), [x, y] = C.pos();
      const S = C.world.places.settlementAt(x, y)?.s;
      const cell = (S?.cells ?? []).find((cl) => C.roomThings(cl + ',0').some((o) => o.kind === 'empty house'))!;
      const at = xyz(cell + ',0');
      C.player.pos = at;
      C.record({ op: 'pay', from: 'faucet:test', to: playerAccount(C.player.id), amount: 400, cur: localCurrency(C) } as never);
      play(game, ['buy house']);
      const away = [[5, 0], [-5, 0], [0, 5], [0, -5]].map(([dx, dy]) => [at[0] + dx!, at[1] + dy!] as [number, number]).find(([cx, cy]) => C.world.room(cx, cy, 0).exists && !C.world.room(cx, cy, 0).settlement)!;
      C.player.pos = [away[0], away[1], 0];
      const id = 'test:camel';
      C.record({ op: 'spawn', id, kind: 'camel', at: C.key(), v: C.version, source: 'faucet:test' });
      C.record({ op: 'set', id, prop: 'owner', value: C.player.id });
      play(game, ['ride camel']);
      expect(riding(C)).not.toBeNull();
      const out = play(game, ['travel to my house']).join('\n');
      if (v < OWN_WAY_V) { expect(out).toMatch(/abandoned cabin/); continue; }
      expect(out, seed).not.toMatch(/come to the abandoned cabin/);
      expect(C.key() === cell + ',0' || C.player.journey?.to === cell + ',0', seed).toBe(true);
    }
  });

  it('a captive whose captors fall in the fight comes away at once (#405)', () => {
    const runs = (v: number) => {
    const freed: boolean[] = [];
    for (const seed of ['lantern', 'moss', 'allquery-1', 'ember', 'tide', 'harbour', 'quill', 'stone']) {
      const r = newGame(seed, { fixedVersion: v });
      const game: Game = r.game;
      play(game, ['look', 'hints off']);
      const c = ctxOf(game), [sx, sy] = c.world.start();
      let q: NonNullable<typeof game.player.quests>[number] | undefined;
      for (let d = 0; d < 20 && !q; d++) {
        for (let x = sx - 30; x <= sx + 30 && !q; x++) for (let y = sy - 30; y <= sy + 30 && !q; y++) {
          const a = c.world.room(x, y, 0).actor;
          const n = a?.person ? needOf(c, a) : null;
          if (!a || !n || n.N.type !== 'rescue' || !n.lair || n.met || n.failed || c.clock.now() >= n.ends) continue;
          game.player.pos = [x, y, 0]; game.player.seen[x + ',' + y + ',0'] = 1;
          play(game, ['talk', 'accept']);
          q = game.player.quests?.find((j) => j.type === 'rescue');
        }
        if (!q) r.clock.advance(realMsFor(24 * 60));
      }
      if (!q) continue;
      ensureLife(c).hp = 9999;
      let held = false;
      for (let h = 0; h < 24 * 6 && !held; h++) {
        const here = c.creatures.creaturesAt(...xyz(q.target!), c.clock.now()).filter((k) => k.def.id === q!.creature);
        if (here.length) { game.player.pos = xyz(q.target!); game.player.seen[q.target!] = 1; play(game, ['wait']); held = q.held !== undefined; }
        else { r.clock.advance(realMsFor(60)); q.until = c.clock.now() + realMsFor(24 * 60 * 3); }
      }
      if (!held) continue;
      for (let k = 0; k < 40 && !q.following; k++) {
        const C = c.creatures.creaturesAt(...c.pos(), c.clock.now()).find((x) => x.def.id === q!.creature);
        if (!C) break;
        ensureLife(c).hp = 9999;
        play(game, ['attack ' + C.def.word]);
      }
      if (c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((x) => x.def.id === q!.creature)) continue;
      freed.push(!!q.following);
    }
    return freed;
    };
    const now = runs(FREED_V), before = runs(FREED_V - 1);
    expect(now.length).toBeGreaterThan(0);
    expect(now.every(Boolean)).toBe(true);
    expect(before.some((f) => !f)).toBe(true);
  }, 120_000);
});
