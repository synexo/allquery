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

/** World minutes a turn takes in simulated play: a person who types every 15 seconds or so, on the world clock from 2026-12-16. */
export const TURN_MINUTES = 10;
export const TURN_MS = realMsFor(TURN_MINUTES);
import { adventurer, exitsFrom, hazardWords, headTo, lastText, nounsFrom, choose as pick, stepToward, textOf, type Bot, type BotState } from '../engine/brain.js';
export { nounsFrom, exitsFrom, type Bot, type BotState } from '../engine/brain.js';
export const SIM_SECRET = secretKeyFromHex('5'.repeat(64));
const CHECK_EVERY = 25;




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
  // a tip's own example names something really here: do just that
  const eg = tip.match(/for example ((?:examine|take|attack) the [a-z -]+?)\./);
  const fierce = /too strong for you|surely kill you|hard fight for you|hurt you badly/i.test(lastText(s).join(' '));
  if (eg && !(eg[1]!.startsWith('attack') && fierce)) return eg[1]!;
  // someone sent us to a person with a trouble: the game shows the way at each place, so take it
  const toward = lastText(s).join(' ').match(/You could try: (go [nsew]), toward/);
  // version 28: the game offers to walk the way in one go; a person on an errand usually takes it
  const walkOn = lastText(s).join(' ').match(/, or (travel to [a-z' -]+?) in one go/i);
  if (walkOn && s.r() < 0.7) return walkOn[1]!.toLowerCase();
  if (toward && s.r() < 0.85) return toward[1]!;
  if (tip.includes('examine') && s.nouns.length) return 'examine ' + pick(s.r, s.nouns);
  if (tip.includes('take') && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (tip.includes('read')) return 'read ' + (s.nouns.length ? pick(s.r, s.nouns) : 'note');
  if (tip.includes('with status')) return 'status';
  if (tip.includes('inventory')) return 'inventory';
  if (tip.includes('map')) return 'map';
  if (tip.includes('where is')) return pick(s.r, ['where is the village', 'where is water', 'where is the market']);
  // someone sends us on: remember the way before anything else, so a chat about the place doesn't make us forget it
  const sent = npc.match(/(short walk|long walk|walk)? ?to the (north-east|north-west|south-east|south-west|northeast|northwest|southeast|southwest|north|south|east|west)\b/);
  if (sent) { s.memo.heading = sent[2]!.replace('-', ''); s.memo.left = sent[1] === 'long walk' ? '6' : '3'; }
  const who = npc.match(/^([A-Z][a-z]+), [^.]*is here\./m)?.[1];
  // a person already talked to says the same again: once is enough, unless they are new
  if (npc && /is here\./.test(npc) && who && !(s.memo.talked ?? '').split(',').includes(who)) {
    s.memo.talked = [...(s.memo.talked ?? '').split(',').filter(Boolean).slice(-8), who].join(',');
    delete s.memo.heading;
    return s.r() < 0.6 ? 'talk' : 'ask about ' + pick(s.r, ['here', 'home', 'the road', 'water', 'the past', 'the market']);
  }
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
  // round 7: a trader buys and loads from what the game offers (chips), and sells only what it carries
  const opts = (s.last?.messages ?? []).flatMap((m) => (m.kind === 'text' && m.options?.length ? m.options : [])).filter((o) => /^(?:buy|sell|load) [a-z]/.test(o));
  // what a shop's list names (one line each, "- a lamp for 5 ..."), not words out of a sentence
  const items = [...text.matchAll(/^(?:An? |Some )?([A-Za-z][a-z -]+?): \d/gm)].map((m) => m[1]!.trim().split(' ').pop()!.toLowerCase()).filter(Boolean);
  const held = (s.memo.held ?? '').split('|').filter(Boolean).map((h) => h.split(' ').pop()!);
  const got = text.match(/You buy (?:a |an |some )?([a-z -]+?) for/);
  if (got) s.memo.got = got[1]!.split(' ').pop()!;
  const sellable = [...new Set([...(s.memo.got ? [s.memo.got] : []), ...held])];
  if (opts.length && s.r() < 0.7) { const o = pick(s.r, opts); s.memo.did = o; return o; }
  // round 8: told who keeps a shop and which way, a trader goes there rather than ask again
  const shopWay = /nobody here to trade with[^\n]*\n?[^\n]*You could try: go (\w+)/i.exec(text);
  if (shopWay && s.r() < 0.9) { s.memo.stay = '0'; s.memo.did = ''; return 'go ' + shopWay[1]!; }
  // a sale refused is not tried again in the same room
  const no = /^You aren't carrying |won't buy|doesn't deal in|has no use for/m.test(text) ? (s.memo.did ?? '') : '';
  if (no) s.memo.noSell = [...(s.memo.noSell ?? '').split('|').slice(-6), no].join('|');
  if (/is here\./.test(text) || /^wares|^buy|^sell|^talk|^freight|^load/.test(s.memo.did ?? '')) {
    delete s.memo.heading;
    const stay = Number(s.memo.stay ?? 0);
    if (stay < 8) {
      s.memo.stay = String(stay + 1);
      const x = s.r();
      const fresh = s.memo.waresAt !== s.memo.room;
      if (stay === 0 && fresh) s.memo.waresAt = s.memo.room ?? '';
      const sells = sellable.filter((h) => !(s.memo.noSell ?? '').split('|').includes('sell ' + h));
      const cmd = stay === 0 && fresh ? 'wares' : x < 0.35 && items.length ? 'buy ' + pick(s.r, items) : x < 0.6 && sells.length ? 'sell ' + pick(s.r, sells) : pick(s.r, ['freight', 'goods', ...(s.memo.talked === s.memo.room ? [] : ['talk'])]);
      if (cmd === 'talk') s.memo.talked = s.memo.room ?? '';
      s.memo.did = cmd;
      return cmd;
    }
  }
  s.memo.stay = '0'; s.memo.did = '';
  const go = headTo(s, pick(s.r, ['where is the market', 'where is the village']));
  if (go && s.r() < 0.6) return go;
  const x = s.r();
  if (x < 0.15 && sellable.length) return 'sell ' + pick(s.r, sellable);
  if (x < 0.22) return pick(s.r, ['inventory', 'goods', 'freight']);
  if (x < 0.3 && s.nouns.length) return 'take ' + pick(s.r, s.nouns);
  if (x < 0.4) return pick(s.r, ['where is the market', 'where is the village']);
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
  // round 8: a worker remembers it is in town until a step takes it out of the streets
  const townWords = /houses of|heart of|square|is here\.|Nobody is home|a lane in|street/i.test(text);
  if (townWords) s.memo.town = '1'; else if (/^You go /m.test(text)) s.memo.town = '';
  const inTown = townWords || s.memo.town === '1';
  if (inTown) {
    delete s.memo.heading;
    if (/too tired|tired|exhausted/i.test(text)) return pick(s.r, ['sleep', 'rest']);
    if (/hungry|starving/i.test(text)) return pick(s.r, ['eat', 'buy bread', 'buy meat', 'wares']);
    if (/thirsty|parched|mouth is dry|thirst is desperate/i.test(text)) return pick(s.r, ['drink', 'buy water', 'buy drink', 'buy ale']);
    const x = s.r();
    // round 8: the game names who takes on hands by the day, and the way: a worker goes there and works
    const hire = /takes on hands by the day[^.]*\. You could try: go (\w+)/.exec(text);
    if (hire && s.r() < 0.9) return 'go ' + hire[1]!;
    if (/enough for one day|isn't working now/.test(text) && s.r() < 0.6) return pick(s.r, ['sleep', 'talk', 'news', 'status', ...(s.exits.length ? ['go ' + pick(s.r, s.exits)] : [])]);
    if (/is here\./.test(text) && !/enough for one day|isn't working now/.test(text) && s.memo.asked !== lastText(s)[0] && s.r() < 0.8) { s.memo.asked = lastText(s)[0] ?? ''; return 'work'; }
    if (/pays you/.test(text) && s.r() < 0.5) return pick(s.r, ['status', 'wares', 'sleep', 'news']);
    if (x < 0.35) return 'work';
    if (x < 0.45) return pick(s.r, ['home', 'buy house', ...(/the key is yours/.test(lastText(s).join(' ')) || s.memo.house ? (s.memo.house = '1', ['pay upkeep']) : []), 'pay fine']);
    if (x < 0.55) return pick(s.r, ['news', 'standing', 'laws', 'read market board', 'read notice board', 'history']);
    if (x < 0.62) return pick(s.r, ['status', 'journal', 'wares']);
    if (x < 0.62 + (/enough for one day/.test(text) ? 0.3 : 0.04) && s.exits.length) { s.memo.town = ''; return 'go ' + pick(s.r, s.exits); }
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
  // round 8: a mage learns before casting: it keeps the spells the game says it knows, and seeks a teacher in town
  const knowM = /You know ([a-z, -]+?)(?: and ([a-z -]+))?\./.exec(text);
  if (knowM && !/no spells/.test(text)) s.memo.spells = [...knowM[1]!.split(', '), ...(knowM[2] ? [knowM[2]] : [])].join('|');
  if (/You know no spells/.test(text)) s.memo.spells = '-';
  if (/You are an? [a-z]+ now|You learn /.test(text)) delete s.memo.spells;
  // a god holds sway here, or the gods feel close: a mage prays (once a place)
  if (/heard you today already/.test(text)) s.memo.prayed = String(s.turn + 40);
  if (/holds sway here|gods feel close|shrine is to/.test(text) && s.turn >= Number(s.memo.prayed ?? 0) && s.r() < 0.7) { s.memo.prayed = String(s.turn + 15); return 'pray'; }
  const teach = /I can teach the ways of an? ([a-z -]+?)(?:,| or |")/.exec(text);
  if (teach && s.r() < 0.8) return 'train ' + teach[1]!;
  const spells = (s.memo.spells ?? '').split('|').filter((x) => x && x !== '-');
  if (!s.memo.spells && s.r() < 0.3) return 'spells';
  if (!spells.length) {
    if (/is here\./.test(text) && s.memo.trainAt !== lastText(s)[0] && s.r() < 0.6) { s.memo.trainAt = lastText(s)[0] ?? ''; return pick(s.r, ['train', 'talk']); }
    const go = headTo(s, 'where is the village');
    if (go && s.r() < 0.7) return go;
  }
  const x = s.r();
  if (x < 0.12 && spells.length) return 'cast ' + pick(s.r, spells);
  if (x < 0.16) return pick(s.r, ['gods', 'search', ...(spells.length ? ['spells'] : [])]);
  if (x < 0.24 && s.nouns.length) return pick(s.r, ['take ', 'examine ', 'read ']) + pick(s.r, s.nouns);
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
  // a courtier keeps to town: the streets of a v19 town say whose town it is ("This is Tibash, a port...")
  if (/is here\.|square|heart of|court|houses of|this is [a-z' -]+, an? /i.test(text) && s.r() < 0.85) {
    // round 7: a courtier's business is the court, honours, tongues and brews: each once early, then the rest now and then
    const plan = (s.memo.plan ?? 'court|tongues|honours|brews|standing').split('|').filter((x) => x && x !== '-');
    if (plan.length && s.r() < 0.7) { const next = plan.shift()!; s.memo.plan = plan.join('|') || '-'; return next; }
    if (s.r() < 0.6) return pick(s.r, ['court', 'court', 'honours', 'stand for election', 'tongues', 'tongues', 'brews', 'standing', 'titles', 'hire', 'companions']);
    return pick(s.r, ['claim the throne', 'take seal', 'legends', 'holidays', 'compose song', 'compose a poem about the sea', 'tame', 'feed', 'disguise', 'go by Ash', 'news', 'history', 'advance', 'propose']);
  }
  const go = headTo(s, s.memo.seat ? 'where is ' + s.memo.seat : pick(s.r, ['court', 'where is the village']));
  if (go && s.r() < 0.85) return go;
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
  if ((under || /stairs|steps lead|way down|hatch|shaft|cave mouth|mouth of a cave|opening in the|down below|leads down/.test(low)) && s.exits.includes('d') && s.r() < 0.6) return 'go down';
  // round 6: a delver takes what a delver needs and what is worth money
  const loot = /You notice [^\n]*?\b(lantern|lamp|torch|ring|coins?|key|rope|salve|gem)\b/i.exec(text);
  if (loot && !/^You take /m.test(text) && s.r() < 0.7) return 'take ' + loot[1]!.toLowerCase();
  // round 6: a person here is asked by name about the dungeons, not the air
  const who = /^([A-Z][a-z'-]+)(?: [A-Z][a-z'-]+)?, (?:a|an|the) [^\n]* is here\./m.exec(text);
  if (who && !under && s.memo.askedDungeon !== who[1] && s.r() < 0.7) { s.memo.askedDungeon = who[1]!; return 'ask ' + who[1]!.toLowerCase() + ' about dungeons'; }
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


/** Direction words to exits. */
const DIR_OF: Record<string, string> = { north: 'n', south: 's', east: 'e', west: 'w', up: 'u', down: 'd' };

/** Answers that refuse a command: a careful player doesn't send the same command again straight away. */
const REFUSED = /^(?:You see no |You aren't carrying |You don't have |I don't know |There is no |There's no |Nobody here |You can't |You cannot |You have nothing |You have no |Nothing here |You already have |There is nobody here to |You owe nothing)|enough for one day|doesn't pay by the day|^Which [a-z -]+, the |has no work for you|isn't here|doesn't want |^You are not (?:tired|hungry|thirsty) enough|^You know no |^You don't know a spell|no god holds sway|nothing here to (?:hear|cast)|^The changer doesn't|Nothing happens\.|Nobody answers\./m;
/** Commands a heeding bot never takes from a cue or a suggestion: they leave the world or turn the tips off. */
const NOT_HEEDED = /^(?:help|reset|seed\b|hints off|quit|erase)/;

/**
 * Sample sessions: a bot that heeds what the game tells it, as a careful newcomer would. It answers the first
 * reflection, does what a "Type ... to" line offers (once each), now and then taps a suggestion, uses only words
 * for things it was shown (the "You notice" list and the people here), and doesn't send a command again that the
 * game just refused. Everything else is the bot's own choice.
 */
/** A bot that heeds the game's cues. `hunt` is how often it goes for prey the game calls easy (round 8: only a fighter hunts by habit). */
/** The lines version 33 adds when nothing else offers a tap (packs/text/next-v33.json). */
const NEXT_LINE = /^(?:You could try: |You haven't been |The way to .*You could try: |.* someone you haven't spoken to\.|Without a light there is little)/;
export function heeding(bot: Bot, hunt = 0.75): Bot {
  return (s) => {
    const msgs = s.last?.messages ?? [];
    const all = lastText(s).join('\n');
    const memo = s.memo;
    const list = (k: string) => (memo[k] ?? '').split('|').filter(Boolean);
    const done = new Set(list('heeded'));
    // what was refused in one place may work in the next: forget refusals on arriving somewhere new
    const at = msgs.find((m) => m.kind === 'text' && m.style === 'title');
    if (at?.kind === 'text' && memo.refRoom !== at.text) { memo.refRoom = at.text; delete memo.refused; }
    if (/surely kill you|far too strong|too strong for you|hurt you badly/.test(all)) memo.lastWarn = all.match(/[^.\n]*(?:surely kill you|far too strong|too strong for you|hurt you badly)[^.\n]*/)![0]; else if (at?.kind === 'text') delete memo.lastWarn;
    // a walk stopped before its first step (something just ahead) is as good as refused here: a person does something else
    if (memo.sent && (REFUSED.test(all) || (/^travel to /.test(memo.sent) && /^You stop: /m.test(all) && !/^You walk /m.test(all)))) memo.refused = [...list('refused').slice(-15), memo.sent].join('|');
    const no = new Set(list('refused'));
    const send = (c: string, heeded = false) => {
      if (heeded) { done.add(c); memo.heeded = [...done].slice(-40).join('|'); }
      // a person names a thing in full where two things here share a word ("the blue flower", not "flower")
      const one = /^([a-z]+) ([a-z]+)$/.exec(c);
      const fulls = one ? [...new Set([...list('fulls'), ...list('held')])].filter((f) => f.split(' ').pop() === one[2]) : [];
      if (one && fulls.length > 1) c = one[1] + ' ' + pick(s.r, fulls);
      memo.sent = c; return c;
    };
    // asked which one, a person answers with one of the two the game named
    const which = /^Which [a-z -]+?, the (.+)\?$/m.exec(all);
    if (which && memo.sent && !memo.answered) {
      const names = which[1]!.split(/, the | or the /), verb = memo.sent.split(' ')[0]!;
      memo.answered = '1';
      if (s.r() < 0.9) { const c = verb + ' ' + pick(s.r, names); memo.sent = c; return c; }
    } else delete memo.answered;
    // only words for what it was shown: the things it notices and the people here
    if (msgs.some((m) => m.kind === 'scene')) {
      // a person is named by their name (before the first comma), not by the words that describe them
      const shown = msgs.flatMap((m) => (m.kind !== 'text' ? [] : /^(?:You notice |Fixed in place here: )/.test(m.text) ? [m.text] : m.style === 'npc' ? [m.text.split(',')[0]!] : [])).join(' ').toLowerCase();
      s.nouns = s.nouns.filter((n) => new RegExp('\\b' + n.replace(/[^a-z0-9 -]/g, '') + '\\b').test(shown));
      // what it could carry: the last word of each thing on the "You notice" line (not what is fixed in place)
      const carry = msgs.flatMap((m) => (m.kind === 'text' && m.text.startsWith('You notice ') ? [m.text.slice(11).replace(/\.$/, '')] : [])).join(', ').split(/, | and /).map((x) => x.trim().split(/\s+/).pop()!.toLowerCase()).filter((x) => /^[a-z]+$/.test(x));
      memo.carry = carry.join('|');
      // the full names of what it notices, so two things that share a word can be told apart
      memo.fulls = msgs.flatMap((m) => (m.kind === 'text' && /^(?:You notice |Fixed in place here: )/.test(m.text) ? [m.text.replace(/^(?:You notice |Fixed in place here: )/, '').replace(/\.$/, '')] : [])).join(', ').split(/, | and /).map((x) => x.trim().toLowerCase().replace(/^(?:an?|the|some|\d+) /, '')).filter((x) => /^[a-z -]+$/.test(x)).join('|');
    }
    if (msgs.some((m) => m.kind === 'scene')) {
      const t = msgs.find((m) => m.kind === 'text' && m.style === 'title');
      if (t?.kind === 'text') memo.room = t.text;
      if (msgs.some((m) => m.kind === 'text' && m.style === 'npc' && /is here\./.test(m.text))) memo.npcRoom = memo.room; else delete memo.npcRoom;
    }
    for (const m of all.matchAll(/^You (?:take|pick up) (?:an? |the |some )?([a-z -]+?)(?: from [^.]*)?\./gm)) memo.held = [...list('held').filter((h) => h !== m[1]), m[1]!].slice(-20).join('|');
    if (/^You take /m.test(all)) memo.carrying = ((memo.carrying ?? '') + ' ' + all.match(/^You take ([^.]+)/m)![1]).slice(-300);
    const opts = msgs.flatMap((m) => (m.kind === 'text' && m.options?.length ? m.options : [])).filter((o) => !NOT_HEEDED.test(o));
    // the first reflection: keep the look, or change one thing about it
    // round 7: a newcomer offered their reflection looks (it is the one chance to shape how they look)
    if (opts.includes('look at my reflection') && !done.has('look at my reflection')) return send('look at my reflection', true);
    const look = opts.filter((o) => /^(?:keep my look|change my )/.test(o));
    if (look.length && !done.has('reflection')) { done.add('reflection'); return send(pick(s.r, look), true); }
    if (look.length && look.includes('keep my look') && !done.has('keep my look')) return send('keep my look', true);
    // the game warns before the look is settled for good (version 23): a player who meant it says it again
    if (/yours for good/.test(all) && !done.has('keep for good')) { done.add('keep for good'); return send('keep my look', true); }
    // too dark to see, or badly hurt: a person turns back the way they came, or rests
    const back0 = { n: 's', s: 'n', e: 'w', w: 'e', u: 'd', d: 'u', north: 'south', south: 'north', east: 'west', west: 'east', up: 'down', down: 'up' } as Record<string, string>;
    // (underground, the way out is up: a person in the dark climbs out rather than pace between two dark rooms)
    const up = s.exits.find((x) => x === 'u' || x === 'up');
    if (memo.sent?.startsWith('go ') && /too dark to (?:see|make)/.test(all) && up && !/dusk|night|stars|the sky|light is failing/i.test(all) && !/light/.test(memo.carrying ?? '') && s.r() < 0.85) { memo.went = up; return send('go ' + up); }
    // version 28: lost in the dark, a person heads for the lit streets of a town they know
    const lit = /You could try: (travel to [a-z' -]+?), where the streets are lit/im.exec(all);
    if (lit && s.r() < 0.85) return send(lit[1]!.toLowerCase());
    // turning back once; a second dark room the other way means pacing, so not again straight away
    if (memo.sent?.startsWith('go ') && memo.turned !== memo.sent && /too dark to (?:see|make)/.test(all) && memo.went && s.exits.includes(back0[memo.went]!) && !/light/.test(memo.carrying ?? '') && s.r() < 0.8) {
      const b = back0[memo.went]!; memo.went = b; memo.turned = 'go ' + b; return send('go ' + b);
    }
    // set on by something the game called too strong: a person gets away, not stand there and pray
    if (/^Health \d+ of \d+/m.test(all) && /surely kill you|far too strong|too strong for you|hurt you badly/.test(memo.lastWarn ?? '') && !memo.sent?.startsWith('go ') && s.exits.length) {
      const way = memo.went && s.exits.includes(back0[memo.went]!) ? back0[memo.went]! : pick(s.r, s.exits);
      memo.went = way; return send('go ' + way);
    }
    // badly hurt with something still at you: a person gets away first (resting is refused with danger this close)
    if (/badly hurt|barely stand/.test(all) && /slashes|bites|claws|lunges|attacks you|gores|strikes you/i.test(all) && s.exits.length) { const way = memo.went && s.exits.includes(back0[memo.went]!) ? back0[memo.went]! : pick(s.r, s.exits); memo.went = way; return send('go ' + way); }
    if (/badly hurt|barely stand/.test(all) && memo.sent !== 'rest' && s.r() < 0.7) return send(memo.went && s.exits.includes(back0[memo.went]!) && s.r() < 0.5 ? 'go ' + back0[memo.went]! : 'rest');
    // version 27: a creature that bolted one way: a hunter often follows it, and goes for it again there
    const fled = /It is gone to the (north|south|east|west)\./.exec(all);
    const quarry = /^attack (.+)$/.exec(memo.sent ?? '');
    if (fled && quarry && s.r() < 0.7) { memo.chase = quarry[1]!; return send('go ' + fled[1]!); }
    if (memo.chase) { const q = memo.chase, went = memo.sent?.startsWith('go '); delete memo.chase; if (went && new RegExp('\\b' + q + '\\b(?! circles| flies)', 'i').test(all) && s.r() < 0.9) return send('attack ' + q); }
    // a fight under way: a person keeps at it while the creature stands and they aren't badly hurt
    const swung = /^attack (.+)$/.exec(memo.sent ?? '');
    if (swung && /^You (?:hit|miss) the /m.test(all) && !/^It leaves |is gone to the|^Milestone|badly hurt and|close to finished|barely stand/m.test(all) && s.r() < 0.9) return send(memo.sent!);
    // what a kill leaves: a person often picks it up
    const left = /^It leaves (?:an? |some )([a-z -]+?)(?:,| and |\.)/m.exec(all);
    if (left && !done.has('take:' + memo.room + ':' + left[1]) && s.r() < 0.7) { done.add('take:' + memo.room + ':' + left[1]); memo.heeded = [...done].slice(-40).join('|'); return send('take ' + left[1]!.split(' ').pop()!); }
    // version 26: a creature the game says looks easy or a fair match: a person who is well often goes for it
    const prey = /^The ([a-z -]+?) (?:looks easy prey|would be no match|looks a fair match|could be beaten)/m.exec(all);
    // round 6: "just ahead to the east" is not here: step up to it first, then go for it there
    const ahead = /is just ahead to the (north|south|east|west|[a-z]+)\./.exec(all);
    if (prey && ahead && !/hurt|wounded|bleeding|quick to run/.test(all) && s.r() < 0.8 * hunt) { const d = DIR_OF[ahead[1]!]; if (d && s.exits.includes(d)) { memo.chase = prey[1]!; return send('go ' + d); } }
    // round 8: prey the game says runs from a blade is left alone, mostly
    if (prey && !ahead && !done.has('hunt:' + memo.room) && !/hurt|wounded|bleeding/.test(all) && s.r() < (/quick to run/.test(all) ? hunt / 4 : hunt)) { done.add('hunt:' + memo.room); memo.heeded = [...done].slice(-40).join('|'); return send('attack ' + prey[1]!); }
    // offered a trouble to take on (version 33 offers accept as a tap, not a line to type): a newcomer mostly does
    if (opts.includes('accept') && !done.has('accept:' + memo.room) && s.r() < 0.9) { done.add('accept:' + memo.room); memo.heeded = [...done].slice(-40).join('|'); return send('accept'); }
    // someone pointed the way to a person with a trouble (version 26): most players take the step
    // version 28: where a letter or terms were meant for, a person does what the game says to do there
    const there = /is here\. You could try: ((?:give [a-z' -]+ to|talk to) [a-z'-]+)/m.exec(all);
    if (there && !done.has(there[1]!) && s.r() < 0.9) return send(there[1]!, true);
    // a creature the game says is too strong: keep away from the way that leads to it for a while
    if (/far too strong|surely kill you|hard fight for you|hurt you badly/.test(all)) memo.fear = memo.turns ?? '0';
    const afraid = Number(memo.turns ?? 0) - Number(memo.fear ?? -99) < 12;
    const step = afraid ? null : /^You could try: go (\w+), toward /m.exec(all);
    const walkOn = afraid ? null : /, or (travel to [a-z' -]+?) in one go/im.exec(all);
    if (walkOn && s.r() < 0.6) return send(walkOn[1]!.toLowerCase());
    if (step && s.r() < 0.6) return send('go ' + step[1]!);
    // now and then a look at how it is doing, as a person glances at a health bar
    const turnNo = Number(memo.turns ?? 0) + 1; memo.turns = String(turnNo);
    if (turnNo % 23 === 0) return send('status');
    // something it just looked at and could carry: a person often picks it up
    const exam = /^examine (\w+)$/.exec(memo.sent ?? '');
    if (exam && list('carry').includes(exam[1]!) && !no.has('take ' + exam[1]!) && !REFUSED.test(all) && s.r() < 0.6) return send('take ' + exam[1]!);
    // a line that says what to type
    for (const m of all.matchAll(/\b[Tt]ype ([a-z][a-z' ]{1,30}?)(?= to | and |,|\.|$)/g)) {
      const c = m[1]!.trim();
      if (!done.has(c) && !no.has(c) && !NOT_HEEDED.test(c) && !/ or | for /.test(c)) return send(c, true);
    }
    // a suggestion, now and then
    const fresh = opts.filter((o) => !done.has(o) && !no.has(o) && !/^(?:keep my look|change my )/.test(o));
    // version 33 offers something after every turn; a player with aims of their own takes those general offers less often
    const general = msgs.some((m) => m.kind === 'text' && !!m.options?.length && NEXT_LINE.test(m.text));
    if (fresh.length && s.r() < (general ? 0.15 : 0.5)) { const safe = fresh.filter((o) => !(afraid && /^travel to /.test(o))); if (safe.length) return send(pick(s.r, safe), true); }
    // a person only reads, takes, eats or examines what they have seen here or carry
    const known = new Set([...list('fulls'), ...list('held')].map((f) => f.split(' ').pop()!));
    const unseen = (x: string) => { if (/^(?:hack|feed|dismiss|tame|light|ride|read|take|examine)$/.test(x)) return msgs.length > 0; const m = /^(?:read|take|examine|eat|fill|memorise|drink from|open|hack|light) (?:the )?([a-z -]+)$/.exec(x); return !!m && msgs.length > 0 && !known.has(m[1]!.split(' ').pop()!) && !known.has(m[1]!.split(' ').pop()!.replace(/s$/, '')); };
    let c = bot(s);
    for (let i = 0; i < 8 && (no.has(c) || unseen(c)); i++) c = bot(s);
    if (unseen(c)) { const f = list('fulls').filter((x) => !no.has('examine ' + x)); c = f.length && s.r() < 0.6 ? 'examine ' + pick(s.r, f) : s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look'; }
    if (no.has(c)) c = s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
    // a question it asked a moment ago gets the same answer: ask it again only now and then
    const recent = list('recent');
    if (!c.startsWith('go ') && recent.includes(c) && (/^(?:inventory|status|map|journal|wares|pay |skills|talk|where is|gods|train|help)\b/.test(c) || s.r() < 0.8)) c = s.exits.length ? 'go ' + pick(s.r, s.exits) : 'look';
    memo.recent = [...recent, c].slice(-8).join('|');
    // a sign of a trap ahead (version 25): a careful player goes another way, or goes on and searches first
    // ("the way north and east" from version 25, "to the north and down below" from version 29)
    const careful = /^Careful: .*$/m.exec(all)?.[0] ?? '';
    const sign = careful ? [careful, [...careful.matchAll(/\b(north|south|east|west|up|down)\b/g)].map((m) => m[1]).join(', ')] as const : null;
    if (memo.searchNext) { delete memo.searchNext; return send('search'); }
    const go0 = /^go (\w+)$/.exec(c);
    if (sign && go0) {
      const short: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };
      const ways = sign[1]!.split(/, | and /), dir = short[go0[1]!] ?? go0[1]!;
      if (ways.includes(dir)) {
        const other = s.exits.filter((x) => !ways.includes(short[x] ?? x));
        if (other.length && s.r() < 0.85) c = 'go ' + pick(s.r, other);
        else memo.searchNext = '1';
      }
    }
    const move = /^go (\w+)$/.exec(c);
    if (move) {
      // curious before it leaves: a look at something new here, or a word with someone it hasn't met
      const title = msgs.find((m) => m.kind === 'text' && m.style === 'title');
      if (title && title.kind === 'text') memo.room = title.text;
      const seen = new Set(list('looked'));
      const here = (memo.room ?? '') + ':';
      // someone was here when it last looked (the last turn may have been something else, an examine)
      const npc = msgs.some((m) => m.kind === 'text' && m.style === 'npc' && /is here\./.test(m.text)) || memo.npcRoom === memo.room;
      // the things named in the "You notice" line: the last word of each
      const notice = msgs.flatMap((m) => (m.kind === 'text' && /^(?:You notice |Fixed in place here: )/.test(m.text) ? [m.text] : [])).join(', ');
      const named = notice.replace(/(?:^|, )(?:You notice |Fixed in place here: )/g, ', ').replace(/^, /, '').replace(/\.(?:, |$)/g, ', ').split(/, | and /).filter(Boolean).map((x) => x.trim().split(/\s+/).pop()!.toLowerCase()).filter((x) => /^[a-z]+$/.test(x));
      const fresh = [...new Set(named)].filter((n) => !seen.has(here + n) && !no.has('examine ' + n));
      const curious = npc && !seen.has(here + '@talk') ? '@talk' : fresh.length ? pick(s.r, fresh) : '';
      // someone here it hasn't spoken to: a person nearly always says hello before walking on
      if (curious && s.r() < (curious === '@talk' ? 0.9 : 0.6)) {
        memo.looked = [...seen, here + curious].slice(-80).join('|');
        return send(curious === '@talk' ? 'talk' : 'examine ' + curious);
      }
      // and it doesn't turn straight back the way it came, unless there is no other way
      const back = { n: 's', s: 'n', e: 'w', w: 'e', u: 'd', d: 'u', north: 'south', south: 'north', east: 'west', west: 'east', up: 'down', down: 'up' } as Record<string, string>;
      const others = s.exits.filter((x) => x !== back[memo.went ?? '']);
      // (a bot keeping to a heading someone gave it goes where it was told)
      if (!memo.heading && move[1] === back[memo.went ?? ''] && others.length && s.r() < 0.8) c = 'go ' + pick(s.r, others);
      memo.went = /^go (\w+)$/.exec(c)![1]!;
    }
    return send(c);
  };
}

/**
 * The tapper (version 33): never types. It taps what the game offers, the newest offer most of the time and another
 * now and then, and looks around when nothing is offered (which the review counts as a turn with no tap). It shows
 * whether the game can be played by tapping alone.
 */
const tapper: Bot = (s) => {
  const offers = (s.last?.messages ?? []).flatMap((m) => (m.kind === 'text' && m.options?.length ? [m.options] : []));
  if (!offers.length) return 'look';
  const all = offers.flat();
  if (all.length > 1 && s.r() < 0.2) return pick(s.r, all);
  return offers[offers.length - 1]![0]!;
};

/**
 * The chooser (round 34): never types, like the tapper, but doesn't always take the first tap. On a line with more than one
 * tap it takes another than the first half the time, and it is bored by a repeat: a tap it took three times in its last
 * ten turns is passed over while there is another. A line with one tap (a danger, a fight) is taken as the tapper takes
 * it. It shows what the options the game ranks second lead to, which the tapper almost never plays out.
 */
const chooser: Bot = (s) => {
  const offers = (s.last?.messages ?? []).flatMap((m) => (m.kind === 'text' && m.options?.length ? [m.options] : []));
  if (!offers.length) return 'look';
  const memo = s.memo as { took?: string[] };
  const took = (memo.took ??= []);
  const line = offers[offers.length - 1]!;
  const bored = (cmd: string) => took.slice(-10).filter((x) => x === cmd).length >= 3;
  let pick0 = line[0]!;
  if (line.length > 1) {
    const fresh = line.filter((x) => !bored(x));
    const pool = fresh.length ? fresh : line;
    pick0 = pool.length > 1 && s.r() < 0.5 ? pool[1 + Math.floor(s.r() * (pool.length - 1))]! : pool[0]!;
  } else if (bored(pick0)) {
    const all = offers.flat().filter((x) => !bored(x));
    if (all.length && s.r() < 0.5) pick0 = pick(s.r, all);
  }
  took.push(pick0);
  if (took.length > 20) took.shift();
  return pick0;
};

export const BOTS: Record<string, Bot> = { tapper, chooser, explorer, hoarder, chaos, guided, talker, crafter, fighter, trader, quester, survivor, worker, thief, pilgrim, mage, settler, rider, courtier, engineer, banker, keeper, social, duellist, delver, adventurer };

export interface SimOptions {
  registry: Registry;
  systems: System[];
  seed: string;
  /** Sample sessions: the bot heeds the game's cues (see heeding()). */
  heed?: boolean;
  /** The world hour the run starts at (default 6, dawn of the first day): later starts show other times of day. */
  startHour?: number;
  /** Called after every turn with the command and the text it got back (for debugging a bot). */
  trace?: (turn: number, input: string, text: string, memo?: Record<string, string>) => void;
  /** Called after every turn with the command and everything the player was shown (sample sessions record these). */
  record?: (turn: number, input: string, result: TurnResult, game?: ReturnType<typeof createGame>) => void;
  /** Commands typed after the opening look, before the bot takes over (a destiny run types its destiny). */
  opening?: string[];
  /** Turns between whole-world checks (default CHECK_EVERY); long runs check less often. */
  checkEvery?: number;
  /** Keep the save without copying it each turn (long runs). */
  lazySave?: boolean;
  bot: string;
  turns: number;
  /** Random seed for the bot's choices. */
  botSeed?: number;
  /** Run against a server instead of in-process. */
  http?: string;
  /** Version 19 starts newcomers in a town; false keeps the open-country start (tests that measure from it). */
  startInTown?: boolean;
  /** Clock milliseconds per turn (default TURN_MS, ten world minutes). A long step lets a run cover world years. */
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
  const bot = BOTS[o.bot] && o.heed && o.bot !== 'tapper' ? heeding(BOTS[o.bot]!, /^(?:fighter|adventurer|delver|keeper)$/.test(o.bot) ? 0.75 : 0.45) : BOTS[o.bot];
  if (!bot) throw new Error('No bot "' + o.bot + '". Bots: ' + Object.keys(BOTS).join(', '));
  const state: BotState = { turn: 0, last: null, nouns: [], exits: [], r: rng(o.botSeed ?? h32(o.seed + o.bot)), verbs: o.registry.all<VerbDef>('verbs'), memo: {}, hazards: hazardWords(o.registry) };
  const clock = manualClock();
  if (o.startHour !== undefined) clock.advance(realMsFor((((o.startHour - 6) % 24) + 24) % 24 * 60));
  let saved: Save | null = null;
  let later: (() => Save) | null = null;
  const settle = () => { if (later) { saved = later(); later = null; } };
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
      ...(o.startInTown === false ? { startInTown: false } : {}),
      // (a long run keeps the save as given and copies it only to check it: copying every turn is slow)
      storage: { load: () => saved, store: (s) => { saved = structuredClone(s); later = null; }, clear: () => { saved = null; later = null; }, ...(o.lazySave ? { storeLater: (make: () => Save) => { later = make; } } : {}) },
    });
    state.last = core.open(o.seed);
    send = async (input) => core!.send(input);
  }
  let unknown = 0;
  const rooms = new Set<string>();
  let deepest = 0;
  for (let t = 0; t < o.turns; t++) {
    state.turn = t;
    const input = t === 0 ? 'look' : o.opening?.[t - 1] ?? bot(state);
    let r: TurnResult;
    try { r = await send(input); }
    catch (e) { fail('crash on "' + input + '" at turn ' + t + ': ' + ((e as Error).stack ?? e)); break; }
    clock.advance(o.clockStep ?? TURN_MS);
    checkTurn(r, input, fail);
    const text = textOf(r.messages);
    if (o.trace) o.trace(t, input, text, state.memo);
    if (o.record) o.record(t, input, r, core?.game());
    if (/I don't know the word/.test(text)) unknown++;
    if (r.messages.some((m) => m.kind === 'scene' || (m.kind === 'text' && m.style === 'exits'))) { state.nouns = nounsFrom(text); state.exits = exitsFrom(text); }
    rooms.add(r.status.x + ',' + r.status.y + ',' + r.status.z);
    deepest = Math.min(deepest, r.status.z);
    state.last = r;
    const every = o.checkEvery ?? CHECK_EVERY;
    if (core && (t % every === every - 1 || t === o.turns - 1)) settle();
    if (core && (t % every === every - 1 || t === o.turns - 1) && saved) {
      try { checkWorld(saved, o.registry, o.systems, core.game(), fail); }
      catch (e) { fail('world check crashed at turn ' + t + ': ' + (e as Error).message); }
    }
    if (failures.length >= 50) break;
  }
  if (core && o.onEnd) o.onEnd(core.game());
  const progress = core ? progressOf(core.game()) : null;
  settle();
  const finalSave = saved as Save | null;
  const c = finalSave ? conservation(finalSave.deltas) : { created: {}, moves: 0, problems: [] };
  const carried = core ? core.game().ctx.inventory().length : 0;
  const report: SimReport = {
    seed: o.seed, bot: o.bot, turns: o.turns, rooms: rooms.size, deepest,
    deltas: finalSave ? finalSave.deltas.length : 0, carried, unknownWords: unknown, created: c.created, failures,
    ops: opsOf(finalSave),
    progress,
    flows: flowReport(finalSave ? finalSave.deltas : []),
    days: Math.floor((o.turns * (o.clockStep ?? TURN_MS)) / realMsFor(24 * 60)),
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
  /** Version 19 starts newcomers in a town; scenarios are scripted from the open-country start unless this is true. */
  startInTown?: boolean;
  steps: { send: string; expect?: string[]; expectNot?: string[] }[];
}

/** Run a scripted scenario in-process. Returns failures (empty = passed). */
export function runScenario(sc: Scenario, registry: Registry, systems: System[]): string[] {
  let saved: Save | null = null;
  const clock = manualClock();
  const core = createSessionCore({
    registry, systems, playerId: 'scenario', clock, secretKey: SIM_SECRET, fixedVersion: sc.version, startInTown: sc.startInTown === true,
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
    clock.advance(o.clockStep ?? TURN_MS);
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
