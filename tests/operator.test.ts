/**
 * Operator tools: every action is a delta by "op:<name>" (so it is part of the
 * world's visible history) and players see its effect in the world.
 */
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { manualClock, WORLD_EPOCH_MS, type Save } from '../engine/index.js';
import { audit, freeze, gapsReport, inspect, liveEvent, movePlayer, revertSince } from '../server/operator.js';
import { coreRegistry, coreSystems, newGame, play } from './lib/helpers.js';

function started(): Save {
  const { game } = newGame('allquery-1');
  play(game, ['look', 'take note']);
  return game.save();
}
const again = (save: Save) => newGame('allquery-1', { save: structuredClone(save) }).game;

describe('operator tools', () => {
  it('freeze holds a player still: they can look but not act, until unfrozen', () => {
    const frozen = freeze(started(), 'tester', true, 'mod', 'checking a report');
    const g = again(frozen);
    const out = play(g, ['drop note', 'n', 'look', 'inventory']).join('\n');
    expect(out).toContain('holds you still');
    expect(out).toContain('torn note');
    expect(g.ctx.inventory().map((o) => o.kind)).toContain('note');
    const freed = freeze(g.save(), 'tester', false, 'mod', 'all clear');
    const g2 = again(freed);
    expect(play(g2, ['drop note']).join('\n')).toContain('You put down the torn note.');
    expect(freed.deltas.filter((d) => d.op === 'freeze').map((d) => d.by)).toEqual(['op:mod', 'op:mod']);
  });

  it('moves a stuck player, and records where from', () => {
    const save = movePlayer(started(), [5, 5, 0], 'mod', 'stuck in a wall');
    const g = again(save);
    expect(g.ctx.pos()).toEqual([5, 5, 0]);
    const d = save.deltas.find((x) => x.op === 'relocate') as unknown as { from: number[]; to: number[]; by: string };
    expect(d.to).toEqual([5, 5, 0]);
    expect(d.by).toBe('op:mod');
  });

  it('a live event is heard in character, once, by players who come within a world day', () => {
    const clock = manualClock(WORLD_EPOCH_MS);
    const save = liveEvent(started(), 'The Green Lady', 'Spring comes early this year.', 'gm', 'seasonal', clock);
    const g = again(save);
    const first = play(g, ['look']).join('\n');
    expect(first).toContain('The Green Lady: "Spring comes early this year."');
    expect(play(g, ['look']).join('\n')).not.toContain('Green Lady');
    expect(() => liveEvent(save, '', 'x', 'gm', 'r')).toThrow();
  });

  it('reverts everything players did since a time, but keeps pins', () => {
    const save = started();
    const firstPlayerDelta = save.deltas.find((d) => d.by === 'tester' && d.op === 'move')!;
    const back = revertSince(save, firstPlayerDelta.t as number, 'mod', 'exploit');
    const g = again(back);
    expect(g.ctx.inventory()).toEqual([]);
    expect(back.deltas.filter((d) => d.op === 'pin').length).toBe(save.deltas.filter((d) => d.op === 'pin').length);
  });

  it('groups the gap log, most common first', () => {
    const { game } = newGame('allquery-1');
    play(game, ['look', 'frobnicate', 'frobnicate', 'xyzzy']);
    const g = gapsReport(game.save());
    expect(g[0]).toMatchObject({ kind: 'unmatched', text: 'frobnicate', count: 2 });
    expect(g.length).toBe(2);
  });

  it('inspect shows version and deltas, and the audit log gets a line', () => {
    const save = started();
    const at = save.player.pos!.join(',');
    const r = inspect(save, at, coreRegistry(), coreSystems);
    expect(r.version).toBeGreaterThanOrEqual(1);
    expect(r.deltas.length).toBeGreaterThan(0);
    const dir = mkdtempSync(join(tmpdir(), 'aq-'));
    audit(dir, { operator: 'mod', action: 'inspect', target: at, reason: 'test', world: 's/allquery-1' });
    expect(readFileSync(join(dir, 'audit.log'), 'utf8')).toContain('"action":"inspect"');
  });
});
