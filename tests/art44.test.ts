/**
 * Version 44 (#109): works of art in many forms, made with what the player carries (the thing goes into the work and
 * makes it finer), offered with subjects and forms that go round, a word after each work on what would make the next
 * one finer, and townsfolk who speak of a masterwork in their square. Older games are unchanged.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor } from '../engine/clock.js';
import { conservation } from '../engine/deltas.js';
import { MATERIAL_BONUS, WORKS_V, CHOOSE_V, madeWorks } from '../systems/lore.js';
import { MASTER_SKILL } from '../engine/quality.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const DAY = realMsFor(1440);
const opts = (r: { lines: unknown[] }) => (r.lines as { opts?: string[] }[]).flatMap((l) => l.opts ?? []);
const text = (r: { lines: unknown[] }) => (r.lines as { s?: string }[]).map((l) => l.s ?? '').join('\n');

/** A game standing in a town square. */
function inSquare(seed: string, fixedVersion?: number) {
  for (let s = 0; s < 20; s++) {
    const { game, clock } = newGame(seed + '-' + s, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
    const c = ctx(game), [x, y] = game.player.pos!, st = c.world.places.settlementAt(x, y)?.s;
    if (!st?.cells[0]) continue;
    const [sx, sy] = st.cells[0].split(',').map(Number) as [number, number];
    game.player.pos = [sx, sy, 0];
    play(game, ['hints off']);
    return { game, clock, c, town: st.name, key: sx + ',' + sy + ',0' };
  }
  throw new Error('no town square found');
}
let n = 0;
function give(c: GameContext, kind: string): string {
  const id = 'test:art:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}

describe('version 44: works of art made with what you carry (#109)', () => {
  it('gates at 44, and a thing used adds to the work', () => {
    expect(WORKS_V).toBe(44);
    expect(MATERIAL_BONUS).toBeGreaterThan(0);
  });

  it('a mosaic is set with a shell carried: the shell goes into the work, and the square shows it', () => {
    const { game, c, key } = inSquare('art44-mosaic');
    const id = give(c, 'shell');
    const t = text(game.command('compose a mosaic about the sea with shell'));
    expect(t).toMatch(/You make a mosaic set with an? [a-z ]*shell about the sea/);
    expect(c.inventory().some((o) => o.id === id)).toBe(false);
    expect(madeWorks(c, key).pop()).toMatchObject({ form: 'mosaic', made: expect.stringMatching(/^set with an? [a-z ]*shell$/) });
    expect(conservation(c.store.toJSON()).problems).toEqual([]);
    expect(text(game.command('look'))).toMatch(/You made a mosaic set with an? [a-z ]*shell here about the sea/);
  });

  it('a form that needs something says what, and a thing that does not suit is refused', () => {
    const { game, c } = inSquare('art44-needs');
    expect(text(game.command('compose a mosaic about the sea'))).toMatch(/A mosaic needs something to make it with: a shell, glass or stone/);
    give(c, 'feather');
    expect(text(game.command('compose a mosaic about the sea with feather'))).toMatch(/A mosaic can't be made with [a-z ]*feather\. It could be made with a shell, glass or stone/);
    // a mask takes the feather on its own
    expect(text(game.command('compose a mask about the wind'))).toMatch(/You make a mask made of an? [a-z ]*feather about the wind/);
  });

  it('after a work that is not a masterwork, it says what would make the next finer', () => {
    const { game, c } = inSquare('art44-better');
    c.player.skills = { ...(c.player.skills ?? {}), craft: 0 };
    const t = text(game.command('compose a song about the rain'));
    expect(t).toMatch(/You make a song about the rain/);
    expect(t).toMatch(new RegExp('A surer hand would make finer work: your craft is \\d, and a masterwork asks ' + MASTER_SKILL));
  });

  it('the tap offers a form that uses what is carried, and the subject goes round', () => {
    const { game, clock, c, town } = inSquare('art44-offer', 45);
    play(game, ['destiny artistry']);
    // whoever stands here is greeted first
    for (let i = 0; i < 3; i++) { const o = opts(game.command('wait')).find((x) => x.startsWith('talk to')); if (!o) break; game.command(o); }
    const first = opts(game.command('wait')).find((o) => o.startsWith('compose'));
    expect(first).toBe('compose a mural about ' + town);
    game.command(first!);
    clock.advance(DAY);
    // the square has a work of the player's: nothing more to offer there, until they carry something to work with
    expect(opts(game.command('wait')).some((o) => o.startsWith('compose'))).toBe(false);
    give(c, 'shell');
    const next = opts(game.command('wait')).find((o) => o.startsWith('compose'));
    expect(next).toMatch(/^compose a mosaic about .+ with [a-z ]*shell$/);
    expect(next).not.toBe('compose a mosaic about ' + town + ' with shell');
    game.command(next!);
    expect(madeWorks(c, c.key()).filter((w) => w.by === c.player.id).map((w) => w.form)).toEqual(['mural', 'mosaic']);
  });

  it('townsfolk speak of a masterwork in their square', () => {
    // (at v50: from v51 a masterwork needs its plan, tests/masterwork51.test.ts)
    const { game, clock, c } = inSquare('art44-echo', 50);
    c.player.skills = { ...(c.player.skills ?? {}), craft: 4 * 64 };
    let name = '';
    for (let d = 0; d < 30 && !name; d++) {
      give(c, 'stone');
      const t = text(game.command('compose a statue called The Long Road about the travellers'));
      if (/masterwork/.test(t)) name = 'The Long Road';
      clock.advance(DAY);
    }
    expect(name).toBe('The Long Road');
    let heard = false;
    for (let d = 0; d < 30 && !heard; d++) {
      for (let i = 0; i < 12 && !heard; i++) {
        const a = c.actorHere();
        if (a) heard = /The Long Road/.test(text(game.command('talk to ' + a.name.split(' ')[0]!.toLowerCase())));
        if (!heard) game.command(['go north', 'go south', 'go east', 'go west'][i % 4]!);
      }
      clock.advance(DAY);
    }
    expect(heard).toBe(true);
  });

  it('an older game makes its works as before', () => {
    const { game, c } = inSquare('art44-old', 43);
    give(c, 'shell');
    const t = text(game.command('compose a mosaic about the sea with shell'));
    expect(t).not.toMatch(/set with/);
    expect(c.inventory().some((o) => o.kind === 'shell')).toBe(true);
  });

  it('version 46 (#165): a bare compose is a choice of works, what a player needs is never used, and works go on after craft 6', () => {
    expect(CHOOSE_V).toBe(46);
    const { game, clock, c } = inSquare('art46-choose');
    expect(c.version).toBeGreaterThanOrEqual(CHOOSE_V);
    give(c, 'flask'); give(c, 'shell');
    const r = game.command('compose');
    const ch = opts(r).filter((o) => o.startsWith('compose '));
    expect(ch.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ch.map((o) => o.split(' ')[2])).size).toBe(ch.length);
    expect(ch.some((o) => / with [a-z ]*shell$/.test(o))).toBe(true);
    expect(ch.some((o) => /flask/.test(o))).toBe(false);
    game.command(ch[0]!);
    // no destiny at all: once a work has been made, a square with none of yours offers one again
    clock.advance(DAY);
    const sq = c.world.places.settlementAt(...c.pos().slice(0, 2) as [number, number])!.s;
    const other = sq.cells.map((k) => k.split(',').map(Number) as [number, number]).find(([x, y]) => c.world.room(x, y, 0).settlement?.square && x + ',' + y + ',0' !== c.key());
    if (other) { game.player.pos = [other[0], other[1], 0]; expect(text(game.command('wait'))).toMatch(/what to make is yours to choose/); }
    const fresh = inSquare('art46-again');
    fresh.game.player.tally = { ...(fresh.game.player.tally ?? {}), art: 1 };
    let said = '';
    for (let i = 0; i < 4 && !/compose/.test(said); i++) { const r = fresh.game.command('wait'); said = text(r) + opts(r).join(' '); const t = opts(r).find((o) => o.startsWith('talk to')); if (t) fresh.game.command(t); }
    expect(said).toMatch(/compose/);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});

describe('version 47 (#222): the weather spoils a rough work, and its maker hears of it', () => {
  it('a mural that is neither fine nor named is spoiled by the first harsh weather, for everyone, and word reaches its maker', async () => {
    const { WEATHER_V, SPOIL_DAYS, spoiledBy } = await import('../systems/lore.js');
    expect(WEATHER_V).toBe(47);
    for (let s = 0; s < 8; s++) {
      const { game, clock, c, key } = inSquare('art47-weather-' + s);
      if (c.version < WEATHER_V) return;
      game.command('compose a mural about the river');
      const w = madeWorks(c, key).pop()!;
      expect(w).toMatchObject({ form: 'mural', wv: WEATHER_V });
      if ((w.quality ?? 0) >= 2 || w.name) continue;
      let by: ReturnType<typeof spoiledBy>;
      for (let d = 0; d < SPOIL_DAYS && !(by = spoiledBy(c, key, w)); d++) clock.advance(DAY);
      if (!by) continue;
      expect(text(game.command('look'))).toContain('The weather has spoiled the mural you made here about the river');
      game.player.pos = [game.player.pos![0] + 3, game.player.pos![1], 0];
      let heard = '';
      for (let t = 0; t < 12 && !heard.includes('has spoiled the mural'); t++) heard = text(game.command('wait'));
      expect(heard).toMatch(/Word reaches you from .+: the .+ has spoiled the mural you made there about the river/);
      expect((c.player as { works?: unknown[] }).works).toEqual([]);
      return;
    }
    throw new Error('no harsh weather found');
  });

  it('a fine work, a named one or a song is never spoiled', async () => {
    const { spoiledBy } = await import('../systems/lore.js');
    const { clock, c, key } = inSquare('art47-fine');
    clock.advance(30 * DAY);
    for (const w of [{ form: 'mural', quality: 2 }, { form: 'mural', quality: 3, name: 'The River' }, { form: 'song', quality: 0 }, { form: 'statue', quality: 0 }]) {
      expect(spoiledBy(c, key, { about: 'x', by: 'p', day: 0, wv: 47, ...w })).toBeUndefined();
    }
  });
});

describe('version 47 (#225): craft brings commissions', () => {
  it('a sure hand in a square is asked for a work, the same for everyone that day, and paid once for making it', async () => {
    const { COMMISSION_V, COMMISSION_LEVEL, commissionHere } = await import('../systems/lore.js');
    const { readyHooks } = await import('../engine/next.js');
    const { worthIn, localCurrency, playerAccount } = await import('../engine/economy.js');
    expect(COMMISSION_V).toBe(47);
    const { game, c } = inSquare('art47-commission');
    if (c.version < COMMISSION_V) return;
    expect(commissionHere(c)).toBeNull();
    c.player.skills = { ...(c.player.skills ?? {}), craft: 4 * COMMISSION_LEVEL * COMMISSION_LEVEL };
    const com = commissionHere(c)!;
    expect(com).toBeTruthy();
    const o = readyHooks.map((h) => h(c)).find((x) => x?.cmd.startsWith('compose'));
    expect(o?.cmd).toBe('compose ' + (/^[aeiou]/.test(com.form) ? 'an ' : 'a ') + com.form + ' about ' + com.about);
    const acct = playerAccount(c.player.id), cur = localCurrency(c), before = worthIn(c, acct, cur);
    const t = text(game.command(o!.cmd));
    expect(t).toContain('pay you');
    expect(worthIn(c, acct, cur)).toBeGreaterThanOrEqual(before + com.coin);
    expect(c.store.log.filter((d) => d.op === 'pay' && (d as { from?: string }).from === 'faucet:commission')).toHaveLength(1);
    expect(commissionHere(c)).toBeNull();
    expect(conservation(c.store.toJSON()).problems).toEqual([]);
  });
});

describe('version 47 (#222): alms, renown\'s costly last choice', () => {
  it('give alms in a square costs coin, is a deed of its own kind, and once a day', async () => {
    const { ALMS_V, ALMS_COIN } = await import('../systems/destiny.js');
    const { pay, localCurrency, playerAccount } = await import('../engine/economy.js');
    const { deedsOf } = await import('../engine/rumours.js');
    const { game, c } = inSquare('art47-alms');
    if (c.version < ALMS_V) return;
    expect((c.parser.parse('give alms') as unknown as { verb: string }[])[0]!.verb).toBe('alms');
    pay(c, 'faucet:test', playerAccount(c.player.id), ALMS_COIN * 3, localCurrency(c), 'test');
    expect(text(game.command('give alms'))).toMatch(/You give .+ to the poor of/);
    expect(deedsOf(c).some((d) => d.act === 'give' && (d as { form?: string }).form === 'alms')).toBe(true);
    expect(text(game.command('give alms'))).toContain('today already');
    expect(conservation(c.store.toJSON()).problems).toEqual([]);
  });
});
