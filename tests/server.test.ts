/** The HTTP server: handshake, open, send, saves on disk, rate limit, secret key kept private. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { PROTOCOL_VERSION, currentVersion } from '../engine/index.js';
import { loadRegistry } from '../tools/packs.js';

const data = mkdtempSync(join(tmpdir(), 'allquery-test-'));
let base = '', server: Server;

beforeAll(async () => {
  process.env.ALLQUERY_NO_LISTEN = '1';
  // (a fixed date, so the real date's outbreaks and festivals never reach the test's world: #240)
  process.env.ALLQUERY_CLOCK_FROM = '2026-03-02T12:00:00Z';
  delete process.env.ALLQUERY_CLOCK_SHIFT_MS;
  process.env.ALLQUERY_DATA = data;
  process.env.ALLQUERY_ADVENTURERS = '2';
  process.env.ALLQUERY_ADVENTURER_MS = '3600000';
  delete process.env.ALLQUERY_SECRET_KEY;
  server = (await import('../server/main.js')).server;
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  rmSync(data, { recursive: true, force: true });
});

const post = (path: string, body: unknown) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

describe('server', () => {
  it('answers the version handshake', async () => {
    const h = await (await fetch(base + '/api/hello')).json();
    expect(h).toMatchObject({ name: 'allquery', protocol: PROTOCOL_VERSION, generator: currentVersion(loadRegistry()) });
    expect(h.packs).toMatch(/^[0-9a-f]+$/);
  });

  it('opens a world, plays, and keeps the save on disk', async () => {
    const o = await (await post('/api/open', { seed: 'allquery-1' })).json();
    expect(o.id).toMatch(/^[0-9a-f-]{36}$/);
    const r = await (await post('/api/send', { id: o.id, input: 'look' })).json();
    expect(JSON.stringify(r.messages)).toContain('Ulton Crags');
    const file = JSON.parse(readFileSync(join(data, 'sessions', o.id + '.json'), 'utf8'));
    expect(file.player).not.toBe(o.id); // the public character id is not the private session token
    expect(file.saves['allquery-1'].deltas.length).toBeGreaterThan(0);
  });

  it('refuses send before open, and unknown calls', async () => {
    expect((await post('/api/send', { id: '00000000-0000-4000-8000-000000000000', input: 'look' })).status).toBe(409);
    expect((await fetch(base + '/api/nothing')).status).toBe(404);
  });

  it('lets phone apps (their own origin) call the API, and no other site', async () => {
    const pre = await fetch(base + '/api/act', { method: 'OPTIONS', headers: { origin: 'capacitor://localhost', 'access-control-request-method': 'POST' } });
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe('capacitor://localhost');
    const hello = await fetch(base + '/api/hello', { headers: { origin: 'capacitor://localhost' } });
    expect(hello.headers.get('access-control-allow-origin')).toBe('capacitor://localhost');
    const other = await fetch(base + '/api/hello', { headers: { origin: 'https://elsewhere.example' } });
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('rate limits a burst of commands', async () => {
    const { id } = await (await post('/api/open', { seed: 'lantern' })).json();
    const codes: number[] = [];
    for (let i = 0; i < 16; i++) codes.push((await post('/api/send', { id, input: 'look' })).status);
    expect(codes).toContain(429);
  });

  it('makes a secret key once and never serves it', async () => {
    const keyFile = join(data, 'secret.key');
    expect(readFileSync(keyFile, 'utf8').trim()).toMatch(/^[0-9a-f]{64,}$/);
    if (process.platform !== 'win32') expect(statSync(keyFile).mode & 0o077).toBe(0);
    expect((await fetch(base + '/secret.key')).status).not.toBe(200);
    expect((await fetch(base + '/../data/secret.key')).status).not.toBe(200);
    for (const f of readdirSync(join(data, 'sessions'))) expect(readFileSync(join(data, 'sessions', f), 'utf8')).not.toContain(readFileSync(keyFile, 'utf8').trim());
  });

  it('opens the operator console only to an operator\'s token, and a change needs a reason', async () => {
    const { addOperator } = await import('../server/console.js');
    const op = (token: string, b: unknown) => fetch(base + '/api/op', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(b) });
    expect((await op('', { action: 'worlds' })).status).toBe(401);
    expect((await op('x'.repeat(43), { action: 'worlds' })).status).toBe(401);
    const token = addOperator(data, 'kim');
    const r = await op(token, { action: 'worlds' });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ operator: 'kim', worlds: expect.any(Array) });
    expect((await op(token, { action: 'live', seed: 'nowhere', voice: 'a god', text: 'hello' })).status).toBe(400);
    expect((await fetch(base + '/operator.html')).status).not.toBe(500);
  });

  it('lists the adventurers of a world for watchers, by name, in a fixed order', async () => {
    const r = await fetch(base + '/api/watch?seed=watched');
    expect(r.status).toBe(200);
    const w = await r.json() as { seed: string; adventurers: { name: string; resting: boolean; turns: number }[] };
    expect(w.seed).toBe('watched');
    expect(w.adventurers).toHaveLength(2);
    expect(w.adventurers.every((a) => a.resting && a.turns === 0 && /^[A-Z]/.test(a.name))).toBe(true);
    expect((await (await fetch(base + '/api/watch?seed=watched')).json()).adventurers).toEqual(w.adventurers);
    expect((await fetch(base + '/api/watch?seed=watched&who=Nobody')).status).toBe(404);
    const one = await (await fetch(base + '/api/watch?seed=watched&who=' + encodeURIComponent(w.adventurers[0]!.name))).json();
    expect(one).toMatchObject({ name: w.adventurers[0]!.name, turns: [], next: 0 });
  });
});
