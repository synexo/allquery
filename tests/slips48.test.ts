/**
 * Version 48 (issue #265): small slips. Kin found again at the old home greet the player as family, not as a stranger;
 * a job to clear a troll lair is called "trolls", not the need's word "goblins".
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { KIN_V } from '../systems/household.js';
import { WORD_V } from '../systems/quests.js';
import { pastOf } from '../systems/society.js';
import { realMsFor } from '../engine/clock.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');

function atHome(fixedVersion?: number) {
  const r = newGame('allquery-1', fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), P = pastOf(c)!;
  r.game.player.past = ['story', 'home', 'kin'];
  r.game.player.pos = [P.home.x, P.home.y, 0];
  for (let h = 0; h < 24 && !c.actorHere(); h++) r.clock.advance(realMsFor(60));
  return { ...r, c };
}

describe('version 48: small slips', () => {
  it('gates at 48', () => { expect(KIN_V).toBe(48); expect(WORD_V).toBe(48); });

  it('kin found again greet you as family', () => {
    const { game, c } = atHome();
    expect(c.actorHere()).toBeTruthy();
    expect(text(game.command('talk').lines)).toContain('It\'s good to have you home.');
  });

  it('before 48 they greeted you as anyone else', () => {
    const { game, c } = atHome(KIN_V - 1);
    expect(c.actorHere()).toBeTruthy();
    expect(text(game.command('talk').lines)).not.toContain('good to have you home');
  });

  it('a job to clear a troll lair is called trolls', () => {
    for (const [v, creature, word] of [[48, 'troll', 'Trolls, for'], [48, 'goblin', 'Goblins, for'], [47, 'troll', 'Goblins, for']] as const) {
      const r = newGame('moss', { fixedVersion: v });
      play(r.game, ['look', 'hints off']);
      const c = ctxOf(r.game);
      const q: QuestRecord = { id: 'cull@t', need: 'cull-goblins', actor: 'actor@900,0,0', actorName: 'Aru', home: '900,0,0', epoch: 0, type: 'cull', state: 'open', target: '901,0,0', creature, until: c.clock.now() + realMsFor(3 * 24 * 60) };
      r.game.player.quests = [q];
      expect(text(r.game.command('quests').lines)).toContain(word);
    }
  });
});
