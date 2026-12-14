/**
 * Simulated play: bot players that issue commands for many turns and check
 * invariants after every turn. Runs in-process against the same SessionCore the
 * server uses (fast, full checks), or over HTTP against a running server
 * (protocol checks only). Engine-only apart from `fetch`.
 *
 *   npm run sim                              # defaults: 3 seeds x 3 bots x 1500 turns
 *   npm run sim -- --turns 5000 --bots explorer,chaos,hoarder --seeds a,b,c
 *   npm run sim -- --http http://127.0.0.1:8080 --turns 300
 *
 * Add a bot: write a function (state) => command below and add it to BOTS.
 * Add an invariant: add a check to `checkTurn` (every turn) or `checkWorld`
 * (every CHECK_EVERY turns), with a message that says what broke.
 * Add a scenario: a JSON file in tests/sim/scenarios/ (see README there).
 */
import {
  createSessionCore, conservation, createGame, inBounds, manualClock, secretKeyFromHex, rng, h32,
  type Registry, type Save, type System, type TurnResult, type Message, type VerbDef,
} from '../engine/index.js';

export const SIM_SECRET = secretKeyFromHex('5'.repeat(64));
const CHECK_EVERY = 25;

export interface BotState {
  turn: number;
  last: TurnResult | null;
  /** Words seen in the last room text (things the bot might refer to). */
  nouns: string[];
  exits: string[];
  r: () => number;
  verbs: VerbDef[];
}

export type Bot = (s: BotState) => string;

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

/** Walks, preferring new ground; looks at and takes things now and then. */
const explorer: Bot = (s) => {
  const x = s.r();
  if (s.exits.length && x < 0.55) return 'go ' + pick(s.r, s.exits);
  if (s.nouns.length && x < 0.7) return pick(s.r, ['examine ', 'take ', 'open ', 'read ']) + pick(s.r, s.nouns);
  if (x < 0.75) return 'search';
  return pick(s.r, ['look', 'inventory', 'where', 'map', 'time', 'talk', 'ask about here', 'ask about water', 'drop all', 'climb', 'enter', 'help']);
};

/** Takes everything it can and never lets go: tests stock, faucets and inventory limits. */
const hoarder: Bot = (s) => {
  const x = s.r();
  if (x < 0.4) return 'take all';
  if (x < 0.5) return 'search';
  if (x < 0.55 && s.nouns.length) return 'open ' + pick(s.r, s.nouns);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

const JUNK = ['', '   ', 'xyzzy', 'take', 'take take take', 'go nowhere', 'drop it', 'it', 'all', 'then then', '...', ';;;', 'ask', 'ask about',
  'carve', 'name', 'name ' + 'a'.repeat(300), 'carve ' + 'é✦'.repeat(50), '<script>alert(1)</script>', 'take all then drop all then take all',
  'n. s. e. w. u. d', 'report', 'seed', 'look at the the the', 'examine 12345', '\u0000\u0007', 'TAKE ALL', 'Go North'];

/** Anything at all: real verbs with random words, junk, long and odd input. */
const chaos: Bot = (s) => {
  const x = s.r();
  if (x < 0.3) return pick(s.r, JUNK);
  const v = pick(s.r, s.verbs.filter((d) => !d.meta));
  const word = pick(s.r, v.words);
  if (v.args === 'none') return word;
  if (v.args === 'direction') return word + ' ' + pick(s.r, ['n', 's', 'e', 'w', 'u', 'd', 'sideways']);
  if (v.args === 'text') return word + ' ' + pick(s.r, ['here', 'Joe was here', 'mossy rest', 'the end']);
  return word + ' ' + (s.nouns.length && x < 0.8 ? pick(s.r, s.nouns) : pick(s.r, ['stone', 'it', 'all', 'everything', 'nothing', 'you', 'water']));
};

export const BOTS: Record<string, Bot> = { explorer, hoarder, chaos };

export interface SimOptions {
  registry: Registry;
  systems: System[];
  seed: string;
  bot: string;
  turns: number;
  /** Random seed for the bot's choices. */
  botSeed?: number;
  /** Run against a server instead of in-process. */
  http?: string;
}

export interface SimReport {
  seed: string; bot: string; turns: number;
  rooms: number; deltas: number; carried: number; unknownWords: number;
  created: Record<string, number>;
  failures: string[];
}

function textOf(m: Message[]): string { return m.filter((x) => x.kind === 'text').map((x) => (x as { text: string }).text).join('\n'); }

function nounsFrom(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\b(?:a|an|the)\s+([a-z-]+(?:\s[a-z-]+)?)/gi)) {
    const w = m[1]!.toLowerCase().split(' ');
    out.add(w[w.length - 1]!);
  }
  return [...out].slice(0, 12);
}

