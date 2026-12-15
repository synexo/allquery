/**
 * Adventurers: characters the server plays in each shared world, so a world lives on with only a few people in it,
 * and someone who only wants to watch the world evolve can follow one (`watch`).
 *
 * They are tier 4 in engine/tiers.ts: a compute budget, never a rank. They are few (ALLQUERY_ADVENTURERS, at most
 * MAX_ADVENTURERS a world), they act once a round (ALLQUERY_ADVENTURER_MS), and in any one region only one of them acts
 * a round (the one that waited longest), so they never crowd a place. They play only while someone has been in the
 * world or watched it within AWAKE_MS; then they leave like any player and come back when someone does.
 *
 * Each is a character with an id under ADVENTURER and a name in the sounds of the start's culture. It plays through
 * the same calls a player's client makes (host.join, host.command), with the brain the goal-driven bot uses
 * (engine/brain.ts): it reads only its own turns and types one command. So it can do only what a player can, it
 * advances only as a player does (work, needs, bounties on creatures, honours), and what it changes is written as the
 * same deltas, by its own id.
 *
 * The Nemesis rules (CLAUDE.md) hold: an adventurer never fights a player (it never agrees to, and pvp, duels,
 * parties and trades refuse it), reads none of what other players say to it (its inbox is emptied unread), keeps no
 * memory of anyone, and the watch list is in a fixed order, never by strength.
 */
import { ADVENTURER, adventurer, hazardWords, observe, rng, h32, type BotState, type Clock, type Message, type Registry, type VerbDef } from '../engine/index.js';
import type { Host, HostTurn } from './hosts.js';

export const MAX_ADVENTURERS = 12;
/** Turns of each adventurer kept for watchers. */
export const WATCH_TURNS = 60;
/** Adventurers play while a person has played in or watched the world within this long (real ms). */
export const AWAKE_MS = 10 * 60_000;

export interface AdventurerSettings { count: number; pace: number }
/** ALLQUERY_ADVENTURERS (default 3, 0 for none) and ALLQUERY_ADVENTURER_MS (a round, default 6000, at least 1000). */
export function adventurerSettings(env: Record<string, string | undefined> = process.env): AdventurerSettings {
  const n = Math.floor(Number(env.ALLQUERY_ADVENTURERS ?? 3));
  const pace = Math.floor(Number(env.ALLQUERY_ADVENTURER_MS ?? 6000));
  return { count: Number.isFinite(n) ? Math.max(0, Math.min(MAX_ADVENTURERS, n)) : 3, pace: Number.isFinite(pace) ? Math.max(1000, pace) : 6000 };
}

/** One turn as a watcher sees it: what the adventurer typed and exactly what the world answered. */
export interface Watched { n: number; input: string; messages: Message[] }
export interface AdventurerView { name: string; region: string; turns: number; resting: boolean }

interface Adv { id: string; name: string; state: BotState; turns: Watched[]; n: number; until: number; acted: number; region: string; joined: boolean }

export interface Adventurers {
  /** One round in a world: each adventurer that may act types one command. Returns how many acted. */
  round(seed: string, host: Host, awake: boolean): Promise<number>;
  /** The adventurers of a world, in a fixed order (never by strength). */
  list(seed: string, host: Host): AdventurerView[];
  /** An adventurer's turns after `since` (by name, any case, or id). */
  turns(seed: string, host: Host, who: string, since: number): { name: string; turns: Watched[]; next: number } | null;
  /** Is this name held by an adventurer (players can't take it)? */
  holds(name: string): boolean;
}

export function createAdventurers(o: { registry: Registry; clock: Clock; count: number; taken: (name: string) => boolean }): Adventurers {
  const parties = new Map<string, Adv[]>();
  const verbs = o.registry.all<VerbDef>('verbs');
  const hazards = hazardWords(o.registry);

  function nameFor(host: Host, id: string, used: Set<string>): string {
    const was = host.world.playerState(id)?.name;
    if (was) return was;
    const W = host.world.world;
    const C = W.society.realmOf(0, 0).culture;
    for (let k = 0; ; k++) {
      const name = W.society.personName(C, W.streamFor('adventurer', id + (k ? '#' + k : ''), 'name'));
      if (k > 40 || (/^[A-Za-z][A-Za-z' -]{1,23}$/.test(name) && !used.has(name.toLowerCase()) && !o.taken(name))) return name;
    }
  }

  function party(seed: string, host: Host): Adv[] {
    let p = parties.get(seed);
    if (p && p.length === o.count) return p;
    p = p?.slice(0, o.count) ?? [];
    const used = new Set(p.map((a) => a.name.toLowerCase()));
    for (let k = p.length; k < o.count; k++) {
      const id = ADVENTURER + (k + 1);
      const name = nameFor(host, id, used);
      used.add(name.toLowerCase());
      const state: BotState = { turn: 0, last: null, nouns: [], exits: [], r: rng(h32(seed + '|' + id)), verbs, memo: {}, hazards, me: name };
      p.push({ id, name, state, turns: [], n: 0, until: 0, acted: 0, region: '', joined: false });
    }
    parties.set(seed, p);
    return p;
  }

  function note(a: Adv, input: string, r: HostTurn): void {
    a.n++;
    a.turns.push({ n: a.n, input, messages: r.messages });
    if (a.turns.length > WATCH_TURNS) a.turns.splice(0, a.turns.length - WATCH_TURNS);
    a.region = r.status?.region ?? a.region;
  }

  return {
    async round(seed, host, awake) {
      const p = party(seed, host);
      if (!awake) {
        for (const a of p) if (a.joined) { await host.leave(a.id); a.joined = false; }
        return 0;
      }
      const now = o.clock.now();
      // in any one region, only the adventurer that waited longest acts this round
      const turnIn = new Map<string, Adv>();
      for (const a of p) {
        if (now < a.until) continue;
        const key = a.joined ? a.region : '(waking)' + a.id;
        const b = turnIn.get(key);
        if (!b || a.acted < b.acted) turnIn.set(key, a);
      }
      let acted = 0;
      for (const a of turnIn.values()) {
        a.acted = now;
        if (!a.joined || !host.playing(a.id)) {
          const r = await host.join(a.id, a.name);
          a.joined = true;
          note(a, a.n ? '(comes back)' : '(wakes)', r);
          observe(a.state, r);
          acted++;
          continue;
        }
        // what other players said to it is dropped unread: an adventurer answers only its own turns
        await host.poll(a.id);
        a.state.turn = a.n;
        const input = adventurer(a.state);
        const r = await host.command(a.id, input, a.name);
        if (r.wait) { a.until = now + r.wait; continue; }
        note(a, input, r);
        observe(a.state, r);
        acted++;
      }
      return acted;
    },
    list(seed, host) {
      return party(seed, host).map((a) => ({ name: a.name, region: a.region, turns: a.n, resting: !a.joined }));
    },
    turns(seed, host, who, since) {
      const w = who.trim().toLowerCase();
      const a = party(seed, host).find((x) => x.name.toLowerCase() === w || x.id === who);
      if (!a) return null;
      return { name: a.name, turns: a.turns.filter((t) => t.n > since), next: a.n };
    },
    holds(name) { const n = name.toLowerCase(); return [...parties.values()].some((p) => p.some((a) => a.name.toLowerCase() === n)); },
  };
}
