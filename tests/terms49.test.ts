/**
 * Version 49 (issue #221): terms carried to someone are a situation. At their door the scene and the ways in: talk them
 * round (a chance said in words, tried once a day) or sweeten the deal with coin of your own (sure, but it costs, and the
 * one who asked likes it less). Each way is told by its own deed form and thanked differently.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { TERMS_V, needOf, sweetenerOf, type Need } from '../systems/quests.js';
import { deedsOf } from '../engine/rumours.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function find(fixedVersion?: number) {
  for (const seed of ['moss', 'lantern', 'copper', 'allquery-1']) {
    const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), [sx, sy] = c.world.start();
    for (let d = 0; d < 12; d++) {
      for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
        const a = c.world.room(x, y, 0).actor, n: Need | null = a?.person ? needOf(c, a) : null;
        if (a && n && n.N.type === 'negotiate' && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n };
      }
      r.clock.advance(realMsFor(24 * 60));
    }
  }
  throw new Error('no negotiation near the start');
}
/** Taken on, carried to the other side, with coin enough for a sweetener, and the other side in. */
function atTable(fixedVersion?: number) {
  const r = find(fixedVersion);
  const { game, c, a, n } = r;
  goTo(game, keyOf(a));
  play(game, ['talk', 'accept']);
  const q = game.player.quests!.find((x) => x.type === 'negotiate')!;
  const [tx, ty] = xyz(n.target!);
  pay(c, 'faucet:test', playerAccount(c.player.id), 200, localCurrency(c, c.world.room(tx, ty, 0).actor?.genre, tx, ty), 'test');
  goTo(game, n.target!);
  for (let h = 0; h < 24 && !c.actorHere(); h++) r.clock.advance(realMsFor(60));
  q.until = r.clock.now() + realMsFor(24 * 60 * 30);
  return { ...r, q };
}

describe('version 49: terms carried are a situation', () => {
  it('gates at 49', () => expect(TERMS_V).toBe(49));

  it('at the door: a scene and two ways in, talk or sweeten', () => {
    const { game } = atTable();
    const ls = game.command('wait').lines;
    expect(text(ls)).toMatch(/talk them round \((a good chance|a fair chance|a long shot)\)/);
    expect(taps(ls)).toContain('sweeten deal');
    expect(taps(ls).some((t) => t.startsWith('talk to '))).toBe(true);
  });

  it('a sweetener settles it at a price, and is told and thanked as bought', () => {
    const { game, c, a, q } = atTable();
    const out = text(game.command('sweeten deal').lines);
    expect(out).toContain('we have a bargain');
    expect([q.progress, q.how]).toEqual([1, 'sweetened']);
    expect(sweetenerOf(c, q)).toBeGreaterThan(0);
    goTo(game, keyOf(a));
    expect(text(game.command('talk').lines)).toContain('You paid them to agree?');
    expect(deedsOf(c).filter((d) => d.act === 'finish-need').map((d) => d.form)).toEqual(['terms-bought']);
  });

  it('before 49 there is no sweetener', () => {
    const { game } = atTable(TERMS_V - 1);
    expect(taps(game.command('wait').lines)).not.toContain('sweeten deal');
  });
});
