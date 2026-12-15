/**
 * Simulated play: bot players that issue commands for many turns and check
 * invariants after every turn. Runs in-process against the same SessionCore the
 * server uses (fast, full checks), or over HTTP against a running server
 * (protocol checks only). Engine-only apart from `fetch`.
 *
 *   npm run sim                              # defaults: 3 seeds x 3 bots x 1500 turns
 *   npm run sim -- --turns 5000 --bots explorer,chaos,hoarder --seeds a,b,c
 *   npm run sim -- --http http://127.0.0.1:8080 --turns 300
 *   npm run sim -- --crowd 12               # twelve bots in one shared world per seed (stage 7; 0 skips)
 *
 * Add a bot: write a function (state) => command below and add it to BOTS.
 * Add an invariant: add a check to `checkTurn` (every turn) or `checkWorld`
 * (every CHECK_EVERY turns), with a message that says what broke.
 * Add a scenario: a JSON file in tests/sim/scenarios/ (see README there).
 */
import {
  createSessionCore, conservation, skillLevel, createGame, limits, NEED_MAX, inBounds, manualClock, secretKeyFromHex, rng, h32,
  createSharedWorld, newWorldSave, createSecrets, messagesFor, statusOf,
  type Registry, type Save, type System, type TurnResult, type Message, type VerbDef,
} from '../engine/index.js';
import { flowReport, type FlowReport } from '../engine/economy.js';
import { realMsFor } from '../engine/clock.js';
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
  /** Shared worlds (simulateCrowd): this bot's name and the names of the other players. */
  me?: string;
  others?: string[];
  /** Words that warn of a hazard zone (each hazard's line and warning), so a careful bot can step back out. */
  hazards?: string[];
}

export type Bot = (s: BotState) => string;

