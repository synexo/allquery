/**
 * Version 48 (issue #259): what the player carries meets the needs people state. Someone asking for what is already in
 * the pack is offered `accept`, then the hand-over at once; a cure job carried is handed over at home; a cure job not yet
 * in hand shows the way to a shop seen selling one, and there offers to buy it. Round 27 carried a stimpak while someone
 * asked for medicine, and a cure job died near racks of healing herbs.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { GIVE_V, needOf, type Need } from '../systems/quests.js';
import { personIll } from '../systems/society.js';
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

function find(test: (n: Need) => boolean, fixedVersion?: number) {
  for (const seed of ['moss', 'lantern', 'allquery-1', 'copper']) {
    const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), [sx, sy] = c.world.start();
    for (let d = 0; d < 12; d++) {
      for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
        const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
        if (a && n && test(n) && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n };
      }
      r.clock.advance(realMsFor(24 * 60));
    }
  }
  throw new Error('no such need');
}
/** A thing of this kind put in the player's pack. */
function carry(c: Ctx, kind: string, id = 'test:' + kind) {
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'test' });
  c.transfer(id, c.key(), c.invKey);
}

describe('version 48: what you carry meets the needs people state', () => {
  it('gates at 48', () => expect(GIVE_V).toBe(48));

  it('asked for medicine with some in the pack: accept, then the hand-over, then it is done', () => {
    const { game, c, a } = find((n) => n.N.type === 'fetch' && (n.N.wants ?? []).join() === 'medicine');
    goTo(game, keyOf(a));
    carry(c, 'healing salve');
    const asked = game.command('talk').lines;
    expect(text(asked)).toMatch(/You have the [a-z ]*healing salve with you, which would do/);
    expect(taps(asked)).toContain('accept');
    const took = game.command('accept').lines, give = taps(took).find((t) => t.startsWith('give '));
    expect(give).toMatch(/^give .*salve to /);
    game.command(give!);
    expect(game.player.quests!.find((q) => q.actor === a.id)!.state).toBe('done');
  });

  it('a cure for an ill asker, carried, is offered the same way and handed over', () => {
    const { game, c, a } = find((n) => n.N.type === 'cure');
    const D = personIll(c, a)! as unknown as { cure?: string[] };
    const kind = ['fever draught', 'antibiotics', 'holy water', 'rad pills', 'potion of health', 'fever tea', 'purging potion'].find((k) => (c.registry.get<{ id: string; tags?: string[] }>('kinds', k)?.tags ?? []).some((t) => (D.cure ?? []).includes(t)));
    expect(kind).toBeTruthy();
    goTo(game, keyOf(a));
    carry(c, kind!);
    expect(taps(game.command('talk').lines)).toContain('accept');
    const give = taps(game.command('accept').lines).find((t) => t.startsWith('give '));
    expect(give).toBeTruthy();
    game.command(give!);
    expect(game.player.quests!.find((q) => q.actor === a.id)!.state).toBe('done');
  });

  it('a cure job with none in hand shows the way to a shop seen selling one', () => {
    const { game, c, a } = find((n) => n.N.type === 'cure');
    const D = personIll(c, a)! as unknown as { cure?: string[] };
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const [x, y] = xyz(keyOf(a));
    game.player.cureShops = [{ at: (x + 4) + ',' + y + ',0', town: '', who: 'Mirel', tags: ['cure', ...(D.cure ?? [])] }];
    expect(text(game.command('look').lines)).toMatch(/Mirel's shop/);
  });

  it('before 48 nothing carried is offered for a need just stated', () => {
    const { game, c, a } = find((n) => n.N.type === 'fetch' && (n.N.wants ?? []).join() === 'medicine', GIVE_V - 1);
    goTo(game, keyOf(a));
    carry(c, 'healing salve');
    const asked = game.command('talk').lines;
    expect(text(asked)).not.toContain('which would do');
    expect(taps(game.command('accept').lines).some((t) => t.startsWith('give '))).toBe(false);
  });
});