function exitsFrom(text: string): string[] {
  const m = text.match(/You can go ([^.]+)\./);
  if (!m) return [];
  return m[1]!.replace(/ and /g, ', ').split(', ').map((d) => ({ north: 'n', south: 's', east: 'e', west: 'w', up: 'u', down: 'd' } as Record<string, string>)[d.trim()] ?? '').filter(Boolean);
}

/** Checks on every turn's output. */
function checkTurn(r: TurnResult, input: string, fail: (m: string) => void): void {
  if (!Array.isArray(r.messages)) return fail('no messages for "' + input + '"');
  for (const m of r.messages) {
    if (m.kind === 'text') {
      if (typeof m.text !== 'string' || !m.text.trim()) fail('empty text message for "' + input + '"');
      if (/undefined|NaN|\[object /.test(m.text)) fail('broken text for "' + input + '": ' + m.text);
    } else if (m.kind === 'scene') {
      if (!m.scene || typeof m.scene.biome !== 'string') fail('scene without a biome for "' + input + '"');
    } else fail('unknown message kind ' + (m as { kind: string }).kind);
  }
  const s = r.status;
  if (!s || !inBounds(s.x, s.y, s.z)) fail('status out of bounds after "' + input + '"');
}

/** Deep checks of a world's saved state (in-process only). */
function checkWorld(save: Save, registry: Registry, systems: System[], live: ReturnType<typeof createGame>, fail: (m: string) => void): void {
  const c = conservation(save.deltas);
  for (const p of c.problems) fail('conservation: ' + p);
  // no thing in two places: what the player carries and what lies here must not overlap
  const inv = live.ctx.inventory().map((o) => o.id), here = live.ctx.roomThings(live.ctx.key()).map((o) => o.id);
  const seen = new Set<string>();
  for (const id of [...inv, ...here]) { if (seen.has(id)) fail('thing in two places: ' + id); seen.add(id); }
  // a reload sees exactly what the live game sees
  const again = createGame(structuredClone(save), { registry, systems, clock: live.ctx.clock, secrets: live.ctx.secrets });
  const a = JSON.stringify(live.ctx.describe(true)), b = JSON.stringify(again.ctx.describe(true));
  if (a !== b) fail('reloaded world differs from the live one at ' + live.ctx.key());
  const ids = new Set<string>();
  for (const d of save.deltas) { if (!d.did) fail('delta without an id: ' + JSON.stringify(d)); else if (ids.has(d.did)) fail('duplicate delta id ' + d.did); else ids.add(d.did); }
}

export async function simulate(o: SimOptions): Promise<SimReport> {
  const failures: string[] = [];
  const fail = (m: string) => { if (failures.length < 50) failures.push(m); };
  const bot = BOTS[o.bot];
  if (!bot) throw new Error('No bot "' + o.bot + '". Bots: ' + Object.keys(BOTS).join(', '));
  const state: BotState = { turn: 0, last: null, nouns: [], exits: [], r: rng(o.botSeed ?? h32(o.seed + o.bot)), verbs: o.registry.all<VerbDef>('verbs') };
  const clock = manualClock();
  let saved: Save | null = null;
  let send: (s: string) => Promise<TurnResult>;
  let core: ReturnType<typeof createSessionCore> | null = null;
  if (o.http) {
    let id: string | undefined;
    const post = async (path: string, body: unknown) => {
      for (let attempt = 0; attempt < 20; attempt++) {
        const res = await fetch(o.http + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        if (res.status === 429) { await new Promise((r) => setTimeout(r, 300)); continue; }
        if (!res.ok) throw new Error(path + ' -> ' + res.status);
        return res.json() as Promise<TurnResult & { id?: string }>;
      }
      throw new Error(path + ' kept answering 429');
    };
    const opened = await post('/api/open', { seed: o.seed });
    id = opened.id;
    state.last = opened;
    send = (input) => post('/api/send', { id, input });
  } else {
    core = createSessionCore({
      registry: o.registry, systems: o.systems, playerId: 'bot-' + o.bot, clock, secretKey: SIM_SECRET,
      storage: { load: () => saved, store: (s) => { saved = structuredClone(s); }, clear: () => { saved = null; } },
    });
    state.last = core.open(o.seed);
    send = async (input) => core!.send(input);
  }
  let unknown = 0;
  const rooms = new Set<string>();
  for (let t = 0; t < o.turns; t++) {
    state.turn = t;
    const input = t === 0 ? 'look' : bot(state);
    let r: TurnResult;
    try { r = await send(input); }
    catch (e) { fail('crash on "' + input + '" at turn ' + t + ': ' + ((e as Error).stack ?? e)); break; }
    clock.advance(5000);
    checkTurn(r, input, fail);
    const text = textOf(r.messages);
    if (/I don't know the word/.test(text)) unknown++;
    if (r.messages.some((m) => m.kind === 'scene' || (m.kind === 'text' && m.style === 'exits'))) { state.nouns = nounsFrom(text); state.exits = exitsFrom(text); }
    rooms.add(r.status.x + ',' + r.status.y + ',' + r.status.z);
    state.last = r;
    if (core && (t % CHECK_EVERY === CHECK_EVERY - 1 || t === o.turns - 1) && saved) {
      try { checkWorld(saved, o.registry, o.systems, core.game(), fail); }
      catch (e) { fail('world check crashed at turn ' + t + ': ' + (e as Error).message); }
    }
    if (failures.length >= 50) break;
  }
  const finalSave = saved as Save | null;
  const c = finalSave ? conservation(finalSave.deltas) : { created: {}, moves: 0, problems: [] };
  const carried = core ? core.game().ctx.inventory().length : 0;
  const report: SimReport = {
    seed: o.seed, bot: o.bot, turns: o.turns, rooms: rooms.size,
    deltas: finalSave ? finalSave.deltas.length : 0, carried, unknownWords: unknown, created: c.created, failures,
  };
  // world and economy stats must stay in sane ranges
  const createdTotal = Object.values(c.created).reduce((a, b) => a + b, 0);
  if (createdTotal > o.turns / 5) failures.push('faucets made ' + createdTotal + ' things in ' + o.turns + ' turns (limit ' + Math.floor(o.turns / 5) + ')');
  if (finalSave && finalSave.deltas.length > o.turns * 6) failures.push('too many deltas: ' + finalSave.deltas.length + ' in ' + o.turns + ' turns');
  if (o.bot === 'explorer' && o.turns >= 500 && rooms.size < 15) failures.push('explorer only reached ' + rooms.size + ' rooms in ' + o.turns + ' turns');
  return report;
}

export interface Scenario {
  name: string;
  seed: string;
  steps: { send: string; expect?: string[]; expectNot?: string[] }[];
}

/** Run a scripted scenario in-process. Returns failures (empty = passed). */
export function runScenario(sc: Scenario, registry: Registry, systems: System[]): string[] {
  let saved: Save | null = null;
  const clock = manualClock();
  const core = createSessionCore({
    registry, systems, playerId: 'scenario', clock, secretKey: SIM_SECRET,
    storage: { load: () => saved, store: (s) => { saved = structuredClone(s); }, clear: () => { saved = null; } },
  });
  const failures: string[] = [];
  core.open(sc.seed);
  for (const [i, step] of sc.steps.entries()) {
    const r = core.send(step.send);
    clock.advance(5000);
    checkTurn(r, step.send, (m) => failures.push(m));
    const text = textOf(r.messages);
    for (const e of step.expect ?? []) if (!text.includes(e)) failures.push(sc.name + ' step ' + (i + 1) + ' ("' + step.send + '"): expected "' + e + '" in:\n' + text);
    for (const e of step.expectNot ?? []) if (text.includes(e)) failures.push(sc.name + ' step ' + (i + 1) + ' ("' + step.send + '"): did not expect "' + e + '"');
  }
  if (saved) for (const p of conservation((saved as Save).deltas).problems) failures.push(sc.name + ': conservation: ' + p);
  return failures;
}
