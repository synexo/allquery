/**
 * The stage 7 gate, over HTTP against the real server:
 *  1. two clients agree on every room after concurrent changes;
 *  2. a newcomer cannot be attacked without consent in a starting area.
 * Plus accounts with several characters, unique names, erasure, client
 * automation within the rate limit, and the public sync feed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const data = mkdtempSync(join(tmpdir(), 'allquery-gate7-'));
let base = '', server: Server;
beforeAll(async () => {
  process.env.ALLQUERY_NO_LISTEN = '1';
  // (a fixed date, so the real date's outbreaks and festivals never reach the test's world: #240)
  process.env.ALLQUERY_CLOCK_FROM = '2026-03-02T12:00:00Z';
  delete process.env.ALLQUERY_CLOCK_SHIFT_MS;
  process.env.ALLQUERY_DATA = data;
  process.env.ALLQUERY_ADVENTURERS = '0';
  delete process.env.ALLQUERY_SECRET_KEY;
  server = (await import('../server/main.js')).server;
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  (await import('../server/main.js')).worlds.flushAll();
  await new Promise<void>((r) => server.close(() => r()));
  rmSync(data, { recursive: true, force: true });
});

type Msg = { kind: string; text?: string; scene?: Record<string, unknown> };
type Turn = { messages: Msg[]; status: { x: number; y: number; z: number; law: string }; wait?: number; done?: number; error?: string };
const post = async <T = Turn>(path: string, body: unknown): Promise<T> => {
  for (let i = 0; i < 50; i++) {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 300)); continue; }
    return (await r.json()) as T;
  }
  throw new Error('rate limited for too long');
};
const words = (t: Turn) => t.messages.filter((m) => m.kind === 'text').map((m) => m.text).join('\n');
async function character(name: string, seed = 'gate-seven') {
  const { token } = await post<{ token: string }>('/api/account', {});
  const c = await post<{ id: string; name: string }>('/api/character', { token, name });
  /** A client that respects the server's pacing: when told to wait, it waits and sends again. */
  const act = async (input: string): Promise<Turn> => {
    for (;;) {
      const r = await post('/api/act', { token, character: c.id, seed, input });
      if (!r.wait) return r;
      await new Promise((ok) => setTimeout(ok, r.wait));
    }
  };
  return { token, id: c.id, seed, act, play: () => post('/api/play', { token, character: c.id, seed }) };
}
type Client = Awaited<ReturnType<typeof character>>;
const at = (t: Turn) => [t.status.x, t.status.y, t.status.z].join(',');
/**
 * Both step the same way at once (issue #245). The two steps race on the server, and now and then one of them is
 * answered without the step being taken (a creature or the hour can keep one player a moment), which left the two a
 * room apart and the comparison below comparing two different rooms. A step not taken is sent again, a few times, so
 * both end where they asked to go or the test says why one didn't.
 */
async function together(a: Client, b: Client, d: string): Promise<[Turn, Turn]> {
  const [from] = await Promise.all([a.act('look')]);
  const start = at(from);
  let [ta, tb] = await Promise.all([a.act('go ' + d), b.act('go ' + d)]);
  for (let i = 0; i < 3 && at(ta) !== at(tb); i++) {
    // (said in the log, so a step the server keeps refusing can still be looked into)
    console.warn('gate 7: a step ' + d + ' from ' + start + ' was not taken, sent again:\n' + words(at(ta) === start ? ta : tb));
    if (at(ta) === start) ta = await a.act('go ' + d);
    else if (at(tb) === start) tb = await b.act('go ' + d);
    else break;
  }
  expect(at(ta), 'both step ' + d + ' from ' + start + '\n' + words(ta) + '\n---\n' + words(tb)).toBe(at(tb));
  return [ta, tb];
}
/** A room as its scene shows it, without who is standing in it (that differs by who looks). */
function room(t: Turn) {
  const s = t.messages.find((m) => m.kind === 'scene')?.scene;
  if (!s) return null;
  return withoutPlayers(s);
}
function withoutPlayers(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(withoutPlayers);
  if (!v || typeof v !== 'object') return v;
  // the hour and minute are when a client looked (v19 skies follow them), not what the room holds: two looks a
  // moment apart can fall either side of an hour
  return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'players' && k !== 'minute' && k !== 'hour').map(([k, x]) => [k, withoutPlayers(x)]));
}
/**
 * The world clock runs on the server's real clock, so two looks a moment apart can still fall either side of dusk or an
 * hour (issue #137): the phase, and with it the light and what can be seen, change between them. Two clients agree
 * when they look at the same moment, so a pair of looks that straddles a change is taken again.
 */
