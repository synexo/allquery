/**
 * Stage 3 gate (design doc, staged roadmap):
 * 1. A quest from a real need can be followed and finished, and changes the world.
 * 2. A fight resolves the same way on replay.
 * 3. No item or coin can be duplicated.
 */
import { describe, expect, it } from 'vitest';
import { conservation, DeltaStore, playerAccount, type Delta, type World } from '../engine/index.js';
import { needOf } from '../systems/quests.js';
import { newGame } from './lib/helpers.js';

const SEEDS = ['allquery-1', 'lantern', 'x7'];
const DIRS: Record<string, [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };

/** Shortest walk on open ground between two rooms (directions), or null. */
function path(W: World, from: [number, number], to: [number, number], limit = 20): string[] | null {
  const key = (x: number, y: number) => x + ',' + y;
  const prev = new Map<string, [string, string] | null>([[key(...from), null]]);
  const q: [number, number][] = [from];
  while (q.length) {
    const [x, y] = q.shift()!;
    if (x === to[0] && y === to[1]) {
      const out: string[] = [];
      let k = key(x, y);
      while (prev.get(k)) { const [p, d] = prev.get(k)!; out.unshift(d); k = p; }
      return out;
    }
    if (Math.abs(x - from[0]) > limit || Math.abs(y - from[1]) > limit) continue;
    const ex = W.exits(x, y, 0);
    for (const [d, [dx, dy]] of Object.entries(DIRS)) {
      if (!ex[d]?.to) continue;
      const k = key(x + dx, y + dy);
      if (prev.has(k)) continue;
      prev.set(k, [key(x, y), d]);
      q.push([x + dx, y + dy]);
    }
  }
  return null;
}

/** Advance the clock until the part of the day the test needs. */
function until(game: ReturnType<typeof newGame>['game'], clock: ReturnType<typeof newGame>['clock'], phase: string) {
  for (let i = 0; i < 400 && game.ctx.phase() !== phase; i++) clock.advance(5 * 60 * 1000);
}

describe.each(SEEDS)('stage 3 gate, seed %s', (seed) => {
  it('a quest from a real need can be followed and finished, and changes the world', () => {
    const probe = newGame(seed);
    until(probe.game, probe.clock, 'dusk');
    const W = probe.game.world, [sx, sy] = W.start();
    let found: { home: [number, number]; target: string; actor: string } | null = null;
    for (let r = 0; r < 90 && !found; r++) for (let x = sx - r; x <= sx + r && !found; x++) for (const y of [sy - r, sy + r]) {
      const a = W.room(x, y, 0).actor;
      if (!a?.person) continue;
      const n = needOf(probe.game.ctx, a);
      if (!n || n.N.type !== 'lost-animal' || n.met) continue;
      const [tx, ty] = n.target!.split(',').map(Number) as [number, number];
      if (!path(W, [x, y], [tx, ty])) continue;
      found = { home: [x, y], target: n.target!, actor: a.id };
      break;
    }
    expect(found, 'a person with a lost animal').not.toBeNull();
    const { home, target, actor } = found!;
    const save = probe.game.save();
    save.player.pos = [home[0], home[1], 0];
    save.player.woke = true;
    save.player.guide = { done: [], shown: 0, last: 0, off: true };
    const { game, clock } = newGame(seed, { save });
    clock.set(probe.clock.now());
    const talk = game.command('talk').lines.map((l) => l.s).join(' ');
    expect(talk).toContain('accept');
    expect(game.command('accept').lines.map((l) => l.s).join(' ')).toContain('Thank');
    const [tx, ty] = target.split(',').map(Number) as [number, number];
    // follow it: walk to where it strayed; it is really there
    let seen = '';
    for (const d of path(game.world, home, [tx, ty])!) seen = game.command(d).lines.map((l) => l.s).join(' ');
    expect(seen).toMatch(/trailing a frayed rope|take the .*rope/);
    // bring it home
    let back = '';
    for (const d of path(game.world, [tx, ty], home)!) back += ' ' + game.command(d).lines.map((l) => l.s).join(' ');
    expect(back).toContain('You are paid');
    expect(game.player.quests!.find((q) => q.actor === actor)!.state).toBe('done');
    // the world changed: someone else coming by sees the animal home, and nothing left out there
    const other = { ...structuredClone(game.save()), player: { ...game.save().player, id: 'someone-else', quests: [], pos: [home[0], home[1], 0] as [number, number, number] } };
    const { game: g2, clock: c2 } = newGame(seed, { save: other });
    c2.set(clock.now());
    expect(g2.command('look').lines.map((l) => l.s).join(' ')).toContain('safe home');
    expect(g2.ctx.store.prop(actor, 'opinion:' + game.player.id)).toBeGreaterThan(0);
    expect(conservation(game.ctx.store.log).problems).toEqual([]);
  });

  it('a fight resolves the same way on replay', () => {
    const probe = newGame(seed);
    probe.game.command('look');
    const W = probe.game.world, [sx, sy] = W.start();
    let at: [number, number] | null = null;
    for (let r = 3; r < 80 && !at; r++) for (let x = sx - r; x <= sx + r && !at; x++) for (const y of [sy - r, sy + r]) {
      if (probe.game.ctx.creatures.creaturesAt(x, y, 0, probe.clock.now()).some((k) => k.def.behaviour === 'territorial' || k.def.behaviour === 'predator')) { at = [x, y]; break; }
    }
    expect(at, 'a creature to fight').not.toBeNull();
    const save = probe.game.save();
    save.player.pos = [at![0], at![1], 0];
    save.player.woke = true;
    const run = () => {
      const { game, clock } = newGame(seed, { save: structuredClone(save) });
      clock.set(probe.clock.now());
      const lines = ['look', 'attack', 'attack', 'attack', 'attack', 'attack', 'attack', 'status'].flatMap((c) => game.command(c).lines.map((l) => l.s));
      return { lines, deltas: game.ctx.store.log.map((d: Delta) => JSON.stringify({ ...d, t: 0 })), body: game.player.body };
    };
    const a = run(), b = run();
    expect(a.lines.join('\n')).toContain('You ');
    expect(b).toEqual(a);
  });
});

