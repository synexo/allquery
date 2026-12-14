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
  createSessionCore, conservation, createGame, limits, NEED_MAX, inBounds, manualClock, secretKeyFromHex, rng, h32,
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
  /** A bot's own notes between turns (a heading to follow, a plan). */
  memo: Record<string, string>;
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

const lastText = (s: BotState, style?: string) => (s.last?.messages ?? []).filter((m) => m.kind === 'text' && (!style || m.style === style)).map((m) => (m as { text: string }).text);

/**
 * The guided newcomer: reads only the text a screen reader would read, follows
 * the guide's tips and taps suggestions. If this bot cannot finish the guided
 * first hour, a text-only player cannot either.
 */
const guided: Bot = (s) => {
  const opts = (s.last?.messages ?? []).flatMap((m) => (m.kind === 'text' && m.options?.length ? m.options : []));
  if (opts.length && s.r() < 0.5) return pick(s.r, opts);
  const tip = lastText(s, 'hint').join(' ').toLowerCase();
  const npc = lastText(s, 'npc').join(' ');
  if (tip.includes('examine') && s.nouns.length) return 'examine ' + pick(s.r, s.nouns);
  if (tip.includes('take') && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (tip.includes('read')) return 'read ' + (s.nouns.length ? pick(s.r, s.nouns) : 'note');
  if (tip.includes('inventory')) return 'inventory';
  if (tip.includes('map')) return 'map';
  if (tip.includes('where is')) return pick(s.r, ['where is the village', 'where is water', 'where is the market']);
  if (npc && /is here\./.test(npc)) { delete s.memo.heading; return s.r() < 0.5 ? 'talk' : 'ask about ' + pick(s.r, ['here', 'home', 'the road', 'water', 'the past', 'the market']); }
  const told = lastText(s).join(' ').match(/to the (north-east|north-west|south-east|south-west|northeast|northwest|southeast|southwest|north|south|east|west)\b/);
  if (told) s.memo.heading = told[1]!.replace('-', '');
  if (s.memo.heading && s.exits.length && s.r() < 0.8) {
    const want = s.exits.filter((d) => (s.memo.heading!.includes('north') && d === 'n') || (s.memo.heading!.includes('south') && d === 's') || (s.memo.heading!.includes('east') && d === 'e') || (s.memo.heading!.includes('west') && d === 'w'));
    if (want.length) return 'go ' + pick(s.r, want);
  }
  if ((tip.includes('walk') || tip.includes('north')) && s.exits.length) return 'go ' + pick(s.r, s.exits);
  if (tip.includes('talk') || tip.includes('ask')) return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
  if (s.exits.length && s.r() < 0.6) return 'go ' + pick(s.r, s.exits);
  return pick(s.r, ['look', 'help', 'inventory', 'map']);
};

/** Seeks people and asks them everything: tests what people know, and that they never know too much. */
const talker: Bot = (s) => {
  const npc = lastText(s).some((t) => /is here\.$/.test(t));
  if (npc || s.r() < 0.15) return pick(s.r, ['talk', 'ask about here', 'ask about home', 'ask about the road', 'ask about water', 'ask about the past',
    'ask about the war', 'ask about healers', 'ask about money', 'ask about danger', 'ask about who rules', 'ask about gods', 'ask about ' + (s.nouns[0] ?? 'stones'),
    'ask about the moon', 'ask about yourself', 'ask about the market', 'ask about the village', 'where is the village', 'where is water']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Picks things up and does things to them: burn, cut, break, light, douse, fill, empty. Tests action rules and conservation. */
const crafter: Bot = (s) => {
  const x = s.r();
  if (x < 0.25 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (x < 0.7) return pick(s.r, ['burn ', 'cut ', 'break ', 'light ', 'douse ', 'fill ', 'empty ', 'examine ']) + (s.nouns.length && s.r() < 0.6 ? pick(s.r, s.nouns) : pick(s.r, ['stick', 'flask', 'note', 'cloth', 'lamp', 'herb', 'bottle', 'rag']));
  if (x < 0.8) return pick(s.r, ['inventory', 'look', 'drop all', 'help burn']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'search';
};

/** Follows a heading someone gave ("to the north-east"), or asks for the village now and then. */
function headTo(s: BotState, ask: string): string | null {
  // the map: head for the nearest settlement (#) or road (+) it shows
  const grid = (s.last?.messages ?? []).filter((m) => m.kind === 'text' && m.style === 'pre').map((m) => (m as { text: string }).text).join('\n').split('\n');
  const at = grid.findIndex((l) => l.includes('@'));
  if (at >= 0) {
    const ax = grid[at]!.indexOf('@');
    let best: [number, number, number] | null = null;
    for (const [y, l] of grid.entries()) for (let x = 0; x < l.length; x++) if ((l[x] === '#' || l[x] === '+') && !/^@ you/.test(l)) {
      const d = Math.abs(x - ax) + Math.abs(y - at) + (l[x] === '+' ? 3 : 0);
      if (!best || d < best[0]) best = [d, x - ax, y - at];
    }
    if (best) s.memo.heading = (best[2] < 0 ? 'north' : best[2] > 0 ? 'south' : '') + (best[1] > 0 ? 'east' : best[1] < 0 ? 'west' : '');
  }
  const told = lastText(s).join(' ').match(/to the (north-east|north-west|south-east|south-west|northeast|northwest|southeast|southwest|north|south|east|west)\b/);
  if (told) s.memo.heading = told[1]!.replace('-', '');
  if (!s.memo.heading && s.r() < 0.08) return pick(s.r, [ask, 'map', 'map', 'read ' + (s.nouns.find((n) => /note|map|book|sign|stone|letter/.test(n)) ?? 'note')]);
  const h = s.memo.heading;
  if (h && s.exits.length && s.r() < 0.75) {
    const want = s.exits.filter((d) => (h.includes('north') && d === 'n') || (h.includes('south') && d === 's') || (h.includes('east') && d === 'e') || (h.includes('west') && d === 'w'));
    if (want.length) return 'go ' + pick(s.r, want);
  }
  return null;
}

/** Looks for trouble and fights it, flees when hurt, checks itself: tests combat, death and danger by place. */
const fighter: Bot = (s) => {
  const text = lastText(s).join(' ').toLowerCase();
  const foe = text.match(/\b(?:a|an|the) ([a-z-]+(?: [a-z-]+)?) (?:is here|watches you|lunges|growls|circles|hisses|attacks|bares|stalks|drifts)/);
  if (/you are badly hurt|you can barely stand|bleeding/.test(text) && s.r() < 0.6) return pick(s.r, ['flee', 'status', 'use salve', 'eat', 'rest']);
  if (foe && s.r() < 0.7) return pick(s.r, ['attack ', 'attack ', 'shoot ']) + foe[1]!.split(' ').pop();
  const x = s.r();
  if (x < 0.08) return pick(s.r, ['status', 'journal', 'wield blade', 'wield spear', 'wear coat', 'inventory']);
  if (x < 0.15 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (x < 0.2) return 'attack ' + pick(s.r, ['wolf', 'it', 'me', 'nothing', ...s.nouns.slice(0, 3)]);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Seeks shops and trades: buys, sells and reads wares. Tests money conservation and buy-below-sell. */
const trader: Bot = (s) => {
  const text = lastText(s).join('\n');
  const items = [...text.matchAll(/^\s*[-•]?\s*(?:a |an |some )?([a-z][a-z -]+?)(?: for|:| \()/gim)].map((m) => m[1]!.trim().split(' ').pop()!).filter(Boolean);
  if (/is here\./.test(text) || /^wares|^buy|^sell|^talk/.test(s.memo.did ?? '')) {
    delete s.memo.heading;
    const stay = Number(s.memo.stay ?? 0);
    if (stay < 8) {
      s.memo.stay = String(stay + 1);
      const cmd = stay === 0 ? 'wares' : items.length && s.r() < 0.5 ? 'buy ' + pick(s.r, items) : pick(s.r, ['wares', 'sell ' + (s.memo.got ?? 'flint'), 'talk', 'train']);
      s.memo.did = cmd;
      return cmd;
    }
  }
  s.memo.stay = '0'; s.memo.did = '';
  const got = text.match(/You buy (?:a |an |some )?([a-z -]+?) for/);
  if (got) s.memo.got = got[1]!.split(' ').pop()!;
  const go = headTo(s, pick(s.r, ['where is the market', 'where is the village']));
  if (go && s.r() < 0.6) return go;
  const x = s.r();
  if (x < 0.2 && items.length) return 'buy ' + pick(s.r, items);
  if (x < 0.3) return 'sell ' + (s.nouns.length && s.r() < 0.5 ? pick(s.r, s.nouns) : pick(s.r, ['flint', 'stick', 'meat', 'hide', 'all', 'it']));
  if (x < 0.36) return pick(s.r, ['inventory', 'status', 'wares', 'buy everything', 'sell nothing']);
  if (x < 0.42 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (x < 0.5) return pick(s.r, ['where is the market', 'where is the village']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Asks people what they need, takes on quests and tries to finish them. Tests quests from real needs. */
const quester: Bot = (s) => {
  const text = lastText(s).join(' ');
  const stay = Number(s.memo.stay ?? 0);
  if ((/is here\./.test(text) || stay > 0) && stay < 4) {
    delete s.memo.heading;
    s.memo.stay = String(stay + 1);
    return ['talk', /accept/i.test(text) ? 'accept' : 'quests', 'give letter', 'give ' + (s.nouns[0] ?? 'it')][stay]!;
  }
  s.memo.stay = '0';
  const go = headTo(s, 'where is the village');
  if (go) return go;
  const x = s.r();
  if (x < 0.1) return pick(s.r, ['quests', 'journal', 'accept', 'status']);
  if (x < 0.18 && s.nouns.length) return pick(s.r, ['take ', 'examine ', 'attack ']) + pick(s.r, s.nouns);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Lives off the land: eats, drinks, sleeps, makes things from what it finds. Tests needs, weather and crafting. */
const survivor: Bot = (s) => {
  const text = lastText(s).join(' ').toLowerCase();
  if (/hungry|starving/.test(text) && s.r() < 0.6) return pick(s.r, ['eat', 'eat meat', 'eat berries', 'make cooked meat']);
  if (/thirsty|parched/.test(text) && s.r() < 0.6) return pick(s.r, ['drink', 'drink water', 'fill flask']);
  if (/tired|exhausted/.test(text) && s.r() < 0.6) return pick(s.r, ['sleep', 'rest']);
  const x = s.r();
  if (x < 0.15 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (x < 0.25) return pick(s.r, ['recipes', 'make ' + pick(s.r, ['torch', 'cord', 'spear', 'salve', 'cooked meat', 'bandage', 'nothing']), 'status', 'journal', 'vow']);
  if (x < 0.3) return pick(s.r, ['sleep', 'rest', 'eat', 'drink', 'wear coat', 'remove coat']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'search';
};

export const BOTS: Record<string, Bot> = { explorer, hoarder, chaos, guided, talker, crafter, fighter, trader, quester, survivor };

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
  /** The guided first hour: which goals the player finished, and whether the guide is done. */
  guide: { done: string[]; off: boolean } | null;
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
      if (/\{\w*\}/.test(m.text)) fail('unfilled slot in text for "' + input + '": ' + m.text);
      if (m.style === 'suggest' && !m.options?.length) fail('a suggestion with nothing to tap for "' + input + '"');
      for (const o of m.options ?? []) if (!o.trim() || o.length > 80) fail('a broken suggestion for "' + input + '": ' + JSON.stringify(o));
    } else if (m.kind === 'scene') {
      if (!m.scene || typeof m.scene.biome !== 'string') fail('scene without a biome for "' + input + '"');
      if (typeof m.alt !== 'string' || m.alt.length < 10) fail('a picture with no words for screen readers after "' + input + '"');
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
  // the body stays in range: hp within 0 and the most it can hold, needs within 0 and 100
  const p = live.ctx.player as { body?: Record<string, number> };
  if (p.body) {
    const lim = limits(live.ctx);
    for (const k of ['hp', 'stamina', 'focus', 'hunger', 'thirst', 'fatigue', 'cold']) {
      const v = p.body[k]!;
      if (!Number.isFinite(v) || v < 0) fail('body ' + k + ' is ' + v);
      if (k in lim && v > lim[k as keyof typeof lim]) fail('body ' + k + ' is ' + v + ', above its most ' + lim[k as keyof typeof lim]);
      if (!(k in lim) && v > NEED_MAX) fail('need ' + k + ' is ' + v + ', above ' + NEED_MAX);
    }
  }
  // money: no purse goes below zero and coin in purses = minted less sunk (both checked by conservation above)
  const ids = new Set<string>();
  for (const d of save.deltas) { if (!d.did) fail('delta without an id: ' + JSON.stringify(d)); else if (ids.has(d.did)) fail('duplicate delta id ' + d.did); else ids.add(d.did); }
}

export async function simulate(o: SimOptions): Promise<SimReport> {
  const failures: string[] = [];
  const fail = (m: string) => { if (failures.length < 50) failures.push(m); };
  const bot = BOTS[o.bot];
  if (!bot) throw new Error('No bot "' + o.bot + '". Bots: ' + Object.keys(BOTS).join(', '));
  const state: BotState = { turn: 0, last: null, nouns: [], exits: [], r: rng(o.botSeed ?? h32(o.seed + o.bot)), verbs: o.registry.all<VerbDef>('verbs'), memo: {} };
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
    guide: core?.game().player.guide ? { done: [...core.game().player.guide!.done], off: !!core.game().player.guide!.off } : null,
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
