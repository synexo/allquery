/**
 * Region shards (stage 8): one shared world run by several servers at once.
 *
 * The world keeps one log, the authoritative one (`createCluster`). Each shard
 * (`createShard`) holds a full copy of it and runs the commands of the players
 * standing in its regions; regions go to shards in blocks of SHARD_BLOCK by a
 * hash (`shardOf`), so most walks stay on one shard and a room is always on
 * exactly one. A shard runs a command on its copy and sends the deltas it wrote
 * back as one batch. The world accepts the batch only if it still fits what
 * has been written since the shard last caught up (optimistic concurrency):
 *
 *   - every move still starts where the thing is, nothing spawns twice, no
 *     account overdraws, no key written once is written again (DeltaStore.appendAll);
 *   - no delta written meanwhile wrote the same prop, room text or event
 *     (`writeKeys`), so the batch commutes with everything since: every copy
 *     ends up the same whatever order the batches reach it in.
 *
 * An accepted batch goes to every other shard; a refused one is dropped (the
 * shard rebuilds its copy without it) and the command runs again on the newer
 * state. Players who walk into another shard's regions are handed over with
 * their state and their unread news. Talk to a player on another shard goes
 * through the world. The world itself writes what nobody's turn writes: the
 * day's history and decay.
 *
 * Interest management: a shard is told about players on other shards only if
 * they stand within INTEREST_ROOMS of the player acting (shouts and `who here`
 * need no more), plus the names of everyone online (`who`, `tell`).
 *
 * Transport-free: a shard is a message handler, so it runs in a worker thread
 * on the server (server/shard-worker.ts) or in the same thread in tests, and the
 * world talks to it through a ShardTransport.
 */
import { createSharedWorld, ONLINE_MS, type ClusterLink, type Peer, type SharedOptions, type SharedWorld, type WorldSave } from './shared.js';
import { messagesFor, statusOf } from './session.js';
import { h32 } from './hash.js';
import { REGION_SIZE } from './world.js';
import type { Delta } from './deltas.js';
import type { Line } from './systems.js';
import type { Player } from './game.js';
import type { Message, Status } from './protocol.js';

/** Regions go to shards in square blocks this many regions wide (two realms). */
export const SHARD_BLOCK = 8;
/** Players on other shards a shard hears of: those within this many rooms of the player acting. */
export const INTEREST_ROOMS = 3 * REGION_SIZE;
/** Times a refused command runs again on newer state before the player is told to try again. */
export const RETRIES = 4;

/** The shard that runs a room (players who haven't woken yet start on shard 0). */
export function shardOf(pos: readonly number[] | null | undefined, shards: number, block = SHARD_BLOCK): number {
  if (!pos || shards <= 1) return 0;
  const bx = Math.floor(Math.floor(pos[0]! / REGION_SIZE) / block), by = Math.floor(Math.floor(pos[1]! / REGION_SIZE) / block);
  return h32('shard:' + bx + ',' + by, 0) % shards;
}

/**
 * What a delta writes that another shard's delta must not also write at the same time: a prop, the text of a
 * room (carvings and names are shown in order) or an event. Moves, spawns and money are checked by
 * DeltaStore.appendAll; a revert or moderation clashes with everything.
 */
export function writeKeys(d: Delta): string[] {
  const m = d as unknown as Record<string, unknown>;
  switch (d.op) {
    case 'set': return ['p|' + String(m.id) + '|' + String(m.prop)];
    case 'carve': return ['c|' + String(m.at)];
    case 'name': return ['n|' + String(m.at)];
    case 'event': return ['e|' + String(m.event)];
    case 'revert': case 'moderate': return ['*'];
    default: return [];
  }
}
export function clashes(since: readonly Delta[], batch: readonly Delta[]): string | null {
  if (!since.length || !batch.length) return null;
  const mine = new Set(batch.flatMap(writeKeys));
  for (const d of since) for (const k of writeKeys(d)) if (k === '*' || mine.has('*') || mine.has(k)) return k;
  return null;
}

// ---- messages between the world and a shard ----
export interface Presence { remote: Peer[]; online: { id: string; name: string }[] }
export type ShardMsg =
  | ({ t: 'cmd'; pid: string; name?: string; input: string; player?: Player | null } & Presence)
  | { t: 'ack' } | { t: 'reject' }
  | { t: 'ingest'; deltas: Delta[] }
  | { t: 'handoff'; pid: string }
  | { t: 'take'; pid: string; player: Player; waiting: Line[] }
  | { t: 'deliver'; to: string; lines: Line[]; from: string; replyTo: boolean }
  | { t: 'poll'; pid: string }
  | { t: 'leave'; pid: string }
  | { t: 'key'; pid: string; key: string | null }
  | { t: 'stats' };
