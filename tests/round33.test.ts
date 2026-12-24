/**
 * Version 33 (review round 9, Joseph's "always a tap"): every turn offers at least one command a player can tap. When
 * nothing else on the turn offers one, the game adds a reasonable next step: what a tip says to type, take what was
 * just looked at, what a need of the body or the place calls for, someone to talk to, something not yet looked at,
 * the way to somewhere worth seeing, or a way not walked yet. An offer that risks something says so in its words.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { NEXT_V } from '../engine/next.js';

const reg = coreRegistry();
const phrases = (id: string) => reg.get<{ options: string[] } & import('../engine/packs.js').Entry>('phrases', id)?.options ?? [];
type Line = { t: string; s?: string; opts?: string[] };

/** Play by tapping only: the last offered command each turn. */
function tap(seed: string, turns: number) {
  const { game } = newGame(seed);
  let cmd = 'look', none = 0;
  const sent: string[] = [], offers: { cmd: string; line: string; n: number; before: string[] }[] = [];
  for (let i = 0; i < turns; i++) {
    const r = game.command(cmd);
    sent.push(cmd);
    const with_ = (r.lines as Line[]).filter((l) => l.opts?.length);
    if (!with_.length) { none++; cmd = 'look'; continue; }
    const l = with_[with_.length - 1]!;
    offers.push({ cmd: l.opts![0]!, line: l.s ?? '', n: l.opts!.length, before: sent.slice(-6) });
    cmd = l.opts![0]!;
  }
  return { game, none, offers };
}

describe('version 33: always a tap', () => {
  it('gates at 33 and has its words', () => {
    expect(NEXT_V).toBe(33);
    for (const id of ['next.try', 'next.town', 'next.place', 'next.unseen', 'next.person', 'next.dark']) expect(phrases(id).length).toBeGreaterThan(0);
  });

  it('a player who only taps always has something to tap, and gets about', () => {
    for (const seed of ['allquery-1', 'copper']) {
      const { game, none } = tap(seed, 160);
      expect(none, seed).toBe(0);
      expect(Object.keys(game.player.seen).length, seed).toBeGreaterThan(40);
    }
  });

  // (but a fight still going is kept at: the next blow; and a trap that wasn't made safe says to try again)
  it('never offers again what was just done, and never offers a fight without saying the risk', () => {
    const { offers } = tap('violet', 160);
    for (const o of offers) {
      if (/^attack /.test(o.cmd)) expect(o.line).toMatch(/\((?:you should win|a fair match|about even|a hard fight|it is nearly beaten|a risk, badly hurt|turning to run)/);
      // (from version 50 answering a creature's move is part of the fight too)
      if (/^(?:You could try: |You haven't been )/.test(o.line) && !/^(?:go|attack) |^(?:dodge|brace|press on)$/.test(o.cmd) && o.cmd !== 'disarm') expect(o.before.slice(-1), o.cmd).not.toContain(o.cmd);
    }
  });

  // a shop's own list of wares may offer a purchase (its price is shown); the offer made when nothing else is never does
  it('never offers to fight, rob or buy on its own: those wait for the player', () => {
    const { offers } = tap('lantern', 160);
    for (const o of offers.filter((x) => x.n === 1 && /^You could try: /.test(x.line))) expect(o.cmd).not.toMatch(/^(?:steal|assassinate|buy|pay|wish|insult|shoot) /);
  });

  it('after looking at something you could carry, offers to take it', () => {
    let found = false;
    for (const seed of ['allquery-1', 'violet', 'copper', 'moss', 'lantern']) {
      const { game } = newGame(seed);
      game.command('look');
      for (let k = 0; k < 30 && !found; k++) {
        const c = (game as unknown as { ctx: { key(): string; roomThings(k: string): { portable?: boolean; noun: string; adj: string; id: string }[]; scope(): { o: { noun: string; id: string } }[] } }).ctx;
        const t = c.roomThings(c.key()).find((x) => x.portable && !c.scope().some(({ o }) => o.noun === x.noun && o.id !== x.id));
        if (t) {
          const r = game.command('examine ' + t.noun);
          const opts = (r.lines as Line[]).flatMap((l) => l.opts ?? []);
          // (from version 51 a second tap stands beside it: the first is still the take)
          if (opts[0] === 'take ' + t.noun) found = true;
          if (opts.length) break;
        }
        play(game, ['go ' + ['north', 'east', 'south', 'west'][k % 4]]);
      }
      if (found) break;
    }
    expect(found).toBe(true);
  });

  it('older games are unchanged', () => {
    const { game } = newGame('allquery-1', { fixedVersion: NEXT_V - 1 });
    const out = play(game, ['look', 'go north', 'go north', 'examine sky']).join('\n');
    expect(out).not.toMatch(/You haven't been [a-z]+ from here yet|The way to .* You could try|someone you haven't spoken to/);
    expect(game.player.recent).toBeUndefined();
    expect(game.player.trail).toBeUndefined();
  });

  // a tapper is never walked up and down the same climb, and is never offered the same thing to do (not a walk) again and again
  it('no climbing up and down, and no nagging', () => {
    for (const seed of ['moss', 'lantern']) {
      const { offers } = tap(seed, 300);
      let bounce = 0;
      for (let i = 2; i < offers.length; i++) if (/^go (?:up|down)$/.test(offers[i]!.cmd) && offers[i]!.cmd === offers[i - 2]!.cmd && offers[i - 1]!.cmd !== offers[i]!.cmd && /^go (?:up|down)$/.test(offers[i - 1]!.cmd)) bounce++;
      expect(bounce, seed).toBeLessThan(4);
      // (in any hundred turns; a fight's blows are one fight, not a nag, and from version 38 resting in a row until
      // mended is one rest; from version 39 fights are common, and getting away from one is part of that fight)
      for (let at = 0; at + 100 <= offers.length; at += 50) {
        const counts = new Map<string, number>(), w = offers.slice(at, at + 100);
        // (and standing watch for someone is one job, waited out turn by turn; from version 44 so is getting to a town to mend;
        // from version 47 a journey is one tap, so waiting at a cull job's empty lair comes round sooner: that is the job's own work)
        for (const [i, o] of w.entries()) if (!/^(?:go|attack) |^(?:flee|dodge|brace)$/.test(o.cmd) && o.n === 1 && !(/^(?:rest|sleep)$/.test(o.cmd) && w[i - 1]?.cmd === o.cmd) && !(o.cmd === 'wait' && /standing watch|Nothing is at the lair just now/.test(o.line)) && !/badly hurt/.test(o.line)) counts.set(o.cmd, (counts.get(o.cmd) ?? 0) + 1);
        for (const [cmd, n] of counts) expect(n, seed + ': ' + cmd).toBeLessThan(6);
      }
    }
  });
});
