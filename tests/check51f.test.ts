/**
 * Version 51, the slips of check 51f: what the storyteller A/B lineage run (500 tap-only turns, storyteller on) found.
 * A trip's stop offered in the dark and then refused, a scene lapsing at midnight before its answer, a night at home
 * counted when sleep was refused, the same lesson four turns running, an escort's way set aside for a crab fled from far
 * off, a visitor walked away from while on the way, an empty lair waited at again and again, "ask about this place" after
 * every talk (#263), a keeper's wares looked at again and again, and a stair gone down and up for two jobs at once.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems } from './lib/helpers.js';
import { playDestiny } from '../tools/destiny.js';
import { lineOf, playtestPlan } from '../tools/playtest.js';
import { SHOWN_V, FAR_WAIT_V } from '../systems/scenes.js';
import { DARK_STOP_V } from '../systems/transport.js';
import { SLEPT_V } from '../systems/acts.js';
import { LESSON_V } from '../engine/curator.js';
import { BOTH_BELOW_V, FLED_NEAR_V, TRACK_V } from '../systems/quests.js';
import { PLACE_NEWS_V } from '../systems/core.js';
import { WARES_REST, WARES_REST_V } from '../systems/town.js';
import { CALL_FOUND_V } from '../engine/curator.js';
import { OPEN_NEED_V } from '../systems/destiny.js';

interface Turn { n: number; cmd: string; at: string; out: string[]; turn: number }
const runs: Record<string, Promise<Turn[]>> = {};
const runOf = (destiny: string, story: 'on' | 'off', turns = 500) => (runs[destiny + story + turns] ??= (async () => {
  const job = playtestPlan().find((j) => j.destiny === destiny)!;
  const out: Turn[] = [];
  await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns, story,
    record: (t, input, r, g) => {
      const c = (g as { ctx?: { key(): string; player: { turn?: number } } })?.ctx;
      out.push({ n: t, cmd: input, at: c?.key() ?? '', out: r.messages.map(lineOf), turn: c?.player.turn ?? t });
    } });
  return out;
})());
const lineageRun = () => runOf('lineage', 'on');
const said = (run: Turn[], re: RegExp) => run.filter((t) => t.out.some((l) => re.test(l))).map((t) => t.n);

describe('version 51: the slips of check 51f', () => {
  it('gates at the open version', () => {
    for (const v of [SHOWN_V, FAR_WAIT_V, DARK_STOP_V, SLEPT_V, LESSON_V, BOTH_BELOW_V, FLED_NEAR_V, TRACK_V, PLACE_NEWS_V, WARES_REST_V, CALL_FOUND_V, OPEN_NEED_V]) expect(v).toBe(51);
  });

  it('a lineage run with the storyteller on refuses no answer it offered, and no sleep it offered', async () => {
    const run = await lineageRun();
    expect(run.length).toBeGreaterThan(450);
    expect(run.filter((t) => t.at).length).toBeGreaterThan(450);
    const refused = run.filter((t) => /^choose /.test(t.cmd) && t.out.some((l) => /nothing to choose/i.test(l)));
    expect(refused.map((t) => t.n)).toEqual([]);
    const tired = run.filter((t) => t.cmd === 'sleep' && t.out.some((l) => /not tired enough/i.test(l)));
    expect(tired.map((t) => t.n)).toEqual([]);
  }, 600_000);

  it('asks about a place only where it is news (#263), and looks at a keeper\'s wares once a while', async () => {
    const run = await lineageRun();
    // (each where it is news: no place asked about twice, and only a few in a run)
    const asks = run.filter((t) => /^ask .* about this place$/.test(t.cmd));
    const places = asks.map((t) => /(?:This is|You are in|lands of) ([A-Z][\w']+)/.exec(t.out.join(' '))?.[1] ?? t.at);
    expect(new Set(places).size).toBe(places.length);
    expect(asks.length).toBeLessThanOrEqual(16);
    const seen: Record<string, number> = {}, again: number[] = [];
    // (in the game's own turns, which a sleep moves on by more than one)
    for (const t of run) if (t.cmd === 'wares') { if (seen[t.at] !== undefined && t.turn - seen[t.at]! < WARES_REST) again.push(t.n); seen[t.at] = t.turn; }
    expect(again).toEqual([]);
  }, 600_000);

  it('never waits at an empty lair twice, and never teaches one lesson three turns running', async () => {
    const run = await lineageRun();
    expect(run.filter((t) => t.out.some((l) => /Nothing is at the lair just now/.test(l))).length).toBeLessThanOrEqual(1);
    const LESSONS = new Set(['help', 'inventory', 'journal', 'laws', 'look', 'map', 'news', 'quests', 'recipes', 'standing', 'status', 'time', 'where']);
    const lessons = run.map((t) => t.out.map((l) => /Or you could: ([a-z]+)/.exec(l)?.[1]).find((x) => x && LESSONS.has(x)));
    const runs = lessons.filter((x, i) => x && x === lessons[i - 1] && x === lessons[i - 2]);
    expect(runs).toEqual([]);
  }, 600_000);

  it('goes down and up a stair at most once in a row for two jobs', async () => {
    const run = await lineageRun();
    const z = run.map((t) => Number(t.at.split(',')[2]));
    let flips = 0, most = 0;
    for (let i = 1; i < z.length; i++) { flips = z[i] !== z[i - 1] && run[i]!.at.split(',').slice(0, 2).join() === run[i - 1]!.at.split(',').slice(0, 2).join() ? flips + 1 : 0; most = Math.max(most, flips); }
    expect(most).toBeLessThan(4);
  }, 600_000);

  it('calls on only someone who lives in the town (power: "call on larallie" refused 25 times)', async () => {
    for (const story of ['on', 'off'] as const) expect(said(await runOf('power', story), /know anyone of that name/)).toEqual([]);
  }, 600_000);

  it('offers renown no need someone else has taken (renown off: accept, accept, accept, 48 times)', async () => {
    const run = await runOf('renown', 'off');
    const refused = run.filter((t, i) => t.cmd === 'accept' && run[i - 1]?.cmd === 'accept');
    expect(refused.map((t) => t.n)).toEqual([]);
  }, 600_000);

  it('answers the next beat of a scene begun with the one courted, and a visitor\'s scene (lineage off)', async () => {
    expect(said(await runOf('lineage', 'off'), /nothing to choose/i)).toEqual([]);
  }, 600_000);

  it('answers the scene shown last, not another standing in the room (renown on: "Choose one: help, how, later")', async () => {
    for (const [d, story] of [['renown', 'on'], ['lineage', 'off'], ['power', 'off']] as const) {
      const run = await runOf(d, story);
      expect(run.filter((t) => /^choose /.test(t.cmd) && t.out.some((l) => /^Suggest: Choose one:/.test(l))).map((t) => t.n)).toEqual([]);
      expect(run.filter((t) => t.cmd === 'boast' && t.out.some((l) => /told one tale today/.test(l))).map((t) => t.n)).toEqual([]);
    }
  }, 600_000);
});
