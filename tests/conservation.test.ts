/** Things never duplicate: transfers are atomic and checked, every thing comes from a named faucet. */
import { describe, expect, it } from 'vitest';
import { DeltaStore, TransferConflict, conservation } from '../engine/index.js';
import { newGame, play } from './lib/helpers.js';

describe('delta store', () => {
  it('gives every delta a unique id, author, time and versions', () => {
    const s = new DeltaStore();
    const a = s.record({ op: 'set', id: 'x', prop: 'open', value: true }, 'p1', 5, 1);
    const b = s.record({ op: 'set', id: 'x', prop: 'open', value: false }, 'p1', 6, 1);
    expect([a.did, b.did, a.by, a.t, a.sv, a.gv]).toEqual(['p1.1', 'p1.2', 'p1', 5, 1, 1]);
  });
  it('ignores a delta it already has (replays are idempotent)', () => {
    const s = new DeltaStore();
    const d = s.record({ op: 'move', id: 'k', from: 'r', to: 'inv:p1' }, 'p1', 1, 1);
    expect(s.append(d)).toBe(false);
    expect(s.log.length).toBe(1);
  });
  it('refuses a stale transfer, so one thing can never be taken twice', () => {
    const s = new DeltaStore();
    s.record({ op: 'move', id: 'coin', from: '0,0,0', to: 'inv:alice' }, 'alice', 1, 1);
    expect(() => s.record({ op: 'move', id: 'coin', from: '0,0,0', to: 'inv:bob' }, 'bob', 2, 1)).toThrow(TransferConflict);
    expect(s.locationOf('coin')).toBe('inv:alice');
  });
  it('refuses spawning the same thing twice', () => {
    const s = new DeltaStore();
    s.record({ op: 'spawn', id: 'x#1', kind: 'coin', at: '0,0,0', v: 1, source: 'test' }, 'world', 1, 1);
    expect(() => s.record({ op: 'spawn', id: 'x#1', kind: 'coin', at: '0,0,0', v: 1, source: 'test' }, 'world', 2, 1)).toThrow();
  });
  it('reverts by appending, and pins can never be reverted', () => {
    const s = new DeltaStore();
    const pin = s.record({ op: 'pin', region: '0,0', v: 1 }, 'world', 1, 1);
    const m = s.record({ op: 'move', id: 'coin', from: '0,0,0', to: 'inv:p' }, 'p', 2, 1);
    s.record({ op: 'revert', target: m.did! }, 'op:sam', 3, 1);
    expect(s.locationOf('coin')).toBeUndefined();
    expect(() => s.record({ op: 'revert', target: pin.did! }, 'op:sam', 4, 1)).toThrow();
  });
  it('moderation hides or replaces player text without deleting history', () => {
    const s = new DeltaStore();
    const c = s.record({ op: 'carve', at: '0,0,0', text: 'rude' }, 'p', 1, 1);
    const n = s.record({ op: 'name', at: '0,0,0', text: 'Bad Name' }, 'p', 2, 1);
    s.record({ op: 'moderate', target: c.did!, action: 'hide' }, 'op:sam', 3, 1);
    s.record({ op: 'moderate', target: n.did!, action: 'replace', text: 'Quiet Hill' }, 'op:sam', 4, 1);
    expect(s.carvings('0,0,0')).toEqual([]);
    expect(s.nameOf('0,0,0')?.text).toBe('Quiet Hill');
    expect(s.log.length).toBe(4);
  });
  it('stores player ids and looks names up when read', () => {
    const s = new DeltaStore();
    s.record({ op: 'ident', player: 'p-9', name: 'Ash' }, 'p-9', 1, 1);
    s.record({ op: 'carve', at: '0,0,0', text: 'hi' }, 'p-9', 2, 1);
    s.record({ op: 'ident', player: 'p-9', name: 'Rowan' }, 'p-9', 3, 1);
    expect(s.carvings('0,0,0')[0]!.by).toBe('p-9');
    expect(s.displayName('p-9')).toBe('Rowan');
  });
  it('keeps deltas with unknown ops from newer engines', () => {
    const s = new DeltaStore([{ op: 'from-the-future', did: 'x.1', by: 'x', t: 1, sv: 9, gv: 9, data: 1 }]);
    expect(s.toJSON()).toHaveLength(1);
  });
});

describe('conservation in play', () => {
  it('take, drop and take again keep every thing in exactly one place', () => {
    const { game } = newGame('allquery-1');
    play(game, ['look', 'take all', 'drop all', 'take all', 'n', 'drop all', 's', 'take all']);
    const report = conservation(game.save().deltas);
    expect(report.problems).toEqual([]);
    expect(report.moves).toBeGreaterThan(5);
  });
  it('a faucet-less spawn is reported', () => {
    expect(conservation([{ op: 'spawn', id: 'a', kind: 'coin', at: '0,0,0', v: 1 } as never]).problems.length).toBe(1);
  });
});
