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
 */
import { createGame, createWorldParts, newSave, GAP_LIMIT, type Game, type GameContext, type GameOptions, type Gap, type Player, type WorldParts } from './game.js';
import { createParser } from './grammar.js';
import type { Delta } from './deltas.js';
import type { Line } from './systems.js';
import { systemClock } from './clock.js';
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
  /** Send lines to another player: they see them with their next turn or poll. Dropped if they are gone. */
  send(to: string, lines: Line[]): void;
  /** Another online player's game context (a fight or a trade touches both sides). */
  ctx(id: string): GameContext | null;
  /** A small rate limit per player and kind of act (talk floods): true if allowed now. */
  allow(kind: string, perMinute: number): boolean;
}

export interface SharedOptions extends Omit<GameOptions, 'shared' | 'parser' | 'startFor' | 'peers'> {
  /** Make new starts for newcomers (on by default). */
  spreadStarts?: boolean;
}

export function createSharedWorld(save: WorldSave, opts: SharedOptions) {
  const clock = opts.clock ?? systemClock;
  const players: Record<string, Player> = structuredClone(save.players ?? {});
  const gaps: Gap[] = structuredClone(save.gaps ?? []);
  let parts: WorldParts;
  const startsOf = () => parts.store.propsOf('world:starts').map(([, v]) => v as { rx: number; ry: number });
  const sanctuary = new Set<string>();
  function noteSanctuary(rx: number, ry: number) {
    for (let dx = -SANCTUARY_RADIUS; dx <= SANCTUARY_RADIUS; dx++) for (let dy = -SANCTUARY_RADIUS; dy <= SANCTUARY_RADIUS; dy++) sanctuary.add(rx + dx + ',' + (ry + dy));
  }
  parts = createWorldParts(save.seed, save.deltas ?? [], { ...opts, clock, sanctuaries: (rx, ry) => sanctuary.has(rx + ',' + ry) });
  for (const s of startsOf()) noteSanctuary(s.rx, s.ry);
  const parser = createParser(opts.registry, parts.version);
  const games = new Map<string, Game>();
  const seen = new Map<string, number>();
  const inbox = new Map<string, Line[]>();
  const rates = new Map<string, number[]>();

  const shares = () => parts.version >= SHARED_V;
  const W = parts.W;
  const nameOf = (id: string) => parts.store.displayName(id) ?? players[id]?.name ?? 'someone';
  const isOnline = (id: string) => games.has(id) && clock.now() - (seen.get(id) ?? 0) < ONLINE_MS;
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
      online: () => [...games.keys()].filter((id) => id !== me && isOnline(id)).map(peerOf),
      here: () => {
        const k = mine().join(',');
        return [...games.keys()].filter((id) => id !== me && isOnline(id) && games.get(id)!.player.pos?.join(',') === k).map(peerOf);
      },
      near: (rooms) => {
        const [x, y, z] = mine();
        return [...games.keys()].filter((id) => {
          if (id === me || !isOnline(id)) return false;
          const p = games.get(id)!.player.pos!;
          return p[2] === z && Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) <= rooms;
        }).map(peerOf);
      },
      find: (name) => {
        const want = name.trim().toLowerCase();
        if (!want) return null;
        for (const id of new Set([...Object.keys(players), ...games.keys()])) if (nameOf(id).toLowerCase() === want) return id;
        return null;
      },
      isOnline,
      nameOf,
      send: (to, lines) => deliver(to, lines),
      ctx: (id) => (isOnline(id) ? games.get(id)!.ctx : null),
      allow: (kind, perMinute) => {
        const k = me + '\u0000' + kind, now = clock.now();
        const list = (rates.get(k) ?? []).filter((t) => now - t < 60_000);
        if (list.length >= perMinute) { rates.set(k, list); return false; }
        list.push(now);
        rates.set(k, list);
        return true;
      },
    };
  }

  function deliver(to: string, lines: Line[]): void {
    if (!isOnline(to) || !lines.length) return;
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
      });
      games.set(id, g);
    }
    if (name && g.player.woke && parts.store.displayName(id) !== name) {
      g.player.name = name;
      parts.store.record({ op: 'ident', player: id, name }, id, clock.now(), parts.version);
    }
    seen.set(id, clock.now());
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
  function command(id: string, input: string): { lines: Line[]; queries: string[] } {
    const g = games.get(id) ?? join(id);
    seen.set(id, clock.now());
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
  function watchers(k: string, not: string): string[] {
    return [...games.keys()].filter((o) => o !== not && isOnline(o) && games.get(o)!.player.pos?.join(',') === k);
  }
  function arrive(id: string, k: string, how: string) {
    for (const p of watchers(k, id)) deliver(p, [{ t: 'npc', s: nameOf(id) + ' ' + how }]);
  }

  /** Talk and news that reached a player since they last looked. Counts as being here. */
  function poll(id: string): Line[] {
    if (!games.has(id)) return [];
    seen.set(id, clock.now());
    const out = inbox.get(id) ?? [];
    inbox.delete(id);
    return out;
  }

  /** The world clock, once for everyone (the chronicle is the same whoever runs it). */
  function tick(): number {
    const g = games.values().next().value as Game | undefined;
    return g ? g.worldTick() : 0;
  }

  function save_(): WorldSave {
    for (const [id, g] of games) players[id] = structuredClone(g.player);
    if (gaps.length > GAP_LIMIT) gaps.splice(0, gaps.length - GAP_LIMIT);
    return { format: WORLD_FORMAT, seed: save.seed, deltas: parts.store.toJSON(), players: structuredClone(players), ...(gaps.length ? { gaps: structuredClone(gaps) } : {}) };
  }

  return {
    seed: save.seed, parts, store: parts.store, world: W, version: parts.version,
    join, leave, command, poll, tick, save: save_, isOnline, nameOf,
    game: (id: string) => games.get(id),
    /** Characters online now. */
    online: () => [...games.keys()].filter(isOnline),
    /** Every character who has ever played here. */
    characters: () => [...new Set([...Object.keys(players), ...games.keys()])],
    starts,
  };
}
export type SharedWorld = ReturnType<typeof createSharedWorld>;
