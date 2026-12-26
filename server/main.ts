/**
 * Allquery server: serves the web client and runs the engine for it.
 *
 * Plain Node (no native modules, no shell commands, paths built with
 * node:path), so it runs the same on Windows, Linux and macOS.
 *
 *   npm run build && npm start         # http://localhost:8080
 *
 * Settings (environment variables):
 *   PORT           default 8080
 *   HOST           default 127.0.0.1 (use 0.0.0.0 to serve your network)
 *   ALLQUERY_DATA  folder for saves, the secret key and the audit log, default ./data
 *   ALLQUERY_SECRET_KEY  secret-layer key (64+ hex); otherwise made once in <data>/secret.key
 *   ALLQUERY_DISABLE     kill switch: comma-separated verbs or effects to switch off
 *   ALLQUERY_ADVENTURERS  characters the server plays in each shared world (default 3, 0 for none, at most 12)
 *   ALLQUERY_ADVENTURER_MS  how often each adventurer acts (default 6000)
 *   ALLQUERY_CLOCK_FROM  an ISO date the world's real time starts at (tests and staging; server/clock.ts)
 *
 * The server is the authority: its clock is the world clock, it alone holds
 * the secret key, and every command goes through it. A session id is a private
 * token (like a password); the character id stored in world history is a
 * different, public id, so history never reveals a session.
 *
 * API (JSON over HTTP, the shapes in engine/protocol.ts):
 *   GET  /api/hello                    -> Hello { name, protocol, generator, packs, shared }
 *   POST /api/open { id?, seed }       -> TurnResult & { id }          (a world of your own)
 *   POST /api/send { id, input }       -> TurnResult
 *
 * Shared worlds (stage 7, server/worlds.ts). `token` is an account's private token:
 *   POST /api/account {}                          -> { token, recovery }  (keep the recovery code: it brings the account back)
 *   POST /api/recovery { token }                  -> { recovery }  (a new recovery code; the old one stops working)
 *   POST /api/recover { code }                    -> { token, recovery, characters }  (a new token and code; the old ones stop working)
 *   POST /api/characters { token }                -> { characters: [{ id, name }] }
 *   POST /api/character { token, name }           -> { id, name }
 *   POST /api/rename { token, character, name }   -> { name }
 *   POST /api/erase { token, character }          -> { erased }  (the character and their words, everywhere)
 *   POST /api/play { token, character, seed? }    -> TurnResult & { online }
 *   POST /api/act { token, character, seed?, input | inputs[] } -> TurnResult & { done, wait?, online }
 *        inputs: up to 10 commands in a row (client automation); each one uses the rate limit, and the
 *        batch stops early when the limit or a busy region says wait.
 *   POST /api/poll { token, character, seed? }    -> { messages }  (talk and news since the last turn)
 *   POST /api/leave { token, character, seed? }   -> { left }
 *   GET  /api/sync?seed=&since=n                  -> { next, deltas }  (the public log, for clients and mirrors)
 *   GET  /api/watch?seed=                         -> { seed, adventurers: [{ name, region, turns, resting }] }
 *   GET  /api/watch?seed=&who=name&since=n        -> { name, turns: [{ n, input, messages }], next }
 *        (server/adventurers.ts: follow a character the server plays; watching keeps them playing)
 *
 * The live operator console (stage 15, server/console.ts; the page is /operator.html):
 *   POST /api/op { action, seed?, ... }  with  Authorization: Bearer <operator token>
 *        actions: worlds, players, inspect, log, reports, gaps, economy, audit (read), and revert, hide, replace,
 *        revert-player, revert-since, freeze, unfreeze, move, live (changes: each needs a reason and is audited)
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import packFiles from 'virtual:allquery-packs';
import { serverWorldClock } from './clock.js';
import { createSessionCore, currentVersion, registryFrom, reloadProblems, systemClock, DEFAULT_SEED, PROTOCOL_VERSION, type Hello, type PackFile, type Registry, type Save, type SessionCore } from '../engine/index.js';
import { systems } from '../systems/index.js';
import { loadSecretKey } from './keys.js';
import { createWorlds } from './worlds.js';
import { WorldUnreadable } from './worldstore.js';
import { shardCount } from './hosts.js';
import { adventurerSettings } from './adventurers.js';
import { consoleCall, operatorChecker } from './console.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB = resolve(process.env.ALLQUERY_WEB ?? join(HERE, '..', 'web'));
const DATA = resolve(process.env.ALLQUERY_DATA ?? join(process.cwd(), 'data'));
/** The world clock (server/clock.ts): real time, or shifted to ALLQUERY_CLOCK_FROM for tests (#240). */
const WORLD_CLOCK = serverWorldClock();
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '127.0.0.1';

