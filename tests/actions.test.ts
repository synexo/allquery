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
    // (from v38 a newcomer wakes with a full flask of their own; this is the one rule over one flask, as before)
    const { game } = newGame('allquery-1', { save: holding('allquery-1', ['flask']), fixedVersion: 37 });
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
    // (from v23 a hand mirror waits where a newcomer wakes, and from v38 a flask comes with them; neither is a rule's doing)
    expect(game.save().deltas.filter((d) => d.op === 'spawn' && !/^(?:mirror|flask):/.test(String(d.id)))).toEqual([]);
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

describe('things to carry and things fixed in place (version 22)', () => {
  const walk = ['look', 'n', 'n', 'e', 'e', 's', 's', 'w', 'w', 'w', 'n', 'n', 'n'];
  it('a look lists what you can carry apart from what stands here, and older games keep one line', () => {
    const now = play(newGame('allquery-1').game, walk), old = play(newGame('allquery-1', { fixedVersion: 21 }).game, walk);
    expect(now.some((s) => s.startsWith('Fixed in place here: '))).toBe(true);
    expect(old.some((s) => s.startsWith('Fixed in place here: '))).toBe(false);
  });
  it('what the fixed line names really cannot be taken', () => {
    const { game } = newGame('allquery-1');
    for (const d of walk) {
      const fixed = game.command(d).lines.map((l) => l.s).find((s) => s.startsWith('Fixed in place here: '));
      if (!fixed) continue;
      const noun = fixed.replace(/\.$/, '').split(/,| and /).pop()!.trim().split(' ').pop()!;
      expect(play(game, ['take ' + noun]).join(' '), noun).not.toMatch(/^You take|^Taken/);
      return;
    }
  });
  it('the guide teaches status only in version 22 games', () => {
    // a newcomer who does what the hints say, and walks otherwise
    const hints = (v?: number) => {
      const { game } = newGame('allquery-1', v ? { fixedVersion: v } : {});
      const out: string[] = [];
      let next = 'look';
      for (let i = 0; i < 80; i++) {
        const h = game.command(next).lines.filter((l) => l.t === 'hint').map((l) => l.s);
        out.push(...h);
        const m = h.join(' ').match(/for example (\w+ the [a-z]+)|with (\w+)|Say hello with (talk)|Type (map)/);
        next = m ? (m[1] ?? m[3] ?? m[4] ?? m[2])! : walk[i % walk.length]!;
      }
      return out.join(' ');
    };
    expect(hints()).toMatch(/with status/);
    expect(hints(21)).not.toMatch(/with status/);
  });
});
