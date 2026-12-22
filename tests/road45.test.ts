/**
 * Version 45 (#150): a fulfilled destiny is a scene, not one line mid-chore, and it opens a road: the destiny the
 * player's deeds have gone furthest along, whose steps the game then points toward until the player chooses another.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ROAD_V, SECOND_LEVEL, NAMED_LEVEL_38, type DestinyState } from '../systems/destiny.js';
import { skillLevel } from '../engine/body.js';
import type { GameContext } from '../engine/game.js';
import type { JobDef } from '../systems/society.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');
type P = { destiny?: DestinyState; skills?: Record<string, number>; trades?: Record<string, number>; role?: string; workedOn?: number };
function setLevel(c: GameContext, sk: string, n: number) {
  const p = c.player as P;
  p.skills ??= {};
  p.skills[sk] = 0;
  while (skillLevel(c.registry, c.player, sk) < n) p.skills[sk] += 1;
}

function fulfilSkill(version?: number) {
  const { game } = newGame('d43-skill', version ? { fixedVersion: version } : {});
  play(game, ['look', 'destiny skill']);
  const c = ctx(game), p = c.player as P;
  const [a, b] = [...new Set(c.registry.all<JobDef>('jobs').map((j) => j.skill))] as [string, string];
  p.role = 'smith'; p.workedOn = 0; p.trades = { [a]: 3 };
  setLevel(c, a, NAMED_LEVEL_38); setLevel(c, b, 1);
  play(game, ['wait']);
  // two steps of wealth already, so wealth is the road furthest along
  p.destiny!.marks.wealth = { home: 1, mount: 1 };
  setLevel(c, b, SECOND_LEVEL);
  return { game, c, r: text(play(game, ['wait'])) };
}

describe('version 45: a destiny fulfilled opens a road', () => {
  it('gates at 45 and has its words', () => {
    expect(ROAD_V).toBe(45);
    const { c } = fulfilSkill();
    for (const k of ['scene.skill', 'scene.power', 'scene.lineage', 'scene.wealth', 'scene.renown', 'scene.artistry', 'after', 'road', 'road.new', 'choose', 'all'])
      expect(c.registry.get('phrases', 'destiny.' + k), k).toBeTruthy();
  });

  it('is told as a scene, and names the road furthest along with its next step', () => {
    const { c, r } = fulfilSkill();
    expect(r).toContain('Your destiny is fulfilled (7 of 7)');
    const scenes = c.registry.get<{ id: string; options: string[] }>('phrases', 'destiny.scene.skill')!.options;
    expect(scenes.some((s) => r.includes(s))).toBe(true);
    expect(r).toMatch(/carried you partway along another road: Wealth, [^\n]*\(2 of \d steps\)\. Next: [^\n]+\. I'll point you that way now\./);
    expect(r).toMatch(/Or set your heart on another: type destiny and one of /);
    expect(r).not.toMatch(/one of [^\n]*Skill/);
  });

  it('then points the way along that road, and says so when asked', () => {
    const { game, c } = fulfilSkill();
    expect((c.player as P).destiny!.road).toBe('wealth');
    expect(text(play(game, ['destiny']))).toContain('Skill is fulfilled, and your deeds lead on toward Wealth');
    // choosing another sets it, and the road no longer leads
    play(game, ['destiny renown']);
    expect(text(play(game, ['destiny']))).not.toContain('lead on toward');
  });

  it('older games keep the one line', () => {
    const { r } = fulfilSkill(ROAD_V - 1);
    expect(r).toContain('Another destiny could be yours: ');
    expect(r).not.toContain("I'll point you that way now");
  });
});