/** The line and warning of every hazard, as a bot reads them. */
const hazardWords = (reg: Registry): string[] => reg.all<{ line?: string; warn?: string } & import('../engine/packs.js').Entry>('hazards').flatMap((h) => [h.line, h.warn]).filter((x): x is string => !!x);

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
  // a suggestion in words ("You could try: ask gruko about this place") is followed as written
  const could = lastText(s).join(' ').match(/You could try: (ask [a-z' -]+? about [a-z' -]+?)(?:,| or |\.|$)/);
  if (could && s.r() < 0.7) return could[1]!;
  if (tip.includes('examine') && s.nouns.length) return 'examine ' + pick(s.r, s.nouns);
  if (tip.includes('take') && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (tip.includes('read')) return 'read ' + (s.nouns.length ? pick(s.r, s.nouns) : 'note');
  if (tip.includes('inventory')) return 'inventory';
  if (tip.includes('map')) return 'map';
  if (tip.includes('where is')) return pick(s.r, ['where is the village', 'where is water', 'where is the market']);
  if (npc && /is here\./.test(npc)) { delete s.memo.heading; return s.r() < 0.5 ? 'talk' : 'ask about ' + pick(s.r, ['here', 'home', 'the road', 'water', 'the past', 'the market']); }
  // the guide points back to writing passed by: remember what it was, and read it on arrival
  const back = lastText(s).join(' ').match(/writing on the ([a-z' -]+?) you passed, (a short|a long|some|a)[a-z ]* walk/);
  if (back) s.memo.want = back[1]!.split(' ').pop()!;
  if (s.memo.want && s.nouns.includes(s.memo.want)) { const w = s.memo.want; delete s.memo.want; delete s.memo.heading; return 'read ' + w; }
  const told = lastText(s).join(' ').match(/(short walk|long walk|walk)? ?to the (north-east|north-west|south-east|south-west|northeast|northwest|southeast|southwest|north|south|east|west)\b/);
  // follow a heading for a few steps only, then wait to be told again, so a long walk is not overshot
  if (told) { s.memo.heading = told[2]!.replace('-', ''); s.memo.left = told[1] === 'long walk' ? '6' : '3'; }
  if (s.memo.heading && Number(s.memo.left ?? 0) <= 0) delete s.memo.heading;
  if (s.memo.heading && s.exits.length && s.r() < 0.8) {
    s.memo.left = String(Number(s.memo.left ?? 3) - 1);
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
      const cmd = stay === 0 ? 'wares' : items.length && s.r() < 0.5 ? 'buy ' + pick(s.r, items) : pick(s.r, ['wares', 'sell ' + (s.memo.got ?? 'flint'), 'talk', 'train', 'freight', 'load', 'unload']);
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
  // version 8 needs send it places: the quests list says which way
  if (s.r() < 0.06) return 'quests';
  if (/locked/i.test(text) && s.r() < 0.5) return 'unlock door with key';
  if (/held by|stands here|lies here|parcel/i.test(text) && s.r() < 0.4) return pick(s.r, ['attack', 'take all', 'search']);
  if (/stairs lead down/i.test(text) && s.r() < 0.4) return 'go down';
  const go = headTo(s, 'where is the village');
  if (go) return go;
  const x = s.r();
  if (x < 0.1) return pick(s.r, ['quests', 'journal', 'accept', 'status', 'wait']);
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

/** Finds a town and works there day after day, sleeping, eating, buying a house and paying its upkeep. Tests jobs, wages, property and sinks. */
const worker: Bot = (s) => {
  const text = lastText(s).join(' ');
  const inTown = /houses of|heart of|square|is here\./i.test(text) || s.memo.town === '1';
  if (/is here\./.test(text)) s.memo.town = '1';
  if (inTown) {
    delete s.memo.heading;
    if (/too tired|tired|exhausted/i.test(text)) return pick(s.r, ['sleep', 'rest']);
    if (/hungry|starving/i.test(text)) return pick(s.r, ['eat', 'buy bread', 'buy meat', 'wares']);
    const x = s.r();
    if (x < 0.35) return 'work';
    if (x < 0.45) return pick(s.r, ['home', 'buy house', 'pay upkeep', 'pay fine']);
    if (x < 0.55) return pick(s.r, ['news', 'standing', 'laws', 'read market board', 'read notice board', 'history']);
    if (x < 0.62) return pick(s.r, ['status', 'journal', 'wares']);
    if (x < 0.7 && s.exits.length) { s.memo.town = ''; return 'go ' + pick(s.r, s.exits); }
    return pick(s.r, ['work', 'sleep', 'talk', 'look']);
  }
  const go = headTo(s, 'where is the village');
  if (go) return go;
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Sneaks about and steals, gets caught, pays fines (or doesn't). Tests stealth, theft, laws, fines and how news of crimes travels. */
const thief: Bot = (s) => {
  const text = lastText(s).join(' ');
  if (/is here\.|passes with|is selling|is resting/.test(text) && s.r() < 0.7) return pick(s.r, ['sneak', 'steal purse', 'steal', 'pickpocket', 'standing', 'pay fine']);
  const go = headTo(s, 'where is the village');
  if (go && s.r() < 0.6) return go;
  const x = s.r();
  if (x < 0.1) return pick(s.r, ['sneak', 'laws', 'news', 'standing', 'pay fine', 'status']);
  if (x < 0.15 && s.nouns.length) return pick(s.r, ['take ', 'examine ']) + pick(s.r, s.nouns);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Walks the roads and goes underground, talks to travellers, searches for traps and disarms them, sleeps to remember. Tests travellers, traps, the past, news and history. */
const pilgrim: Bot = (s) => {
  const text = lastText(s).join(' ');
  if (/passes with|walks|hurries|is selling|is praying|is handing out/.test(text) && s.r() < 0.6) return pick(s.r, ['news', 'buy goods', 'buy cloth', 'buy grain', 'buy scrap', 'steal']);
  if (/rune|pit|snare|tripwire|hollow|You stop short/i.test(text) && s.r() < 0.8) return pick(s.r, ['disarm', 'search', 'disarm trap']);
  const x = s.r();
  if (x < 0.06) return pick(s.r, ['remember', 'history', 'news', 'laws', 'standing', 'sleep']);
  if (x < 0.12) return pick(s.r, ['search', 'down', 'd', 'up', 'set snare', 'map']);
  if (/track|road|lane|path/i.test(text) && s.exits.length && s.r() < 0.5) { const along = s.exits.filter((e) => e === 'e' || e === 'w' || e === 'n' || e === 's'); if (along.length) return 'go ' + pick(s.r, along); }
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Looks after the body first: eats, drinks and sleeps when it says so. Null when nothing is pressing. */
function cope(s: BotState): string | null {
  const text = lastText(s).join(' ').toLowerCase();
  if (/hungry|starving/.test(text) && s.r() < 0.6) return pick(s.r, ['eat', 'eat meat', 'eat berries', 'eat bread', 'buy bread']);
  if (/thirsty|parched/.test(text) && s.r() < 0.6) return pick(s.r, ['drink', 'drink water', 'fill flask']);
  if (/tired|exhausted/.test(text) && s.r() < 0.6) return pick(s.r, ['sleep', 'rest']);
  if (/attacks you|bites you|claws you|strikes you|lunges/.test(text) && s.r() < 0.7) return pick(s.r, ['flee', 'attack']);
  return null;
}

/** Learns and uses powers: casts, studies books, hacks, prays and insults, wishes, steps through portals. Tests sources, spells, gods, curses, wishes and portals. */
const mage: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  if (/rift gate|fairy ring|jump-pad|wormhole|storm drain|standing stones/i.test(text) && s.r() < 0.5) return pick(s.r, ['step through', 'traverse', 'step through gate']);
  if (/terminal|console|machine|drone|lock/i.test(text) && s.r() < 0.4) return pick(s.r, ['hack', 'hack terminal', 'hack lock', 'hack drone']);
  if (/shrine|altar|idol/i.test(text) && s.r() < 0.5) return pick(s.r, ['pray', 'offer bread', 'offer coin', 'gods']);
  if (/grimoire|tome|book|scroll|codex/i.test(text) && s.r() < 0.5) return pick(s.r, ['take book', 'take grimoire', 'take scroll', 'memorise grimoire', 'memorise book', 'memorise scroll']);
  if (/lamp|wishing|genie/i.test(text) && s.r() < 0.4) return pick(s.r, ['take lamp', 'wish for a knife', 'wish for bread', 'wish for gold', 'wish for a rope']);
  const x = s.r();
  if (x < 0.12) return pick(s.r, ['spells', 'cast witchlight', 'cast flame-dart', 'cast knock', 'cast mend', 'pray', 'insult the gods', 'gods', 'convert 5 to shells', 'search']);
  if (x < 0.2 && s.nouns.length) return pick(s.r, ['take ', 'examine ', 'read ']) + pick(s.r, s.nouns);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Gathers and builds, farms and keeps a home: build, plant, water, harvest, home rules, repair and demolish. Tests building, farming and homes. */
const settler: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  // once something is planted, stay near it: water in dry weather and come back to harvest
  if (/is ripe|ready to harvest/i.test(text)) return 'harvest';
  if (s.memo.planted && s.r() < 0.5) return pick(s.r, ['crops', 'water', 'fill flask', 'wait', 'harvest', 'sleep']);
  if (/You plant/.test(text)) s.memo.planted = '1';
  const x = s.r();
  if (/wood|log|branch|bough|plank|stone|seed|hide|scrap|metal/i.test(text) && x < 0.4 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (x < 0.55) return pick(s.r, ['build lean-to', 'build hut', 'build cottage', 'build workbench', 'plant seed', 'plant wheat seed', 'plant herb seed', 'plant potato', 'home rules open', 'home rules closed', 'repair hut', 'demolish lean-to', 'buy seed', 'search']);
  if (x < 0.62) return pick(s.r, ['look', 'status', 'journal', 'inventory', 'search']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'search';
};

/** Works in a town until it can buy a mount or a vehicle there, then rides it, travels far, refuels and feeds it, crosses water. Tests transports, fuel, the crossing rules and travel. */
const rider: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  const offer = text.match(/could also buy (?:an? )?([a-z -]+?) \(/);
  if (offer) s.memo.want = offer[1]!;
  const yours = text.match(/the ([a-z -]+) is yours/);
  if (yours) s.memo.own = yours[1]!;
  if (s.memo.own) {
    const x = s.r();
    if (x < 0.3) return pick(s.r, ['ride ' + s.memo.own, 'refuel', 'feed ' + s.memo.own, 'dismount', 'status']);
    if (x < 0.45) return pick(s.r, ['travel to the village', 'travel to the town', 'travel to the city', 'fly to the city', 'map']);
    return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
  }
  if (/is here\.|square|heart of/i.test(text) || s.memo.town === '1') {
    s.memo.town = '1';
    if (s.memo.want && s.r() < 0.2) return 'buy ' + s.memo.want;
    if (/You don't have enough/.test(text) || s.r() < 0.6) return pick(s.r, ['work', 'work', 'work', 'wares', 'buy fuel', 'buy coal sack']);
    if (s.r() < 0.1 && s.exits.length) { s.memo.town = ''; return 'go ' + pick(s.r, s.exits); }
    return 'wares';
  }
  const go = headTo(s, 'where is the village');
  if (go) return go;
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Lives among people: names, disguises, tongues, companions, art, legends, feast days, the court and its throne. Tests identity, bonds, lore and succession. */
const courtier: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  const seat = text.match(/court of [A-Z][\w' -]+ sits in ([A-Z][\w' -]+?)\./);
  if (seat) s.memo.seat = seat[1]!;
  if (/is here\.|square|heart of|court/i.test(text) && s.r() < 0.6) {
    return pick(s.r, ['court', 'assassinate the ruler', 'claim the throne', 'abdicate', 'take seal', 'legends', 'holidays', 'titles', 'compose song', 'compose a poem about the sea', 'spread rumour that the queen is ill', 'deface', 'hire', 'tame', 'companions', 'feed', 'dismiss', 'disguise', 'go by Ash', 'tongues', 'news', 'history', 'standing']);
  }
  const go = headTo(s, s.memo.seat ? 'where is ' + s.memo.seat : pick(s.r, ['court', 'where is the village']));
  if (go && s.r() < 0.7) return go;
  const x = s.r();
  if (x < 0.1) return pick(s.r, ['tame', 'companions', 'feed', 'tongues', 'body', 'brews', 'scribe', 'augment']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Builds machines, cords them into networks and powers lamps and pumps; wrecks and mends a town's producers. Tests machines and production chains. */
const engineer: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  if (/wood|log|plank|stone|scrap|metal|glass/i.test(text) && s.r() < 0.35 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  const x = s.r();
  if (x < 0.4) return pick(s.r, ['build water wheel', 'build windmill', 'build sun panel', 'build ley stone', 'build lamp post', 'build pump', 'power', 'connect north', 'connect east', 'connect south', 'connect west', 'disconnect north', 'fill flask', 'goods', 'sabotage farm', 'repair smithy', 'demolish lamp post']);
  if (x < 0.5) return pick(s.r, ['look', 'status', 'inventory', 'search']);
  if (/is here\.|square|heart of/i.test(text) && x < 0.65) return pick(s.r, ['work', 'goods', 'wares', 'buy scrap']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'search';
};

/** Keeps money in banks, borrows and repays, fences and smuggles across borders, joins wars and asks seers. Tests banks, debt, tolls, black markets, war and prophecy. */
const banker: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  if (/is here\.|square|heart of/i.test(text) && s.r() < 0.7) {
    return pick(s.r, ['work', 'work', 'account', 'deposit 5', 'withdraw 3', 'borrow 20', 'repay 10', 'repay', 'fence', 'fence knife', 'war', 'enlist', 'armies', 'march', 'march stop', 'prophecy', 'songs', 'laws', 'news', 'age']);
  }
  const go = headTo(s, pick(s.r, ['where is the village', 'where is the town', 'where is the city']));
  if (go && s.r() < 0.6) return go;
  const x = s.r();
  if (x < 0.1) return pick(s.r, ['war', 'enlist', 'account', 'age', 'standing']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Tames, breeds, summons and makes constructs, sails and fights raiders, grows old and hears the songs of its deeds. Tests bonds, bindings, vessels, aging and legends. */
const keeper: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  if (/stone|metal|scrap|wood|meat|apple|bread/i.test(text) && s.r() < 0.3 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (/raider|pirate|corsair/i.test(text) && s.r() < 0.7) return pick(s.r, ['fire', 'fire', 'hull', 'repair hull']);
  const x = s.r();
  if (x < 0.45) return pick(s.r, ['tame', 'feed', 'companions', 'breed', 'breed goats', 'summon spirit wolf', 'summon thought form', 'summon bright guardian', 'animate stone golem', 'animate clockwork hound', 'recharge', 'dismiss golem', 'age', 'songs', 'reflect', 'hull', 'fire', 'ride boat', 'buy boat']);
  if (x < 0.55) return pick(s.r, ['look', 'status', 'inventory', 'wait', 'sleep']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Talks to other players every way there is, forms parties and guilds, trades and posts letters. Tests stage 7 talk and fellowship. */
const social: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const other = s.others?.length ? pick(s.r, s.others) : 'someone';
  const text = lastText(s).join(' ');
  if (/invites you/i.test(text)) return 'join';
  if (/opens a trade with you/i.test(text) && s.r() < 0.6) return pick(s.r, ['trade with ' + other, 'trade offer 1 coin', 'trade accept', 'trade cancel']);
  const x = s.r();
  if (x < 0.5) {
    return pick(s.r, [
      'say well met', 'shout is anyone near?', 'emote waves', 'tell ' + other + ' meet me by the road', 'reply on my way', 'who',
      'invite ' + other, 'join', 'psay hold here', 'fellows', 'loot turns', 'loot free', 'quit party',
      'petition charter The ' + (s.me ?? 'Wanderer') + ' Company', 'ginvite ' + other, 'gsay to me', 'promote ' + other, 'tithe 2', 'draw 1', 'guild claim',
      'trade with ' + other, 'trade offer 1 coin', 'trade accept', 'trade cancel', 'post ' + other + ' greetings from afar', 'ignore ' + other, 'unignore ' + other,
    ]);
  }
  if (x < 0.92) return pick(s.r, ['look', 'inventory', 'wait', 'status']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Agrees to fights with other players, challenges them to duels, accepts duels and yields when hurt. Tests stage 7 PvP. */
const duellist: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const other = s.others?.length ? pick(s.r, s.others) : 'someone';
  const text = lastText(s).join(' ');
  const challenger = /(\w+) challenges you/i.exec(text)?.[1];
  if (challenger) return 'duel ' + challenger;
  if (/badly hurt|you can barely stand/i.test(text)) return 'yield';
  const x = s.r();
  if (x < 0.45) return pick(s.r, ['pvp on', 'pvp on', 'pvp off', 'duel ' + other, 'attack ' + other, 'hit ' + other, 'shoot ' + other, 'yield', 'laws', 'health']);
  if (x < 0.93) return pick(s.r, ['look', 'wait', 'status']);
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

/** Asks after dungeons, goes down, takes keys, unlocks doors, fights what lairs there and searches. Tests dungeons (v8). */
const delver: Bot = (s) => {
  const need = cope(s);
  if (need) return need;
  const text = lastText(s).join(' ');
  const low = text.toLowerCase();
  const under = /level \d+ of|first of its|deepest place|stairs lead down/i.test(text);
  if (/badly hurt|can barely stand/.test(low)) return pick(s.r, ['flee', 'go up', 'rest', 'use salve', 'eat']);
  const foe = low.match(/\b(?:a|an|the) ([a-z-]+(?: [a-z-]+)?) (?:is here|watches you|lunges|growls|circles|hisses|attacks|bares|stalks|drifts|guards)/);
  if (foe && s.r() < 0.6) return 'attack ' + foe[1]!.split(' ').pop();
  if (/\b(key|keycard)\b/.test(low) && s.r() < 0.5 && !/you take/.test(low)) return pick(s.r, ['take key', 'take keycard']);
  if (/locked/.test(low) && s.r() < 0.6) return pick(s.r, ['unlock door', 'unlock door with key', 'unlock door with keycard', 'unlock door with lockpick']);
  if (/(strongbox|locker|chest|hoard)/.test(low) && s.r() < 0.4) return pick(s.r, ['open strongbox', 'open locker', 'open chest', 'take all']);
  if (/you are there/.test(low) && s.exits.includes('d')) return 'go down';
  if (/too dark/.test(low) && s.r() < 0.25) return pick(s.r, ['light torch', 'light lamp', 'make torch', 'light candle']);
  if ((under || /stairs|steps lead|way down|hatch|shaft/.test(low)) && s.exits.includes('d') && s.r() < 0.6) return 'go down';
  if (under) {
    if (s.r() < 0.12) return 'search';
    if (s.r() < 0.06) return pick(s.r, ['journal', 'status', 'inventory', 'map']);
    return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'go up';
  }
  // above ground: ask people where the dungeons are, then keep walking the way they said, checking now and then
  const told = text.match(/(?:dungeon|depths|Deep|Crypt|Tomb|Barrow|Diggings|Tunnels|Derelict|Shelter|Vault|Sewers?|Grotto|Foundry|Undercity)[^.]*?to the (north-?east|north-?west|south-?east|south-?west|north|south|east|west)\b/i)
    ?? text.match(/to the (north-?east|north-?west|south-?east|south-?west|north|south|east|west)\b[^.]*?(?:dungeon|Deep|Crypt|Tomb|Barrow|Diggings|Tunnels|Derelict|Shelter|Vault|Sewers?|Grotto|Foundry|Undercity)/i);
  if (told) { s.memo.dh = told[1]!.replace('-', '').toLowerCase(); s.memo.near = /close by|short walk/.test(text) ? '1' : ''; }
  if (/you remember|lies|you will find/i.test(text) && !told && /here|right here/i.test(text)) delete s.memo.dh;
  const n = Number(s.memo.dn ?? 0) + 1;
  s.memo.dn = String(n);
  if (s.memo.dh) {
    if (n % (s.memo.near ? 4 : 15) === 0) return 'where is the dungeon';
    const h = s.memo.dh;
    const want = s.exits.filter((d) => (h.includes('north') && d === 'n') || (h.includes('south') && d === 's') || (h.includes('east') && d === 'e') || (h.includes('west') && d === 'w'));
    if (want.length && s.r() < 0.8) return 'go ' + pick(s.r, want);
    return s.exits.length ? 'go ' + pick(s.r, s.exits.filter((d) => d !== 'd' && d !== 'u').length ? s.exits.filter((d) => d !== 'd' && d !== 'u') : s.exits) : 'look';
  }
  if (/is here\./.test(text) && s.r() < 0.7) return pick(s.r, ['ask about the dungeon', 'ask about the depths', 'where is the dungeon']);
  if (n % 20 === 0) return 'where is the dungeon';
  const go = headTo(s, 'where is the village');
  if (go && s.r() < 0.7) return go;
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

const DIRS = /to the (north-?east|north-?west|south-?east|south-?west|north|south|east|west)\b/i;
/** A step toward a heading such as "southeast", or null. */
function stepToward(s: BotState, h: string | undefined): string | null {
  if (!h) return null;
  const want = s.exits.filter((d) => (h.includes('north') && d === 'n') || (h.includes('south') && d === 's') || (h.includes('east') && d === 'e') || (h.includes('west') && d === 'w'));
  if (want.length && s.r() < 0.8) return 'go ' + pick(s.r, want);
  const flat = s.exits.filter((d) => d !== 'u' && d !== 'd');
  return flat.length ? 'go ' + pick(s.r, flat) : null;
}

/**
 * Goal-driven: plays the way a player climbs from nobody. It keeps itself watered and fed, finds a town, works for
 * coin, learns a way, takes on people's needs and follows where they send it, buys a light and goes down into a
 * dungeon. Its run's progress (goals reached) is what balance reports and CI limits read.
 */
const adventurer: Bot = (s) => unstick(s, climb(s));

/** Breaks back-and-forth: after a few familiar rooms in a row, never step straight back, and wander a while. */
function unstick(s: BotState, cmd: string): string {
  const m = s.memo, text = lastText(s).join(' ');
  m.fam = /This place is familiar/.test(text) ? String(Number(m.fam ?? 0) + 1) : '0';
  const back: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e', u: 'd', d: 'u' };
  const dir = /^go ([nsewud])$/.exec(cmd)?.[1];
  if (Number(m.wander ?? 0) > 0 && !(m.hunt || m.goTown || m.collect || m.toSquare)) {
    m.wander = String(Number(m.wander) - 1);
    if (dir) { const ok = s.exits.filter((d) => d !== back[m.prev ?? ''] && d !== 'd' && d !== 'u'); if (ok.length) { const keep = m.wdir && ok.includes(m.wdir) ? m.wdir : pick(s.r, ok); m.wdir = keep; m.prev = keep; return 'go ' + keep; } }
  } else if (Number(m.fam) >= 4) { m.wander = '12'; m.wdir = ''; m.fam = '0'; }
  if (dir) m.prev = dir;
  return cmd;
}

const climb = (s: BotState): string => {
  const m = s.memo, text = lastText(s).join(' '), low = text.toLowerCase();
  const n = Number(m.n ?? 0) + 1; m.n = String(n);
  const town = /houses of|heart of|inside the barricade|square of|this is [A-Z][a-z]+, a /i.test(text) || /, an? [a-z ]+ of [A-Z][a-z]+, is here/.test(text);
  if (town) { m.town = String(n); delete m.goTown; }
  const square = /This is [A-Z][a-z']+, an? /.test(text);
  if (square) { delete m.homeDir; if (m.toSquare) { delete m.toSquare; m.bountyAt = '1'; } }
  const home = /This is ([A-Z][a-z']+), an? |houses of ([A-Z][a-z']+) stand|, an? [a-z ]+ of ([A-Z][a-z']+), is here/.exec(text);
  if (home) m.home = home[1] ?? home[2] ?? home[3]!;
  const back2 = m.home ? new RegExp('You remember ' + m.home + ', [^.]*?to the (north-?east|north-?west|south-?east|south-?west|north|south|east|west)').exec(text) : null;
  if (back2) m.homeDir = back2[1]!.replace('-', '').toLowerCase();
  // there, but no town in sight: it wasn't a town after all (or it is gone), so forget it
  if (m.home && /You are there/.test(text) && !town) { delete m.home; delete m.homeDir; }
  /** Back to the town it knows: ask where it is now and then, and walk that way. */
  const goHome = (): string | null => {
    if (!m.home) return null;
    if (!m.homeDir || n % 6 === 0) return 'where is ' + m.home;
    return stepToward(s, m.homeDir);
  };
  const inTown = m.town !== undefined && n - Number(m.town) < 3;
  const person = /is here\./.test(text);
  const coin = Number(/Purse: (\d+)/.exec(text)?.[1] ?? m.coin ?? 20);
  if (/Purse: /.test(text)) m.coin = String(coin);
  // danger first: step back out of a hazard zone the way you came
  const back: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e' };
  if (s.hazards?.some((h) => text.includes(h)) && m.prev && back[m.prev] && s.exits.includes(back[m.prev]!)) { m.wander = '10'; m.wdir = back[m.prev]!; return 'go ' + back[m.prev]; }
  if (/badly hurt|can barely stand|bleeding/.test(low)) return pick(s.r, ['flee', 'rest', 'use salve', 'go up']);
  if (/attacks you|bites you|claws you|strikes you|lunges at you/.test(low)) return s.r() < 0.5 ? 'attack' : 'flee';
  // water: drink where there is some, else ask and walk the way you are told
  if (/water is|you drink|drink deep/.test(low)) { delete m.thirst; delete m.water; m.drank = String(n); }
  // carry water: count the drinks bought, take a flask, and top up wherever there is water
  const DRINKS = /\b(water bottle|bottle of grog|horn of mead|tin of tea|bottle of whiskey|cask of rum|purified water)\b/;
  if (/you buy the /.test(low) && DRINKS.test(low)) m.drinks = String(Number(m.drinks ?? 0) + 1);
  if (/you eat the /.test(low) && DRINKS.test(low)) m.drinks = String(Math.max(0, Number(m.drinks ?? 0) - 1));
  if (/you fill the flask/.test(low)) m.flask = 'full';
  if (/no water here to fill/.test(low) && m.flask === 'trying') m.flask = 'empty';
  if (/you drink from the flask/.test(low)) m.flask = 'empty';
  if (/you take the [a-z ]*flask/.test(low)) m.flask = 'empty';
  if (/you see no flask|can't take/.test(low)) m.noFlask = String(n);
  if (!m.flask && /you notice [^.]*\bflask\b/.test(low) && n - Number(m.noFlask ?? -99) > 20) return 'take flask';
  const wet = /lake|river|stream|pond|spring|\bwell\b|water tank|fountain|lakeshore|shore/.test(low) && !/no water here/.test(low);
  if (wet && m.flask === 'empty') { m.flask = 'trying'; return 'fill flask'; }
  if (wet && n - Number(m.drank ?? 0) > 25) { m.drank = String(n); return 'drink'; }
  if (/thirsty|parched|dying of thirst/.test(low)) m.thirst = '1';
  if (m.thirst) {
    if (/lake|river|stream|pond|spring|well|water tank|fountain|lakeshore|shore/.test(low) && !/no water here/.test(low)) return 'drink';
    const w = /water|lake|river|well|spring|shore/i.test(text) ? DIRS.exec(text) : null;
    if (w) m.water = w[1]!.replace('-', '').toLowerCase();
    if (person && !/ask .* about water/.test(m.last ?? '')) return (m.last = 'ask about water');
    if (inTown && n % 4 === 0) return pick(s.r, ['buy water', 'buy drink', 'drink', 'buy ale']);
    if (n % 6 === 0) return (m.last = 'where is water');
    if (n % 9 === 0) return 'drink';
    if (!m.water && !inTown) { const g = goHome(); if (g) return g; }
    const go = stepToward(s, m.water);
    if (go) return go;
  }
  // food: pick up what grows or lies about, eat it when hungry, buy it in town
  const food = /\b(berries|apple|raw meat|meat|bread|cheese|potato|bean pod|salted fish|jerky|ration bar|ration pack|canned beans|honey|greens|algae cake|nutrient cube|pie slice)\b/.exec(low);
  if (food && !/you take|you eat|not food/.test(low) && s.r() < 0.6) return 'take ' + food[1]!.split(' ').pop();
  const taken = /you (?:take|buy) (?:the |an? |some )?([a-z -]+?)(?:\.| for)/i.exec(text);
  if (taken && /\b(berries|apple|meat|bread|cheese|potato|pod|fish|jerky|bar|pack|beans|honey|greens|cake|cube|slice|noodles|stew|food)\b/.test(taken[1]!)) { const f = (m.food ?? '').split('|').filter(Boolean); f.push(taken[1]!.trim().split(' ').pop()!); m.food = f.slice(-8).join('|'); }
  if (/hungry|starving/.test(low)) m.hunger = '1';
  if (/you eat/.test(low)) delete m.hunger;
  if (/you aren't carrying|you have no|eat what/.test(low)) m.food = '';
  if (m.hunger) {
    const f = (m.food ?? '').split('|').filter(Boolean);
    if (f.length && n % 2 === 0) { const it = f.pop()!; m.food = f.join('|'); return 'eat ' + it; }
    if (!f.length && !inTown && n % 2 === 1) { const g = goHome(); if (g) return g; }
  }
  if (/tired|exhausted/.test(low) && s.r() < 0.5) return 'sleep';
  // goals, in order: a town, coin, a way, needs, a light, the deep
  const ways = /teach the ways of an? ([a-z -]+?)(?:,| or|\.|")/i.exec(text);
  if (ways) m.way = ways[1]!.trim();
  if (/You are an? [a-z ]+ now|already know the ways/.test(text)) m.trained = '1';
  if (/Type accept/.test(text)) return 'accept';
  // version 10 honours: once it has done something for people, go to court and seek a rank
  if (/You are paid|arrived safely|go back and tell/.test(text)) m.served = '1';
  const ct = /The court of [^.]*? sits in [^.,]*(?:, [a-z ]+ to the (north-?east|north-?west|south-?east|south-?west|north|south|east|west))?\./.exec(text);
  if (ct) { if (ct[1]) m.courtDir = ct[1].replace('-', '').toLowerCase(); else delete m.courtDir; }
  if (/Nobody here talks of the court|There is no court here/.test(text)) { delete m.courtDir; m.courtWait = String(n + 400); }
  if (/rules as [^.]*, from the/.test(text) && !/sits in/.test(text) && m.courtDir !== 'here') { m.courtDir = 'here'; return 'seek advancement'; }
  if (m.courtDir === 'here') {
    if (/does not know you well enough|have not served|can't pay it|highest honour|Honours are given at court/.test(text)) { delete m.courtDir; m.courtWait = String(n + 300); }
    else if (/You are now|Made |Rise,|grants you|names you|raises you/.test(text)) { delete m.courtDir; m.courtWait = String(n + 200); return 'honours'; }
    else return 'seek advancement';
  }
  const wantCourt = !!m.served && n > Number(m.courtWait ?? 0);
  if (wantCourt && !m.courtDir && n % 30 === 17) return 'court';
  if (wantCourt && m.courtDir && n % 8 === 5) return 'court';
  // version 9 ways to earn: a bounty to hunt, loot and finds to sell
  const got = /(?:you find|it leaves|turn up) (?:an? |some )([a-z -]+?)(?:\.| among| in | and| under| at)/i.exec(text);
  if (got && !/nothing/.test(got[1]!)) { const l = (m.loot ?? '').split('|').filter(Boolean); l.push(got[1]!.trim().split(' ').pop()!); m.loot = l.slice(-6).join('|'); }
  if (/Kill it, come back here/.test(text)) {
    const d = DIRS.exec(text), q = / on (?:an? |the )?([a-z -]+?) that lairs/.exec(text);
    if (d) { m.hunt = d[1]!.replace('-', '').toLowerCase(); m.huntN = '0'; m.huntMax = /close by/.test(text) ? '6' : /short walk/.test(text) ? '14' : '30'; }
    if (q) m.quarry = q[1]!.trim().split(' ').pop()!;
  }
  if (/had this week's|nothing owed|someone has already dealt/i.test(text)) { delete m.hunt; delete m.collect; }
  if (m.hunt && /dies|falls dead|collapses|is dead/.test(low)) { delete m.hunt; m.collect = '1'; m.goTown = '1'; }
  // provisions: only from someone who sells food or drink (read their wares, buy the cheapest that feeds or waters)
  const seller = /\b(innkeeper|grower|pedlar|skald|cook|surgeon|barkeep|sawbones|preacher|fishwife|spice trader|cantina keeper|star pilot|bounty hunter|dispenser|citizen|beekeeper|water seller) of [A-Z]/.test(text);
  const foodN = (m.food ?? '').split('|').filter(Boolean).length, drinkN = Number(m.drinks ?? 0);
  const short = foodN < 2 || drinkN < 2 || !!m.hunger || !!m.thirst;
  if (m.waresN === String(n - 1)) {
    const offers = [...text.matchAll(/([A-Z][a-z' -]*?): (\d+) /g)].map((x) => ({ name: x[1]!.toLowerCase(), price: Number(x[2]) })).filter((o) => o.price <= coin);
    const wantDrink = drinkN < 2 || !!m.thirst, wantFood = foodN < 2 || !!m.hunger;
    const fits = offers.filter((o) => (wantDrink && DRINKS.test(o.name)) || (wantFood && /\b(berries|apple|meat|bread|cheese|potato|pod|fish|jerky|bar|pack|beans|honey|greens|cake|cube|slice|noodles|stew|pie)\b/.test(o.name)));
    if (fits.length) { fits.sort((a, b) => a.price - b.price); m.waresN = String(n); return 'buy ' + fits[0]!.name; }
  }
  if (seller && coin >= 2 && short && n - Number(m.waresN ?? -99) > 4) { m.waresN = String(n); return 'wares'; }
  if (inTown) {
    if (m.collect && person && n % 2 === 0) { if (/counts|pays you|transfers|credits you|throws you|tosses you|slides|weighs out/.test(low)) delete m.collect; else return 'collect bounty'; }
    if (m.loot && person && n % 4 === 2) { const l = m.loot.split('|'); const it = l.pop()!; m.loot = l.join('|'); return 'sell ' + it; }
    if (/doesn't pay bounties/.test(text)) m.toSquare = '1';
    if (m.bountyAt && person) { delete m.bountyAt; if (!m.hunt) return 'bounties'; }
    if (person && n % 9 === 4 && !m.hunt && !m.collect) return 'bounties';
    if (m.toSquare && !square) { const g = goHome(); if (g) return g; }
    if (person && !m.asked) { m.asked = '1'; return 'talk'; }
    if (n % 5 === 0 && !/enough for one day/.test(low)) return 'work';
    if (!m.trained && m.way && coin >= 12 && n % 3 === 0) return 'train ' + m.way;
    if (!m.trained && person && n % 7 === 0) return 'train';
    if (m.trained && !m.light && coin >= 8 && n % 4 === 0) { return pick(s.r, ['buy torch', 'buy lamp', 'buy lantern', 'wares']); }
    if (/you buy (?:a |an )?(torch|lamp|lantern|candle)/.test(low)) m.light = '1';
    if (n % 11 === 0) return 'quests';
    if (s.r() < 0.15 && s.exits.length) { m.asked = ''; return 'go ' + pick(s.r, s.exits.filter((d) => d !== 'd' && d !== 'u').length ? s.exits.filter((d) => d !== 'd' && d !== 'u') : s.exits); }
    if (person && s.r() < 0.3) return pick(s.r, ['talk', 'ask about the dungeon', 'ask about danger', 'ask about work']);
    return pick(s.r, ['look', 'work', 'talk', 'wait']);
  }
  // out in the country: follow what the quests list or people said, then dungeons, then home to town
  if (/Type quests|What you have taken on/.test(text)) { const d = DIRS.exec(text); if (d) m.quest = d[1]!.replace('-', '').toLowerCase(); }
  if (/You find |arrived safely|You are paid|Done; go back|go back and tell/.test(text)) { delete m.quest; m.goTown = '1'; }
  if (/(?:dungeon|Deep|Crypt|Tomb|Barrow|Diggings|Tunnels|Derelict|Shelter|Vault|Sewers?|Grotto|Foundry|Undercity)[^.]*to the/i.test(text)) { const d = DIRS.exec(text); if (d) m.deep = d[1]!.replace('-', '').toLowerCase(); }
  if (/you are there/.test(low) && s.exits.includes('d')) return 'go down';
  if (/stairs lead down|steps lead down/.test(low) && s.exits.includes('d') && (m.light || s.r() < 0.3)) return 'go down';
  if (/level \d+ of|first of its/.test(low)) {
    const foe = low.match(/\b(?:a|an|the) ([a-z-]+) (?:is here|watches you|guards|growls|circles|stalks)/);
    if (foe && s.r() < 0.5) return 'attack ' + foe[1];
    if (/key|keycard/.test(low) && s.r() < 0.4) return 'take key';
    if (/locked/.test(low) && s.r() < 0.5) return 'unlock door with key';
    if (s.r() < 0.1) return 'search';
    if (s.r() < 0.05) return 'go up';
    return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'go up';
  }
  if (m.hunt) {
    if (m.quarry && new RegExp('\\b' + m.quarry + '\\b').test(low) && !/isn't here|no [a-z -]+ here|don't see|nothing called/.test(low)) return 'attack ' + m.quarry;
    const foe = low.match(/\b(?:a|an|the) ([a-z-]+) (?:is here|watches you|guards|growls|circles|stalks|snarls|prowls|hisses|bars your way)/);
    if (foe) return 'attack ' + foe[1];
    const k = Number(m.huntN ?? 0) + 1, max = Number(m.huntMax ?? 10); m.huntN = String(k);
    if (k > max + 16) { delete m.hunt; m.goTown = '1'; }
    else if (k <= max) { const go = stepToward(s, m.hunt); if (go) return go; }
    else { const flat = s.exits.filter((d) => d !== 'u' && d !== 'd'); if (flat.length) return 'go ' + pick(s.r, flat); }
  }
  if (n % 7 === 3 && !/level \d+ of/.test(low)) return 'search';
  if (m.courtDir && m.courtDir !== 'here' && !m.hunt && !m.collect && !m.quest) { const go = stepToward(s, m.courtDir); if (go) return go; }
  if (m.quest && n % 10 === 0) return 'quests';
  if (m.quest) { const go = stepToward(s, m.quest); if (go) return go; }
  if (m.trained && !m.deep && n % 25 === 0) return 'where is the dungeon';
  if (m.deep && m.trained) { if (n % 12 === 0) return 'where is the dungeon'; const go = stepToward(s, m.deep); if (go) return go; }
  if (person && s.r() < 0.5) return pick(s.r, ['talk', 'ask about water', 'ask about the village', 'ask about the dungeon']);
  const away = m.town === undefined ? 0 : n - Number(m.town);
  if (m.goTown || m.collect || (m.loot && m.loot.split('|').length >= 3) || (away > 30 && !m.quest && !m.deep)) { const g = goHome(); if (g) return g; }
  const go = headTo(s, 'where is the village');
  if (go) return go;
  return s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
};

export const BOTS: Record<string, Bot> = { explorer, hoarder, chaos, guided, talker, crafter, fighter, trader, quester, survivor, worker, thief, pilgrim, mage, settler, rider, courtier, engineer, banker, keeper, social, duellist, delver, adventurer };

export interface SimOptions {
  registry: Registry;
  systems: System[];
  seed: string;
  /** Called after every turn with the command and the text it got back (for debugging a bot). */
  trace?: (turn: number, input: string, text: string, memo?: Record<string, string>) => void;
  /** Called after every turn with the command and everything the player was shown (sample sessions record these). */
  record?: (turn: number, input: string, result: TurnResult) => void;
  bot: string;
  turns: number;
  /** Random seed for the bot's choices. */
  botSeed?: number;
  /** Run against a server instead of in-process. */
  http?: string;
  /** Real milliseconds the clock moves per turn (default 5000). A long step lets a run cover world years. */
  clockStep?: number;
  /** Called once at the end with the finished game, to read how far the player got. */
  onEnd?: (game: ReturnType<typeof createGame>) => void;
}

export interface SimReport {
  seed: string; bot: string; turns: number;
  rooms: number; deltas: number; carried: number; unknownWords: number;
  /** The lowest level reached (0 on the ground, -n n rooms down). */
  deepest: number;
  created: Record<string, number>;
  failures: string[];
  /** The guided first hour: which goals the player finished, and whether the guide is done. */
  guide: { done: string[]; off: boolean } | null;
  /** What the run did to the world: counts of delta ops, deeds by act and payments by faucet or sink. */
  ops: Record<string, number>;
  /** Money in and out per currency and region, from the run's own log (the operator's economy report). */
  flows: FlowReport;
  /** World days the run covered. */
  days: number;
  /** How far the player got (in-process runs only): deaths and their causes, skills, money, role, quests, kills. */
  progress: Progress | null;
}

/** What a run did for its character: the numbers balance reports and progression limits read. */
export interface Progress {
  deaths: number;
  causes: Record<string, number>;
  role: string;
  /** Skill id to level. */
  skills: Record<string, number>;
  milestones: number;
  /** Coin held at the end (every currency added), and what came in by source and went out by sink. */
  coin: number;
  earned: Record<string, number>;
  spent: Record<string, number>;
  quests: number;
  kills: number;
  /** Steps on the climb from nobody that this run reached (a way learned, a need met, a kill, a dungeon's hoard...). */
  goals: string[];
}

/** Journal kinds that mark a step up, and what a report calls them. */
export const GOALS: Record<string, string> = {
  train: 'learned a way', quest: 'met a need', kill: 'killed a foe', delve: 'reached a hoard', craft: 'made a thing',
  property: 'owned a home', build: 'built', bond: 'gained a companion', learn: 'learned a power', artifact: 'found an artifact',
  war: 'fought in a war', rule: 'took a throne', cure: 'was cured', bounty: 'collected a bounty',
  honour: 'was given a rank', trade: 'rose in a trade', wed: 'won an heir\'s hand', haul: 'hauled freight',
};

/** Reads a finished game's progress (deaths by cause, skills, money, quests and kills). */
export function progressOf(game: ReturnType<typeof createGame>): Progress {
  const p = game.player, c = game.ctx, reg = c.registry;
  const causes: Record<string, number> = {};
  for (const j of p.journal ?? []) if (j.kind === 'death') {
    const k = j.text.replace(/^Died /, '').replace(/\.$/, '');
    causes[k] = (causes[k] ?? 0) + 1;
  }
  const skills: Record<string, number> = {};
  for (const k of Object.keys(p.skills ?? {})) skills[k] = skillLevel(reg, p, k);
  let coin = 0, quests = 0, kills = 0;
  const earned: Record<string, number> = {}, spent: Record<string, number> = {};
  const mine = (acct: string) => acct.endsWith(':' + p.id) || acct === 'player:' + p.id;
  for (const d of c.store.log) {
    if (d.op === 'pay') {
      const m = d as unknown as { from: string; to: string; amount: number };
      if (mine(m.to)) coin += m.amount;
      if (mine(m.from)) coin -= m.amount;
      if (mine(m.to) && !mine(m.from)) earned[m.from.split(':')[0] === 'faucet' ? m.from : m.from.split(':')[0]!] = (earned[m.from.split(':')[0] === 'faucet' ? m.from : m.from.split(':')[0]!] ?? 0) + m.amount;
      if (mine(m.from) && !mine(m.to)) spent[m.to.split(':')[0] === 'sink' ? m.to : m.to.split(':')[0]!] = (spent[m.to.split(':')[0] === 'sink' ? m.to : m.to.split(':')[0]!] ?? 0) + m.amount;
    }
    if (d.op === 'set') {
      const v = (d as { value?: unknown }).value as { done?: string } | null;
      if (String((d as { prop?: string }).prop ?? '').startsWith('need:') && v && v.done === p.id) quests++;
      if (d.by === p.id && (d as { prop?: string }).prop === 'dead' && (d as { value?: unknown }).value) kills++;
    }
  }
  const goals = [...new Set((p.journal ?? []).map((j) => GOALS[j.kind]).filter((g): g is string => !!g))];
  if (coin >= 100) goals.push('had 100 coin');
  return { deaths: p.deaths ?? 0, causes, role: p.role ?? 'none', skills, milestones: (p.milestones ?? []).length, coin, earned, spent, quests, kills, goals };
}

/** What a text-only player reads: text, and pictures of one thing in words (scenes are left out, as before). */
function textOf(m: Message[]): string { return m.map((x) => (x.kind === 'text' ? x.text : x.kind === 'art' ? x.alt : null)).filter((t): t is string => t !== null).join('\n'); }

export function nounsFrom(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\b(?:a|an|the)\s+([a-z-]+(?:\s[a-z-]+)?)/gi)) {
    const w = m[1]!.toLowerCase().split(' ');
    out.add(w[w.length - 1]!);
  }
  return [...out].slice(0, 12);
}

export function exitsFrom(text: string): string[] {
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
    } else if (m.kind === 'art') {
      if (typeof m.alt !== 'string' || m.alt.length < 10 || /undefined|NaN|\[object /.test(m.alt)) fail('a picture with no words, or broken words, after "' + input + '": ' + m.alt);
      if (m.art.view === 'map') {
        const w = m.art.rows[0]?.length ?? 0;
        if (!m.art.rows.length || m.art.rows.some((r) => r.length !== w)) fail('a map with uneven rows after "' + input + '"');
        for (const r of m.art.rows) for (const ch of r) if (!(ch in m.art.legend)) fail('a map cell with no colour (' + ch + ') after "' + input + '"');
        if (!m.art.marks.some((k) => k.mark === 'you')) fail('a map without you on it after "' + input + '"');
      }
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
  // stage 4: every deed is a known act, history is written once per realm and key, a journey resolves once
  const once = new Set<string>();
  for (const d of save.deltas) {
    const m = d as unknown as Record<string, unknown>;
    if (d.op === 'deed' && !registry.get('deeds', String(m.act))) fail('a deed of unknown kind ' + String(m.act));
    if (d.op === 'history') { const k = 'h|' + String(m.realm) + '|' + String(m.key); if (once.has(k)) fail('history written twice: ' + k); once.add(k); }
    if (d.op === 'resolve') { const k = 'r|' + String(m.actor) + '|' + String(m.epoch); if (once.has(k)) fail('a journey resolved twice: ' + k); once.add(k); }
  }
  const ids = new Set<string>();
  for (const d of save.deltas) { if (!d.did) fail('delta without an id: ' + JSON.stringify(d)); else if (ids.has(d.did)) fail('duplicate delta id ' + d.did); else ids.add(d.did); }
}

function opsOf(save: Save | null): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (k: string) => { out[k] = (out[k] ?? 0) + 1; };
  for (const d of save?.deltas ?? []) {
    const m = d as unknown as Record<string, unknown>;
    add(d.op);
    if (d.op === 'deed') add('deed:' + String(m.act));
    if (d.op === 'pay') { if (String(m.from).startsWith('faucet:')) add(String(m.from)); if (String(m.to).startsWith('sink:')) add(String(m.to)); }
  }
  return out;
}

export async function simulate(o: SimOptions): Promise<SimReport> {
  const failures: string[] = [];
  const fail = (m: string) => { if (failures.length < 50) failures.push(m); };
  const bot = BOTS[o.bot];
  if (!bot) throw new Error('No bot "' + o.bot + '". Bots: ' + Object.keys(BOTS).join(', '));
  const state: BotState = { turn: 0, last: null, nouns: [], exits: [], r: rng(o.botSeed ?? h32(o.seed + o.bot)), verbs: o.registry.all<VerbDef>('verbs'), memo: {}, hazards: hazardWords(o.registry) };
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
  let deepest = 0;
  for (let t = 0; t < o.turns; t++) {
    state.turn = t;
    const input = t === 0 ? 'look' : bot(state);
    let r: TurnResult;
    try { r = await send(input); }
    catch (e) { fail('crash on "' + input + '" at turn ' + t + ': ' + ((e as Error).stack ?? e)); break; }
    clock.advance(o.clockStep ?? 5000);
    checkTurn(r, input, fail);
    const text = textOf(r.messages);
    if (o.trace) o.trace(t, input, text, state.memo);
    if (o.record) o.record(t, input, r);
    if (/I don't know the word/.test(text)) unknown++;
    if (r.messages.some((m) => m.kind === 'scene' || (m.kind === 'text' && m.style === 'exits'))) { state.nouns = nounsFrom(text); state.exits = exitsFrom(text); }
    rooms.add(r.status.x + ',' + r.status.y + ',' + r.status.z);
    deepest = Math.min(deepest, r.status.z);
    state.last = r;
    if (core && (t % CHECK_EVERY === CHECK_EVERY - 1 || t === o.turns - 1) && saved) {
      try { checkWorld(saved, o.registry, o.systems, core.game(), fail); }
      catch (e) { fail('world check crashed at turn ' + t + ': ' + (e as Error).message); }
    }
    if (failures.length >= 50) break;
  }
  if (core && o.onEnd) o.onEnd(core.game());
  const progress = core ? progressOf(core.game()) : null;
  const finalSave = saved as Save | null;
  const c = finalSave ? conservation(finalSave.deltas) : { created: {}, moves: 0, problems: [] };
  const carried = core ? core.game().ctx.inventory().length : 0;
  const report: SimReport = {
    seed: o.seed, bot: o.bot, turns: o.turns, rooms: rooms.size, deepest,
    deltas: finalSave ? finalSave.deltas.length : 0, carried, unknownWords: unknown, created: c.created, failures,
    ops: opsOf(finalSave),
    progress,
    flows: flowReport(finalSave ? finalSave.deltas : []),
    days: Math.floor((o.turns * (o.clockStep ?? 5000)) / realMsFor(24 * 60)),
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
  /** The generator version the scenario was written for (default: the newest). */
  version?: number;
  steps: { send: string; expect?: string[]; expectNot?: string[] }[];
}

/** Run a scripted scenario in-process. Returns failures (empty = passed). */
export function runScenario(sc: Scenario, registry: Registry, systems: System[]): string[] {
  let saved: Save | null = null;
  const clock = manualClock();
  const core = createSessionCore({
    registry, systems, playerId: 'scenario', clock, secretKey: SIM_SECRET, fixedVersion: sc.version,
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

export interface CrowdOptions {
  registry: Registry;
  systems: System[];
  seed: string;
  /** One player per entry, each played by the named bot. */
  bots: string[];
  /** Rounds; every player acts once a round. */
  turns: number;
  botSeed?: number;
  clockStep?: number;
}

export interface CrowdReport {
  seed: string; bots: string[]; turns: number; deltas: number; rooms: number; waits: number;
  failures: string[]; ops: Record<string, number>;
}

/**
 * Stage 7: many bots in one shared world, taking turns, on one clock. Checks
 * every turn like simulate(), and every CHECK_EVERY rounds that the log
 * conserves, delta ids are unique, every player stands in bounds, and a world
 * reloaded from its save shows every player the same room.
 */
export function simulateCrowd(o: CrowdOptions): CrowdReport {
  const failures: string[] = [];
  const fail = (m: string) => { if (failures.length < 50) failures.push(m); };
  const clock = manualClock();
  const w = createSharedWorld(newWorldSave(o.seed), { registry: o.registry, systems: o.systems, clock, secrets: createSecrets(SIM_SECRET, o.seed) });
  const names = o.bots.map((b, i) => b[0]!.toUpperCase() + b.slice(1) + 'son' + 'abcdefghijklmnop'[i % 16]);
  const players = o.bots.map((b, i) => {
    const bot = BOTS[b];
    if (!bot) throw new Error('No bot "' + b + '". Bots: ' + Object.keys(BOTS).join(', '));
    const id = 'crowd-' + i;
    w.join(id, names[i]);
    const r = w.command(id, 'look');
    const g = w.game(id)!;
    const last: TurnResult = { ...messagesFor(g, r.lines), queries: r.queries, status: statusOf(g) };
    const state: BotState = { turn: 0, last, nouns: [], exits: [], r: rng((o.botSeed ?? h32(o.seed)) + i * 7919), verbs: o.registry.all<VerbDef>('verbs'), memo: {}, hazards: hazardWords(o.registry), me: names[i], others: names.filter((_, j) => j !== i) };
    return { id, bot, state, until: 0 };
  });
  let waits = 0;
  const rooms = new Set<string>();
  for (let t = 0; t < o.turns; t++) {
    for (const p of players) {
      if (clock.now() < p.until) continue;
      p.state.turn = t;
      const input = p.bot(p.state);
      let res: ReturnType<typeof w.command>;
      try { res = w.command(p.id, input); }
      catch (e) { fail('crash on "' + input + '" by ' + p.id + ' at round ' + t + ': ' + ((e as Error).stack ?? e)); continue; }
      if (res.wait) { waits++; p.until = clock.now() + res.wait; continue; }
      const g = w.game(p.id)!;
      const r: TurnResult = { ...messagesFor(g, [...res.lines, ...w.poll(p.id)]), queries: res.queries, status: statusOf(g) };
      checkTurn(r, input, fail);
      const text = textOf(r.messages);
      if (r.messages.some((m) => m.kind === 'scene' || (m.kind === 'text' && m.style === 'exits'))) { p.state.nouns = nounsFrom(text); p.state.exits = exitsFrom(text); }
      rooms.add(r.status.x + ',' + r.status.y + ',' + r.status.z);
      p.state.last = r;
    }
    clock.advance(o.clockStep ?? 5000);
    if (t % 20 === 19) w.tick();
    if (t % CHECK_EVERY === CHECK_EVERY - 1 || t === o.turns - 1) {
      const save = w.save();
      for (const pr of conservation(save.deltas).problems) fail('conservation: ' + pr);
      const ids = new Set<string>();
      for (const d of save.deltas) { if (!d.did) fail('delta without an id'); else if (ids.has(d.did)) fail('duplicate delta id ' + d.did); else ids.add(d.did); }
      for (const p of players) { const pos = w.game(p.id)!.player.pos; if (pos && !inBounds(pos[0], pos[1], pos[2])) fail(p.id + ' stands out of bounds'); }
      // a reload sees every room the way the live world does
      const again = createSharedWorld(structuredClone(save), { registry: o.registry, systems: o.systems, clock, secrets: createSecrets(SIM_SECRET, o.seed) });
      for (const p of players) {
        const a = w.game(p.id)!, b = again.join(p.id);
        if (!a.player.pos) continue;
        const da = JSON.stringify(a.ctx.roomThings(a.ctx.key()).map((x) => x.id).sort()), db = JSON.stringify(b.ctx.roomThings(b.ctx.key()).map((x) => x.id).sort());
        if (da !== db) fail('a reloaded world shows ' + p.id + ' a different room at ' + a.ctx.key());
      }
    }
    if (failures.length >= 50) break;
  }
  const save = w.save();
  return { seed: o.seed, bots: o.bots, turns: o.turns, deltas: save.deltas.length, rooms: rooms.size, waits, failures, ops: opsOf(save as unknown as Save) };
}
