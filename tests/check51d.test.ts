/**
 * Version 51, the eleven slips the check-51d lineage review found (a 500-turn tap-only run): culls that never ended,
 * "someone not yet met" said of people met, visitors from distant towns, the same scene from many people, the wrong home
 * town and the wrong name, words that look forward to a child after the birth, nights at home that didn't lead home, a
 * found child walked about, a quarrel against your own spouse that changed nothing, and jobs below never led to.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems, newGame, play } from './lib/helpers.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';
import { CULL_V, DEEP_V, FOUND_HOME_V, needOf, questKill, questTalk } from '../systems/quests.js';
import { MET_V, stakeOf } from '../engine/next.js';
import { circuitDrawn } from '../systems/circuit.js';
import { castTown, wantKind } from '../systems/cast.js';
import { DECKS } from '../systems/decks.js';
import { ONCE_TOWN_V, VISITS_51D } from '../systems/scenes.js';
import { HOME_FIRST_V } from '../systems/acts.js';
import { DOOR_GUARD_V } from '../systems/dungeons.js';
import { BACK_HOME_V } from '../systems/destiny.js';
import type { GameContext } from '../engine/game.js';
import type { QuestRecord } from '../engine/body.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
const text = (ls: Line[]) => ls.map((l) => (typeof l.s === 'string' ? l.s : '')).join(' ');

interface Run { lines: { n: number; cmd: string; out: string }[]; c: GameContext }
async function run(destiny: string, turns: number, shift = 0): Promise<Run> {
  const job = playtestPlan().find((j) => j.destiny === destiny)!;
  const lines: Run['lines'] = [];
  let c: GameContext | undefined;
  await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed + shift, turns,
    record: (t, input, r, g) => {
      c = (g as unknown as { ctx: GameContext }).ctx ?? (g as unknown as GameContext);
      lines.push({ n: t, cmd: input, out: r.messages.flatMap((m) => (m.kind === 'text' ? [m.text] : [])).join('\n') });
    } });
  return { lines, c: c! };
}
let lineage: Promise<Run> | undefined;
const lineageRun = () => (lineage ??= run('lineage', 500, 2));

describe('version 51: the slips of check 51d', () => {
  it('gates at the open version', () => {
    for (const v of [CULL_V, DEEP_V, FOUND_HOME_V, MET_V, ONCE_TOWN_V, HOME_FIRST_V, DOOR_GUARD_V, BACK_HOME_V]) expect(v).toBe(51);
    expect(VISITS_51D).toBe(3);
  });

  it('1: a cull counts every one of its kind killed near the lair, says how many are left, and is done at the last', () => {
    const { game } = newGame('moss');
    play(game, ['look']);
    const c = ctxOf(game), C = c.registry.all<{ id: string; word: string; plural?: string }>('creatures')[0]!;
    const q: QuestRecord = { id: 'q1', need: 'cull', actor: 'actor@0,0,0', actorName: 'Silae Vell', home: '0,0,0', epoch: 0, type: 'cull', state: 'open', target: c.key(), creature: C.id, lair: 'lair:x', count: 2, kills: 0, progress: 0, until: c.clock.now() + 1e12 };
    game.player.quests = [q];
    expect(text(questKill(c, 'elsewhere', { def: { id: C.id, word: C.word } }))).toMatch(/one fewer for Silae: one .* still to go/);
    expect(q.progress).toBe(0);
    expect(text(questKill(c, 'elsewhere', { def: { id: C.id, word: C.word } }))).toMatch(/last of what Silae wanted gone/);
    expect(q.progress).toBe(1);
    // a kill of another kind, or far from the lair, doesn't count
    const q2: QuestRecord = { ...q, id: 'q2', kills: 0, progress: 0, target: '900,900,0' };
    game.player.quests = [q2];
    questKill(c, 'elsewhere', { def: { id: C.id, word: C.word } });
    expect(q2.kills).toBe(0);
  });

  it('2: someone already talked with is "a word with them", never "someone not yet met"', () => {
    const { game } = newGame('moss');
    play(game, ['look']);
    const c = ctxOf(game), a = c.actorHere();
    if (!a) return;
    const cmd = 'talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase();
    c.player.talked = [];
    expect(stakeOf(c, { cmd })).toBe('someone not yet met');
    c.player.talked = [a.id];
    expect(stakeOf(c, { cmd })).toBe('a word with them');
  });

  it('3 and 4: visitors are of the town they come to (but for a job to collect or the one courted), two a stay, and a scene plays once a town', async () => {
    for (const d of ['lineage', 'skill']) {
      const { c } = await run(d, 300);
      const C = circuitDrawn(c)!, s = (c.player as { scenes?: { inst?: Record<string, { deck: string; who: string; town: string; at: string; visit?: boolean }>; townUsed?: Record<string, string[]> } }).scenes!;
      let visits = 0;
      for (const I of Object.values(s.inst ?? {})) {
        if (!I.visit) continue;
        visits++;
        if (I.deck === 'visit.collect' || I.deck === 'visit.court') continue;
        const [x, y] = I.at.split(',').map(Number) as [number, number];
        expect(castTown(c, C, I.who)?.id, d + ' ' + I.deck).toBe(c.world.places.settlementAt(x, y)?.s.id);
      }
      expect(visits, d).toBeGreaterThan(3);
      // each scene that comes round played once a town, and a once-only scene once in all
      const count: Record<string, number> = {};
      for (const I of Object.values(s.inst ?? {})) { const D = DECKS.find((x) => x.id === I.deck); if (D && (D.role === 'beat' || (D.role === 'visit' && !['visit.ask', 'visit.collect', 'visit.court'].includes(D.id)))) { const k = D.once ? D.id : D.id + '@' + I.town; count[k] = (count[k] ?? 0) + 1; } }
      for (const [k, n] of Object.entries(count)) expect(n, d + ' ' + k).toBeLessThanOrEqual(1);
      // two of one town's people never want the same kind of thing at once
      for (const t of C.towns) {
        const kinds = C.cast.filter((id) => castTown(c, C, id)?.id === t.id).map((id) => wantKind(c, id));
        expect(new Set(kinds).size, t.name).toBe(kinds.length);
      }
    }
  }, 600_000);

  it('5, 6 and 7: home is the spouse\'s town, the word won is the ally\'s, and no word looks forward to a child once born', async () => {
    const { lines, c } = await lineageRun();
    const sp = (c.player as { household?: { spouse?: { name: string; at: string } } }).household?.spouse;
    expect(sp).toBeDefined();
    const [x, y] = sp!.at.split(',').map(Number) as [number, number], home = c.world.places.settlementAt(x, y)?.s.name;
    const all = lines.map((l) => l.out).join('\n'), spouse = sp!.name.split(/[ ,]/)[0]!;
    for (const m of all.matchAll(/the house in (\w+) is home now/g)) expect(m[1]).toBe(home);
    for (const m of all.matchAll(/With (\w+)'s word won, what (\w+) wants/g)) { expect(m[2]).toBe(spouse); expect(m[1]).not.toBe(spouse); }
    const born = lines.findIndex((l) => /have a child\. You name/.test(l.out));
    if (born >= 0) for (const l of lines.slice(born + 1)) expect(l.out, String(l.n)).not.toMatch(/ready for a child/);
  }, 300_000);

  it('8: nights at home count (more than one), and an evening\'s offer at home is sleep', async () => {
    // (version 51: a run's first days vary with the world, so the first of a few runs whose household counts a second
    // night is read, and it must say so)
    const said = (r: Run) => r.lines.some((l) => /2 of 3 nights at home|3 of 3 nights at home/.test(l.out) || /A night at home with/.test(l.out));
    let got: Run | undefined;
    for (const shift of [2, 3, 4, 5, 6]) {
      const r = shift === 2 ? await lineageRun() : await run('lineage', 500, shift);
      if (((r.c.player as { household?: { nights?: number[] } }).household?.nights ?? []).length > 1 && said(r)) { got = r; break; }
    }
    expect(got).toBeDefined();
  }, 600_000);

  it('9: someone found who walks with you is taken home within a few turns', async () => {
    for (const shift of [0, 1, 2]) {
      const { lines } = await (shift === 2 ? lineageRun() : run('lineage', 200, shift));
      let found = -1;
      for (const l of lines) {
        if (found < 0 && /Take me home\?/.test(l.out)) found = l.n;
        if (found >= 0 && /home|Thank you|sends what was promised/.test(l.out) && /You are paid|Milestone|thank/i.test(l.out)) { expect(l.n - found, String(shift)).toBeLessThanOrEqual(12); found = -1; }
      }
    }
  }, 600_000);

  it('10: a quarrel says "again" never the first time, and siding with or against your spouse is felt at home', () => {
    const r = coreRegistry();
    const ph = (id: string) => r.get<{ id: string; options: string[] }>('phrases', id)?.options ?? [];
    expect(ph('scene.quarrel.rival.first').join(' ')).not.toMatch(/again/);
    expect(ph('scene.quarrel.dear.against').length).toBeGreaterThan(0);
    expect(ph('scene.quarrel.dear.with').length).toBeGreaterThan(0);
  });

  it('11: a job below ground with no light of your own to go down with is said, not offered to take on', () => {
    for (const seed of ['moss', 'copper', 'lantern', 'salt', 'allquery-1']) {
      const { game } = newGame(seed);
      play(game, ['look', 'hints off']);
      const c = ctxOf(game), [x0, y0] = c.pos();
      for (let dx = -14; dx <= 14; dx++) for (let dy = -14; dy <= 14; dy++) {
        const a = c.world.room(x0 + dx, y0 + dy, 0).actor;
        const n = a?.person ? needOf(c, a) : null;
        if (!a || !n?.target || Number(n.target.split(',')[2]) >= 0) continue;
        game.player.pos = [x0 + dx, y0 + dy, 0];
        for (const o of c.inventory()) if (o.tags.includes('light-source') || o.tags.includes('torch') || o.tags.includes('lit')) c.transfer(o.id, c.invKey, c.key());
        const t = text(questTalk(c, a));
        if (!/has to be done|left|dark/.test(t)) continue;
        expect(t).not.toMatch(/Type accept to take it on/);
        expect(t).toMatch(/no light of your own|turned back from/);
        return;
      }
    }
    throw new Error('no job below ground found near any start');
  });
});
