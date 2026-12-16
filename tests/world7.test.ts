/**
 * A shared world at scale (stage 7): per-player caches, busy regions slowing,
 * litter that decays and a limit on it, bulk revert of one player, erasure by
 * key, and the public delta feed.
 */
import { describe, it, expect } from 'vitest';
import { createSharedWorld, newWorldSave, manualClock, createSecrets, realMsFor, conservation, seal, unseal, ERASED, DECAY_DAYS, LOAD_LIMIT, type SharedWorld, type KeyRing } from '../engine/index.js';
import { playerAccount, localCurrency } from '../engine/economy.js';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';
import { sharedWorld } from './lib/shared.js';
import { LITTER_LIMIT } from '../systems/upkeep.js';

const reg = coreRegistry();
const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');
let n = 0;
function two(w: SharedWorld) {
  w.join('ana', 'Ana'); w.join('bo', 'Bo');
  w.command('ana', 'wait'); w.command('bo', 'wait');
}
function give(w: SharedWorld, pid: string, kind: string): string {
  const c = w.game(pid)!.ctx, id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
/** A room with a hidden cache near the start (from the secret layer). */
function cacheRoom(w: SharedWorld): [number, number, number] {
  const g = w.game('ana')!, c = g.ctx, [sx, sy] = g.player.pos!;
  for (let d = 0; d < 400; d++) {
    const at: [number, number, number] = [sx + (d % 20), sy + Math.floor(d / 20), 0];
    if (c.secrets!.draw('cache', at.join(','), 'present') < 1 / 12) return at;
  }
  throw new Error('no cache near the start');
}

describe('loot in a shared world', () => {
  it('a hidden cache is found once by each player, straight into their own pack', () => {
    const { w } = sharedWorld('w7-a');
    two(w);
    const at = cacheRoom(w);
    w.game('ana')!.player.pos = [...at]; w.game('bo')!.player.pos = [...at];
    const a = text(w.command('ana', 'search'));
    const b = text(w.command('bo', 'search'));
    if (/trap|hidden mechanism|artifact/i.test(a + b)) return; // a trap or lore find took the search here
    expect(a).toMatch(/pocket it/);
    expect(b).toMatch(/pocket it/);
    // the cache isn't found twice (from version 44 a fresh forage of the country that finds nothing says so instead)
    expect(text(w.command('ana', 'search'))).toMatch(/already searched here|find nothing hidden here|already foraged/);
    const mine = (id: string) => w.game(id)!.ctx.inventory().filter((o) => o.id.startsWith('cache:'));
    expect(mine('ana').length).toBe(1);
    expect(mine('bo').length).toBe(1);
    expect(mine('ana')[0]!.id).not.toBe(mine('bo')[0]!.id);
  });
});

describe('busy regions slow down', () => {
  it('past the load limit each command there waits a little longer; quiet places are never slowed', () => {
    const { w, clock } = sharedWorld('w7-b');
    two(w);
    let waited = 0;
    for (let i = 0; i < LOAD_LIMIT + 20; i++) {
      const r = w.command(i % 2 ? 'ana' : 'bo', 'look');
      if (r.wait) waited++;
      clock.advance(10);
    }
    expect(waited).toBeGreaterThan(0);
    clock.advance(60_000);
    expect(w.command('ana', 'look').wait).toBeUndefined();
  });
});

describe('litter', () => {
  it('a player can leave only so much lying in one region, and what lies untouched decays', () => {
    const { w, clock } = sharedWorld('w7-c');
    two(w);
    for (let i = 0; i < LITTER_LIMIT; i++) { give(w, 'ana', 'stone'); expect(text(w.command('ana', 'drop stone'))).toMatch(/You put down/); }
    give(w, 'ana', 'stone');
    expect(text(w.command('ana', 'drop stone'))).toMatch(/left enough lying around/);
    const here = w.game('ana')!.ctx.key();
    const before = w.store.movedInto(here).length;
    clock.advance(realMsFor(DECAY_DAYS * 24 * 60 + 60));
    expect(w.decay()).toBeGreaterThanOrEqual(LITTER_LIMIT);
    expect(w.store.movedInto(here).length).toBeLessThan(before);
    expect(text(w.command('ana', 'drop stone'))).toMatch(/You put down/);
    expect(conservation(w.save().deltas).problems).toEqual([]);
  });
});

describe('bulk revert of one player', () => {
  it('reverts everything a griefer did, and what others did with it, and the log still conserves', () => {
    const { w } = sharedWorld('w7-d');
    two(w);
    const c = w.game('ana')!.ctx, cur = localCurrency(c);
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount('ana'), amount: 10, cur, why: 'test' }, 'world');
    const dropped: string[] = [];
    for (let i = 0; i < 3; i++) { const id = give(w, 'ana', 'stone'); dropped.push(id); w.game('ana')!.ctx.transfer(id, c.invKey, c.key()); }
    w.command('ana', 'carve GRIEF WAS HERE');
    // Bo picks up what Ana dropped, and is paid by Ana, and pays it on to a sink
    const bc = w.game('bo')!.ctx;
    expect(bc.transfer(dropped[0]!, bc.key(), bc.invKey)).toBe(true);
    const pay = (from: string, to: string, amount: number, by: string) => w.game(by)!.ctx.record({ op: 'pay', from, to, amount, cur, why: 'test' });
    pay(playerAccount('ana'), playerAccount('bo'), 30, 'ana');
    const boHad = w.store.balance(playerAccount('bo'), cur);
    pay(playerAccount('bo'), 'sink:test', boHad, 'bo');
    const r = w.revertPlayer('ana', 'mod', 'griefing');
    expect(r.reverted).toBeGreaterThan(5);
    expect(r.others).toBeGreaterThanOrEqual(2); // Bo's take and Bo's payment rested on Ana's acts
    expect(w.store.carvings(c.key())).toEqual([]);
    expect(conservation(w.save().deltas).problems).toEqual([]);
    for (const acct of [playerAccount('ana'), playerAccount('bo')]) expect(w.store.balance(acct, cur)).toBeGreaterThanOrEqual(0);
  });
});

