/**
 * Version 47 (round 27 playtest issue #258): songs weigh a deed by its size, a player can see their tales on their way,
 * and can tell one in a town so its song begins there sooner. Songs are still a pure function of the log.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { recordDeed, deedsOf } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { GREAT_DAYS, SONG_DAYS, TALES_V, deedSize, songAt, songBegins, talesOnWay } from '../systems/legends.js';
import { sungActs } from '../systems/destiny.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');
const DAY = () => realMsFor(24 * 60);

function inTown(seed: string) {
  for (let i = 0; i < 6; i++) { const t = tryTown(seed + '-' + i); if (t) return t; }
  throw new Error('no town found');
}
function tryTown(seed: string) {
  const { game, clock } = newGame(seed, { fixedVersion: 48 });
  play(game, ['look', 'hints off']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const rm = c.world.room(sx + dx, sy + dy, 0);
    if (!rm.settlement || !rm.actor?.person) continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, clock, c };
  }
  return null;
}
const last = (c: GameContext) => deedsOf(c).filter((d) => d.who === c.player.id).slice(-1)[0]!;

describe('version 47: renown shows its tales and sings deeds by their size (#258)', () => {
  it('a harmless kill is never sung, a dangerous one is sung sooner', () => {
    const { clock, c } = inTown('tales-1');
    expect(c.version).toBeGreaterThanOrEqual(TALES_V);
    const [rx, ry] = c.world.regionCoords(...(c.pos() as unknown as [number, number]));
    recordDeed(c, 'kill-creature', 'hare');
    const hare = last(c);
    recordDeed(c, 'kill-creature', 'troll');
    const troll = last(c);
    recordDeed(c, 'kill-creature', 'wolf');
    const wolf = last(c);
    expect([deedSize(c, hare), deedSize(c, wolf), deedSize(c, troll)]).toEqual([0, 1, 2]);
    expect(songBegins(c, hare, rx, ry)).toBe(Infinity);
    expect(songBegins(c, troll, rx, ry) - troll.t).toBe(GREAT_DAYS * DAY());
    expect(songBegins(c, wolf, rx, ry) - wolf.t).toBe(SONG_DAYS * DAY());
    clock.advance((SONG_DAYS + 1) * DAY());
    expect(songAt(c, hare, rx, ry)).toBeNull();
    // renown counts only what is sung: the wolf and the troll are one kind (a kill), the hare adds nothing
    expect(sungActs(c)).toBe(1);
    expect(songAt(c, wolf, rx, ry)).not.toBeNull();
    expect(songAt(c, troll, rx, ry)).not.toBeNull();
  });

  it('renown counts no song of a harmless kill', () => {
    const { clock, c } = inTown('tales-4');
    recordDeed(c, 'kill-creature', 'hare');
    clock.advance((SONG_DAYS + 1) * DAY());
    expect(sungActs(c)).toBe(0);
    recordDeed(c, 'kill-creature', 'troll');
    clock.advance((GREAT_DAYS + 0.1) * DAY());
    expect(sungActs(c)).toBe(1);
  });

  it('tales on their way are said, and boasting in a town starts the song there the next day', () => {
    const { game, clock, c } = inTown('tales-2');
    const [x, y] = c.pos() as unknown as [number, number];
    const [rx, ry] = c.world.regionCoords(x, y);
    // a deed done three regions away: its song reaches here only after a week
    c.player.pos = [x + 3 * 16, y, 0];
    recordDeed(c, 'kill-creature', 'wolf');
    c.player.pos = [x, y, 0];
    const d = last(c);
    const before = songBegins(c, d, rx, ry);
    expect(before).toBeGreaterThan(c.clock.now() + 2 * DAY());
    expect(talesOnWay(c, rx, ry).join('\n')).toMatch(/How you [a-z ]+ wolf: sung in .* in \d days, and here in \d+ days/);
    pay(c, 'faucet:test', playerAccount(c.player.id), 50, localCurrency(c), 'test');
    const r = text(play(game, ['boast']));
    expect(r).toMatch(/you tell how you [a-z ]+ wolf/);
    const after = songBegins(c, d, rx, ry);
    expect(after).toBeLessThan(before);
    expect(after - c.clock.now()).toBeLessThanOrEqual(DAY());
    clock.advance(DAY() + 1);
    expect(songAt(c, d, rx, ry)).not.toBeNull();
    // told once only
    expect(text(play(game, ['boast']))).toMatch(/sung here already|nothing yet|today already/);
  });

  it('a renown seeker hears when a deed will be sung', () => {
    const { game, c } = inTown('tales-3');
    play(game, ['destiny renown']);
    recordDeed(c, 'kill-creature', 'wolf');
    const r = text(play(game, ['wait']));
    expect(r).toMatch(/begin singing of it in .* in \d days/);
    recordDeed(c, 'kill-creature', 'hare');
    expect(text(play(game, ['wait']))).not.toMatch(/singing of/);
  });
});
