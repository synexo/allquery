/**
 * Version 51, phase 3 of the tap curator (docs/tap-curator.md): journeys told in one tap that stop at most once for
 * something on the way, delves that skip empty passages, scenes for every destiny whose answers change things and come
 * back as aftermaths, a cast whose wants move on while the player is away, and the rival's doings.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems } from './lib/helpers.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';
import { circuitOf } from '../systems/circuit.js';
import { helpCast, helpedBy, STAGES, wantKind, wantProgress, wantRound, wantStage } from '../systems/cast.js';
import { worldDay } from '../engine/calendar.js';
import { DECKS } from '../systems/decks.js';
import type { GameContext } from '../engine/game.js';

const MOVE = /^(?:go|travel|press on)\b/;
const DESTINIES = ['skill', 'power', 'wealth', 'renown', 'artistry', 'lineage'];

interface Run { lines: { cmd: string; out: string[] }[]; c: GameContext; moving: number }
async function run(destiny: string, turns = 300): Promise<Run> {
  const job = playtestPlan().find((j) => j.destiny === destiny)!;
  const lines: Run['lines'] = [];
  let moving = 0, c: GameContext | undefined;
  await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns,
    record: (_t, input, r, g) => {
      c = (g as unknown as { ctx: GameContext }).ctx ?? (g as unknown as GameContext);
      if (MOVE.test(input)) moving++;
      lines.push({ cmd: input, out: r.messages.flatMap((m) => (m.kind === 'text' ? [m.text] : [])) });
    } });
  return { lines, c: c!, moving };
}
const tally = (c: GameContext) => (c.player.tally ?? {}) as Record<string, number>;

describe('version 51, phase 3: the tap curator', () => {
  it('every destiny has its set piece, setback and costly choice as scenes, and beats of its own', () => {
    for (const d of DESTINIES) {
      for (const role of ['piece', 'setback', 'costly'] as const) expect(DECKS.some((D) => D.role === role && D.d === d), d + ' ' + role).toBe(true);
      expect(DECKS.filter((D) => D.role === 'beat' && D.d === d).length, d).toBeGreaterThanOrEqual(2);
      expect(DECKS.some((D) => D.role === 'rival' && D.d === d), d + ' rival').toBe(true);
    }
    // every answer of a deck does something (an effect), never only words
    for (const D of DECKS) for (const opts of Object.values(D.beats)) for (const o of opts) expect(Object.keys(o.eff).length > 0 || !!o.next, D.id + ' ' + o.w).toBe(true);
  });

  it('a want moves on a stage a day, sooner with help (two stages a day at most), and the next want is of another kind', async () => {
    const { c } = await run('skill', 40);
    const C = circuitOf(c)!;
    const id = C.cast.find((x) => x !== C.rival)!;
    const p0 = wantProgress(c, id), k0 = wantKind(c, id), day = Math.floor(worldDay(c.clock.now()));
    const room = Math.max(0, 2 - helpedBy(c, id).filter(([, d]) => d === day).length);
    helpCast(c, id, 'test'); helpCast(c, id, 'test'); helpCast(c, id, 'test');
    expect(wantProgress(c, id)).toBe(p0 + room);
    expect(wantStage(c, id)).toBe((p0 + room) % (STAGES + 1));
    // a later want, once one is done, is of the next kind on
    if (wantRound(c, id) > Math.floor(p0 / (STAGES + 1))) expect(wantKind(c, id)).not.toBe(k0);
    expect(C.cast.includes(C.rival!)).toBe(true);
  }, 120_000);

  for (const d of ['lineage', 'power']) {
    it(d + ': journeys stop at most once, scenes come every 15 turns or sooner and never twice alike, and arrivals have something waiting', async () => {
      const { lines, c } = await run(d);
      const t = tally(c);
      expect(t['trip'] ?? 0).toBeGreaterThan(10);
      expect(t['trip-stop'] ?? 0).toBeGreaterThan(0);
      expect(t['trip-stop']!).toBeLessThanOrEqual(t['trip']!);
      expect(lines.length / (t['scene'] ?? 0.001)).toBeLessThanOrEqual(15);
      // the same setup answered with the same result does not come round again
      const seen = new Set<string>();
      let repeats = 0;
      for (let i = 1; i < lines.length; i++) {
        if (!/^choose /.test(lines[i]!.cmd) || /^choose hunt\b/.test(lines[i]!.cmd) || /^You leave the /.test(lines[i]!.out[0] ?? '')) continue;
        const prev = lines[i - 1]!.out, ask = prev.findIndex((l) => /\(choose /.test(l));
        const k = (ask > 0 ? prev[ask - 1] : prev[0]) + ' => ' + lines[i]!.out[0];
        if (seen.has(k)) repeats++;
        seen.add(k);
      }
      expect(repeats).toBeLessThanOrEqual(1);
      expect(t['aftermath'] ?? 0).toBeGreaterThan(5);
      expect(t['cast-news'] ?? 0).toBeGreaterThan(5);
      expect((t['arrival-waiting'] ?? 0) / (t['arrival'] || 1)).toBeGreaterThan(0.85);
    }, 300_000);
  }

  it('below ground, pressing on goes past empty passages to where there is something', async () => {
    // (lineage, 400 turns: from #299, calling on someone counts as seeing them, and the renown run no longer goes below
    // in its first 300; lineage's first delve came at 291. From the fun push across 5,000 turns, visitors of other
    // kinds keep lineage in town; skill's first delve comes at 142)
    // (the first destiny in turn whose run comes to it)
    let found = false;
    // (round 36: the odds count the blow something strikes as you come in, so a delve goes round rooms it used to press
    // into, and the first delve past empty passages comes later: power's at about 800, renown's at about 1,000)
    for (const d of ['power', 'renown']) {
      const { lines } = await run(d, 1100);
      if ((found = lines.some((l) => l.cmd === 'press on' && l.out.some((s) => /^You go on past \d+ empty passages?/.test(s))))) break;
    }
    expect(found).toBe(true);
  }, 1_200_000);
});
