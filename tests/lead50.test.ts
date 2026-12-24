/**
 * Version 50 (round 28, #301): someone walking with you to where they are going leads. Their way comes before another
 * job's, a day's work or a sight, even when the other job runs out sooner.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { LEAD_V } from '../systems/quests.js';
import type { QuestRecord } from '../engine/body.js';
import { offerNext } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

function led(fixedVersion?: number, park = false) {
  const { game } = newGame('lead-50', { startInTown: false, ...(fixedVersion ? { fixedVersion } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctx(game), [x, y] = c.pos();
  const towns = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d >= 4 && e.d <= 20);
  const T = towns[0]!;
  const spot = [[3, 0], [-3, 0], [0, 3], [0, -3], [4, 1]].map(([dx, dy]) => [x + dx!, y + dy!] as const).find(([a, b]) => c.world.room(a, b, 0).exists && !c.world.room(a, b, 0).settlement)!;
  c.player.seen[T.x + ',' + T.y + ',0'] = 1;
  const now = c.clock.now();
  const escort: QuestRecord = { id: 'q1', need: 'escort', actor: 'actor@0,0,0', actorName: 'Eldric Vell', home: x + ',' + y + ',0', epoch: 0, type: 'escort', state: 'open', target: T.x + ',' + T.y + ',0', targetName: '|' + T.name, following: true, who: 'Eldric', until: now + 1e12 } as QuestRecord;
  const other: QuestRecord = { id: 'q2', need: 'investigate', actor: 'actor@1,1,0', actorName: 'Sifin Tal', home: x + ',' + y + ',0', epoch: 0, type: 'investigate', state: 'open', target: spot[0] + ',' + spot[1] + ',0', until: now + 1e9 } as QuestRecord;
  game.player.quests = [other, escort];
  // (an escort whose way is parked, as a walk stopped by water parks it)
  if (park) game.player.parked = [escort.target!, game.player.turn ?? 0];
  const out: Line[] = [];
  offerNext(c, null, out);
  return { first: out.flatMap((l) => l.opts ?? [])[0] ?? '', T, spot };
}

describe('version 50: an escort leads', () => {
  it('gates at 50', () => expect(LEAD_V).toBe(50));
  it("the escort's way is the offer, before a job that runs out sooner", () => {
    const { first, T } = led();
    expect(first).toBe('travel to ' + T.name.toLowerCase());
  });
  it('before 50 the other job came first', () => {
    const { first, T } = led(LEAD_V - 1);
    expect(first).not.toBe('travel to ' + T.name.toLowerCase());
  });
  it("with the escort's way parked, the other job's way is offered, not held up behind it", () => {
    const { first, T, spot } = led(undefined, true);
    expect(first).not.toBe('travel to ' + T.name.toLowerCase());
    expect(first, 'the other job lies at ' + spot.join(',')).toMatch(/^(?:go |travel to sifin)/);
  });
});
