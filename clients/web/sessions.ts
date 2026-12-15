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
 *
 * Accounts can be brought back: a new account shows its recovery code once;
 * \`recovery code\` shows a new one (the old one stops working), and
 * \`recover <code>\` on another device, or after this browser forgot, takes the
 * account up here (its old token stops working).
 */
export function sharedSession(base = ''): Session {
  // an app may play on another server: keep its account apart
  const at = base ? '@' + base : '';
  let token = ls.get('allquery:account' + at), character = ls.get('allquery:character' + at), seed = lastSeed();
  let naming = false, until = 0;
  /** After a recovery that found several characters: their names and ids, until the player picks one. */
  let choosing: { id: string; name: string }[] | null = null;
  /** A new account's recovery code, shown with the first answer. */
  let fresh: string | null = null;
  /** The adventurer being watched (server/adventurers.ts) and the last turn of theirs shown. */
  let watching: { name: string; next: number } | null = null;
  const post = async <T>(path: string, body: unknown): Promise<T & { error?: string }> => {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 429) return { error: 'Too many at once. Wait a moment.' } as T & { error?: string };
    return r.json();
  };
  const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const say = (text: string, style: 'dim' | 'hint' | 'text' = 'dim', options?: string[]): TurnResult => ({
    messages: [{ kind: 'text', style, text, ...(options ? { options } : {}) } as Message], queries: [],
    status: { seed, region: '', x: 0, y: 0, z: 0, v: 0, changes: 0, woke: false, law: 'sanctuary', hour: 0 },
  });
  const keep = (code: string) => 'Your recovery code is ' + code + '. Keep it somewhere safe: on another device, or if this browser forgets you, type "recover" and the code to bring your characters back. Type "recovery code" any time for a new one.';
  /** Put a recovery code in front of an answer. */
  const withCode = (r: TurnResult, code: string): TurnResult => ({ ...r, messages: [{ kind: 'text', style: 'hint', text: keep(code) } as Message, ...r.messages] });
  async function recover(code: string): Promise<TurnResult> {
    const r = await post<{ token: string; recovery: string; characters: { id: string; name: string }[] }>('/api/recover', { code });
    if (r.error || !r.token) return say(r.error ?? 'The server didn\'t answer.', 'hint');
    token = r.token; ls.set('allquery:account' + at, token);
    character = null; ls.set('allquery:character' + at, ''); naming = false; choosing = null;
    if (r.characters.length === 0) { naming = true; return withCode(say('Your account is back, with no characters yet. What will you be called?', 'hint'), r.recovery); }
    if (r.characters.length === 1) { character = r.characters[0]!.id; ls.set('allquery:character' + at, character); return withCode(await play(), r.recovery); }
    choosing = r.characters;
    return withCode(say('Your account is back. Which of your characters will you play?', 'hint', r.characters.map((c) => c.name)), r.recovery);
  }
  type Watched = { n: number; input: string; messages: Message[] };
  const get = async <T>(q: Record<string, string | number>): Promise<T & { error?: string }> => {
    const r = await fetch(base + '/api/watch?' + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])).toString());
    if (r.status === 429) return { error: 'Too many at once. Wait a moment.' } as T & { error?: string };
    return r.json();
  };
  /** An adventurer's turns as the page shows them: what they typed, then what the world answered. */
  const turnsOf = (name: string, ts: Watched[]): Message[] => ts.flatMap((t) => [{ kind: 'text', style: 'dim', text: '▸ ' + name + ': ' + t.input } as Message, ...t.messages]);
  /**
   * Watching: `watch` lists the adventurers the server plays in this world, `watch <name>` follows one (their turns
   * arrive with the news, every few seconds), and `stop` ends it. Works before you have a character.
   */
  async function watch(who: string): Promise<TurnResult> {
    if (!who) {
      const r = await get<{ adventurers: { name: string; region: string; turns: number; resting: boolean }[] }>({ seed });
      if (r.error || !r.adventurers) return say(r.error ?? 'The server didn\'t answer.', 'hint');
      if (!r.adventurers.length) return say('Nobody adventures in this world but the people who play it.', 'hint');
      const line = r.adventurers.map((a) => a.name + (a.resting ? ' (resting)' : a.region ? ' (in ' + a.region + ')' : '')).join(', ');
      return say('Adventurers here: ' + line + '. Type watch and a name to follow one.', 'hint', r.adventurers.map((a) => 'watch ' + a.name));
    }
    const r = await get<{ name: string; turns: Watched[]; next: number }>({ seed, who, since: 0 });
    if (r.error || !r.name) return say(r.error ?? 'The server didn\'t answer.', 'hint');
    watching = { name: r.name, next: r.next };
    const shown = r.turns.slice(-8);
    const note = say('You watch ' + r.name + '. Their turns arrive as they play. Type stop to stop watching.', 'hint', ['stop']);
    return { ...note, messages: [...turnsOf(r.name, shown), ...note.messages] };
  }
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
        const a = await post<{ token: string; recovery?: string }>('/api/account', {});
        if (a.error || !a.token) return say('The server would not make an account just now (' + (a.error ?? 'no answer') + ').');
        token = a.token; ls.set('allquery:account' + at, token);
        fresh = a.recovery ?? null;
      }
      if (!character) {
        naming = true;
        const ask = say('You share this world with others. What will you be called? (Played here before? Type "recover" and your recovery code.)', 'hint');
        return fresh ? withCode(ask, fresh) : ask;
      }
      return play();
    },
    async send(input) {
      const rec = /^\s*recover\s+(.+)$/i.exec(input);
      if (rec) return recover(rec[1]!);
      const w = /^\s*watch(?:\s+(.*))?$/i.exec(input);
      if (w) return watch((w[1] ?? '').trim());
      if (watching && /^\s*(stop|stop watching|unwatch)\s*$/i.test(input)) { const n = watching.name; watching = null; return say('You stop watching ' + n + '.', 'hint'); }
      if (/^\s*recovery( code)?\s*$/i.test(input) && token) {
        const r = await post<{ recovery: string }>('/api/recovery', { token });
        if (r.error || !r.recovery) return say(r.error ?? 'The server didn\'t answer.', 'hint');
        return say(keep(r.recovery) + ' The code you had before no longer works.', 'hint');
      }
      if (choosing) {
        const c = choosing.find((x) => x.name.toLowerCase() === input.trim().toLowerCase());
        if (!c) return say('Which of them? ' + choosing.map((x) => x.name).join(' or ') + '.', 'hint', choosing.map((x) => x.name));
        character = c.id; ls.set('allquery:character' + at, character); choosing = null;
        return play();
      }
      if (naming) {
        const c = await post<{ id: string }>('/api/character', { token, name: input });
        if (c.error) return say(c.error, 'hint');
        character = c.id; ls.set('allquery:character' + at, character); naming = false; fresh = null;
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
      const out: Message[] = [];
      if (watching) {
        const w = watching;
        const r = await get<{ name: string; turns: Watched[]; next: number }>({ seed, who: w.name, since: w.next });
        if (!r.error && r.turns) { out.push(...turnsOf(r.name, r.turns)); w.next = r.next; }
      }
      if (!token || !character || naming) return out;
      const r = await post<{ messages: Message[] }>('/api/poll', { token, character, seed });
      return out.concat(r.messages ?? []);
    },
  };
}
