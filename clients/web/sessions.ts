/**
 * The two ways the web client reaches a world. Both implement the shared
 * Session protocol, so the UI never knows which one it is talking to, and an
 * app port can reuse either.
 */
import packFiles from 'virtual:allquery-packs';
import { createSessionCore, registryFrom, newSecretKey, secretKeyFromHex, DEFAULT_SEED, PROTOCOL_VERSION, type Hello, type Save, type Session, type TurnResult } from '../../engine/index.js';
import { systems } from '../../systems/index.js';

const KEY = (s: string) => 'allquery:save/1:' + s;
const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* storage may be unavailable */ } },
};

/** The packs this client was built with; pictures are drawn from their art kits. */
export const registry = registryFrom(packFiles);

/** This browser's character id and secret-layer key, made once. Local worlds only; a server keeps its own. */
function localIdentity() {
  let player = ls.get('allquery:player');
  if (!player) { player = crypto.randomUUID(); ls.set('allquery:player', player); }
  let key = ls.get('allquery:secret');
  if (!key) { key = newSecretKey((n) => crypto.getRandomValues(new Uint8Array(n))).hex; ls.set('allquery:secret', key); }
  return { player, key: secretKeyFromHex(key) };
}

export function lastSeed(): string { return ls.get('allquery:last') || DEFAULT_SEED; }

/** The engine runs inside the page and saves to localStorage (works from any static host). */
export function localSession(): Session {
  const id = localIdentity();
  const core = createSessionCore({
    registry,
    systems,
    playerId: id.player,
    secretKey: id.key,
    storage: {
      load: (seed) => { try { return JSON.parse(ls.get(KEY(seed)) || 'null') as Save | null; } catch { return null; } },
      store: (save) => ls.set(KEY(save.seed), JSON.stringify(save)),
      clear: (seed) => ls.set(KEY(seed), ''),
      setLast: (seed) => ls.set('allquery:last', seed),
    },
  });
  return {
    where: 'local',
    open: async (seed) => core.open(seed),
    send: async (input) => core.send(input),
  };
}

/** The engine runs on the Allquery server; the page only shows messages. */
export async function remoteSession(base = ''): Promise<Session | null> {
  try {
    const r = await fetch(base + '/api/hello');
    if (!r.ok) return null;
    const hello = (await r.json()) as Hello;
    if (hello.name !== 'allquery' || hello.protocol > PROTOCOL_VERSION) return null;
    // Packs differ from this page's? The server is the authority, so it runs the world either way.
    if (hello.packs !== registry.hash()) console.info('Allquery: server packs differ from this page; the server runs the world.');
  } catch { return null; }
  let id = ls.get('allquery:session');
  const post = async (path: string, body: unknown): Promise<TurnResult & { id?: string }> => {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('server said ' + r.status);
    return r.json();
  };
  return {
    where: 'server',
    async open(seed) {
      const r = await post('/api/open', { id, seed });
      if (r.id) { id = r.id; ls.set('allquery:session', id); }
      ls.set('allquery:last', r.status.seed);
      return r;
    },
    async send(input) {
      const r = await post('/api/send', { id, input });
      ls.set('allquery:last', r.status.seed);
      return r;
    },
  };
}
