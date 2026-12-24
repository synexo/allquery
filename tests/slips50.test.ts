/**
 * Version 50 (issue #355, the quests part): a watch's warning given at the house names the house, not the lair's way;
 * the number of jobs said is every job held; a parcel or letter carried for a job that ends unfinished goes back, and is
 * never left in the pack to be sold or given as a part.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { BUSY, SLIPS50_V, needOf } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');

function find(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
      if (a && n && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no need near the start of ' + seed);
}
/** A job for a made-up person, with a thing of theirs carried. */
function carried(c: Ctx, kind: string, item: string, extra: Partial<QuestRecord> = {}): QuestRecord {
  c.record({ op: 'spawn', id: item, kind, at: c.key(), v: c.version, source: 'test' });
  c.transfer(item, c.key(), c.invKey);
  const q = { id: 'jobp', need: 'smuggle-goods', actor: 'actor@905,0,0', actorName: 'Later Vosk', home: '905,0,0', epoch: 0, type: 'smuggle',
    state: 'open', target: '910,0,0', item, until: c.clock.now() + realMsFor(5 * 24 * 60), ...extra } as QuestRecord;
  (c.player.quests ??= []).push(q);
  return q;
}
const inPack = (c: Ctx, id: string) => c.inventory().some((o) => o.id === id);

describe('version 50: small slips in jobs', () => {
  it('gates at 50', () => expect(SLIPS50_V).toBe(50));

  it('a parcel carried for a job given up goes back, and is said so', () => {
    const { game, c } = find('moss');
    carried(c, 'bundle of blades', 'parcel:jobp:' + c.player.id);
    const out = text(game.command('abandon later').lines);
    expect(out).toMatch(/You leave the [a-z ]*bundle of blades with the next courier going back to Later/);
    expect(inPack(c, 'parcel:jobp:' + c.player.id)).toBe(false);
  });

  it('a letter carried for a job that runs out goes back too', () => {
    const { game, c } = find('moss');
    const q = carried(c, 'letter', 'letter:deliver-letter:905,0,0:0:' + c.player.id, { need: 'deliver-letter', type: 'deliver' });
    q.until = c.clock.now() - 1;
    const out = text(game.command('wait').lines);
    expect(out).toMatch(/Too late/);
    expect(inPack(c, q.item!)).toBe(false);
  });

  it('before 50 the parcel stayed in the pack', () => {
    const { game, c } = find('moss', SLIPS50_V - 1);
    carried(c, 'bundle of blades', 'parcel:jobp:' + c.player.id);
    game.command('abandon later');
    expect(inPack(c, 'parcel:jobp:' + c.player.id)).toBe(true);
  });

  it('the number of jobs said is every job held, a stuck one too', () => {
    const { game, c, a } = find('moss');
    const qs = Array.from({ length: BUSY + 1 }, (_, i) => ({
      id: 'job' + i, need: 'investigate-lights', actor: 'actor@' + (900 + i) + ',0,0', actorName: ['Aru', 'Bel', 'Cim', 'Dov', 'Eli'][i]!, home: (900 + i) + ',0,0',
      epoch: 0, type: 'investigate', state: 'open', target: (900 + i) + ',0,0', until: c.clock.now() + realMsFor((i + 8) * 24 * 60), ...(i === 0 ? { stuck: true } : {}),
    }) as QuestRecord);
    (c.player.quests ??= []).push(...qs);
    goTo(game, keyOf(a));
    const said = text(game.command('talk').lines);
    expect(said).toMatch(new RegExp('You already have ' + (BUSY + 1) + ' jobs on your hands'));
  });

  it('a watch warned at its house names the house, not the way to the lair', () => {
    const { game, c, a } = find('moss');
    goTo(game, keyOf(a));
    const [x, y] = xyz(keyOf(a));
    (c.player.quests ??= []).push({ id: 'watch', need: 'guard-home', actor: a.id, actorName: a.name, home: keyOf(a), epoch: 0, type: 'guard', state: 'open',
      target: (x + 3) + ',' + (y + 3) + ',0', until: c.clock.now() + realMsFor(12 * 60), turns: 30 } as QuestRecord);
    const out = text(game.command('wait').lines);
    expect(out).toMatch(/needs your help with a watch over the house within [^.]*\. It lies right here\./);
  });
});