const moment = (t: Turn) => { const s = t.messages.find((m) => m.kind === 'scene')?.scene; return s ? s.hour + ':' + s.phase : null; };
async function bothLook(a: Client, b: Client): Promise<[Turn, Turn]> {
  let pair = await Promise.all([a.act('look'), b.act('look')]);
  for (let i = 0; i < 3 && moment(pair[0]) !== moment(pair[1]); i++) pair = await Promise.all([a.act('look'), b.act('look')]);
  return pair;
}

describe('stage 7 gate', () => {
  it('two clients agree on every room after concurrent changes', async () => {
    const ana = await character('Anaeth'), bo = await character('Borrin');
    await ana.play(); await bo.play();
    await ana.act('wait'); await bo.act('wait');
    const visited = new Set<string>();
    const dirs = ['n', 'e', 's', 'w'];
    for (let round = 0; round < 6; round++) {
      // both act at once: take and drop what lies here, carve, and walk
      await Promise.all([
        ana.act(round % 2 ? 'take all' : 'drop all'),
        bo.act(round % 2 ? 'drop all' : 'take all'),
        ana.act('carve round ' + round),
        bo.act('look'),
      ]);
      const a = await ana.act('look');
      visited.add([a.status.x, a.status.y, a.status.z].join(','));
      const d = dirs[round % 4]!;
      await together(ana, bo, d);
    }
    // now both walk back over every room and compare what they see
    const [a0, b0] = await bothLook(ana, bo);
    expect(room(a0)).toEqual(room(b0));
    const sync1 = await (await fetch(base + '/api/sync?seed=gate-seven&since=0')).json();
    const sync2 = await (await fetch(base + '/api/sync?seed=gate-seven&since=0')).json();
    expect(sync1).toEqual(sync2);
    for (const d of ['s', 'w', 'n', 'e', 's', 'w']) {
      const [a, b] = await together(ana, bo, d);
      const ra = room(a), rb = room(b);
      if (ra && rb && a.status.x === b.status.x && a.status.y === b.status.y && moment(a) === moment(b)) expect(ra).toEqual(rb);
      const [la, lb] = await bothLook(ana, bo);
      expect([la.status.x, la.status.y]).toEqual([lb.status.x, lb.status.y]);
      expect(room(la)).toEqual(room(lb));
    }
  });

  it('a newcomer cannot be attacked without consent in a starting area', async () => {
    const cy = await character('Cyrrel', 'gate-seven-pvp'), dov = await character('Dovane', 'gate-seven-pvp');
    await cy.play(); await dov.play();
    await cy.act('wait'); await dov.act('wait');
    const here = await dov.act('look');
    expect(here.status.law).toBe('sanctuary');
    // the health line only: an outbreak by the real clock can make anyone sick meanwhile, and a sickness is not a blow
    const hp = (s: string) => /Health \d+ of \d+/.exec(s)?.[0];
    const before = hp(words(await dov.act('health')));
    expect(before).toBeTruthy();
    for (const how of ['attack Dovane', 'hit Dovane', 'shoot Dovane', 'pvp on', 'attack Dovane', 'kill Dovane']) await cy.act(how);
    await dov.act('pvp on');
    expect(words(await cy.act('attack Dovane'))).toMatch(/sanctuary ground/);
    expect(hp(words(await dov.act('health')))).toBe(before);
  });
});

