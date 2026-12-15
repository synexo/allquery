/**
 * The live operator console (stage 15, server/console.ts): operators by token, reading a running shared world
 * without changing it, and changing it (freeze, move, live events, reverts) while people play, on one thread and
 * on shards, every change audited.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conservation, manualClock, type Delta } from '../engine/index.js';
import { createWorlds } from '../server/worlds.js';
import { addOperator, consoleCall, operatorChecker, operatorNames, removeOperator } from '../server/console.js';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';

const dirs: string[] = [];
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'aq-console-')); dirs.push(d); return d; };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

const said = (r: unknown) => JSON.stringify((r as { messages?: unknown }).messages ?? r);

async function setup(shards = 0) {
  const data = tmp(), clock = manualClock(Date.UTC(2026, 0, 1));
  const s = createWorlds({ data, registry: coreRegistry(), systems: coreSystems, clock, secretKey: TEST_KEY, shards, shardMode: 'local', startInTown: false });
  const { token } = s.newAccount();
  const ana = (s.newCharacter(token, 'Ana') as { id: string }).id;
  const bo = (s.newCharacter(token, 'Bo') as { id: string }).id;
  const seed = 'op-world';
  await s.play(token, ana, seed); await s.play(token, bo, seed);
  await s.act(token, ana, seed, ['take all', 'n'], () => true);
  const op = (b: Record<string, unknown>) => consoleCall({ data, clock, worlds: s.console }, 'kim', { seed, ...b }) as Promise<Record<string, unknown>>;
  const act = (id: string, input: string) => s.act(token, id, seed, [input], () => true);
  return { data, clock, s, token, ana, bo, seed, op, act };
}

describe('operators', () => {
  it('a token is shown once and only its hash is kept; a removed operator is out at once', () => {
    const data = tmp();
    const t = addOperator(data, 'kim');
    expect(t.length).toBeGreaterThan(40);
    expect(readFileSync(join(data, 'operators.json'), 'utf8')).not.toContain(t);
    const who = operatorChecker(data);
    expect(who(t)).toBe('kim');
    expect(who(t + 'x')).toBeNull();
    expect(who('')).toBeNull();
    expect(who(undefined)).toBeNull();
    expect(operatorNames(data)).toEqual(['kim']);
    expect(() => addOperator(data, '../x')).toThrow();
    expect(removeOperator(data, 'kim')).toBe(true);
    expect(who(t)).toBeNull();
  });
});

describe('the console', () => {
  it('reads a running world without writing to it', async () => {
    const { s, op, seed, ana, bo } = await setup();
    const before = (await s.world(seed)).save().deltas.length;
    expect((await op({ action: 'worlds' })).worlds).toEqual([{ seed, loaded: true, online: 2 }]);
    const ps = (await op({ action: 'players' })).players as { id: string; name: string; online: boolean; pos: number[] }[];
    expect(ps.map((p) => p.name).sort()).toEqual(['Ana', 'Bo']);
    expect(ps.every((p) => p.online && p.pos.length === 3)).toBe(true);
    const at = ps.find((p) => p.id === bo)!.pos.join(',');
    const ins = await op({ action: 'inspect', target: at });
    expect(ins.address).toBe(at);
    expect((ins.here as { name: string }[]).map((h) => h.name)).toContain('Bo');
    // a room far off: the copy pins it, the live world doesn't
    expect((await op({ action: 'inspect', target: '900,900,0' })).region).toBeTruthy();
    const log = await op({ action: 'log', player: ana, limit: 5 });
    expect((log.deltas as Delta[]).every((d) => d.by === ana || (d as { player?: string }).player === ana)).toBe(true);
    for (const action of ['reports', 'gaps', 'economy', 'audit']) expect((await op({ action })).error, action).toBeUndefined();
    expect((await s.world(seed)).save().deltas.length).toBe(before);
    await s.closeAll();
  });

  it('freezes and moves a player while they play, says so in the audit log, and live events are heard', async () => {
    const { s, op, act, ana, data } = await setup();
    expect((await op({ action: 'freeze', target: ana })).error).toMatch(/needs a reason/);
    expect((await op({ action: 'freeze', target: ana, reason: 'looking into a report' })).done).toBe(true);
    expect(said(await act(ana, 'take all'))).toMatch(/holds you still/);
    await op({ action: 'unfreeze', target: ana, reason: 'all clear' });
    expect(said(await act(ana, 'look'))).not.toMatch(/holds you still/);
    expect((await op({ action: 'move', target: ana, to: '5,5,9', reason: 'stuck' })).error).toMatch(/inside the world/);
    const m = await op({ action: 'move', target: ana, to: '2,3,0', reason: 'stuck in a wall' });
    expect(m.done).toBe(true);
    const ps = (await op({ action: 'players' })).players as { id: string; pos: number[] }[];
    expect(ps.find((p) => p.id === ana)!.pos).toEqual([2, 3, 0]);
    await op({ action: 'live', voice: 'the river god', text: 'The waters rise for those who listen.', reason: 'festival' });
    expect(said(await act(ana, 'look'))).toMatch(/The waters rise for those who listen/);
    const audit = readFileSync(join(data, 'audit.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { operator: string; action: string });
    expect(audit.map((a) => a.action)).toEqual(['freeze', 'unfreeze', 'move', 'live']);
    expect(audit.every((a) => a.operator === 'kim')).toBe(true);
    expect(((await op({ action: 'audit' })).audit as { action: string }[])[0]!.action).toBe('live');
    const log = (await s.world('op-world')).save().deltas;
    expect(log.filter((d) => String(d.by) === 'op:kim').map((d) => d.op)).toEqual(['freeze', 'freeze', 'relocate', 'live']);
    await s.closeAll();
  });

  it('reverts everything a player did and the log still conserves', async () => {
    const { s, op, act, ana, bo } = await setup();
    await act(ana, 'drop all');
    await act(bo, 'take all');
    const r = await op({ action: 'revert-player', target: ana, reason: 'griefing' });
    expect(r.reverted as number).toBeGreaterThan(0);
    expect(conservation((await s.world('op-world')).save().deltas).problems).toEqual([]);
    await expect(op({ action: 'revert', target: 'nope.1', reason: 'x' })).rejects.toThrow(/No delta/); // the server answers 400
    await s.closeAll();
  });

  it('works the same on shards, and never makes or reaches a world that isn\'t there', async () => {
    const { s, op, act, ana } = await setup(2);
    expect((await op({ action: 'move', target: ana, to: '40,40,0', reason: 'to the other shard' })).done).toBe(true);
    expect(said(await act(ana, 'look'))).toBeTruthy();
    const ps = (await op({ action: 'players' })).players as { id: string; pos: number[] }[];
    expect(ps.find((p) => p.id === ana)!.pos).toEqual([40, 40, 0]);
    await expect(op({ action: 'players', seed: 'never-played' })).rejects.toThrow(/No shared world/);
    await expect(op({ action: 'players', seed: '../accounts' })).rejects.toThrow(/No shared world/);
    expect((await op({ action: 'players', seed: '' })).error).toMatch(/Which world/);
    expect((await op({ action: 'nuke' })).error).toMatch(/No such action/);
    await s.closeAll();
  });
});

describe('world folders on the server', () => {
  it('a seed with a path in it stays inside the worlds folder', async () => {
    const data = tmp();
    const s = createWorlds({ data, registry: coreRegistry(), systems: coreSystems, clock: manualClock(Date.UTC(2026, 0, 1)), secretKey: TEST_KEY });
    const { token } = s.newAccount();
    const id = (s.newCharacter(token, 'Ana') as { id: string }).id;
    await s.play(token, id, '../escape');
    s.flushAll();
    expect(existsSync(join(data, 'escape'))).toBe(false);
    expect((await s.console.list()).map((w) => w.seed)).toEqual(['../escape']);
    await s.closeAll();
  });
});
