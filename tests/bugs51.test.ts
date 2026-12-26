/**
 * Version 51, the bug pass after the tap curator: everyone talked to is remembered (#398), a vehicle that can't go is
 * never offered to ride (#400), "travel to my house" on a mount goes to the house (#401), and a captive whose captors
 * fall in the fight comes away at once (#405).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { foeSoon, noteTalked, SOON_V, TALKED_V } from '../engine/next.js';
import { HOSTILE } from '../engine/creatures.js';
import { worldMinutes } from '../engine/clock.js';
import { DRY_V, OWN_WAY_V, riding } from '../systems/transport.js';
import { CURE_REACH_V, FREED_V, needOf, WELL_V } from '../systems/quests.js';
import { personIll } from '../systems/society.js';
import { canTrade, closingSoon, SHUT_SOON_V, shopOf } from '../systems/town.js';
import { WORLD_EPOCH_MS, realMsFor as msFor } from '../engine/clock.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { walkHooks } from '../engine/game.js';
import { charterAt, contrabandOf, CROSS_V } from '../systems/finance.js';
import { holderOf } from '../engine/war.js';
import { worldDay } from '../engine/calendar.js';
import type { KindDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type L = { s?: string; opts?: string[] };
const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];

describe('version 51: the bug pass', () => {
  it('gates at the open version', () => { for (const v of [TALKED_V, DRY_V, OWN_WAY_V, FREED_V, SOON_V, CROSS_V, CURE_REACH_V, WELL_V, SHUT_SOON_V]) expect(v).toBe(51); });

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

  it('badly hurt, rest is not offered when something that fights comes in as the hour turns (#174)', () => {
    const { game, clock } = newGame('soon-51');
    play(game, ['look', 'hints off']);
    const c = ctxOf(game), [sx, sy] = c.world.start();
    const hostileAt = (x: number, y: number, t: number) => c.creatures.creaturesAt(x, y, 0, t).some((k) => HOSTILE.has(k.def.behaviour));
    let found = false;
    for (let h = 0; h < 48 && !found; h++) {
      const now = c.clock.now(), left = 60 - (worldMinutes(now) % 60);
      const soon = clock.now() + realMsFor(left - 10);
      for (let x = sx - 25; x <= sx + 25 && !found; x++) for (let y = sy - 25; y <= sy + 25 && !found; y++) {
        if (!c.world.room(x, y, 0).exists || c.world.room(x, y, 0).settlement || c.world.lawAt(x, y) === 'sanctuary') continue;
        if (hostileAt(x, y, soon) || !hostileAt(x, y, soon + realMsFor(15))) continue;
        clock.set(soon);
        game.player.pos = [x, y, 0]; game.player.seen[x + ',' + y + ',0'] = 1;
        expect(foeSoon(c)).toBe(true);
        ensureLife(c).hp = 2;
        const taps = (game.command('look').lines as L[]).flatMap((l) => l.opts ?? []);
        expect(taps.filter((t) => /^(?:rest|sleep)\b/.test(t))).toEqual([]);
        found = true;
      }
      clock.advance(realMsFor(60));
    }
    expect(found).toBe(true);
  });

  it('a journey stops once before a border whose guards would take something carried (#407)', () => {
    let checked = 0;
    for (const seed of ['allquery-1', 'lantern', 'moss', 'ember', 'tide', 'harbour', 'quill', 'stone', 'border-1', 'border-2']) {
      if (checked) break;
      const { game } = newGame(seed);
      play(game, ['look', 'hints off']);
      const c = ctxOf(game), [sx, sy] = c.world.start(), day = worldDay(c.clock.now());
      let spot: { from: [number, number]; to: [number, number]; tag: string } | undefined;
      for (let x = sx - 60; x <= sx + 60 && !spot; x++) for (let y = sy - 60; y <= sy + 60 && !spot; y++) {
        const rm = c.world.room(x, y, 0);
        if (!rm.exists || !rm.road) continue;
        const h = charterAt(c, x, y);
        const tag = h && h.C.search > 0 ? contrabandOf(c, h.R, h.C) : null;
        if (!h || !tag) continue;
        const ex = c.world.exits(x, y, 0);
        for (const d of ['n', 's', 'e', 'w']) {
          const f = ex[d]?.to;
          if (!f || ex[d]?.blocked) continue;
          const [fx, fy] = c.world.regionCoords(f[0], f[1]), [tx, ty] = c.world.regionCoords(x, y);
          if ((fx === tx && fy === ty) || holderOf(c, fx, fy, day).id === h.R.id || !c.world.room(f[0], f[1], 0).exists) continue;
          spot = { from: [f[0], f[1]], to: [x, y], tag }; break;
        }
      }
      if (!spot) continue;
      const kind = c.registry.all<KindDef & { id: string; tags?: string[] }>('kinds').find((k) => (k.tags ?? []).includes(spot!.tag));
      if (!kind) continue;
      game.player.pos = [spot.from[0], spot.from[1], 0];
      c.record({ op: 'spawn', id: 'test:goods', kind: kind.id, at: c.key(), v: c.version, source: 'faucet:test' });
      c.transfer('test:goods', c.key(), c.invKey);
      const hook = () => [{ name: 'Testa\'s trouble', at: spot!.to[0] + ',' + spot!.to[1] + ',0' }];
      walkHooks.push(hook);
      try {
        const first = play(game, ['travel to testas trouble']).join('\n');
        expect(first).toMatch(/You stop before the border of/);
        expect(c.key()).toBe(spot.from[0] + ',' + spot.from[1] + ',0');
        play(game, ['travel to testas trouble']);
        expect(c.key()).toBe(spot.to[0] + ',' + spot.to[1] + ',0');
      } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('a cure job shows the way to a cure as far as it was looked for, and ends when the asker is well again (#406)', () => {
    const taken = (fixedVersion: number) => {
      const r = newGame('lantern', { fixedVersion });
      play(r.game, ['look', 'hints off']);
      const c = ctxOf(r.game), [sx, sy] = c.world.start();
      for (let d = 0; d < 10; d++) {
        for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
          const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
          if (!a || !n || n.N.type !== 'cure' || n.met || n.failed || c.clock.now() >= n.ends) continue;
          r.game.player.pos = [x, y, 0]; r.game.player.seen[x + ',' + y + ',0'] = 1;
          for (const p of c.world.places.near(x, y, 1)) if (p.type === 'settlement') r.game.player.seen[p.x + ',' + p.y + ',0'] = 1;
          if (!(r.game.command('talk').lines as L[]).some((l) => l.opts?.includes('accept'))) continue;
          r.game.command('accept');
          return { ...r, c, a };
        }
        r.clock.advance(realMsFor(24 * 60));
      }
      throw new Error('no cure job');
    };
    const shop = (g: Game) => (g.command('look').lines as L[]).some((l) => /'s shop/.test(String(l.s)));
    const now = taken(CURE_REACH_V), before = taken(CURE_REACH_V - 1);
    expect(shop(now.game)).toBe(true);
    expect(shop(before.game)).toBe(false);
    // (sickness is drawn day by day: once the asker is well, the job ends, and says so)
    const q = now.game.player.quests!.find((j) => j.type === 'cure')!;
    let said = '';
    for (let h = 0; h < 72 && q.state === 'open'; h++) { now.clock.advance(realMsFor(60)); said = play(now.game, ['wait']).join('\n'); }
    expect(q.state).toBe('failed');
    expect(personIll(now.c, now.a)).toBeNull();
    expect(said).toMatch(/no longer needs a cure from you/);
    expect(now.game.player.journal?.some((j) => j.kind === 'failed') ?? false).toBe(false);
  });

  it('a keeper about to shut is not offered as a tap to trade with, and says so (#412)', () => {
    const { game, clock } = newGame('allquery-1', { startInTown: true });
    play(game, ['look', 'hints off']);
    const c = ctxOf(game), [x, y] = c.pos();
    // (world minute m of day 2: the world clock starts at 06:00)
    const at = (m: number) => clock.set(WORLD_EPOCH_MS + msFor(2 * 1440 + m - 360));
    at(12 * 60);
    const S = c.world.places.settlementAt(x, y)!.s;
    let checked = 0;
    for (const cell of S.cells) {
      const k = cell + ',0', a = c.world.room(...xyz(k)).actor;
      if (!a || !shopOf(c, a)) continue;
      game.player.pos = xyz(k);
      // the last minutes of the day's trading: shops shut at night (22:00)
      at(21 * 60 + 50);
      if (!canTrade(c, a) || !closingSoon(c, a)) continue;
      const lines = game.command('wares').lines as L[];
      expect(lines.some((l) => /starting to put things away/.test(String(l.s)))).toBe(true);
      expect(lines.flatMap((l) => l.opts ?? []).filter((o) => /^buy /.test(o))).toEqual([]);
      at(15 * 60);
      expect(closingSoon(c, a)).toBe(false);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
