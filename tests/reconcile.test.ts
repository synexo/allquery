/** Nightly reconciliation finds duplicated things and coin made from nothing in saved worlds. */
import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { reconcile } from '../server/reconcile.js';
import { newGame } from './lib/helpers.js';

function dataWith(saves: Record<string, unknown>) {
  const dir = mkdtempSync(join(tmpdir(), 'aq-rec-'));
  mkdirSync(join(dir, 'sessions'));
  writeFileSync(join(dir, 'sessions', 'one.json'), JSON.stringify({ player: 'p', saves }));
  return dir;
}

describe('nightly reconciliation', () => {
  it('passes a world that was played honestly', () => {
    const { game } = newGame('allquery-1');
    for (const c of ['look', 'status', 'take all', 'n', 'drop all', 'search']) game.command(c);
    const r = reconcile(dataWith({ 'allquery-1': game.save() }));
    expect(r.worlds).toBe(1);
    expect(r.problems).toEqual([]);
    // the starting purse is in the local money (a realm's, from version 4)
    expect(Object.entries(r.minted).filter(([k]) => k.startsWith('faucet:start/')).reduce((n, [, v]) => n + v, 0)).toBe(20);
  });

  it('finds a thing made twice, a move from the wrong place and coin from nowhere', () => {
    const { game } = newGame('allquery-1');
    game.command('status');
    const save = game.save();
    const base = { by: 'p', t: 0, sv: 1, gv: 3 };
    save.deltas.push(...([
      { ...base, did: 'x.1', op: 'spawn', id: 'gem', kind: 'flint', at: '0,0,0', v: 3, source: 'craft' },
      { ...base, did: 'x.2', op: 'spawn', id: 'gem', kind: 'flint', at: '0,0,0', v: 3, source: 'craft' },
      { ...base, did: 'x.3', op: 'move', id: 'gem', from: '9,9,0', to: 'inv:p' },
      { ...base, did: 'x.4', op: 'pay', from: 'shop:nobody', to: 'player:p', amount: 50, cur: 'coin' },
    ] as never[]));
    const r = reconcile(dataWith({ 'allquery-1': save }));
    expect(r.problems.join('\n')).toMatch(/spawned twice: gem/);
    expect(r.problems.join('\n')).toMatch(/move of gem from 9,9,0/);
    expect(r.problems.join('\n')).toMatch(/paid 50 coin but had 0/);
  });

  it('reports an unreadable session file instead of crashing', () => {
    const dir = dataWith({});
    writeFileSync(join(dir, 'sessions', 'bad.json'), '{ not json');
    expect(reconcile(dir).problems.join('\n')).toMatch(/bad.json: unreadable/);
  });
});
