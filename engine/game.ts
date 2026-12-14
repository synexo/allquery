/**
 * The game: query layer, parser and deltas joined together.
 *
 * Every player action reduces to queries answered by the world's generators,
 * then patched by the delta store. A Game is pure: no DOM, no storage. The
 * client saves `game.save()` wherever it likes and passes it back in.
 */
import { createWorld, REGION_SIZE, type Thing, type World } from './world.js';
import { DeltaStore, TransferConflict, type Delta, type DeltaBody } from './deltas.js';
import { systemClock, worldHour, phaseOf, type Clock } from './clock.js';
import type { Secrets } from './secrets.js';
import { createParser, isError, type Intent, type Parser } from './grammar.js';
import type { Registry } from './packs.js';
import { CODE_GENERATOR_VERSION } from './version.js';
import { combineSystems, type Line, type System } from './systems.js';
import { an, cap, compass, list, things } from './text.js';
import { h32, type Rng } from './hash.js';
import type { BiomeDef, EventDef, LatentDef, TraitDef } from './types.js';
import { pick } from './streams.js';

export const SAVE_FORMAT = 'allquery-save/1';

export interface Player {
  /** Permanent character id. History refers to this, never to the name. */
  id: string;
  /** Display name (changeable; written as an `ident` delta when set). */
  name?: string;
  pos: [number, number, number] | null;
  turn: number;
  seen: Record<string, 1>;
  last: string | null;
  woke: boolean;
}

export interface Save {
  format: typeof SAVE_FORMAT;
  seed: string;
  player: Player;
  deltas: Delta[];
}

/** A new save for one character. `playerId` must be unique and permanent (a random UUID). */
export function newSave(seed: string, playerId: string, name?: string): Save {
  return { format: SAVE_FORMAT, seed, player: { id: playerId, ...(name ? { name } : {}), pos: null, turn: 0, seen: {}, last: null, woke: false }, deltas: [] };
}

export interface ScopeItem { o: Thing; where: 'room' | 'inv' | 'in'; parent?: Thing }

export interface GameOptions {
  registry: Registry;
  systems: System[];
  /** Force one generator version for every region (tests). Normally regions pin themselves. */
  fixedVersion?: number;
  /** The authoritative clock (the server's). World time comes only from here. */
  clock?: Clock;
  /** The server-held secret layer. Without it, secret content stays hidden (nothing is found). */
  secrets?: Secrets | null;
  /** Kill switch: verbs or effect types switched off by an operator (e.g. after an exploit). */
  disabled?: string[];
}

export function currentVersion(registry: Registry): number {
  return Math.max(CODE_GENERATOR_VERSION, registry.latest);
}