export interface CmdReply {
  messages: Message[]; meta: Line[]; status: Status; queries: string[]; wait?: number;
  deltas: Delta[]; player: Player; outbox: { to: string; lines: Line[]; from: string; replyTo: boolean }[];
  ms: number;
}
export interface ShardStats { shard: number; hosted: number; log: number; commands: number; rebuilds: number; avgMs: number }

/** How the world reaches a shard: `request` waits for the answer; `post` doesn't. Both keep their order. */
export interface ShardTransport {
  request<T = unknown>(msg: ShardMsg): Promise<T>;
  post(msg: ShardMsg): void;
}

/** A shard's world options: everything but the link and the save, which the shard makes itself. */
export type ShardWorldOptions = Omit<SharedOptions, 'cluster' | 'keys'>;

const hex = (s: string) => Uint8Array.from(s.match(/../g)?.map((b) => parseInt(b, 16)) ?? []);

/**
 * One shard: a copy of the world's log that runs its own players' commands. `handle` takes one message at a
 * time, in the order they were sent.
 */
export function createShard(init: { save: WorldSave; shard: number; shards: number; keys: Record<string, string> }, opts: ShardWorldOptions) {
  const keys = new Map(Object.entries(init.keys).map(([id, k]) => [id, hex(k)] as const));
  let presence: Presence = { remote: [], online: [] };
  let outbox: CmdReply['outbox'] = [];
  const link: ClusterLink = {
    shard: init.shard, shards: init.shards,
    remote: () => presence.remote,
    remoteOnline: () => presence.online,
    send: (to, lines, from, replyTo) => { outbox.push({ to, lines, from, replyTo }); },
  };
  const make = (save: WorldSave) => createSharedWorld(save, { ...opts, cluster: link, keys: { get: (id) => keys.get(id) } });
  let w: SharedWorld = make(init.save);
  /** The batch the world hasn't answered yet, and what arrived meanwhile. */
  let pending: { n0: number; pid: string; before: Player | null } | null = null;
  let held: Delta[][] = [];
  let commands = 0, rebuilds = 0, ms = 0;

  function rebuild(cut: number, pid: string | null, before: Player | null) {
    // a new copy from the log without the refused batch; everyone hosted here comes along as they were
    const hosted = w.hosted().map((id) => ({ id, p: id === pid ? before : structuredClone(w.playerState(id)) }));
    const boxes = w.inboxes();
    const save = w.save();
    save.deltas = w.store.log.slice(0, cut);
    for (const h of hosted) if (h.p) save.players[h.id] = h.p; else delete save.players[h.id];
    w = make(save);
    for (const h of hosted) if (h.p) w.takeOver(h.id, h.p, boxes[h.id] ?? []);
    rebuilds++;
  }
  function settle(ok: boolean) {
    if (!pending) return;
    if (!ok) rebuild(pending.n0, pending.pid, pending.before);
    pending = null;
    for (const ds of held) w.ingest(ds);
    held = [];
  }

  function handle(msg: ShardMsg): unknown {
    switch (msg.t) {
      case 'cmd': {
        if (pending) throw new Error('A shard got a command before the world answered the last one.');
        const t0 = Date.now();
        presence = { remote: msg.remote, online: msg.online };
        outbox = [];
        const n0 = w.store.log.length;
        let g = w.game(msg.pid);
        const before = g ? structuredClone(g.player) : msg.player ? structuredClone(msg.player) : null;
        if (!g && msg.player) g = w.takeOver(msg.pid, msg.player);
        if (!g) g = w.join(msg.pid, msg.name);
        else if (msg.name && msg.name !== g.player.name) w.join(msg.pid, msg.name);
        const r = w.command(msg.pid, msg.input);
        g = w.game(msg.pid)!;
        const view = messagesFor(g, r.lines);
        const deltas = w.store.log.slice(n0);
        pending = { n0, pid: msg.pid, before };
        commands++;
        const took = Date.now() - t0;
        ms = ms ? ms * 0.95 + took * 0.05 : took;
        return { ...view, status: statusOf(g), queries: r.queries, ...(r.wait ? { wait: r.wait } : {}), deltas, player: structuredClone(g.player), outbox, ms: took } satisfies CmdReply;
      }
      case 'ack': settle(true); return null;
      case 'reject': settle(false); return null;
      case 'ingest':
        if (pending) held.push(msg.deltas); else w.ingest(msg.deltas);
        return null;
      case 'handoff': {
        const waiting = w.inboxes()[msg.pid] ?? [];
        return { player: w.handOff(msg.pid), waiting };
      }
      case 'take': w.takeOver(msg.pid, msg.player, msg.waiting); return null;
      case 'deliver': w.deliverFrom(msg.to, msg.lines, msg.from, msg.replyTo); return null;
      case 'poll': {
        const g = w.game(msg.pid);
        if (!g) return { messages: [] };
        return { messages: messagesFor(g, w.poll(msg.pid)).messages };
      }
      case 'leave': {
        const g = w.game(msg.pid);
        const p = g ? structuredClone(g.player) : null;
        w.leave(msg.pid);
        return { player: p };
      }
      case 'key':
        if (msg.key) keys.set(msg.pid, hex(msg.key));
        else { keys.delete(msg.pid); w.erase(msg.pid); }
        return null;
      case 'stats': return { shard: init.shard, hosted: w.hosted().length, log: w.store.log.length, commands, rebuilds, avgMs: ms } satisfies ShardStats;
    }
  }
  return { handle, world: () => w };
}
export type Shard = ReturnType<typeof createShard>;