mkdirSync(join(DATA, 'sessions'), { recursive: true });
/**
 * Packs: those built in, plus any dropped into the packs folder (<data>/packs, or ALLQUERY_PACKS) while the server
 * runs. A change there is picked up within ALLQUERY_RELOAD_MS (30 s) and loaded without disconnecting anyone
 * (`reloadPacks`), if it only adds (engine/reload.ts).
 */
const PACKS = resolve(process.env.ALLQUERY_PACKS ?? join(DATA, 'packs'));
type PackSource = { source: string; file: PackFile };
function dropIns(read = true): { files: PackSource[]; sig: string } {
  const files: PackSource[] = [], sig: string[] = [];
  const walk = (d: string, rel: string) => {
    if (!existsSync(d)) return;
    for (const n of readdirSync(d).sort()) {
      const p = join(d, n), st = statSync(p);
      if (st.isDirectory()) walk(p, rel + n + '/');
      else if (n.endsWith('.json')) { sig.push(rel + n + ':' + st.size + ':' + st.mtimeMs); if (read) files.push({ source: 'drop-in/' + rel + n, file: JSON.parse(readFileSync(p, 'utf8')) as PackFile }); }
    }
  };
  walk(PACKS, '');
  return { files, sig: sig.join('|') };
}
let dropped = dropIns();
let packs: PackSource[] = [...(packFiles as PackSource[]), ...dropped.files];
let registry: Registry = registryFrom(packs);
const secretKey = loadSecretKey(DATA);
const DISABLED = (process.env.ALLQUERY_DISABLE ?? '').split(',').map((s) => s.trim()).filter(Boolean);
/** Actor tiers and gossip (engine/tiers.ts) are on unless an operator sets ALLQUERY_ACTOR_MEMORY=off. */
const ACTOR_MEMORY = process.env.ALLQUERY_ACTOR_MEMORY !== 'off';
const hello = (): Hello => ({ name: 'allquery', protocol: PROTOCOL_VERSION, generator: currentVersion(registry), packs: registry.hash(), shared: currentVersion(registry) >= 7 });
/** Region shards per shared world (stage 8): ALLQUERY_SHARDS=n or auto; none by default. */
const SHARDS = shardCount();
/** Characters the server plays in each shared world (server/adventurers.ts). */
const ADVENTURERS = adventurerSettings();
const worlds = createWorlds({ data: DATA, registry, systems, clock: systemClock, worldClock: WORLD_CLOCK, secretKey, disabled: DISABLED, actorMemory: ACTOR_MEMORY, shards: SHARDS, packs, adventurers: ADVENTURERS.count });

/** One file per session (an account, until stage 7 adds real accounts). `player` is the character's public id. */
interface SessionFile { player: string; saves: Record<string, Save>; last?: string }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sessions = new Map<string, SessionCore>();

function sessionPath(id: string) { return join(DATA, 'sessions', id + '.json'); }
function readFile(id: string): SessionFile {
  try {
    const f = JSON.parse(readFileSync(sessionPath(id), 'utf8')) as SessionFile;
    if (!f.player) f.player = randomUUID();
    return f;
  } catch { return { player: randomUUID(), saves: {} }; }
}
function writeFile(id: string, f: SessionFile) {
  const p = sessionPath(id), tmp = p + '.tmp';
  writeFileSync(tmp, JSON.stringify(f));
  renameSync(tmp, p); // atomic replace on Windows and POSIX
}

function getSession(id: string): SessionCore {
  let s = sessions.get(id);
  if (s) return s;
  const file = readFile(id);
  s = createSessionCore({
    registry, systems, playerId: file.player, clock: WORLD_CLOCK, secretKey, disabled: DISABLED, actorMemory: ACTOR_MEMORY,
    storage: {
      load: (seed) => file.saves[seed] ?? null,
      store: (save) => { file.saves[save.seed] = save; writeFile(id, file); },
      clear: (seed) => { delete file.saves[seed]; writeFile(id, file); },
      setLast: (seed) => { file.last = seed; },
    },
  });
  sessions.set(id, s);
  return s;
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 64 * 1024) throw new Error('too large');
    chunks.push(c as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

/** Rate limit: each session may send a burst of 10 commands, refilled at 4 a second. */
const buckets = new Map<string, { tokens: number; t: number }>();
function allowed(id: string): boolean {
  const now = systemClock.now();
  const b = buckets.get(id) ?? { tokens: 10, t: now };
  b.tokens = Math.min(10, b.tokens + ((now - b.t) / 1000) * 4);
  b.t = now;
  buckets.set(id, b);
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

function json(res: ServerResponse, code: number, value: unknown) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

const TYPES: Record<string, string> = { '.webmanifest': 'application/manifest+json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://x');
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const p = normalize(join(WEB, rel));
  if (!p.startsWith(WEB + sep) && p !== WEB) { res.writeHead(403).end(); return; }
  if (!existsSync(p) || !statSync(p).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found. Did you run npm run build?'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' });
  res.end(readFileSync(p));
}

