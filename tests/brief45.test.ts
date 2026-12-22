/**
 * Version 45 (#185): fewer lines read again. A room described in the last few turns is shown briefly when stepped into
 * again; what you ride, who walks with you and "on your way" are said when they change; tired beside something that
 * would fight, the game offers a step away to rest instead of nothing.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { BRIEF_V, BRIEF_TURNS, type GameContext } from '../engine/game.js';
import { HOSTILE } from '../engine/creatures.js';
import type { Line } from '../engine/systems.js';
import { odds } from '../systems/combat.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

/** Step out and back: the lines of the first visit and of the visit after. */
function outAndBack(version?: number) {
  const { game } = newGame('brief-45', version ? { fixedVersion: version } : {});
  const c = ctx(game);
  play(game, ['look']);
  const ex = c.world.exits(...c.pos());
  const [d, back] = ex.n?.to ? ['north', 'south'] : ex.s?.to ? ['south', 'north'] : ex.e?.to ? ['east', 'west'] : ['west', 'east'];
  play(game, ['go ' + d]);
  const first = game.command('go ' + back).lines as Line[];
  play(game, ['go ' + d]);
  const again = game.command('go ' + back).lines as Line[];
  const look = game.command('look').lines as Line[];
  return { first, again, look };
}
const prose = (ls: Line[]) => ls.filter((l) => l.t === 'text' && typeof l.s === 'string' && !/^(You notice|Fixed in place)/.test(l.s)).length;

describe('version 45: fewer lines read again', () => {
  it('gates at 45 and has its words', () => {
    expect(BRIEF_V).toBe(45);
    expect(BRIEF_TURNS).toBeGreaterThan(5);
    const { game } = newGame('brief-45');
    expect(ctx(game).registry.get('phrases', 'next.rest.away')).toBeTruthy();
  });

  it('a room stepped back into shows its title, who and what is here and the ways on, not its words again', () => {
    const { again, look } = outAndBack();
    expect(again.some((l) => l.t === 'title')).toBe(true);
    expect(again.some((l) => l.t === 'exits')).toBe(true);
    expect(again.some((l) => /This place is familiar/.test(String(l.s)))).toBe(true);
    expect(prose(again)).toBe(0);
    expect(again.some((l) => /^Fixed in place/.test(String(l.s)))).toBe(false);
    // a look still says it all
    expect(prose(look)).toBeGreaterThan(0);
  });

  it('older games say the room in full every time', () => {
    const { again } = outAndBack(BRIEF_V - 1);
    expect(prose(again)).toBeGreaterThan(0);
  });

  it('tired beside something that would fight, a step away to rest is offered', () => {
    let tried = 0, away = 0;
    for (let k = 0; k < 12 && tried < 3; k++) {
      const { game } = newGame('brief-rest-' + k, { startInTown: false });
      play(game, ['look']);
      const c = ctx(game);
      const [x0, y0] = c.pos();
      // a room near the start with something that fights in it, not at you, and a quiet room beside it
      let spot: [number, number, number] | undefined;
      for (let dx = -40; dx <= 40 && !spot; dx += 2) for (let dy = -40; dy <= 40 && !spot; dy += 2) {
        const at: [number, number, number] = [x0 + dx, y0 + dy, 0];
        if (c.calendar.hazardAt(...at)) continue;
        const ks = c.creatures.creaturesAt(...at, c.clock.now()).filter((k2) => HOSTILE.has(k2.def.behaviour));
        // something you would beat, so nothing tells you to step back from it, and you can't rest beside it
        if (ks.length && ks.every((k2) => (odds(c, k2) ?? 0) >= 0.7)) spot = at;
      }
      if (!spot) continue;
      c.player.pos = spot;
      c.player.body!.fatigue = 75;
      const lines = game.command('look').lines as Line[];
      const here = c.creatures.creaturesAt(...c.pos(), c.clock.now()).filter((k2) => HOSTILE.has(k2.def.behaviour) && !c.store.prop(k2.id, 'dead'));
      if (!here.length || here.some((k2) => c.store.prop(k2.id, 'angry') === c.player.id)) continue;
      tried++;
      const taps = lines.flatMap((l) => l.opts ?? []);
      expect(taps.length, lines.map((l) => l.s).join('\n')).toBeGreaterThan(0);
      expect(taps.some((t) => /^(rest|sleep)\b/.test(t))).toBe(false);
      if (lines.some((l) => /here\. You could try: go \w+, and (rest|sleep) there/.test(String(l.s)))) away++;
    }
    expect(tried).toBeGreaterThan(0);
    expect(away).toBeGreaterThan(0);
  });
});