describe('accounts and shared worlds', () => {
  it('an account holds several characters with unique names that can change', async () => {
    const { token } = await post<{ token: string }>('/api/account', {});
    const a = await post<{ id: string }>('/api/character', { token, name: 'Elsabet' });
    const b = await post<{ id: string }>('/api/character', { token, name: 'Fenwick' });
    expect(a.id).not.toBe(b.id);
    expect((await post<{ error?: string }>('/api/character', { token, name: 'elsabet' })).error).toMatch(/already called/);
    expect((await post<{ error?: string }>('/api/character', { token, name: 'www.bad.example' })).error).toMatch(/won't do/);
    expect((await post<{ characters: { name: string }[] }>('/api/characters', { token })).characters.map((c) => c.name)).toEqual(['Elsabet', 'Fenwick']);
    expect((await post<{ name: string }>('/api/rename', { token, character: b.id, name: 'Fenna' })).name).toBe('Fenna');
    const r = await fetch(base + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: '00000000-0000-4000-8000-000000000000', character: a.id }) });
    expect(r.status).toBe(403);
    // the data folder never holds a token
    for (const f of readdirSync(join(data, 'accounts'))) expect(readFileSync(join(data, 'accounts', f), 'utf8')).not.toContain(token);
  });

  it('a recovery code brings an account back on another device, and spends itself', async () => {
    const { token, recovery } = await post<{ token: string; recovery: string }>('/api/account', {});
    expect(recovery).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){4}$/);
    const c = await post<{ id: string }>('/api/character', { token, name: 'Jory' });
    await post('/api/play', { token, character: c.id, seed: 'gate-seven' });
    // typed loosely on the other device: lower case, spaces for dashes
    const back = await post<{ token: string; recovery: string; characters: { id: string; name: string }[] }>('/api/recover', { code: recovery.toLowerCase().replace(/-/g, ' ') });
    expect(back.characters).toEqual([{ id: c.id, name: 'Jory' }]);
    expect(back.token).not.toBe(token);
    expect(back.recovery).not.toBe(recovery);
    // the old token and the spent code no longer open anything; the new token plays the same character
    expect((await post<{ error?: string }>('/api/play', { token, character: c.id, seed: 'gate-seven' })).error).toBe('no such character');
    expect((await post<{ error?: string }>('/api/recover', { code: recovery })).error).toMatch(/doesn't open any account/);
    expect(words(await post('/api/play', { token: back.token, character: c.id, seed: 'gate-seven' }))).toMatch(/remember where you were/);
    // asking for a new code retires the one before it
    const next = await post<{ recovery: string }>('/api/recovery', { token: back.token });
    expect((await post<{ error?: string }>('/api/recover', { code: back.recovery })).error).toMatch(/doesn't open/);
    expect((await post<{ characters: unknown[] }>('/api/recover', { code: next.recovery })).characters).toHaveLength(1);
    expect((await post<{ error?: string }>('/api/recover', { code: 'not a code' })).error).toMatch(/doesn't open/);
    // the data folder never holds a recovery code
    for (const f of readdirSync(join(data, 'accounts'))) {
      const text = readFileSync(join(data, 'accounts', f), 'utf8');
      for (const code of [recovery, back.recovery, next.recovery]) { expect(text).not.toContain(code); expect(text).not.toContain(code.replace(/-/g, '')); }
    }
  });

  it('the web client shows the code once and takes an account up on another device', async () => {
    const { sharedSession } = await import('../clients/web/sessions.js');
    const device = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
    // the client doesn't retry when told to slow down, and every call here comes from one address: let the limit refill
    const rest = () => new Promise((ok) => setTimeout(ok, 2600));
    const g = globalThis as { localStorage?: unknown };
    const was = g.localStorage;
    try {
      g.localStorage = device();
      await rest();
      const a = sharedSession(base);
      const first = await a.open('gate-seven');
      const code = /recovery code is ([0-9A-Z-]+)\./.exec(words(first as Turn))?.[1];
      expect(code).toBeDefined();
      expect(words(await a.send('Kerensa') as Turn)).not.toMatch(/recovery code is/);
      g.localStorage = device(); // another device, knowing nothing
      const b = sharedSession(base);
      await rest();
      expect(words(await b.open('gate-seven') as Turn)).toMatch(/What will you be called\?.*recover/);
      const back = await b.send('recover ' + code);
      expect(words(back as Turn)).toMatch(/recovery code is/);
      expect(words(back as Turn)).toMatch(/remember where you were/);
      expect(words(await b.send('recovery code') as Turn)).toMatch(/no longer works/);
    } finally { g.localStorage = was; }
  });

  it('client automation runs a batch of commands within the rate limit', async () => {
    const g = await character('Gwenna');
    await g.play();
    const r = await post('/api/act', { token: g.token, character: g.id, seed: 'gate-seven', inputs: ['look', 'inventory', 'wait', 'look', 'time', 'look', 'wait', 'look', 'look', 'look', 'look', 'look'] });
    expect(r.done).toBeGreaterThan(0);
    expect(r.done).toBeLessThanOrEqual(10);
  });

  it('talk reaches others by poll, and erasing a character erases their words', async () => {
    const h = await character('Halvard', 'gate-seven-talk'), i = await character('Ilsabet', 'gate-seven-talk');
    await h.play(); await i.play();
    await h.act('wait'); await i.act('wait');
    await h.act('say hello from Halvard');
    const p = await post<{ messages: Msg[] }>('/api/poll', { token: i.token, character: i.id, seed: i.seed });
    expect(p.messages.map((m) => m.text).join('\n')).toMatch(/Halvard says: "hello from Halvard"/);
    await h.act('carve Halvard woz here');
    expect(words(await i.act('look'))).toMatch(/Halvard woz here/);
    expect((await post<{ erased?: boolean }>('/api/erase', { token: h.token, character: h.id })).erased).toBe(true);
    expect(words(await i.act('look'))).toMatch(/\[erased\]/);
    expect(words(await i.act('look'))).not.toMatch(/Halvard/);
  });
});
