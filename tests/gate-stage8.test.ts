/**
 * The stage 8 gate, over HTTP against the real server running its worlds in region shards (worker threads):
 *  1. a load test of many players across many regions: no errors, every shard holds the same log as the
 *     world, nothing duplicated or lost;
 *  2. new packs are deployed while players play, and nobody is disconnected (their place and their unread
 *     news survive), while a pack that would change what is already loaded is refused;
 *  3. a client can ask for only what happened near it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { conservation, placeOf, type Delta } from '../engine/index.js';
import { runLoad } from '../tools/load.js';

const data = mkdtempSync(join(tmpdir(), 'allquery-gate8-'));
let base = '', server: Server;
type Main = typeof import('../server/main.js');
let main: Main;
beforeAll(async () => {
  process.env.ALLQUERY_NO_LISTEN = '1';
  process.env.ALLQUERY_DATA = data;
  process.env.ALLQUERY_ADVENTURERS = '0';
  process.env.ALLQUERY_SHARDS = '3';
  process.env.ALLQUERY_RELOAD_MS = '0';
  delete process.env.ALLQUERY_SECRET_KEY;
  main = await import('../server/main.js');
  server = main.server;
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
}, 60_000);
afterAll(async () => {
  await main.worlds.closeAll();
  await new Promise<void>((r) => server.close(() => r()));
  delete process.env.ALLQUERY_SHARDS;
  rmSync(data, { recursive: true, force: true });
});

const post = async <T = Record<string, unknown>>(path: string, body: unknown): Promise<T> => {
  for (let i = 0; i < 50; i++) {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 300)); continue; }
    return (await r.json()) as T;
  }
  throw new Error('rate limited for too long');
};
type Turn = { messages: { kind: string; text?: string }[]; status: { x: number; y: number; z: number }; error?: string };
const words = (t: { messages: { text?: string }[] }) => t.messages.map((m) => m.text ?? '').join('\n');
interface ClusterStats { accepted: number; refused: number; handoffs: number; log: number; digest: number; shards: { hosted: number; log: number; digest: number; commands: number }[] }

describe('stage 8 gate', () => {
  it('many players across many regions: no errors, one log on every shard, nothing lost or doubled', async () => {
    const seed = 'gate-eight';
    const r = await runLoad({ base, seed, players: 36, turns: 24, talkEvery: 6 });
    expect(r.errors).toEqual([]);
    expect(r.commands).toBe(36 * 24);
    expect(r.regions).toBeGreaterThanOrEqual(6);
    expect(r.ms.p95).toBeLessThan(3000);
    const host = await main.worlds.world(seed);
    expect(host.shards).toBe(3);
    const s = (await host.stats()) as ClusterStats;
    expect(s.shards.filter((x) => x.hosted > 0).length).toBeGreaterThan(1);
    for (const x of s.shards) { expect(x.log).toBe(s.log); expect(x.digest).toBe(s.digest); }
    const log = host.world.store.log;
    expect(new Set(log.map((d) => d.did)).size).toBe(log.length);
    expect(conservation(log).problems).toEqual([]);
    expect(host.online()).toBe(36);
  }, 240_000);

  it('new packs arrive while two players play, without disconnecting either; a pack that changes anything is refused', async () => {
    const seed = 'gate-eight-reload';
    const hello0 = (await (await fetch(base + '/api/hello')).json()) as { generator: number; packs: string };
    const mk = async (name: string) => {
      const { token } = await post<{ token: string }>('/api/account', {});
      const c = await post<{ id: string }>('/api/character', { token, name });
      return { token, character: c.id, seed };
    };
    const ana = await mk('Anselma'), bo = await mk('Borrin');
    await post('/api/play', ana); await post('/api/play', bo);
    const before = await post<Turn>('/api/act', { ...ana, input: 'look' });
    await post('/api/act', { ...ana, input: 'say the ground just shook' }); // Borrin hasn't read this yet

    // a new pack dropped into the packs folder: a kind that appears only where nobody has been
    const trial = JSON.parse(readFileSync(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures', 'trial-pack', 'packs', 'kinds', 'star-shard.json'), 'utf8')) as Record<string, unknown>;
    const dir = join(data, 'packs', 'starfall');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'kinds.json'), JSON.stringify({ ...trial, $schema: undefined, since: hello0.generator + 1 }));
    const r = await main.reloadPacks();
    expect(r.problems ?? []).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.generator).toBe(hello0.generator + 1);
    const hello1 = (await (await fetch(base + '/api/hello')).json()) as { generator: number; packs: string };
    expect(hello1.generator).toBe(hello0.generator + 1);
    expect(hello1.packs).not.toBe(hello0.packs);

    // both carry on where they were, with what was waiting for them
    expect(words(await post<Turn>('/api/poll', bo))).toMatch(/Anselma says: "the ground just shook"/);
    const after = await post<Turn>('/api/act', { ...ana, input: 'look' });
    expect(after.error).toBeUndefined();
    expect(after.status).toMatchObject({ x: before.status.x, y: before.status.y, z: before.status.z });
    expect(words(await post<Turn>('/api/act', { ...ana, input: 'say still here' }))).toMatch(/You say: "still here"/);
    expect(words(await post<Turn>('/api/poll', bo))).toMatch(/Anselma says: "still here"/);

    // a pack that would change something already loaded: refused, and nothing changes
    writeFileSync(join(dir, 'kinds.json'), JSON.stringify({ ...trial, $schema: undefined, since: hello0.generator + 1, entries: [{ ...(trial.entries as object[])[0], examine: ['Changed.'] }] }));
    const bad = await main.reloadPacks();
    expect(bad.ok).toBe(false);
    expect((bad.problems ?? []).join('\n')).toMatch(/would change/);
    expect(((await (await fetch(base + '/api/hello')).json()) as { packs: string }).packs).toBe(hello1.packs);
    expect((await post<Turn>('/api/act', { ...bo, input: 'look' })).error).toBeUndefined();
    const host = await main.worlds.world(seed);
    expect(conservation(host.world.store.log).problems).toEqual([]);
    rmSync(join(data, 'packs'), { recursive: true, force: true });
  }, 120_000);

  it('the sync feed can be narrowed to what happened near a place', async () => {
    const seed = 'gate-eight';
    const all = (await (await fetch(base + '/api/sync?seed=' + seed + '&since=0')).json()) as { deltas: Delta[] };
    const near = (await (await fetch(base + '/api/sync?seed=' + seed + '&since=0&near=0,0&radius=16')).json()) as { deltas: Delta[] };
    expect(near.deltas.length).toBeGreaterThan(0);
    expect(near.deltas.length).toBeLessThan(all.deltas.length);
    for (const d of near.deltas) { const p = placeOf(d); if (p) expect(Math.max(Math.abs(p[0]), Math.abs(p[1]))).toBeLessThanOrEqual(16); }
  });
});