describe('stage 3 gate: no item or coin can be duplicated', () => {
  it('buying and selling back never makes money, and the ledger always balances', () => {
    const probe = newGame('allquery-1');
    until(probe.game, probe.clock, 'day');
    const W = probe.game.world, [sx, sy] = W.start();
    let shop: [number, number] | null = null;
    for (let r = 0; r < 120 && !shop; r++) for (let x = sx - r; x <= sx + r && !shop; x++) for (const y of [sy - r, sy + r]) {
      const a = W.room(x, y, 0).actor;
      if (a && ['smith', 'innkeeper', 'grower', 'weaver', 'medic', 'cleric', 'tinker'].includes(a.person ?? '')) { shop = [x, y]; break; }
    }
    expect(shop).not.toBeNull();
    const save = probe.game.save();
    save.player.pos = [shop![0], shop![1], 0];
    save.player.woke = true;
    const { game, clock } = newGame('allquery-1', { save });
    clock.set(probe.clock.now());
    game.command('status');
    const purse = () => Object.values(game.ctx.store.purse(playerAccount(game.player.id))).reduce((a, b) => a + b, 0);
    const start = purse();
    expect(start).toBeGreaterThan(0);
    const wares = game.command('wares').lines.map((l) => l.s).filter((s) => /: \d+ /.test(s));
    expect(wares.length).toBeGreaterThan(0);
    for (const w of wares) {
      const name = w.split(':')[0]!.toLowerCase();
      const before = purse();
      const bought = game.command('buy ' + name).lines.map((l) => l.s).join(' ');
      if (!bought.startsWith('You buy')) continue;
      game.command('sell ' + name);
      expect(purse(), 'buy then sell ' + name).toBeLessThan(before);
    }
    const report = conservation(game.ctx.store.log);
    expect(report.problems).toEqual([]);
  });

  it('two players racing for the last thing: only one gets it, and the ledger refuses overdrafts', () => {
    const s = new DeltaStore();
    s.record({ op: 'spawn', id: 'buy:shop:0', kind: 'bread', at: '0,0,0', v: 3, source: 'shop:inn' }, 'alice', 1, 3);
    s.record({ op: 'move', id: 'buy:shop:0', from: '0,0,0', to: 'inv:alice' }, 'alice', 2, 3);
    expect(() => s.record({ op: 'spawn', id: 'buy:shop:0', kind: 'bread', at: '0,0,0', v: 3, source: 'shop:inn' }, 'bob', 3, 3)).toThrow();
    expect(() => s.record({ op: 'move', id: 'buy:shop:0', from: '0,0,0', to: 'inv:bob' }, 'bob', 4, 3)).toThrow();
    s.record({ op: 'pay', from: 'faucet:start', to: 'player:bob', amount: 5, cur: 'coin' }, 'world', 5, 3);
    expect(() => s.record({ op: 'pay', from: 'player:bob', to: 'actor:inn', amount: 6, cur: 'coin' }, 'bob', 6, 3)).toThrow();
    expect(() => s.record({ op: 'pay', from: 'player:bob', to: 'faucet:start', amount: 1, cur: 'coin' }, 'bob', 7, 3)).toThrow();
    expect(conservation(s.log).problems).toEqual([]);
  });

  it('a kill leaves its yield once, however often the moment is replayed', () => {
    const s = new DeltaStore();
    const d = s.record({ op: 'spawn', id: 'kill:cr@1,1,0:wolf~0.0:0', kind: 'pelt', at: '1,1,0', v: 3, source: 'kill:wolf' }, 'p', 1, 3);
    expect(s.append(d)).toBe(false);
    expect(() => s.record({ op: 'spawn', id: 'kill:cr@1,1,0:wolf~0.0:0', kind: 'pelt', at: '1,1,0', v: 3, source: 'kill:wolf' }, 'q', 2, 3)).toThrow();
  });

  it('kill switches turn off trade, crafting and fighting without touching the world', () => {
    const { game } = newGame('allquery-1', { disabled: ['buy', 'sell', 'make', 'attack', 'shoot', 'give'] });
    game.command('look');
    const before = game.ctx.store.log.length;
    for (const c of ['buy bread', 'sell flint', 'make spear', 'attack wolf', 'shoot wolf', 'give flint']) expect(game.command(c).lines.map((l) => l.s).join(' ')).toContain('switched off');
    expect(game.ctx.store.log.slice(before).filter((d) => d.op === 'spawn' || d.op === 'move' || (d.op === 'pay' && (d as { from: string }).from !== 'faucet:start'))).toEqual([]);
  });
});