/** The live operator console (server/console.ts, the page /operator.html): operators named in <data>/operators.json. */
const operatorOf = operatorChecker(DATA);

const SHARED_CALLS = new Set(['/api/account', '/api/recovery', '/api/recover', '/api/characters', '/api/character', '/api/rename', '/api/erase', '/api/play', '/api/act', '/api/poll', '/api/leave']);
async function shared(path: string, b: Record<string, unknown>, who: string): Promise<unknown> {
  switch (path) {
    case '/api/account': return worlds.newAccount();
    case '/api/recovery': return worlds.recovery(b.token);
    case '/api/recover': return worlds.recover(b.code);
    case '/api/characters': { const c = worlds.characters(b.token); return c ? { characters: c } : { error: 'no such account' }; }
    case '/api/character': { const c = worlds.newCharacter(b.token, b.name); return 'error' in c ? c : { id: c.id, name: c.name }; }
    case '/api/rename': return worlds.rename(b.token, b.character, b.name);
    case '/api/erase': return worlds.erase(b.token, b.character);
    case '/api/play': return worlds.play(b.token, b.character, b.seed);
    case '/api/act': {
      const inputs = Array.isArray(b.inputs) ? b.inputs.filter((x): x is string => typeof x === 'string') : [typeof b.input === 'string' ? b.input : 'look'];
      return worlds.act(b.token, b.character, b.seed, inputs, () => allowed(who));
    }
    case '/api/poll': return worlds.poll(b.token, b.character, b.seed);
    case '/api/leave': return worlds.leave(b.token, b.character, b.seed);
  }
  return { error: 'no such call' };
}

/**
 * Phone apps (clients/app) wrap the web client and call this server from their own origin. Those origins (and
 * any in ALLQUERY_ORIGINS) may call /api; nothing else changes for them.
 */
const ORIGINS = new Set(['capacitor://localhost', 'ionic://localhost', 'https://localhost', 'http://localhost',
  ...(process.env.ALLQUERY_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)]);

export const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    const origin = req.headers.origin;
    if (path.startsWith('/api/') && origin && ORIGINS.has(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' }).end();
        return;
      }
    }
    if (path === '/api/hello' && req.method === 'GET') return json(res, 200, hello());
    if (path === '/api/open' && req.method === 'POST') {
      const b = await body(req);
      const id = typeof b.id === 'string' && ID.test(b.id) ? b.id : randomUUID();
      const seed = typeof b.seed === 'string' && b.seed ? b.seed : readFile(id).last ?? DEFAULT_SEED;
      return json(res, 200, { id, ...getSession(id).open(seed) });
    }
    if (path === '/api/send' && req.method === 'POST') {
      const b = await body(req);
      if (typeof b.id !== 'string' || !ID.test(b.id) || !sessions.has(b.id)) return json(res, 409, { error: 'open a world first' });
      if (!allowed(b.id)) return json(res, 429, { error: 'slow down' });
      const input = typeof b.input === 'string' ? b.input.slice(0, 500) : '';
      return json(res, 200, getSession(b.id).send(input));
    }
    if (path === '/api/sync' && req.method === 'GET') {
      const q = new URL(req.url ?? '/', 'http://x').searchParams;
      // interest management: a client may ask only for what happened near it (near=x,y&radius=rooms, at most 256)
      const near = (q.get('near') ?? '').split(',').map(Number);
      const radius = Math.min(256, Math.max(0, Number(q.get('radius')) || 48));
      const at = near.length === 2 && near.every(Number.isInteger) ? { x: near[0]!, y: near[1]!, radius } : undefined;
      return json(res, 200, await worlds.sync(q.get('seed'), Math.max(0, Number(q.get('since')) || 0), at));
    }
    if (path === '/api/watch' && req.method === 'GET') {
      if (!allowed('watch:' + (req.socket.remoteAddress ?? ''))) return json(res, 429, { error: 'slow down' });
      const q = new URL(req.url ?? '/', 'http://x').searchParams;
      const who = q.get('who');
      const r = who ? await worlds.watch(q.get('seed'), who, Math.max(0, Number(q.get('since')) || 0)) : await worlds.watching(q.get('seed'));
      return json(res, 'error' in r ? 404 : 200, r);
    }
    if (req.method === 'POST' && SHARED_CALLS.has(path)) {
      const b = await body(req);
      const who = typeof b.token === 'string' ? b.token : 'anon:' + (req.socket.remoteAddress ?? '');
      if (!allowed(who)) return json(res, 429, { error: 'slow down' });
      const r = await shared(path, b, who);
      return json(res, r && typeof r === 'object' && 'error' in r ? (r.error === 'no such account' || r.error === 'no such character' ? 403 : 400) : 200, r);
    }
    if (path === '/api/op' && req.method === 'POST') {
      if (!allowed('op:' + (req.socket.remoteAddress ?? ''))) return json(res, 429, { error: 'slow down' });
      const auth = req.headers.authorization ?? '';
      const name = operatorOf(auth.startsWith('Bearer ') ? auth.slice(7).trim() : '');
      if (!name) return json(res, 401, { error: 'That is not an operator\'s token.' });
      const r = await consoleCall({ data: DATA, clock: WORLD_CLOCK, worlds: worlds.console }, name, await body(req));
      return json(res, r && typeof r === 'object' && 'error' in r ? 400 : 200, { operator: name, ...(r as object) });
    }
    if (path.startsWith('/api/')) return json(res, 404, { error: 'no such call' });
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    serveStatic(req, res);
  } catch (e) {
    // a world whose files can't be read stays closed (never started afresh over them); the keeper is told here
    if (e instanceof WorldUnreadable) { console.error(e.message); return json(res, 503, { error: 'This world can\'t be opened just now.' }); }
    json(res, 400, { error: (e as Error).message });
  }
});