describe('erasure by key', () => {
  it('names, carvings and letters are sealed under their writer\'s key; delete the key and they read as erased', () => {
    const k = new Map<string, Uint8Array>([['ana', new Uint8Array(32).fill(7)], ['bo', new Uint8Array(32).fill(9)]]);
    const keys: KeyRing = { get: (p) => k.get(p) };
    expect(unseal(keys, seal(k.get('ana')!, 'ana', 'x', 'hello'))).toBe('hello');
    const clock = manualClock();
    const w = createSharedWorld(newWorldSave('w7-e'), { registry: reg, systems: coreSystems, clock, secrets: createSecrets(TEST_KEY, 'w7-e'), keys });
    two(w);
    w.command('ana', 'carve Ana was here');
    const saved = JSON.stringify(w.save());
    expect(saved).not.toMatch(/Ana was here/);
    expect(saved).not.toMatch(/"name":"Ana"[^}]*"op":"ident"|"op":"ident"[^}]*"name":"Ana"/);
    expect(text(w.command('bo', 'look'))).toMatch(/Ana was here/);
    expect(w.nameOf('ana')).toBe('Ana');
    k.delete('ana');
    w.erase('ana');
    expect(text(w.command('bo', 'look'))).toMatch(/\[erased\]/);
    expect(w.nameOf('ana')).toBe('someone');
    expect(ERASED).toBe('[erased]');
  });
});

describe('the public delta feed', () => {
  it('two clients that read the feed see the same log, without letters, reports or secret finds', () => {
    const { w } = sharedWorld('w7-f');
    two(w);
    w.command('ana', 'carve hello');
    w.command('bo', 'report Ana for nothing really');
    const a = w.since(0), b = w.since(0);
    expect(a).toEqual(b);
    expect(a.deltas.some((d) => d.op === 'report')).toBe(false);
    expect(a.deltas.some((d) => d.op === 'carve')).toBe(true);
    const later = w.since(a.next);
    expect(later.deltas).toEqual([]);
  });
});
