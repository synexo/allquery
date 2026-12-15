/**
 * A shared world (stage 7): one seed, one delta log, many players.
 *
 * Every player of a world plays a Game over the same WorldParts: the same
 * DeltaStore and the same generated world. The engine is single threaded, so
 * commands run one at a time in the order they arrive; a thing taken by one
 * player is gone for the next, a move whose `from` is stale is refused, and a
 * shop's shared stock can't be bought twice. The server is the referee: a
 * client sends words, never facts.
 *
 * Peers are how a game reaches the other players: who stands here, talk,
 * trade and fights. Talk itself is never saved; it goes to the inboxes of the
 * players who are online and in range, and they see it with their next turn or
 * the next time their client asks (`poll`). Letters are deltas, so they reach
 * players who are offline.
 *
 * Newcomers spread out (design: "Lawful starts"): the world's first start
 * takes newcomers until it is crowded, then a new lawful start opens in
 * country nobody has seen yet, and so on. A start region and its neighbours
 * are sanctuary from then on.
 *
 * Regions slow under load: when more commands arrive in one region than
 * LOAD_LIMIT in LOAD_WINDOW_MS, each player there must wait a little longer
 * between commands (time there runs slower for everyone in it), up to
 * LOAD_MAX_MS. Quiet regions are never slowed.
 *
 * What players leave lying around decays: a thing a player dropped that has lain
 * untouched for DECAY_DAYS world days (and is not in a home) is gone, by one
 * move to `decay`, so a busy world doesn't fill with litter. A player can leave
 * at most LITTER_LIMIT things lying in one region (systems/upkeep.ts).
 *
 * Operators can revert everything one player did in one step (`revertPlayer`);
 * later acts that rested on it (someone picking up what they dropped, money
 * they paid on) are reverted with it so the log still conserves.
 *
 * Erasure (engine/seal.ts): given a key ring, what players write that names
 * them is sealed under their own key; `erase` forgets a character, and once
 * the server has deleted their key, their words read as erased everywhere.
 */
import { createGame, createWorldParts, newSave, GAP_LIMIT, type Game, type GameContext, type GameOptions, type Gap, type Player, type WorldParts } from './game.js';
import { createParser } from './grammar.js';
import { revertCascade, type Delta } from './deltas.js';
import { seal, unseal, type KeyRing } from './seal.js';
import { realMsFor } from './clock.js';
import type { Line } from './systems.js';
import { worldClock, systemClock, type Clock } from './clock.js';
import { stream, int } from './streams.js';
import { REGION_SIZE, SANCTUARY_RADIUS } from './world.js';

export const WORLD_FORMAT = 'allquery-world/1';
/** Games at this version and later share worlds: presence, talk, parties, trade and opt-in fights. */
export const SHARED_V = 7;
/** Newcomers standing at one start before the world opens another. */
export const START_CROWD = 8;
/** A world never opens more starts than this. */
export const MAX_STARTS = 64;
/** A new start's region and every region this close to it must be unseen. */
export const START_CLEAR = SANCTUARY_RADIUS + 1;
/** A player who has neither acted nor asked for news this long (real ms) counts as gone. */
export const ONLINE_MS = 10 * 60 * 1000;
/** Lines kept for a player between turns (talk that arrives faster than they read is dropped, oldest first). */
export const INBOX_LIMIT = 200;
/** Regions slow under load: more than LOAD_LIMIT commands in LOAD_WINDOW_MS (real) makes each wait longer. */
export const LOAD_WINDOW_MS = 10_000, LOAD_LIMIT = 60, LOAD_STEP_MS = 100, LOAD_MAX_MS = 5_000;
/** World days a thing a player dropped lies untouched before it decays. */
export const DECAY_DAYS = 14;
/** What the public delta feed (`since`) leaves out: reports, aliases, letters and secret finds. */
export function isPublic(d: Delta): boolean {
  if (d.op === 'report' || d.op === 'alias') return false;
  if (d.op === 'set') {
    const x = d as Delta & { id: string; prop: string };
    if (x.prop === 'letter' || x.id.startsWith('mail:') || x.id.startsWith('post:')) return false;
  }
  if (d.op === 'spawn' && String((d as Delta & { source?: string }).source ?? '').startsWith('secret:')) return false;
  return true;
}

export interface WorldSave {
  format: typeof WORLD_FORMAT;
  seed: string;
  deltas: Delta[];
  /** Every character who has played here, by permanent id. */
  players: Record<string, Player>;
  gaps?: Gap[];
}

