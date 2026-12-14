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
 *
 * The server is the authority: its clock is the world clock, it alone holds
 * the secret key, and every command goes through it. A session id is a private
 * token (like a password); the character id stored in world history is a
 * different, public id, so history never reveals a session.
 *
 * API (JSON over HTTP, the shapes in engine/protocol.ts):
 *   GET  /api/hello                    -> Hello { name, protocol, generator, packs }
 *   POST /api/open { id?, seed }       -> TurnResult & { id }
 *   POST /api/send { id, input }       -> TurnResult
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import packFiles from 'virtual:allquery-packs';
import { createSessionCore, currentVersion, registryFrom, systemClock, DEFAULT_SEED, PROTOCOL_VERSION, type Hello, type Save, type SessionCore } from '../engine/index.js';
import { systems } from '../systems/index.js';
import { loadSecretKey } from './keys.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB = resolve(process.env.ALLQUERY_WEB ?? join(HERE, '..', 'web'));
const DATA = resolve(process.env.ALLQUERY_DATA ?? join(process.cwd(), 'data'));
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '127.0.0.1';

const registry = registryFrom(packFiles);
mkdirSync(join(DATA, 'sessions'), { recursive: true });
const secretKey = loadSecretKey(DATA);
const DISABLED = (process.env.ALLQUERY_DISABLE ?? '').split(',').map((s) => s.trim()).filter(Boolean);
/** Actor memory and promotion stay off until an operator sets ALLQUERY_ACTOR_MEMORY=on (after the patent check). */
const ACTOR_MEMORY = process.env.ALLQUERY_ACTOR_MEMORY === 'on';
const HELLO: Hello = { name: 'allquery', protocol: PROTOCOL_VERSION, generator: currentVersion(registry), packs: registry.hash() };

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
    registry, systems, playerId: file.player, clock: systemClock, secretKey, disabled: DISABLED, actorMemory: ACTOR_MEMORY,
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

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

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

export const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path === '/api/hello' && req.method === 'GET') return json(res, 200, HELLO);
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
    if (path.startsWith('/api/')) return json(res, 404, { error: 'no such call' });
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    serveStatic(req, res);
  } catch (e) {
    json(res, 400, { error: (e as Error).message });
  }
});

/** The world clock keeps running with no players: every few minutes each loaded world writes its chronicle up to now. */
const WORLD_TICK_MS = 10 * 60 * 1000;
setInterval(() => { for (const s of sessions.values()) { try { s.tick(); } catch (e) { console.error('world tick failed:', (e as Error).message); } } }, WORLD_TICK_MS).unref();

if (!process.env.ALLQUERY_NO_LISTEN) {
  server.listen(PORT, HOST, () => {
    console.log(`Allquery server on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/  (saves in ${DATA})`);
  });
}
