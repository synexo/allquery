/**
 * The client protocol: what any front end (web page, mobile app, desktop app,
 * terminal) sends and receives. A client is a thin layer that shows messages
 * in a chat-like scroll; it never needs to know how the world works.
 *
 * Messages are plain JSON, so the same shapes travel over HTTP from the server
 * or come straight from an in-process engine.
 */
import type { LineType } from './systems.js';
import type { Scene } from './game.js';
import type { ArtSpec } from './art/views.js';

export type Message =
  /** A line of text. `style` says how to show it (title, npc speech, dim aside...). */
  | {
      kind: 'text'; style: LineType; text: string;
      /** Commands the player can send with one tap (style 'suggest'). Each is a full command, sent as typed. */
      options?: string[];
    }
  /**
   * A picture of where the player stands. The scene is structured data; the
   * client draws it with the shared renderer (engine/render/pixel.ts), so no
   * image bytes are ever sent or stored.
   */
  | {
      kind: 'scene'; scene: Scene; caption: string;
      /** The picture in words, built from the same facts the picture is drawn from. Screen readers read this; a text-only client shows it instead of the picture. */
      alt: string;
    }
  /**
   * A picture of one thing (version 4): a map at any zoom, a close-up or a
   * portrait. Structured like a scene, drawn by the shared renderer
   * (engine/art/views.ts); `alt` is the same picture in words.
   */
  | { kind: 'art'; art: ArtSpec; alt: string };

/** Bump when a message shape changes in a way old clients can't read. Add fields freely (clients ignore unknown ones). */
export const PROTOCOL_VERSION = 1;

/**
 * The version handshake: GET /api/hello. A client compares `packs` with the
 * packs it was built with; if they differ it lets the server run the world
 * (server mode) instead of generating locally, so client and server never
 * disagree about what exists.
 */
export interface Hello {
  name: 'allquery';
  protocol: number;
  /** Highest generator version the server can produce. */
  generator: number;
  /** Hash of every loaded pack entry (Registry.hash()). */
  packs: string;
  /** Stage 7: the server hosts shared worlds with accounts (POST /api/account and the calls after it). */
  shared?: boolean;
}

export interface Status {
  seed: string;
  region: string;
  x: number; y: number; z: number;
  /** Generator version of the region the player is in. */
  v: number;
  /** Number of saved changes in this world. */
  changes: number;
  woke: boolean;
  /** The law of the place: 'sanctuary' near the start, where no one may harm another. */
  law: string;
  /** World hour (0-23) from the authoritative clock. */
  hour: number;
}

export interface TurnResult {
  messages: Message[];
  /** The generator queries this turn made (shown to curious players). */
  queries: string[];
  status: Status;
  /** Shared worlds: players online in this world now. */
  online?: number;
  /** Shared worlds: a busy region asks the client to wait this long (ms) before the next command. */
  wait?: number;
  /** Shared worlds: how many commands of a batch ran. */
  done?: number;
}

/** What a front end talks to. Local (engine in the client) and remote (server) both implement it. */
export interface Session {
  /** Open (or resume) a world by its seed. */
  open(seed: string): Promise<TurnResult>;
  /** Send one line the player typed. */
  send(input: string): Promise<TurnResult>;
  /** Where this session runs, for display. */
  readonly where: 'local' | 'server' | 'shared';
  /** Shared worlds: talk and news that arrived since the last turn (clients ask every few seconds). */
  poll?(): Promise<Message[]>;
}