/** A shard in the same thread (tests, and a server with one core): messages run in order, one at a time. */
export function localTransport(shard: Shard): ShardTransport {
  let last: Promise<unknown> = Promise.resolve();
  const run = (msg: ShardMsg) => (last = last.then(() => shard.handle(structuredClone(msg)), () => shard.handle(structuredClone(msg))));
  return {
    request: <T>(msg: ShardMsg) => run(msg).then((r) => structuredClone(r) as T),
    post: (msg) => { run(msg).catch(() => { /* reported by the next request */ }); },
  };
}

/** One lock: run jobs one after another. */
function queue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(job: () => Promise<T>): Promise<T> => {
    const p = last.then(job, job);
    last = p.catch(() => undefined);
    return p;
  };
}

export interface TurnView { messages: Message[]; meta: Line[]; status: Status; queries: string[]; wait?: number }

/**
 * The world: the authoritative log, the players' latest state, who stands where, and the shards that run
 * them. Its methods mirror a SharedWorld's, but return promises and finished messages.
 */
export function createCluster(save: WorldSave, opts: SharedOptions, shards: ShardTransport[], how: { block?: number } = {}) {
  const n = shards.length;
  const shardFor = (pos: readonly number[] | null | undefined) => shardOf(pos, n, how.block);
  const clock = opts.clock!;
  const world = createSharedWorld(save, { ...opts, cluster: undefined });
  // the world writes in the last stripe of delta ids, each shard in its own (so ids never collide)
  world.store.stripe = { of: n + 1, at: n };
  /** Where each player is run, and what the others know of them. */
  const at = new Map<string, { shard: number; name: string; pos: [number, number, number] | null; seen: number }>();
  const lockShard = Array.from({ length: n }, queue);
  const lockPlayer = new Map<string, ReturnType<typeof queue>>();
  const forPlayer = (pid: string) => { let q = lockPlayer.get(pid); if (!q) lockPlayer.set(pid, (q = queue())); return q; };
  let refused = 0, accepted = 0;

  const online = (id: string) => { const a = at.get(id); return !!a && clock.now() - a.seen < ONLINE_MS; };
  function presence(pid: string, shard: number): Presence {
    const me = at.get(pid)?.pos;
    const remote: Peer[] = [], names: { id: string; name: string }[] = [];
    for (const [id, a] of at) {
      if (id === pid || a.shard === shard || !online(id)) continue;
      names.push({ id, name: a.name });
      if (!a.pos) continue;
      // near the player acting; or, for someone not yet awake, anyone standing at a start (they decide where newcomers wake)
      const near = me ? a.pos[2] === me[2] && Math.max(Math.abs(a.pos[0] - me[0]), Math.abs(a.pos[1] - me[1])) <= INTEREST_ROOMS
        : world.world.lawAt(a.pos[0], a.pos[1]) === 'sanctuary';
      if (near) remote.push({ id, name: a.name, pos: a.pos });
    }
    return { remote, online: names };
  }
  /** Send what the world wrote to every shard but one, in the order it was written. */
  function spread(deltas: Delta[], except = -1) {
    if (deltas.length) shards.forEach((s, i) => { if (i !== except) s.post({ t: 'ingest', deltas }); });
  }

  async function run(pid: string, input: string, name?: string): Promise<TurnView> {
    return forPlayer(pid)(async () => {
      const where = at.get(pid);
      const shard = where?.shard ?? shardFor(world.playerState(pid)?.pos);
      let r: CmdReply | null = null;
      for (let attempt = 0; attempt < RETRIES && !r; attempt++) {
        r = await lockShard[shard]!(async () => {
          const base = world.store.log.length;
          const known = at.get(pid)?.shard === shard;
          const reply = await shards[shard]!.request<CmdReply>({ t: 'cmd', pid, input, ...(name ? { name } : {}), ...(known ? {} : { player: world.playerState(pid) }), ...presence(pid, shard) });
          const clash = clashes(world.store.log.slice(base), reply.deltas);
          const ok = !clash && world.store.appendAll(reply.deltas).ok;
          if (!ok) { refused++; shards[shard]!.post({ t: 'reject' }); return null; }
          accepted++;
          shards[shard]!.post({ t: 'ack' });
          spread(reply.deltas, shard);
          return reply;
        });
        if (!r) at.set(pid, { ...(at.get(pid) ?? { name: name ?? world.nameOf(pid), pos: null }), shard, seen: clock.now() });
      }
      if (!r) {
        return { messages: [{ kind: 'text', style: 'dim', text: 'The world shifted as you moved. Try that again.' }], meta: [], status: (await statusNow(pid, shard)), queries: [] };
      }
      world.remember(pid, r.player);
      at.set(pid, { shard, name: world.nameOf(pid), pos: r.player.pos ? [...r.player.pos] as [number, number, number] : null, seen: clock.now() });
      for (const o of r.outbox) { const a = at.get(o.to); if (a) shards[a.shard]!.post({ t: 'deliver', ...o }); }
      // walked into another shard's regions: hand them over with their unread news
      const next = shardFor(r.player.pos);
      if (next !== shard) {
        const h = await lockShard[shard]!(() => shards[shard]!.request<{ player: Player | null; waiting: Line[] }>({ t: 'handoff', pid }));
        const p = h.player ?? r.player;
        await lockShard[next]!(() => shards[next]!.request({ t: 'take', pid, player: p, waiting: h.waiting }));
        world.remember(pid, p);
        at.get(pid)!.shard = next;
      }
      return { messages: r.messages, meta: r.meta, status: r.status, queries: r.queries, ...(r.wait ? { wait: r.wait } : {}) };
    });
  }
  async function statusNow(pid: string, _shard: number): Promise<Status> {
    const p = world.playerState(pid);
    const pos = p?.pos ?? [0, 0, 0];
    return { seed: save.seed, region: '', x: pos[0], y: pos[1], z: pos[2], v: world.version, changes: world.store.changeCount(), woke: !!p?.woke, law: '', hour: 0 };
  }

  return {
    seed: save.seed, world, store: world.store, version: world.version, shards: n,
    /** A player comes into the world (or back): their first look. */
    join: (pid: string, name: string) => run(pid, 'look', name),
    command: (pid: string, input: string) => run(pid, input),
    async poll(pid: string): Promise<Message[]> {
      const a = at.get(pid);
      if (!a) return [];
      a.seen = clock.now();
      return (await shards[a.shard]!.request<{ messages: Message[] }>({ t: 'poll', pid })).messages;
    },
    async leave(pid: string): Promise<void> {
      const a = at.get(pid);
      if (!a) return;
      await forPlayer(pid)(async () => {
        const r = await lockShard[a.shard]!(() => shards[a.shard]!.request<{ player: Player | null }>({ t: 'leave', pid }));
        if (r.player) world.remember(pid, r.player);
        at.delete(pid);
      });
    },
    /** The world clock and decay, written by the world itself and sent to every shard. */
    tick(): number {
      const n0 = world.store.log.length;
      world.tick();
      const ds = world.store.log.slice(n0);
      spread(ds);
      return ds.length;
    },
    online: () => [...at.keys()].filter(online),
    isOnline: online,
    nameOf: (id: string) => world.nameOf(id),
    since: (k: number) => world.since(k),
    save: () => world.save(),
    revertPlayer(pid: string, operator: string, reason: string) {
      const n0 = world.store.log.length;
      const r = world.revertPlayer(pid, operator, reason);
      spread(world.store.log.slice(n0));
      return r;
    },
    /** A new character's key, for every shard (what they write is sealed under it). */
    addKey(pid: string, key: string) { shards.forEach((s) => s.post({ t: 'key', pid, key })); },
    /** Erase a character: the key is already gone from the world's ring; every shard forgets it too. */
    async erase(pid: string) {
      await this.leave(pid);
      world.erase(pid);
      shards.forEach((s) => s.post({ t: 'key', pid, key: null }));
    },
    /** Which shard runs a player now (or null). */
    shardOfPlayer: (pid: string) => at.get(pid)?.shard ?? null,
    stats: async () => ({ accepted, refused, shards: await Promise.all(shards.map((s) => s.request<ShardStats>({ t: 'stats' }))) }),
  };
}
export type Cluster = ReturnType<typeof createCluster>;
