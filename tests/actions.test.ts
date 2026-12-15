/**
 * Verbs as rules over tags (packs/actions): every effect moves or makes things
 * through deltas, so conservation holds, and rules chain (a tinderbox lights a
 * candle, a lit candle burns a stick).
 */
import { describe, expect, it } from 'vitest';
import { conservation, newSave, type Save } from '../engine/index.js';
import { newGame, play } from './lib/helpers.js';

/** A fresh save with these kinds already in the player's hands: spawned by a test faucet at the start, then picked up. */
function holding(seed: string, kinds: string[]): Save {
  const { game } = newGame(seed);
  play(game, ['look']);
  const at = game.ctx.key(), save = newSave(seed, 'tester');
  let n = 0;
  const env = () => ({ did: 'test.' + ++n, by: 'test', t: 0, sv: 1, gv: 2 });
  kinds.forEach((kind, i) => save.deltas.push({ op: 'spawn', id: 'test.' + i, kind, at, v: 2, source: 'test', ...env() }));
  kinds.forEach((_, i) => save.deltas.push({ op: 'move', id: 'test.' + i, from: at, to: 'inv:tester', ...env() }));
  return save;
}

describe('action rules', () => {
  it('a tinderbox lights a candle, the candle burns a stick to ash, and water puts the candle out', () => {
    const { game } = newGame('allquery-1', { save: holding('allquery-1', ['tinderbox', 'candle', 'stick']) });
    const out = play(game, ['look', 'burn stick', 'light candle', 'examine candle', 'burn stick', 'inventory', 'douse candle', 'inventory']).join('\n');
    expect(out).toContain('You have nothing burning to set it alight with.');
    expect(out).toContain('takes the flame from the little tinderbox');
    expect(out).toMatch(/lit half-burnt candle/);
    expect(out).toMatch(/burns down to ash/);
    expect(out).toMatch(/unlit half-burnt candle/);
    expect(game.ctx.inventory().map((o) => o.kind)).not.toContain('stick');
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });

  it('a flask fills only where there is water, and breaks into shards', () => {
    const { game } = newGame('allquery-1', { save: holding('allquery-1', ['flask']) });
    const out = play(game, ['look', 'fill flask', 'empty flask', 'break flask', 'look']).join('\n');
    expect(out).toContain('There is no water here to fill it from.');
    expect(out).toMatch(/shards/);
    const c = conservation(game.save().deltas);
    expect(c.problems).toEqual([]);
    expect(c.created['action:break']).toBe(1);
  });

  it('help explains a rule verb from the rules themselves', () => {
    const { game } = newGame('allquery-1');
    const out = play(game, ['look', 'help burn', 'help fill']).join('\n');
    expect(out).toContain('Burn works on things that are flammable');
    expect(out).toMatch(/Fill works on/);
  });

  it('a rule never acts on a fixture or on something not here', () => {
    const { game } = newGame('allquery-1');
    const out = play(game, ['look', 'break boulder', 'burn dragon']).join('\n');
    expect(out).toMatch(/can't break the lichened boulder|You can't break/);
    expect(out).toMatch(/no dragon/i);
    expect(game.save().deltas.filter((d) => d.op === 'spawn')).toEqual([]);
  });

  it('a torch lights with a tinderbox and lights the dark, in games at version 13 (a rule a later pack adds)', () => {
    const give = (game: ReturnType<typeof newGame>['game']) => {
      const c = game.ctx;
      for (const [id, kind] of [['t1', 'torch'], ['f1', 'tinderbox']] as const) { c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'test' }); c.transfer(id, c.key(), c.invKey); }
    };
    const now = newGame('light-torch');
    play(now.game, ['look']); give(now.game);
    expect(play(now.game, ['light torch']).join(' ')).toMatch(/burns with a smoky light/);
    expect(now.game.ctx.lightHere()).not.toBe('dark');
    expect(conservation(now.game.save().deltas).problems).toEqual([]);
    const old = newGame('light-torch', { fixedVersion: 12 });
    play(old.game, ['look']); give(old.game);
    expect(play(old.game, ['light torch']).join(' ')).toMatch(/can't light/);
  });
});
