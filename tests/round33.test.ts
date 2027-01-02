/**
 * Round 33 (version 51): consequences that land and people who remember. A town's lean read by canvassing, help that can
 * fail, a rival who steps in and reads what they think of you, ties between neighbours that end, the grown heir's
 * question answered, and a spouse who speaks of what happened.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { DECKS } from '../systems/decks.js';
import { circuitDrawn } from '../systems/circuit.js';
import { leanOf, castTown } from '../systems/cast.js';
import { like, opinion } from '../engine/opinion.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { tieDone, tiesOf } from '../systems/quests.js';
import { grownHooks } from '../systems/household.js';
import { swaySystem } from '../systems/sway.js';
import { talkHooks } from '../systems/core.js';
import { offeredNeed } from '../systems/quests.js';

type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: ReturnType<typeof newGame>['game']) => (g as unknown as { ctx: Ctx }).ctx;
const day = () => realMsFor(24 * 60);
function inTown(seed: string) {
  const { game, clock } = newGame(seed, { startInTown: true });
  play(game, ['look', 'wait']);
  return { game, clock, c: ctxOf(game) };
}

describe('round 33: consequences that land', () => {
  it('a want held back from lets the rival in, paying earns less warmth, and the hour can go wrong', () => {
    const D = DECKS.find((d) => d.id === 'beat.any.want')!;
    const by = (w: string) => D.beats.a!.find((o) => o.w === w)!;
    expect(by('later').eff.rivalIn).toBe(true);
    expect(by('pay').eff.like).toBeLessThan(2);
    expect(by('help').fail).toBeTruthy();
    expect(by('day').eff.like).toBeGreaterThan(by('help').eff.like!);
  });

  it("a town's lean is its cast's feeling, said in its square, and read by canvassing", () => {
    const { game, c } = inTown('round33-lean');
    const C = circuitDrawn(c)!;
    expect(C).toBeTruthy();
    const town = C.towns.find((t) => leanOf(c, C, t.id).n > 0)!;
    expect(town).toBeTruthy();
    const ids = C.cast.filter((id) => id !== C.rival && castTown(c, C, id)?.id === town.id);
    for (const id of ids) like(c, id, 30);
    expect(leanOf(c, C, town.id).band).toBe('warm');
    for (const id of ids) like(c, id, -60);
    expect(leanOf(c, C, town.id).band).toBe('cool');
    const S = c.world.places.settlementAt(town.x, town.y)!.s;
    const sq = S.cells[0]!.split(',').map(Number) as [number, number];
    c.player.pos = [sq[0], sq[1], 0];
    expect(swaySystem.present!(c).map((l) => l.s).join('\n')).toMatch(/cool toward you|look past you|speak well of/);
    void game;
  }, 300_000);
});

describe('round 33: people who remember', () => {
  it('a tie spoken of is a choice, and once chosen it is told as settled, once', () => {
    const { game, clock, c } = inTown('round33-ties');
    const C = circuitDrawn(c)!;
    // someone of the cast with a tie and no need of their own to put first
    const a = C.cast.map((id) => c.world.room(...(id.slice(6).split(',').map(Number) as [number, number]), 0).actor!)
      .find((x) => x?.person && x.id !== C.rival && tiesOf(c, x).length && !offeredNeed(c, x));
    if (!a) return;
    c.player.pos = a.id.slice(6).split(',').map(Number) as [number, number, number];
    const name = a.name.split(/[ ,]/)[0]!.toLowerCase();
    // (the content round, step 4: twelve kinds of tie and ten scenes each: the scene is found by its answers, not its words)
    let out: string[] = [];
    const tap = (ls: string[]) => ls.join('\n').match(/\(choose (back|settle|praise)\)|back \S+ for the seat|settle what's owed|worth having/);
    let lines: { s?: string; opts?: string[] }[] = [];
    for (let i = 0; i < 4; i++) {
      lines = game.command('talk to ' + name).lines as { s?: string; opts?: string[] }[];
      out = lines.map((l) => String(l.s ?? ''));
      if (lines.some((l) => l.opts?.some((o) => /^choose (back|settle|praise)$/.test(o)))) break;
      clock.advance(day());
    }
    const opt = lines.flatMap((l) => l.opts ?? []).find((o) => /^choose (back|settle|praise)$/.test(o));
    expect(opt ?? tap(out)).toBeTruthy();
    play(game, [opt!]);
    const T = tiesOf(c, a).find((t) => tieDone.some((h) => h(c, a.id, t.other)));
    expect(T).toBeTruthy();
    const w = tieDone.map((h) => h(c, a.id, T!.other)).find((x) => x)!;
    const said = (c.registry.get<{ id: string; options: string[] }>('phrases', 'cast.' + T!.kind + '.done.' + w)?.options ?? []).map((o) => o.split('{other}')[0]!.slice(0, 20));
    clock.advance(day());
    const next = play(game, ['talk to ' + name]).join('\n');
    expect(said.some((x) => next.includes(x)), next).toBe(true);
  }, 300_000);

  it("the grown heir's question has answers, and the answer is the heir's road", () => {
    const { game, c } = inTown('round33-heir');
    const d = Math.floor(worldDay(c.clock.now()));
    (c.player as { household?: unknown }).household = { spouse: { actor: 'person:test', name: 'Ren Holt', gen: 0, day: d - 20, at: c.key() }, children: [{ name: 'Ida Holt', born: d - 20, grown: true, met: true }], heir: 'Ida Holt', home: d };
    const lines = grownHooks.flatMap((g) => g(c));
    expect(lines.flatMap((l) => l.opts ?? [])).toEqual(expect.arrayContaining(['choose trade', 'choose court', 'choose road', 'choose heart']));
    play(game, ['choose road']);
    expect((c.player as { household?: { heirPath?: string } }).household?.heirPath).toBe('road');
  }, 300_000);

  it('the one you married speaks of what happened since, once a day', () => {
    const { clock, c } = inTown('round33-spouse');
    const sp = c.actorHere() ?? c.world.room(c.pos()[0], c.pos()[1], 0).actor;
    const d = Math.floor(worldDay(c.clock.now()));
    const actor = sp ?? ({ id: 'actor@0,0,0', name: 'Ren Holt' } as never);
    (c.player as { household?: unknown }).household = { spouse: { actor: actor.id, name: actor.name, gen: 0, day: d - 2, at: c.key() }, children: [] };
    const talk = () => talkHooks.flatMap((h) => h(c, actor)).map((l) => l.s).join('\n');
    talk(); // the first time after the wedding: what came before is known
    clock.advance(day());
    (c.player.tally ??= {}).rule = 1;
    expect(talk()).toMatch(/ruler|crown/i);
    expect(talk()).not.toMatch(/ruler|crown/i);
    void opinion;
  }, 300_000);
});
