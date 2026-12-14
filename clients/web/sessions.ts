/**
 * The three ways the web client reaches a world: in this page, on a server
 * alone, or in a world shared with other players. All implement the Session
 * protocol, so the UI never knows which one it is talking to, and an app port
 * can reuse any of them.
 */
import packFiles from 'virtual:allquery-packs';
import { createSessionCore, registryFrom, newSecretKey, secretKeyFromHex, DEFAULT_SEED, PROTOCOL_VERSION, type Hello, type Message, type Save, type Session, type TurnResult } from '../../engine/index.js';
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

/** What the server says about itself, or null when no matching server answers. */
export async function hello(base = ''): Promise<Hello | null> {
  try {
    const r = await fetch(base + '/api/hello');
    if (!r.ok) return null;
    const h = (await r.json()) as Hello;
    if (h.name !== 'allquery' || h.protocol > PROTOCOL_VERSION) return null;
    // Packs differ from this page's? The server is the authority, so it runs the world either way.
    if (h.packs !== registry.hash()) console.info('Allquery: server packs differ from this page; the server runs the world.');
    return h;
  } catch { return null; }
}

/** The engine runs on the Allquery server, a world for this browser alone; the page only shows messages. */
export async function remoteSession(base = ''): Promise<Session | null> {
  if (!(await hello(base))) return null;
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

/**
 * A world shared with other players on the server. This browser keeps its
 * account token and character; the first time, the player's next line becomes
 * their character's name. The server paces busy places (\`wait\`), and talk
 * from others arrives through poll().
 */
export function sharedSession(base = ''): Session {
  // an app may play on another server: keep its account apart
  const at = base ? '@' + base : '';
  let token = ls.get('allquery:account' + at), character = ls.get('allquery:character' + at), seed = lastSeed();
  let naming = false, until = 0;
  const post = async <T>(path: string, body: unknown): Promise<T & { error?: string }> => {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 429) return { error: 'Too many at once. Wait a moment.' } as T & { error?: string };
    return r.json();
  };
  const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const say = (text: string, style: 'dim' | 'hint' | 'text' = 'dim'): TurnResult => ({
    messages: [{ kind: 'text', style, text } as Message], queries: [],
    status: { seed, region: '', x: 0, y: 0, z: 0, v: 0, changes: 0, woke: false, law: 'sanctuary', hour: 0 },
  });
  async function play(): Promise<TurnResult> {
    const r = await post<TurnResult>('/api/play', { token, character, seed });
    if (r.error) { ls.set('allquery:character' + at, ''); character = null; naming = true; return say('Your character is gone from this server. What will you be called?', 'hint'); }
    ls.set('allquery:last', r.status.seed);
    return r;
  }
  return {
    where: 'shared',
    async open(s) {
      seed = s;
      if (!token) {
        const a = await post<{ token: string }>('/api/account', {});
        if (a.error || !a.token) return say('The server would not make an account just now (' + (a.error ?? 'no answer') + ').');
        token = a.token; ls.set('allquery:account' + at, token);
      }
      if (!character) { naming = true; return say('You share this world with others. What will you be called?', 'hint'); }
      return play();
    },
    async send(input) {
      if (naming) {
        const c = await post<{ id: string }>('/api/character', { token, name: input });
        if (c.error) return say(c.error, 'hint');
        character = c.id; ls.set('allquery:character' + at, character); naming = false;
        return play();
      }
      if (Date.now() < until) await sleep(until - Date.now());
      for (;;) {
        const r = await post<TurnResult>('/api/act', { token, character, seed, input });
        if (r.error) return say(r.error);
        if (!r.wait) return r;
        until = Date.now() + r.wait;
        await sleep(r.wait);
      }
    },
    async poll() {
      if (!token || !character || naming) return [];
      const r = await post<{ messages: Message[] }>('/api/poll', { token, character, seed });
      return r.messages ?? [];
    },
  };
}