export function newWorldSave(seed: string): WorldSave {
  return { format: WORLD_FORMAT, seed, deltas: [], players: {} };
}

/** Another player, as a game sees them. */
export interface Peer {
  id: string;
  name: string;
  pos: [number, number, number];
}

/** What one player's game can know and do about the others. */
export interface Peers {
  /** Other players online now, anywhere in this world. */
  online(): Peer[];
  /** Other players online and standing in this room. */
  here(): Peer[];
  /** Other players online within this many rooms on the same level (shouts). */
  near(rooms: number): Peer[];
  /** A character who has played in this world, by display name (any case), online or not. */
  find(name: string): string | null;
  isOnline(id: string): boolean;
  /** A player's display name now. */
  nameOf(id: string): string;
  /**
   * Send lines to another player: they see them with their next turn or poll. Dropped if they are gone or
   * ignore you. With replyTo, their `reply` answers you.
   */
  send(to: string, lines: Line[], opts?: { replyTo?: boolean }): void;
  /** Another online player's game context (a fight or a trade touches both sides). */
  ctx(id: string): GameContext | null;
  /** A small rate limit per player and kind of act (talk floods): true if allowed now. */
  allow(kind: string, perMinute: number): boolean;
}

/**
 * Stage 8, region shards: this world is one shard of several, each a full copy of the log that runs the
 * commands of the players standing in its regions (engine/cluster.ts). The link tells it about players on
 * other shards and carries lines to them.
 */
export interface ClusterLink {
  /** This shard's number, counted from 0, and how many there are. */
  shard: number;
  shards: number;
  /** Players online on other shards, as last told: where they stand (interest management may leave far ones out). */
  remote(): Peer[];
  /** Names of every player online on another shard, near or far (who, tell). */
  remoteOnline(): { id: string; name: string }[];
  /** Hand lines to a player on another shard. */
  send(to: string, lines: Line[], from: string, replyTo: boolean): void;
}

export interface SharedOptions extends Omit<GameOptions, 'shared' | 'parser' | 'startFor' | 'peers'> {
  /** Make new starts for newcomers (on by default). */
  spreadStarts?: boolean;
  /** Real time, for who is online, rate limits and load; by default the given clock, or the system's (engine/clock.ts). */
  realClock?: Clock;
  /** Each person's key (engine/seal.ts): with it, what players write about themselves is sealed and erasable. */
  keys?: KeyRing;
  /** Let regions slow under load (on by default; tests of many players in one room turn it off). */
  slowUnderLoad?: boolean;
  /** Stage 8: commands a region may take in LOAD_WINDOW_MS before it slows (its compute budget, sized to its server). */
  loadLimit?: () => number;
  /** Stage 8: one shard of several. */
  cluster?: ClusterLink;
}

