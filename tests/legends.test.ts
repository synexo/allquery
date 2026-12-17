/**
 * Player legends and prophecy (stage 6): deeds become songs that travel further
 * than news and drift each year; seers foretell the next event of their realm,
 * always truly, clearly only when it can't be changed.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { RUMOUR_RANGE, recordDeed, deedsOf, rumourAt } from '../engine/rumours.js';
import { songAt, songsAt, SONG_DAYS } from '../systems/legends.js';
import { nextEvents, HORIZON, type SeerDef, type OmenDef } from '../systems/prophecy.js';
import { playerAccount } from '../engine/economy.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg = coreRegistry();
const DAY = realMsFor(24 * 60), YEAR = YEAR_DAYS * DAY;

function start(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  return r;
}

describe('songs', () => {
  it('a deed becomes a song after a few days, the same whoever asks, and it drifts as the years go by', () => {
    const { game, clock } = start('leg-a'), c = ctxOf(game);
    recordDeed(c, 'beat-raiders', 'a band of pirates');
    const d = deedsOf(c).at(-1)!;
    const [rx, ry] = c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
    expect(songAt(c, d, rx, ry)).toBeNull();
    clock.advance(SONG_DAYS * DAY + 1000);
    const s = songAt(c, d, rx, ry)!;
    expect(s.text).toMatch(/you (drove off|sank|beat off) a band of pirates/);
    expect(songAt(c, d, rx, ry)).toEqual(s);
    const texts = new Set<string>();
    for (let y = 1; y <= 6; y++) { clock.advance(YEAR); texts.add(songAt(c, d, rx, ry)!.text); }
    expect(texts.size).toBeGreaterThan(1);
  });
  it('a song outruns the news: years on, it is sung where the news never reached', () => {
    const { game, clock } = start('leg-b'), c = ctxOf(game);
    recordDeed(c, 'beat-raiders', 'the sky raiders');
    const d = deedsOf(c).at(-1)!;
    const [rx, ry] = c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
    const far = rx + RUMOUR_RANGE + 2;
    clock.advance(4 * YEAR);
    expect(rumourAt(c, d, far, ry)).toBeNull();
    expect(songAt(c, d, far, ry)).not.toBeNull();
    expect(songAt(c, d, rx + RUMOUR_RANGE + 6, ry)).toBeNull();
  });
  it('deeds that do not spread have no song, and nobody sings before version 6', () => {
    const { game, clock } = start('leg-c'), c = ctxOf(game);
    recordDeed(c, 'breed', 'a goat');
    clock.advance(YEAR);
    const [rx, ry] = c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
    expect(songsAt(c, rx, ry).some((s) => s.deed.act === 'breed')).toBe(false);
    const old = newGame('leg-c', { fixedVersion: 5 }).game;
    expect(play(old, ['songs']).join('\n')).not.toMatch(/What they sing/);
  });
});

describe('prophecy', () => {
  it('every seer is a real kind of person, and every kind of event has an omen', () => {
    const people = new Set(reg.all('people').map((p) => p.id));
    for (const S of reg.all<SeerDef>('seers')) { expect(people.has(S.id), S.id).toBe(true); expect(S.clarity).toBeGreaterThan(0); }
    const omens = new Set(reg.all<OmenDef>('omens').map((o) => o.id));
    for (const k of ['war', 'peace', 'outbreak', 'disaster', 'crowned', 'fell']) expect(omens.has(k), k).toBe(true);
  });
  it('what a seer foretells comes true: the next event is the one the chronicle holds', () => {
    const { game, clock } = start('leg-d'), c = ctxOf(game);
    const [rx, ry] = c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
    const R = c.world.society.realmOf(rx, ry);
    let checked = 0;
    for (let k = 0; k < 6; k++) {
      const today = worldDay(c.clock.now());
      const [e] = nextEvents(c, R, today);
      if (e) {
        expect(e.day).toBeGreaterThan(today);
        expect(e.day).toBeLessThanOrEqual(today + HORIZON);
        if (e.kind !== 'disaster') expect(c.chronicle.events(R, e.day, e.day, c.store).some((h) => h.kind === e.kind)).toBe(true);
        else expect(c.disasters.ofSeason(R, Math.floor(e.day / 12))?.start).toBe(e.day);
        if (e.vars.other) expect(e.vars.other).not.toBe(R.name);
        checked++;
      }
      clock.advance(YEAR);
    }
    expect(checked).toBeGreaterThan(0);
  });
  it('a seer asks a fee and tells the same the same week; anyone else sends you to a seer', () => {
    let found = false;
    for (let n = 0; n < 8 && !found; n++) {
      const { game, clock } = start('leg-e' + n), c = ctxOf(game);
      if (n === 0) expect(play(game, ['prophecy']).join('\n')).toMatch(/Find a seer/);
      const W = game.world, [sx, sy] = W.start();
      const rooms = [];
      for (let d = 0; d < 40; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
        const rm = W.room(sx + dx, sy + dy, 0);
        if (rm.actor?.person && reg.get('seers', rm.actor.person)) rooms.push(rm);
      }
      for (const rm of rooms) {
        game.player.pos = [rm.x, rm.y, 0]; game.player.seen[rm.key] = 1;
        for (let h = 0; h < 8 && !c.actorHere(); h++) clock.advance(realMsFor(180));
        if (!c.actorHere()) continue;
        found = true;
        const worth = () => Object.values(c.store.purse(playerAccount(game.player.id))).reduce((a, b) => a + b, 0);
        const before = worth();
        const a = play(game, ['prophecy']);
        if (/holds out a hand/.test(a.join(' '))) break;
        expect(a.join('\n')).toMatch(/"/);
        // version 44: the purse is said after the fee, and it differs once the second fee is paid
        const told = (ls: string[]) => ls.slice(1).filter((l) => !/ all told\.$/.test(l));
        expect(told(play(game, ['prophecy']))).toEqual(told(a));
        expect(worth()).toBeLessThan(before);
        break;
      }
    }
    expect(found).toBe(true);
  });
});
