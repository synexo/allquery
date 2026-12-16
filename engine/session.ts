/**
 * SessionCore: one player's view of worlds, independent of where it runs.
 * Used in-process by the web client's local mode and by the server, so both
 * behave identically. Storage is injected, so it works with localStorage, a
 * file, a database or nothing.
 */
import { createGame, newSave, SAVE_FORMAT, type Game, type Save } from './game.js';
import type { Registry } from './packs.js';
import type { System, Line } from './systems.js';
import type { Message, Status, TurnResult } from './protocol.js';
import type { Clock } from './clock.js';
import { createSecrets, type SecretKey } from './secrets.js';
import { REVIVE_V } from './life.js';

export interface SaveStorage {
  load(seed: string): Save | null;
  store(save: Save): void;
  /** Instead of store after a turn: be handed a way to make the save, and make it only when needed (a long bot run). */
  storeLater?(make: () => Save): void;
  clear(seed: string): void;
  /** Remember the last world opened (optional). */
  setLast?(seed: string): void;
}

export const DEFAULT_SEED = 'allquery-1';
const OPEN_LINE = 'You open your eyes, what next?';

export function cleanSeed(s: string): string {
  return s.trim().replace(/\s+/g, '-').slice(0, 40);
}

export interface SessionOptions {
  /** Version 19: start newcomers in a town (on unless false). */
  startInTown?: boolean;
  registry: Registry;
  systems: System[];
  storage: SaveStorage;
  /** This character's permanent id (a random UUID made once, when the account or browser first plays). */
  playerId: string;
  /** Display name, if the player has chosen one. */
  playerName?: string;
  /** The authoritative clock. The server passes its own; local mode uses the browser's. */
  clock?: Clock;
  /** Server-held key for the secret layer. Never sent to clients. */
  secretKey?: SecretKey | null;
  /** Kill switch: verbs or effects switched off by an operator. */
  disabled?: string[];
  /** Actor memory and promotion (off unless an operator turns it on). */
  actorMemory?: boolean;
  /** Play at this generator version instead of the newest (scenarios written for an older version use it). */
  fixedVersion?: number;
}

/** Where a player stands and how the world is, for the status bar (engine/protocol.ts). */
export function statusOf(game: Game): Status {
  const a = game.address();
  return { seed: game.seed, region: a.region, x: a.x, y: a.y, z: a.z, v: a.v, changes: game.deltaCount(), woke: game.player.woke, law: game.world.lawAt(a.x, a.y), hour: game.ctx.hour() };
}

function sceneMessage(game: Game): Message {
  const a = game.address();
  return { kind: 'scene', scene: game.scene(), caption: a.region + ' · ' + a.x + ', ' + a.y + (a.z ? ', ' + a.z : ''), alt: game.sceneAlt() };
}

/** Turn engine lines into protocol messages, putting a picture just before each room description. */
export function messagesFor(game: Game, lines: Line[]): { messages: Message[]; meta: Line[] } {
  const messages: Message[] = [], meta: Line[] = [];
  let pictured = false;
  // version 42: the picture is of where the turn ends, so it goes before that room's words, the last ones in the turn
  // (round 16: a death drew the town you woke in above the room you fell in)
  // (a room's words end with its ways out, which tells a room's title from another kind, such as a realm's laws)
  let at = -1;
  if (game.version >= REVIVE_V) { const ex = lines.map((l) => l.t).lastIndexOf('exits'); for (let i = 0; i < ex; i++) if (lines[i]!.t === 'title') at = i; }
  for (const [i, l] of lines.entries()) {
    if (l.t === 'meta') { meta.push(l); continue; }
    if (l.t === 'title' && !pictured && (at < 0 || i === at)) { messages.push(sceneMessage(game)); pictured = true; }
    if (l.t === 'art' && l.art) { messages.push({ kind: 'art', art: l.art, alt: l.s }); continue; }
    messages.push(l.opts?.length ? { kind: 'text', style: l.t, text: l.s, options: l.opts } : { kind: 'text', style: l.t, text: l.s });
  }
  return { messages, meta };
}

export function createSessionCore(opts: SessionOptions) {
  let game: Game;

  function openGame(seed: string): void {
    let save = opts.storage.load(seed);
    if (!save || save.format !== SAVE_FORMAT || save.seed !== seed || !save.player?.id) save = newSave(seed, opts.playerId, opts.playerName);
    game = createGame(save, {
      registry: opts.registry, systems: opts.systems, clock: opts.clock, disabled: opts.disabled, actorMemory: opts.actorMemory === true, fixedVersion: opts.fixedVersion,
      ...(opts.startInTown === false ? { startInTown: false } : {}),
      secrets: opts.secretKey ? createSecrets(opts.secretKey, seed) : null,
    });
    opts.storage.setLast?.(seed);
  }

  const status = (): Status => statusOf(game);
  const toMessages = (lines: Line[]) => messagesFor(game, lines);

  function result(messages: Message[], queries: string[]): TurnResult {
    if (opts.storage.storeLater) { const g = game; opts.storage.storeLater(() => g.save()); }
    else opts.storage.store(game.save());
    return { messages, queries, status: status() };
  }

  function open(seed: string): TurnResult {
    openGame(cleanSeed(seed) || DEFAULT_SEED);
    if (!game.player.woke) return result([{ kind: 'text', style: 'title', text: OPEN_LINE }], []);
    const r = game.command('look');
    const { messages } = toMessages(r.lines);
    return result([{ kind: 'text', style: 'dim', text: 'You remember where you were.' } as Message].concat(messages), r.queries);
  }

  function send(input: string): TurnResult {
    const r = game.command(input.trim() || 'look');
    const { messages, meta } = toMessages(r.lines);
    for (const m of meta) {
      if (m.s === 'seed') {
        const s = cleanSeed(m.arg ?? '');
        if (!s) { messages.push({ kind: 'text', style: 'dim', text: 'Seed what? For example: seed lantern' }); continue; }
        opts.storage.store(game.save());
        openGame(s);
        messages.push({ kind: 'text', style: 'dim', text: 'The world folds away. You are somewhere else entirely.' }, { kind: 'text', style: 'title', text: OPEN_LINE });
      } else if (m.s === 'reset') {
        const seed = game.save().seed;
        opts.storage.clear(seed);
        openGame(seed);
        messages.push({ kind: 'text', style: 'dim', text: 'Everything you changed in this world is forgotten.' }, { kind: 'text', style: 'title', text: OPEN_LINE });
      }
    }
    return result(messages, r.queries);
  }

  /**
   * The world clock between turns (stage 4): the server calls this on a timer
   * so a world nobody is playing still keeps its chronicle. Saves only when it
   * wrote something.
   */
  function tick(): number {
    if (!game) return 0;
    const n = game.worldTick();
    if (n > 0) opts.storage.store(game.save());
    return n;
  }

  return { open, send, status, tick, game: () => game };
}
export type SessionCore = ReturnType<typeof createSessionCore>;