export function createSharedWorld(save: WorldSave, opts: SharedOptions) {
  const clock = opts.clock ?? worldClock;
  /** Real time, for who is online, rate limits and load (the world clock runs faster than it). */
  const real = opts.realClock ?? (opts.clock ? opts.clock : systemClock);
  const players: Record<string, Player> = structuredClone(save.players ?? {});
  const gaps: Gap[] = structuredClone(save.gaps ?? []);
  let parts: WorldParts;
  const startsOf = () => parts.store.propsOf('world:starts').map(([, v]) => v as { rx: number; ry: number });
  const sanctuary = new Set<string>();
  function noteSanctuary(rx: number, ry: number) {
    for (let dx = -SANCTUARY_RADIUS; dx <= SANCTUARY_RADIUS; dx++) for (let dy = -SANCTUARY_RADIUS; dy <= SANCTUARY_RADIUS; dy++) sanctuary.add(rx + dx + ',' + (ry + dy));
  }
  parts = createWorldParts(save.seed, save.deltas ?? [], { ...opts, clock, sanctuaries: (rx, ry) => sanctuary.has(rx + ',' + ry) });
  const cluster = opts.cluster;
  if (cluster) parts.store.stripe = { of: cluster.shards + 1, at: cluster.shard };
  for (const s of startsOf()) noteSanctuary(s.rx, s.ry);
  const keys = opts.keys;
  const useSeals = () => keys && parts.store.useSeals((person, nonce, text) => { const k = keys.get(person); return k ? seal(k, person, nonce, text) : text; }, (t) => unseal(keys, t));
  useSeals();
  const parser = createParser(opts.registry, parts.version);
  const games = new Map<string, Game>();
  const seen = new Map<string, number>();
  const inbox = new Map<string, Line[]>();
  const rates = new Map<string, number[]>();

  const shares = () => parts.version >= SHARED_V;
  const W = parts.W;
  const nameOf = (id: string) => parts.store.displayName(id) ?? players[id]?.name ?? 'someone';
  const localOnline = (id: string) => games.has(id) && real.now() - (seen.get(id) ?? 0) < ONLINE_MS;
  const isOnline = (id: string) => localOnline(id) || (!!cluster && cluster.remoteOnline().some((p) => p.id === id));
  const peerOf = (id: string): Peer => ({ id, name: nameOf(id), pos: [...games.get(id)!.player.pos!] as [number, number, number] });

  // ---- lawful starts, spread over the world ----
  /** Every start, the world's first included, as a room. */
  function starts(): [number, number, number][] {
    return [W.start(), ...startsOf().map((s) => W.startIn(s.rx, s.ry))];
  }
  function crowdAt(p: [number, number, number]): number {
    const [rx, ry] = W.regionCoords(p[0], p[1]);
    let n = 0;
    for (const id of games.keys()) {
      if (!isOnline(id)) continue;
      const q = games.get(id)!.player.pos;
      if (!q) continue;
      const [qx, qy] = W.regionCoords(q[0], q[1]);
      if (Math.max(Math.abs(qx - rx), Math.abs(qy - ry)) <= SANCTUARY_RADIUS) n++;
    }
    // newcomers on other shards (the world tells a shard of those standing in a sanctuary when someone new wakes)
    if (cluster) for (const q of cluster.remote()) {
      if (games.has(q.id) || !Number.isFinite(q.pos[0])) continue;
      const [qx, qy] = W.regionCoords(q.pos[0], q.pos[1]);
      if (Math.max(Math.abs(qx - rx), Math.abs(qy - ry)) <= SANCTUARY_RADIUS) n++;
    }
    return n;
  }
  /** A new start in country nobody has seen (no region within START_CLEAR of it is pinned), or null. */
  function openStart(): [number, number, number] | null {
    const n = startsOf().length + 1;
    if (n >= MAX_STARTS) return null;
    const [srx, sry] = W.regionCoords(...(W.start().slice(0, 2) as [number, number]));
    const r = stream(W.S, 'starts', n, 'place');
    const reach = 6 + 2 * n;
    for (let tries = 0; tries < 40; tries++) {
      const dx = int(r, -reach, reach), dy = int(r, -reach, reach);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) continue;
      const rx = srx + dx, ry = sry + dy;
      if (Math.abs(rx * REGION_SIZE) >= 1 << 20 || Math.abs(ry * REGION_SIZE) >= 1 << 20) continue;
      let clear = true;
      for (let ax = -START_CLEAR; ax <= START_CLEAR && clear; ax++) for (let ay = -START_CLEAR; ay <= START_CLEAR; ay++) {
        const id = rx + ax + ',' + (ry + ay);
        if (parts.store.pinned(id) !== undefined || sanctuary.has(id)) { clear = false; break; }
      }
      if (!clear) continue;
      parts.store.record({ op: 'set', id: 'world:starts', prop: String(n), value: { rx, ry } }, 'world', clock.now(), parts.version);
      noteSanctuary(rx, ry);
      return W.startIn(rx, ry);
    }
    return null;
  }
  /** Where a newcomer first wakes: the least crowded start, or a new one when every start is crowded. */
  function startFor(): [number, number, number] {
    if (!shares() || opts.spreadStarts === false) return W.start();
    const all = starts().map((p) => ({ p, n: crowdAt(p) }));
    const best = all.reduce((a, b) => (b.n < a.n ? b : a));
    if (best.n < START_CROWD) return best.p;
    return openStart() ?? best.p;
  }

  // ---- peers ----
  function peersFor(me: string): Peers {
    const mine = () => games.get(me)!.player.pos!;
    return {
      online: () => {
        const local = [...games.keys()].filter((id) => id !== me && localOnline(id) && games.get(id)!.player.pos).map(peerOf);
        if (!cluster) return local;
        const where = new Map(cluster.remote().map((p) => [p.id, p.pos] as const));
        return local.concat(cluster.remoteOnline().filter((p) => p.id !== me && !games.has(p.id)).map((p) => ({ id: p.id, name: p.name, pos: where.get(p.id) ?? [NaN, NaN, NaN] as [number, number, number] })));
      },
      here: () => {
        const k = mine().join(',');
        return [...games.keys()].filter((id) => id !== me && localOnline(id) && games.get(id)!.player.pos?.join(',') === k).map(peerOf)
          .concat(remoteNear(me, mine(), 0));
      },
      near: (rooms) => {
        const [x, y, z] = mine();
        return [...games.keys()].filter((id) => {
          if (id === me || !localOnline(id)) return false;
          const p = games.get(id)!.player.pos;
          return !!p && p[2] === z && Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) <= rooms;
        }).map(peerOf).concat(remoteNear(me, mine(), rooms));
      },
      find: (name) => {
        const want = name.trim().toLowerCase();
        if (!want) return null;
        for (const id of new Set([...Object.keys(players), ...games.keys(), ...(cluster ? cluster.remoteOnline().map((p) => p.id) : [])])) if (nameOf(id).toLowerCase() === want) return id;
        return null;
      },
      isOnline,
      nameOf,
      send: (to, lines, o) => deliver(to, lines, me, !!o?.replyTo),
      ctx: (id) => (localOnline(id) ? games.get(id)!.ctx : null),
      allow: (kind, perMinute) => {
        const k = me + '\u0000' + kind, now = real.now();
        const list = (rates.get(k) ?? []).filter((t) => now - t < 60_000);
        if (list.length >= perMinute) { rates.set(k, list); return false; }
        list.push(now);
        rates.set(k, list);
        return true;
      },
    };
  }

  /** Players on other shards within this many rooms (0: in this room). */
  function remoteNear(me: string, [x, y, z]: [number, number, number], rooms: number): Peer[] {
    if (!cluster) return [];
    return cluster.remote().filter((p) => p.id !== me && !games.has(p.id) && p.pos[2] === z && Math.max(Math.abs(p.pos[0] - x), Math.abs(p.pos[1] - y)) <= rooms);
  }

  /** Lines for a player: their inbox here, or their shard. A player who ignores the sender never gets them. */
  function deliver(to: string, lines: Line[], from?: string, replyTo = false): void {
    if (!lines.length) return;
    if (!localOnline(to)) {
      if (cluster && from && isOnline(to)) cluster.send(to, lines, from, replyTo);
      return;
    }
    const g = games.get(to)!;
    if (from && g.player.ignores?.includes(from)) return;
    if (replyTo && from) g.player.replyTo = from;
    const box = inbox.get(to) ?? [];
    box.push(...lines);
    if (box.length > INBOX_LIMIT) box.splice(0, box.length - INBOX_LIMIT);
    inbox.set(to, box);
  }

  // ---- joining and playing ----
  /** Bring a character into this world (made fresh the first time). Writes their display name if it changed. */
  function join(id: string, name?: string): Game {
    let g = games.get(id);
    if (!g) {
      const p = players[id] ?? newSave(save.seed, id, name).player;
      if (name) p.name = name;
      g = createGame({ format: newSave(save.seed, id).format, seed: save.seed, player: p, deltas: [] }, {
        ...opts, clock, shared: parts, parser, gaps, peers: peersFor(id), startFor,
        // with shards, the world itself writes the day's history (engine/cluster.ts); shards read it when it arrives
        ...(cluster ? { worldTicks: false } : {}),
      });
      games.set(id, g);
    }
    if (name && g.player.woke && parts.store.displayName(id) !== name) {
      g.player.name = name;
      parts.store.record({ op: 'ident', player: id, name }, id, clock.now(), parts.version);
    }
    seen.set(id, real.now());
    return g;
  }

  /** A player leaves (logs out): they stop hearing talk and others see them go. */
  function leave(id: string): void {
    const g = games.get(id);
    if (!g) return;
    players[id] = structuredClone(g.player);
    if (shares() && g.player.woke) for (const p of peersFor(id).here()) deliver(p.id, [{ t: 'dim', s: nameOf(id) + ' fades from the world for now.' }]);
    games.delete(id);
    seen.delete(id);
    inbox.delete(id);
  }

  /** Run one player's command. Others in the rooms they left and entered see them come and go. */
  function command(id: string, input: string): { lines: Line[]; queries: string[]; wait?: number } {
    const g = games.get(id) ?? join(id);
    seen.set(id, real.now());
    const slow = g.player.woke ? slowed(id, g.player.pos!) : 0;
    if (slow > 0) return { lines: [{ t: 'dim', s: 'So many are here that everything takes longer. Wait a moment.' }], queries: [], wait: slow };
    const before = g.player.woke ? g.player.pos!.join(',') : null;
    const r = g.command(input);
    if (shares()) {
      const after = g.player.pos!.join(',');
      if (before === null && g.player.woke) arrive(id, after, 'wakes nearby.');
      else if (before !== null && before !== after) {
        for (const p of watchers(before, id)) deliver(p, [{ t: 'dim', s: nameOf(id) + ' leaves.' }]);
        arrive(id, after, 'arrives.');
      }
    }
    const waiting = inbox.get(id) ?? [];
    inbox.delete(id);
    return { lines: waiting.concat(r.lines), queries: r.queries };
  }
  // ---- load: busy regions slow down ----
  const load = new Map<string, number[]>();
  const nextAt = new Map<string, number>();
  /** How long this player must still wait before their next command here (0 = now), counting this one if not. */
  function slowed(id: string, pos: [number, number, number]): number {
    if (opts.slowUnderLoad === false) return 0;
    const now = real.now();
    const wait = (nextAt.get(id) ?? 0) - now;
    if (wait > 0) return wait;
    const r = W.regionCoords(pos[0], pos[1]).join(',');
    const recent = (load.get(r) ?? []).filter((t) => now - t < LOAD_WINDOW_MS);
    recent.push(now);
    load.set(r, recent);
    const over = recent.length - (opts.loadLimit?.() ?? LOAD_LIMIT);
    if (over > 0) nextAt.set(id, now + Math.min(LOAD_MAX_MS, over * LOAD_STEP_MS));
    return 0;
  }
  /** Regions that took a command in the last LOAD_WINDOW_MS (they share this server's compute). */
  function activeRegions(): number {
    const now = real.now();
    let n = 0;
    for (const [k, ts] of load) { const recent = ts.filter((t) => now - t < LOAD_WINDOW_MS); if (recent.length) n++; else load.delete(k); }
    return n;
  }
  /** How busy a region is now: commands in the last LOAD_WINDOW_MS. */
  function loadAt(rx: number, ry: number): number {
    const now = real.now();
    return (load.get(rx + ',' + ry) ?? []).filter((t) => now - t < LOAD_WINDOW_MS).length;
  }

  // ---- decay of what players leave lying around ----
  function decay(): number {
    const store = parts.store, now = clock.now(), old = realMsFor(DECAY_DAYS * 24 * 60);
    const last = new Map<string, Delta>();
    for (const d of store.log) if (d.op === 'move') last.set((d as Delta & { id: string }).id, d);
    const homes = new Set<string>();
    for (const [id, d] of last) if (id.startsWith('build:') && store.prop(id, 'owner')) homes.add((d as Delta & { to: string }).to);
    for (const d of store.log) if (d.op === 'spawn' && (d as Delta & { id: string }).id.startsWith('build:')) homes.add((d as Delta & { at: string }).at);
    let n = 0;
    for (const [id, d] of last) {
      const m = d as Delta & { id: string; to: string };
      if (!/^-?\d+,-?\d+,-?\d+$/.test(m.to) || homes.has(m.to) || store.locationOf(id) !== m.to) continue;
      const by = d.by ?? '';
      if (id.startsWith('build:') || id.startsWith('construct:') || (!players[by] && !games.has(by))) continue;
      if (now - (d.t ?? now) < old) continue;
      try { store.record({ op: 'move', id, from: m.to, to: 'decay' }, 'world', now, parts.version); n++; } catch { /* moved meanwhile */ }
    }
    return n;
  }

  // ---- operators ----
  /**
   * Revert everything one player did (a griefer's spree), and whatever later rested on it, in one step.
   * Region pins and display names stay. Returns how many deltas were reverted, and how many of them were
   * other players' acts that had to go with it.
   */
  function revertPlayer(pid: string, operator: string, reason: string): { reverted: number; others: number } {
    const store = parts.store;
    const mine = store.log.filter((d) => d.by === pid && d.did && d.op !== 'pin' && d.op !== 'revert' && d.op !== 'ident').map((d) => d.did!);
    const all = revertCascade(store.log, mine);
    const by = new Map(store.log.map((d) => [d.did, d.by] as const));
    const done = store.revertAll(all, 'op:' + operator, clock.now(), parts.version, reason);
    return { reverted: done.length, others: done.filter((x) => by.get(x) !== pid).length };
  }
  /** Forget a character in this world (erasure). Their key must already be gone from the key ring. */
  function erase(pid: string): void {
    leave(pid);
    delete players[pid];
    useSeals();
  }
  /** The public deltas from this position in the log on (sync for clients and other servers). */
  function since(n: number): { next: number; deltas: Delta[] } {
    const log = parts.store.log;
    return { next: log.length, deltas: log.slice(Math.max(0, n)).filter(isPublic) };
  }

  function watchers(k: string, not: string): string[] {
    return [...games.keys()].filter((o) => o !== not && isOnline(o) && games.get(o)!.player.pos?.join(',') === k);
  }
  function arrive(id: string, k: string, how: string) {
    for (const p of watchers(k, id)) deliver(p, [{ t: 'npc', s: nameOf(id) + ' ' + how }]);
  }

  /** Talk and news that reached a player since they last looked. Counts as being here. */
  function poll(id: string): Line[] {
    if (!games.has(id)) return [];
    seen.set(id, real.now());
    const out = inbox.get(id) ?? [];
    inbox.delete(id);
    return out;
  }

  /** The world clock, once for everyone (the chronicle is the same whoever runs it). */
  let clockGame: Game | null = null;
  function tick(): number {
    // any game reads the same chronicle; with nobody here a game of no one keeps the clock
    const g = (games.values().next().value as Game | undefined)
      ?? (clockGame ??= createGame({ format: newSave(save.seed, 'world:clock').format, seed: save.seed, player: newSave(save.seed, 'world:clock').player, deltas: [] }, { ...opts, clock, shared: parts, parser, gaps: [], startFor }));
    const n = g.worldTick();
    return n + (shares() ? decay() : 0);
  }

  // ---- stage 8: shards ----
  /** A player moves to another shard: their state, taken off this one quietly (no one here sees them go). */
  function handOff(id: string): Player | null {
    const g = games.get(id);
    const p = g ? structuredClone(g.player) : players[id] ? structuredClone(players[id]!) : null;
    games.delete(id); seen.delete(id); inbox.delete(id);
    if (p) players[id] = p;
    return p;
  }
  /** A player arrives from another shard with their state (and anything waiting for them). */
  function takeOver(id: string, p: Player, waiting: Line[] = []): Game {
    games.delete(id);
    players[id] = structuredClone(p);
    const g = join(id);
    if (waiting.length) inbox.set(id, waiting.slice(-INBOX_LIMIT));
    return g;
  }
  /** Deltas another shard wrote, already accepted by the world: add them (all or none). */
  function ingest(ds: readonly Delta[]): void {
    const r = parts.store.appendAll(ds);
    if (!r.ok) throw new Error('A shard could not take deltas the world accepted: ' + r.reason);
    for (const d of ds) if (d.op === 'set' && (d as Delta & { id: string }).id === 'world:starts') {
      const v = (d as Delta & { value: { rx: number; ry: number } }).value;
      noteSanctuary(v.rx, v.ry);
    }
  }
  /** Lines from a player on another shard. */
  function deliverFrom(to: string, lines: Line[], from: string, replyTo: boolean): void { deliver(to, lines, from, replyTo); }
  /** The world keeps a player's latest state while a shard runs them (for saves and the next hand-off). */
  function remember(id: string, p: Player): void { players[id] = structuredClone(p); }
  /** A player's last known state. */
  function playerState(id: string): Player | null { const g = games.get(id); return g ? g.player : players[id] ?? null; }
  /** Who is waiting for news here (their inboxes), to carry over when this copy is rebuilt. */
  function inboxes(): Record<string, Line[]> { return Object.fromEntries(inbox); }

  function save_(): WorldSave {
    for (const [id, g] of games) players[id] = structuredClone(g.player);
    if (gaps.length > GAP_LIMIT) gaps.splice(0, gaps.length - GAP_LIMIT);
    return { format: WORLD_FORMAT, seed: save.seed, deltas: parts.store.toJSON(), players: structuredClone(players), ...(gaps.length ? { gaps: structuredClone(gaps) } : {}) };
  }

  return {
    seed: save.seed, parts, store: parts.store, world: W, version: parts.version,
    join, leave, command, poll, tick, save: save_, isOnline, nameOf, revertPlayer, erase, since, decay, loadAt, activeRegions,
    handOff, takeOver, ingest, deliverFrom, inboxes, remember, playerState, gaps: () => gaps,
    /** Characters this copy runs now (online or not yet timed out). */
    hosted: () => [...games.keys()],
    game: (id: string) => games.get(id),
    /** Characters online now. */
    online: () => [...games.keys()].filter(isOnline),
    /** Every character who has ever played here. */
    characters: () => [...new Set([...Object.keys(players), ...games.keys()])],
    starts,
  };
}
export type SharedWorld = ReturnType<typeof createSharedWorld>;