/** The world clock keeps running with no players: every few minutes each loaded world writes its chronicle up to now. */
const WORLD_TICK_MS = 10 * 60 * 1000;
setInterval(() => {
  for (const s of sessions.values()) { try { s.tick(); } catch (e) { console.error('world tick failed:', (e as Error).message); } }
  try { worlds.tick(); } catch (e) { console.error('shared world tick failed:', (e as Error).message); }
}, WORLD_TICK_MS).unref();
/** The adventurers play a round in every loaded world (they rest while nobody is there or watching). */
if (ADVENTURERS.count > 0) setInterval(() => { worlds.adventure().catch((e) => console.error('adventurers failed:', (e as Error).message)); }, ADVENTURERS.pace).unref();
/** Shared worlds are written a moment after they change; write them now when the server stops. */
if (!process.env.ALLQUERY_NO_LISTEN) for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => { try { worlds.flushAll(); } finally { process.exit(0); } });

/**
 * Load the packs folder again and, if it only adds, run every world on the new packs without disconnecting
 * anyone: shared worlds swap in place (server/worlds.ts reload), single-player sessions reopen where they were.
 * Refused (and nothing changes) if a pack would change or remove anything already loaded.
 */
let reloading: Promise<unknown> | null = null;
export async function reloadPacks(): Promise<{ ok: boolean; generator: number; packs: string; problems?: string[] }> {
  while (reloading) await reloading;
  const job = (async () => {
    const d = dropIns();
    const files = [...(packFiles as PackSource[]), ...d.files];
    let next: Registry;
    try { next = registryFrom(files); } catch (e) { dropped = d; return { ok: false, generator: currentVersion(registry), packs: registry.hash(), problems: [(e as Error).message] }; }
    const problems = reloadProblems(registry, next);
    dropped = d;
    if (problems.length) return { ok: false, generator: currentVersion(registry), packs: registry.hash(), problems };
    if (next.hash() === registry.hash()) return { ok: true, generator: currentVersion(registry), packs: registry.hash() };
    registry = next; packs = files;
    await worlds.reload(next, files);
    for (const id of [...sessions.keys()]) {
      const seed = readFile(id).last;
      sessions.delete(id);
      if (seed) getSession(id).open(seed);
    }
    console.log('Allquery: packs reloaded, generator ' + currentVersion(registry) + ', ' + d.files.length + ' added from ' + PACKS);
    return { ok: true, generator: currentVersion(registry), packs: registry.hash() };
  })();
  reloading = job;
  try { return await job; } finally { reloading = null; }
}
const RELOAD_MS = Number(process.env.ALLQUERY_RELOAD_MS ?? 30_000);
if (RELOAD_MS > 0) setInterval(() => {
  try {
    if (dropIns(false).sig === dropped.sig) return;
  } catch (e) { console.error('packs folder unreadable:', (e as Error).message); return; }
  reloadPacks().then((r) => { if (!r.ok) console.error('Allquery: new packs refused:\n  ' + (r.problems ?? []).join('\n  ')); }, (e) => console.error('pack reload failed:', (e as Error).message));
}, RELOAD_MS).unref();
export { worlds };

if (!process.env.ALLQUERY_NO_LISTEN) {
  server.listen(PORT, HOST, () => {
    console.log(`Allquery server on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/  (saves in ${DATA})`);
  });
}
