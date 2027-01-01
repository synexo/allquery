/**
 * Version 44 (round 17 playtest issues, area destinies): the skill destiny names its trade and shows its level as it
 * rises; a destiny fulfilled says the step that fulfilled it, stops offering steps and names the others.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { WORKED_V, TRADE_V, NAMED_LEVEL_38, SECOND_LEVEL, keptTrade, toEmployer, type DestinyState } from '../systems/destiny.js';
import { skillLevel } from '../engine/body.js';
import type { GameContext } from '../engine/game.js';
import { hireWay, type JobDef } from '../systems/society.js';
import { whereabouts } from '../engine/schedule.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');
type P = { destiny?: DestinyState; skills?: Record<string, number>; trades?: Record<string, number>; role?: string; workedOn?: number };

function setLevel(c: GameContext, sk: string, n: number) {
  const p = c.player as P;
  p.skills ??= {};
  p.skills[sk] = 0;
  while (skillLevel(c.registry, c.player, sk) < n) p.skills[sk] += 1;
}

describe('version 44: a trade you can follow, and a destiny that ends well', () => {
  it('gates at 44', () => {
    expect(TRADE_V).toBe(44);
    const { game } = newGame('d43');
    play(game, ['look']);
    expect(ctx(game).version).toBeGreaterThanOrEqual(44);
  });

  it('names the trade, shows its level rising, and says the last step with the fulfilment', () => {
    const { game } = newGame('d43-skill', { fixedVersion: TRADE_V });
    play(game, ['look', 'destiny skill']);
    const c = ctx(game), p = c.player as P;
    const jobs = [...new Set(c.registry.all<JobDef>('jobs').map((j) => j.skill))];
    const [a, b] = jobs as [string, string];
    const word = (k: string) => c.registry.get<{ word: string; id: string }>('skills', k)?.word ?? k;
    p.role = 'smith'; p.workedOn = 0;
    p.trades = { [a]: 3 };
    setLevel(c, a, 6); setLevel(c, b, 1);
    p.skills![b] = 0;
    let r = play(game, ['wait']);
    expect(text(r)).toContain('master of a trade, ' + word(a));
    expect(text(r)).toContain('Next: a name in ' + word(a) + ' (level ' + NAMED_LEVEL_38 + ')');
    expect(text(r)).toMatch(new RegExp('Your ' + word(a) + ' is \\d of ' + NAMED_LEVEL_38 + ': a day\'s work and lessons raise it'));
    setLevel(c, a, 7);
    r = play(game, ['wait']);
    expect(text(r)).toContain('Your ' + word(a) + ' rises to 7 of ' + NAMED_LEVEL_38 + ' for a name in your trade.');
    setLevel(c, a, NAMED_LEVEL_38);
    r = play(game, ['wait']);
    expect(text(r)).toContain('(6 of 7): a name in ' + word(a) + ' (level ' + NAMED_LEVEL_38 + ')');
    setLevel(c, b, SECOND_LEVEL);
    r = play(game, ['wait']);
    expect(text(r)).toContain('Your destiny is fulfilled (7 of 7): master a second trade, ' + word(b) + ' (level ' + SECOND_LEVEL + ').');
    expect(text(r)).toContain('Another destiny could be yours: ');
    expect(text(r)).not.toMatch(/Another destiny[^\n]*Skill/);
    // nothing more is offered toward it
    for (let i = 0; i < 5; i++) expect(text(play(game, ['wait']))).not.toMatch(/master sooner|trade come easier|hands learning/);
    expect(text(play(game, ['destiny']))).toContain('Skill: ');
  });

  it('a map in a town never shows that town, and names keep their own case mid-sentence', () => {
    let checked = 0;
    for (let k = 0; k < 12 && checked < 4; k++) {
      const { game } = newGame('d43-map-' + k, { startInTown: true });
      play(game, ['look']);
      const c = ctx(game), [x, y] = c.pos();
      const here = c.world.places.settlementAt(x, y)?.s;
      if (!here) continue;
      c.record({ op: 'spawn', id: 'test:map:' + k, kind: 'map scrap', at: c.key(), v: c.version, source: 'test' } as never);
      const t = c.world.object('test:map:' + k)?.text ?? '';
      expect(t).toMatch(/^It shows|blank country/);
      expect(t).not.toContain(here.name + ',');
      expect(t.slice(8)).not.toMatch(/, The /);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('keeps to one trade: the way learned, then the trade a rank was earned in, then the second (#112)', () => {
    const { game } = newGame('d43-kept');
    play(game, ['look', 'destiny skill']);
    const c = ctx(game), p = c.player as P;
    p.role = 'drifter';
    expect(keptTrade(c)).toBeNull();
    p.role = 'hunter';
    expect(keptTrade(c)).toBe(c.version >= WORKED_V ? 'survival' : 'ranged');
    p.role = 'tinker';
    expect(keptTrade(c)).toBe('craft');
    p.trades = { melee: 1 };
    expect(keptTrade(c)).toBe('melee');
    p.skills = { melee: 300, healing: 40 };
    p.destiny!.marks.skill = { named: 1 };
    expect(keptTrade(c)).toBe('healing');
  });

  it('the name is made in the trade mastered, not the skill with the most practice (#112)', () => {
    const { game } = newGame('d43-kept');
    play(game, ['look', 'destiny skill']);
    const c = ctx(game), p = c.player as P;
    const word = (k: string) => c.registry.get<{ word: string; id: string }>('skills', k)?.word ?? k;
    p.role = 'hunter'; p.workedOn = 0;
    p.trades = { ranged: 3 };
    setLevel(c, 'melee', NAMED_LEVEL_38); setLevel(c, 'ranged', 6);
    let r = play(game, ['wait']);
    expect(text(r)).toContain('Next: a name in ' + word('ranged'));
    expect(text(r)).not.toContain('a name in ' + word('melee'));
    expect(p.destiny!.marks.skill?.named).toBeUndefined();
    setLevel(c, 'ranged', NAMED_LEVEL_38);
    r = play(game, ['wait']);
    expect(text(r)).toContain('a name in ' + word('ranged') + ' (level ' + NAMED_LEVEL_38 + ')');
    expect(keptTrade(c)).toBe('melee');
  });
  it('too tired to work here, the player is not sent to the next employer and back (wealth)', () => {
    for (let s = 0; s < 30; s++) {
      const { game } = newGame('d44-tired-' + s, { startInTown: true });
      const c = ctx(game), [x, y] = game.player.pos!, st = c.world.places.settlementAt(x, y)?.s;
      if (!st) continue;
      const jobs = c.registry.all<JobDef>('jobs');
      const cells = st.cells.map((k) => k.split(',').map(Number) as [number, number]).filter(([cx, cy]) => {
        const a = c.world.room(cx, cy, 0).actor;
        return a?.person && jobs.some((j) => j.people.includes(a.person!)) && whereabouts(c.registry, a.person, c.phase()) === 'work';
      });
      const jobAt = ([cx, cy]: [number, number]) => jobs.find((j) => j.people.includes(c.world.room(cx, cy, 0).actor!.person!))!;
      // an employer whose work is tiring enough to refuse while the player is not yet tired enough to be sent to bed
      cells.sort((p, q) => (jobAt(q).fatigue as number) - (jobAt(p).fatigue as number));
      if (cells.length < 2 || (jobAt(cells[0]!).fatigue as number) < 22) continue;
      play(game, ['hints off', 'destiny wealth']);
      game.player.pos = [cells[0]![0], cells[0]![1], 0];
      const b = c.player.body!;
      b.fatigue = 91 - (jobAt(cells[0]!).fatigue as number); b.thirst = 0; b.hunger = 0;
      // the employer here would refuse (too tiring), and the next one is no less tiring: no way offered there and back
      expect(toEmployer(c)).toBeNull();
      // rested, from version 51 the one here would take the player on, so nobody is pointed to next door either
      // (two employers next door to each other sent a tapper back and forth between them)
      b.fatigue = 0;
      expect(hireWay(c, c.actorHere())).toBeNull();
      expect(toEmployer(c)).toBeNull();
      return;
    }
    throw new Error('no town with two employers at work');
  });
});