export function createGame(save: Save, opts: GameOptions) {
  const reg = opts.registry;
  const version = opts.fixedVersion ?? currentVersion(reg);
  const store = new DeltaStore(save.deltas);
  const player: Player = structuredClone(save.player);
  if (!player.id) throw new Error('A save needs a player id');
  const clock = opts.clock ?? systemClock;
  const secrets = opts.secrets ?? null;
  const disabled = new Set(opts.disabled ?? []);
  const invKey = 'inv:' + player.id;
  const { actions, effects } = combineSystems(opts.systems);
  const parser: Parser = createParser(reg);
  let Q: string[] = [];
  const q = (s: string) => { Q.push(s); };

  /** The version a region was first observed at; pins it now if this is the first look. */
  function versionOf(rx: number, ry: number): number {
    if (opts.fixedVersion !== undefined) return opts.fixedVersion;
    const id = rx + ',' + ry;
    const v = store.pinned(id);
    if (v !== undefined) return v;
    store.record({ op: 'pin', region: id, v: version }, 'world', clock.now(), version);
    return version;
  }

  const W: World = createWorld(save.seed, {
    registry: reg,
    versionOf,
    spawned: (id) => { const s = store.spawn(id); return s ? { kind: s.kind, at: s.at, v: s.v } : undefined; },
  });
  if (!player.pos) player.pos = W.start();

  const pos = () => player.pos!;
  const key = () => pos().join(',');
  const hour = () => worldHour(clock.now());
  const phase = () => phaseOf(hour());
  /** Write a delta as this player. Throws TransferConflict if a move is stale. */
  const record = (d: DeltaBody, by: string = player.id) => store.record(d, by, clock.now(), version);
  /** Move a thing from where it is now. Returns false (and changes nothing) if it isn't there any more. */
  function transfer(id: string, from: string, to: string): boolean {
    try { record({ op: 'move', id, from, to }); return true; }
    catch (e) { if (e instanceof TransferConflict) return false; throw e; }
  }
  /** A player's name for display, looked up now (so renames reach all history). */
  const nameOfPlayer = (id: string) => store.displayName(id) ?? (id === player.id ? 'you' : 'someone');

  // ---- read = generate, then apply deltas ----
  function roomThings(k: string): Thing[] {
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    const rm = W.room(x, y, z);
    const ids = rm.objs.map((o) => o.id).filter((id) => !store.moved(id));
    for (const id of store.spawnedAt(k)) if (!store.moved(id) && !ids.includes(id)) ids.push(id);
    for (const id of store.movedInto(k)) if (!ids.includes(id)) ids.push(id);
    q('generate room(' + k + ') + deltas');
    return ids.map(W.object).filter((o): o is Thing => !!o);
  }
  function contentsOf(o: Thing): Thing[] {
    const ids = o.contents.filter((id) => !store.moved(id));
    for (const id of store.movedInto(o.id)) if (!ids.includes(id)) ids.push(id);
    return ids.map(W.object).filter((t): t is Thing => !!t);
  }
  const isOpen = (o: Thing) => o.alwaysOpen || store.prop(o.id, 'open') === true;
  const inventory = () => store.movedInto(invKey).map(W.object).filter((t): t is Thing => !!t);

  function scope(): ScopeItem[] {
    const out: ScopeItem[] = [];
    for (const o of roomThings(key())) { out.push({ o, where: 'room' }); if (o.container && isOpen(o)) contentsOf(o).forEach((c) => out.push({ o: c, where: 'in', parent: o })); }
    for (const o of inventory()) { out.push({ o, where: 'inv' }); if (o.container && isOpen(o)) contentsOf(o).forEach((c) => out.push({ o: c, where: 'in', parent: o })); }
    return out;
  }

  function resolve(words: string[], pool: ScopeItem[]): { list: ScopeItem[]; all?: boolean } | { err: string; all?: boolean } {
    if (!words.length) return { err: 'What do you mean?' };
    if (words.length === 1 && words[0] === 'it' && player.last) {
      const f = pool.find((s) => s.o.id === player.last);
      return f ? { list: [f] } : { err: 'You can\'t see it any more.' };
    }
    if (words[0] === 'all' || words[0] === 'everything') return pool.length ? { list: pool, all: true } : { err: 'There is nothing here.', all: true };
    const phrase = words.join(' ');
    let m = pool.filter((s) => s.o.name === phrase || s.o.noun === phrase);
    if (!m.length) m = pool.filter((s) => words.every((w) => s.o.name.split(/[\s-]+/).some((p) => p.startsWith(w) && w.length >= 2) || s.o.name.includes(w)));
    if (!m.length) return { err: 'You see no ' + phrase + ' here.' };
    if (m.length > 1) {
      const names = [...new Set(m.map((s) => s.o.name))];
      if (names.length > 1) return { err: 'Which ' + m[0]!.o.noun + ', the ' + list(names).replace(/, /g, ', the ').replace(' and ', ' or the ') + '?' };
    }
    return { list: [m[0]!] };
  }

  function phrase(id: string, r: Rng): string { return pick(r, W.phrases(id)); }

  function actorHere() { return W.room(...pos()).actor; }

  /** Latent properties of an entity that have woken. */
  function awakeLatents(entity: string, carrier: 'actor' | 'thing', v: number) {
    return W.latents(entity, carrier, v).filter((l) => store.isAwake(entity, l.id));
  }

  function describe(full: boolean): Line[] {
    const [x, y, z] = pos(), rm = W.room(x, y, z), R = W.regionOf(x, y), k = key();
    q('describe(room ' + k + ')');
    const L: Line[] = [];
    const B = W.biomeDef(rm.biome);
    const sp = rm.setpiece ? reg.get<import('./types.js').SetpieceDef>('setpieces', rm.setpiece) : undefined;
    const title = store.nameOf(k)?.text ?? sp?.title ?? cap(B.label);
    L.push({ t: 'title', s: title + ' · ' + (z < 0 ? 'beneath ' : '') + R.name });
    let text = rm.line + (rm.more ? ' ' + rm.more : '');
    if (rm.site && z === 0) text += ' ' + rm.site.desc;
    if (z === 0) { const ph = phase(); if (ph !== 'day') text += ' ' + W.phrases('phase.' + ph)[0]; }
    L.push({ t: 'text', s: text });
    if (z === 1) {
      const sights: string[] = [];
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) sights.push(W.region(R.rx + dx, R.ry + dy).name + ' to the ' + compass(dx, dy));
      const lm = W.findSite(x, y, 'stones', 2) || W.findSite(x, y, 'tower', 2) || W.findSite(x, y, 'shrine', 2);
      L.push({ t: 'text', s: 'From up here you can see the lands around: ' + list(sights) + '.' + (lm && lm.d > 0 ? ' Far to the ' + compass(lm.x - x, lm.y - y) + ' you make out the ' + lm.name + ' of ' + lm.region + '.' : '') });
      q('vista(region ' + R.rx + ',' + R.ry + ' + 4 neighbours)');
    }
    if (rm.actor) L.push({ t: 'npc', s: rm.actor.name + ', a ' + rm.actor.trait + ' ' + rm.actor.role + ', is here.' });
    const objs = roomThings(k);
    if (objs.length) L.push({ t: 'text', s: 'You notice ' + things(objs) + '.' });
    for (const o of objs) if (o.container && isOpen(o)) { const c = contentsOf(o); L.push({ t: 'dim', s: 'In the ' + o.name + ': ' + (c.length ? things(c) : 'nothing') + '.' }); }
    for (const c of store.carvings(k)) L.push({ t: 'dim', s: 'Carved here: "' + c.text + '"' + (c.by === player.id ? ' (your carving)' : '') });
    const ex = W.exits(x, y, z);
    q('exits(room ' + k + ')');
    const dirs = reg.all<import('./types.js').DirectionDef>('directions');
    const name = (id: string) => dirs.find((d) => d.id === id)!.name;
    const open = Object.keys(ex).filter((d) => ex[d]!.to).map(name);
    const blocked = Object.keys(ex).filter((d) => ex[d]!.blocked);
    L.push({ t: 'exits', s: open.length ? 'You can go ' + list(open) + '.' : 'There is no obvious way on.' });
    if (full) blocked.forEach((d) => L.push({ t: 'dim', s: ex[d]!.blocked + ' lies ' + name(d) + '.' }));
    return L;
  }

  function move(d: string): Line[] {
    const ex = W.exits(...pos());
    q('exits(room ' + key() + ')');
    const e = ex[d];
    const dname = reg.require<import('./types.js').DirectionDef>('directions', d).name;
    if (!e) return [{ t: 'text', s: d === 'u' ? 'There is nothing to climb here.' : d === 'd' ? 'There is no way down here.' : 'You can\'t go that way.' }];
    if (e.blocked) return [{ t: 'text', s: e.blocked + ' blocks the way ' + dname + '.' }];
    player.pos = [...e.to!] as [number, number, number];
    const k = key(), again = !!player.seen[k];
    player.seen[k] = 1;
    return [{ t: 'dim', s: 'You go ' + dname + '.' + (again ? ' This place is familiar.' : '') } as Line].concat(describe(false));
  }

  // ---- world events: the only way new content reaches places already seen ----
  function fireEvents(): Line[] {
    const out: Line[] = [];
    for (const ev of reg.at<EventDef>('events', version)) {
      if (store.fired(ev.id) || player.turn < ev.trigger.turn) continue;
      record({ op: 'event', event: ev.id, turn: player.turn }, 'event:' + ev.id);
      q('event(' + ev.id + ')');
      out.push({ t: 'event', s: ev.message });
      for (const eff of ev.effects) {
        const h = disabled.has(eff.type) ? undefined : effects.get(eff.type);
        if (h) out.push(...h.fn(ctx, eff, ev));
      }
    }
    return out;
  }

  /** Rooms the player has seen at ground level, in a fixed order (oldest regions first). */
  function seenGroundRooms(): string[] {
    return Object.keys(player.seen).filter((k) => k.endsWith(',0')).sort();
  }

  const ctx = {
    world: W, store, player, registry: reg, version, parser, clock, secrets, invKey,
    q, key, pos, hour, phase, record, transfer, nameOfPlayer,
    roomThings, contentsOf, isOpen, inventory, scope, resolve, describe, move, actorHere, phrase, awakeLatents, seenGroundRooms,
    regionSize: REGION_SIZE,
  };

  function act(intent: Intent): Line[] {
    if (disabled.has(intent.verb)) return [{ t: 'text', s: 'That is switched off for now.' }];
    const h = actions.get(intent.verb);
    if (!h) return [{ t: 'text', s: 'You can\'t do that yet.' }];
    return h.fn(ctx, intent);
  }

  function command(input: string): { lines: Line[]; queries: string[] } {
    Q = [];
    const parsed = parser.parse(input);
    let out: Line[] = [];
    if (!player.woke) {
      player.woke = true;
      if (player.name && store.displayName(player.id) !== player.name) record({ op: 'ident', player: player.id, name: player.name });
      player.seen[key()] = 1;
      out.push({ t: 'dim', s: 'You open your eyes.' });
      const first = parsed[0];
      if (!first || isError(first) || first.verb === 'look') { out = out.concat(describe(true)); player.turn++; return { lines: out, queries: Q }; }
    }
    for (const p of parsed.slice(0, 5)) {
      if (isError(p)) {
        out.push({ t: 'text', s: 'I don\'t know the word "' + p.word + '".' + (p.suggestions.length ? ' Did you mean ' + list(p.suggestions.map((s) => s.toUpperCase())).replace(' and ', ' or ') + '?' : ' Type help for ideas.') });
        continue;
      }
      if (p.meta) { out.push({ t: 'meta', s: p.verb, arg: p.text.trim().split(/\s+/).join('-') }); continue; }
      out = out.concat(act(p));
      player.turn++;
      out = out.concat(fireEvents());
    }
    return { lines: out, queries: Q };
  }

  /** The structured scene every renderer draws from. Renderers may not invent facts. */
  function scene() {
    const [x, y, z] = pos(), rm = W.room(x, y, z), here = W.siteAt(x, y);
    const [rx, ry] = W.regionCoords(x, y);
    return {
      x, y, z, v: rm.v, biome: rm.biome,
      law: W.lawAt(x, y),
      site: rm.site && z === 0 ? rm.site.id : z === 0 ? null : here ? here.id : null,
      objs: roomThings(key()).map((o) => ({ id: o.id, kind: o.kind, adj: o.adj, art: W.kindDef(o.kind).art ?? null })),
      actor: rm.actor ? { name: rm.actor.name, cloak: rm.actor.cloak } : null,
      hour: hour(), phase: phase(),
      regionSeed: h32('region:' + rx + ',' + ry, W.S),
      roomSeed: h32('room:' + key(), W.S),
      exits: W.exits(x, y, z),
      carved: store.carvings(key()).length > 0,
    };
  }

  return {
    command, scene, world: W, store, player, version, parser, ctx,
    deltaCount: () => store.changeCount(),
    address: () => { const [x, y, z] = pos(), R = W.regionOf(x, y); return { region: R.name, rx: R.rx, ry: R.ry, x, y, z, v: R.v }; },
    save: (): Save => ({ format: SAVE_FORMAT, seed: save.seed, player: structuredClone(player), deltas: store.toJSON() }),
    act,
  };
}

export type Game = ReturnType<typeof createGame>;
export type GameContext = Game['ctx'];
export type Scene = ReturnType<Game['scene']>;
export type { BiomeDef, LatentDef, TraitDef };
