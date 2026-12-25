/**
 * How a bot plays: the brain the simulated players (tools/sim.ts) and the server's adventurers (server/adventurers.ts)
 * share. A brain reads only what a player would read (the text and pictures-in-words of its own last turn) and
 * answers with one command, as a player types it. It never reads the world directly, so it can do nothing a player
 * couldn't.
 *
 * Adventurers are characters the server plays with this brain (tier 4 in engine/tiers.ts: a compute budget, never a
 * rank). They keep to the Nemesis rules in CLAUDE.md: they never fight players (`pvp on`, duels, parties and trades
 * refuse them), they read only their own turns (never other players' talk), and nothing lists them by strength.
 *
 * Engine-only: no DOM, no Node.
 */
import type { Message, Registry, TurnResult, VerbDef, Entry } from './index.js';

/** Ids of characters the server plays (server/adventurers.ts) start with this. */
export const ADVENTURER = 'adventurer:';
export const isAdventurer = (id: string): boolean => id.startsWith(ADVENTURER);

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

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
/** One of `xs`, chosen with `r`. */
export const choose = pick;
export const lastText = (s: BotState, style?: string) => (s.last?.messages ?? []).filter((m) => m.kind === 'text' && (!style || m.style === style)).map((m) => (m as { text: string }).text.replace(OTHER_WAYS, ''));
/** The other ways on offered beside the game's step out of town (engine/next.ts, `menu.or`): the brain sets its own goals,
 * so it reads past them. */
const OTHER_WAYS = / Other ways on: .*$/;

/** Follows a heading someone gave ("to the north-east"), or asks for the village now and then. */
export function headTo(s: BotState, ask: string): string | null {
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
  // what someone said, or the line under the map where it names a place ("Renso to the south"), not the land
  const lines = lastText(s).map((l) => l.startsWith('Around you:') ? (/(?:: |, | and )(?:more of )?[A-Z][^,]*? to the (?:north|south|east|west)\b/.exec(l)?.[0] ?? '') : l);
  const told = lines.join(' ').match(/to the (north-east|north-west|south-east|south-west|northeast|northwest|southeast|southwest|north|south|east|west)\b/);
  if (told) s.memo.heading = told[1]!.replace('-', '');
  if (!s.memo.heading && s.r() < 0.08) return pick(s.r, [ask, 'map', 'map', 'read ' + (s.nouns.find((n) => /note|map|book|sign|stone|letter/.test(n)) ?? 'note')]);
  const h = s.memo.heading;
  if (h && s.exits.length && s.r() < 0.75) {
    const want = s.exits.filter((d) => (h.includes('north') && d === 'n') || (h.includes('south') && d === 's') || (h.includes('east') && d === 'e') || (h.includes('west') && d === 'w'));
    if (want.length) return 'go ' + pick(s.r, want);
  }
  return null;
}

export const DIRS = /to the (north-?east|north-?west|south-?east|south-?west|north|south|east|west)\b/i;
/** A step toward a heading such as "southeast", or null. */
export function stepToward(s: BotState, h: string | undefined): string | null {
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
export const adventurer: Bot = (s) => unstick(s, climb(s));

/** Breaks back-and-forth: after a few familiar rooms in a row, never step straight back, and wander a while. */
function unstick(s: BotState, cmd: string): string {
  const m = s.memo, text = lastText(s).join(' ');
  m.fam = /This place is familiar/.test(text) ? String(Number(m.fam ?? 0) + 1) : '0';
  const back: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e', u: 'd', d: 'u' };
  const dir = /^go ([nsewud])$/.exec(cmd)?.[1];
  // stepping back out of a hazard is never overruled (climb marks it)
  if (m.flee) { delete m.flee; if (dir) m.prev = dir; return cmd; }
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
  // told it is in a settlement (where food is bought, not gathered): it is in town
  if (/You are in a settlement: food here is/.test(text)) m.town = String(n);
  const inTown = m.town !== undefined && n - Number(m.town) < 3;
  const person = /is here\./.test(text);
  const coin = Number(/Purse: (\d+)/.exec(text)?.[1] ?? m.coin ?? 20);
  if (/Purse: /.test(text)) m.coin = String(coin);
  // told it can't afford something: it has less than that, whatever it last saw in its purse
  const short$ = /That is (\d+) [^,]*, and you haven't got it/.exec(text);
  if (short$) { m.coin = String(Math.min(coin, Number(short$[1]) - 1)); m.broke = String(n); }
  // danger first: step back out of a hazard zone the way you came
  const back: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e' };
  // (the game's own way out first: it knows where the hazard ends, and going back can be more of it)
  const out = s.hazards?.some((h) => text.includes(h)) && /will kill you if you stay\. You could try: go (north|south|east|west|up|down), out/.exec(text);
  if (out) { const d = out[1]!.charAt(0); m.wander = '10'; m.wdir = d; m.flee = '1'; return 'go ' + out[1]; }
  if (s.hazards?.some((h) => text.includes(h)) && m.prev && back[m.prev] && s.exits.includes(back[m.prev]!)) { m.wander = '10'; m.wdir = back[m.prev]!; m.flee = '1'; return 'go ' + back[m.prev]; }
  // something moving close by in a dark cave, with no light to see it: climb back out before it strikes
  if (/too dark to make anything out/.test(low) && /something moves in the dark/.test(low) && s.exits.includes('up')) { m.flee = '1'; return 'go up'; }
  // dying of thirst with nothing to drink but something juicy carried: the game says what to eat (with more fights it is
  // often badly hurt and parched at once, and wandered off to rest while it died of thirst)
  const juicy = /would quench you\. You could try: (eat [a-z' -]+?)\./.exec(text);
  if (juicy) return juicy[1]!;
  // told the way to water when it needs it: take it (the game's way goes around hazards and walls)
  const toWater = /You need water\.[^\n]*?You could try: (go [a-z]+)\./.exec(text);
  if (toWater) return toWater[1]!;
  // brought back after a death, the pack is empty: no flask, no drinks
  if (/You die,/.test(text)) { delete m.flask; m.drinks = '0'; }
  if (/badly hurt|can barely stand|bleeding/.test(low)) return pick(s.r, ['flee', 'rest', 'use salve', 'go up']);
  if (/attacks you|bites you|claws you|strikes you|lunges at you|drops and bites/.test(low)) return s.r() < 0.5 ? 'attack' : 'flee';
  // water: drink where there is some, else ask and walk the way you are told
  if (/water is|you drink|drink deep/.test(low)) { delete m.thirst; delete m.water; m.drank = String(n); }
  // carry water: count the drinks bought, take a flask, and top up wherever there is water
  const DRINKS = /\b(waterskin|water bottle|bottle of grog|horn of mead|tin of tea|bottle of whiskey|cask of rum|purified water)\b/;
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
  if (/thirsty|parched|dying of thirst|mouth is dry|thirst is desperate/.test(low)) m.thirst = '1';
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
  if (food && !/you take|you eat|not food|you already have/.test(low) && !/: \d+ /.test(text) && s.r() < 0.6) return 'take ' + food[1]!.split(' ').pop();
  const taken = /you (?:take|buy) (?:the |an? |some )?([a-z -]+?)(?:\.| for)/i.exec(text);
  // a find from foraging goes straight into the pack
  const found = /you (?:find|gather) (?:an? |some )([a-z -]+)\. You put it in your pack/.exec(text);
  if (found && /\b(berries|apple|meat|bread|cheese|potato|pod|fish|jerky|bar|pack|beans|honey|greens|cake|cube|slice|nuts|mushrooms?|roots?|eggs?|fruit|onion|mussels|lichen|chanterelle)\b/.test(found[1]!)) { const f = (m.food ?? '').split('|').filter(Boolean); f.push(found[1]!.trim().split(' ').pop()!); m.food = f.slice(-8).join('|'); }
  if (taken && /\b(berries|apple|meat|bread|cheese|potato|pod|fish|jerky|bar|pack|beans|honey|greens|cake|cube|slice|noodles|stew|food)\b/.test(taken[1]!)) { const f = (m.food ?? '').split('|').filter(Boolean); f.push(taken[1]!.trim().split(' ').pop()!); m.food = f.slice(-8).join('|'); }
  if (/don't know the word "gather"|look about for something to eat, but find nothing/.test(text)) m.noGather = '1';
  // living off the land (version 18): out in the wild with little food, gather some while passing through
  if (!inTown && !m.noGather && (m.food ?? '').split('|').filter(Boolean).length < 2 && n - Number(m.gatherN ?? -99) >= 30) { m.gatherN = String(n); return 'gather'; }
  if (/hungry|starving/.test(low)) m.hunger = '1';
  if (/you eat/.test(low)) delete m.hunger;
  if (/you aren't carrying|you have no|eat what/.test(low)) m.food = '';
  if (m.hunger) {
    const f = (m.food ?? '').split('|').filter(Boolean);
    const which = /^Which [a-z' -]+?, the ([a-z' -]+?) or the /m.exec(text);
    if (which) return 'eat ' + which[1];
    if (f.length && n % 2 === 0) { const it = f.pop()!; m.food = f.join('|'); return 'eat ' + it; }
    // nothing to eat, in a town with no coin to buy any: walk out into the country and gather there
    if (!f.length && inTown && !m.noGather && (coin < 2 || n - Number(m.broke ?? -99) < 40) && s.exits.length) { delete m.town; m.wander = '12'; m.wdir = ''; return 'go ' + pick(s.r, s.exits.filter((d) => d !== 'u' && d !== 'd').concat(s.exits).slice(0, 4)); }
    // nothing to eat out here: gather something (version 18), search the ground (once a region a day pays), then make for town
    if (!f.length && !inTown && !m.noGather && n - Number(m.gatherN ?? -99) >= 6) { m.gatherN = String(n); return 'gather'; }
    // this country is picked over today: strike out across the next one, gathering there
    if (!f.length && !inTown && /already picked this country over/.test(text) && s.exits.length) { m.wander = '16'; m.wdir = ''; return 'go ' + pick(s.r, s.exits.filter((d) => d !== 'u' && d !== 'd').concat(s.exits).slice(0, 4)); }
    if (!f.length && !inTown && n - Number(m.forageN ?? -99) >= 12) { m.forageN = String(n); return 'search'; }
    if (!f.length && !inTown && n % 2 === 1) { const g = goHome(); if (g) return g; }
  }
  // cold: wrap up in anything warm it carries or can pick up, and get under a roof (a town, below ground) until warm
  const WARM = /\b(fur cloak|hooded cowl|bundle of furs|pelt|cloak|cowl|blanket|coat|greatcoat|jacket|parka|poncho|mantle|wrap)\b/;
  if (/you (?:buy|take) the [a-z -]*(?:fur|cowl|pelt|cloak|blanket|coat|jacket|parka|poncho|mantle|wrap)/.test(low)) m.warm = '1';
  if (/you are cold|cold to the bone|you are freezing/.test(low)) { m.cold = String(n); m.thaw = '0'; }
  if (m.cold && !m.warm && /you notice [^.]*\b(pelt|fur|furs)\b/.test(low) && !/can't take|you see no/.test(low)) return 'take ' + /\b(pelt|furs|fur)\b/.exec(low)![1];
  // the warning long past (warm again, or it never found a roof): stop seeking shelter
  if (m.cold && n - Number(m.cold) > 150) { delete m.cold; delete m.thaw; }
  if (m.cold) {
    if (inTown) { m.thaw = String(Number(m.thaw ?? 0) + 1); if (Number(m.thaw) > 16) { delete m.cold; delete m.thaw; } }
    else if (!/level \d+ of|beneath /i.test(text)) {
      if (s.exits.includes('d') && (m.light || /cave|cellar|burrow|hollow/.test(low))) return 'go down';
      const g = goHome(); if (g) return g;
      const go = headTo(s, 'where is the village'); if (go) return go;
    }
  }
  if (/too tired to|tired\. rest|exhausted/.test(low) || (/tired/.test(low) && s.r() < 0.5)) return 'sleep';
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
  // light: remember what light it carries (a lamp shines by itself; a torch or candle must be lit), light it in the
  // dark, and leave a dark place it can't light
  const LIGHTS = /\b(lantern|lamp|glowcap|wisp dust|rad-salt|glowstick|flashlight|torch|candle)\b/;
  const gotLight = /you (?:buy|take) the ([a-z -]+?)(?: for|\.)/.exec(low);
  if (gotLight && LIGHTS.test(gotLight[1]!)) { m.light = LIGHTS.exec(gotLight[1]!)![1]!; delete m.lit; }
  if (/you have no |you aren't carrying/.test(low) && m.light && low.includes(m.light)) delete m.light;
  if (/smoky light|takes the flame|throws a warm glow/.test(low)) m.lit = '1';
  if (/need a flame or a tinderbox/.test(low)) m.fire = 'need';
  if (/you (?:buy|take) the [a-z -]*tinderbox/.test(low)) delete m.fire;
  if (m.light && /you can't light/.test(low)) { m.unlit = m.light; delete m.light; }
  const dark = /too dark to make anything out/.test(text);
  if (dark && m.light && /torch|candle/.test(m.light) && !m.lit && !m.fire && m.tried !== String(n - 1)) { m.tried = String(n); return 'light ' + m.light; }
  if (dark && !m.light && /level \d+ of|beneath /i.test(text) && s.exits.includes('u')) return 'go up';
  // provisions: only from someone who sells food or drink (read their wares, buy the cheapest that feeds or waters)
  const seller = /\b(innkeeper|grower|pedlar|skald|cook|surgeon|barkeep|sawbones|preacher|fishwife|spice trader|cantina keeper|star pilot|bounty hunter|dispenser|citizen|beekeeper|water seller) of [A-Z]/.test(text);
  const foodN = (m.food ?? '').split('|').filter(Boolean).length, drinkN = Number(m.drinks ?? 0);
  const short = foodN < 2 || drinkN < 2 || !!m.hunger || !!m.thirst;
  const wantLight = (!m.light || !!m.fire) && coin >= (m.trained ? 3 : 6);
  // any shopkeeper may keep food (every shop in towns drawn at version 20 does): ask each once, remember who had none
  const FEEDS = /\b(berries|apple|meat|bread|cheese|potato|pod|fish|jerky|bar|pack|beans|honey|greens|cake|cube|slice|noodles|stew|pie)\b/;
  const who = /([A-Z][a-z'-]+), [^.]*, is here\./.exec(text)?.[1];
  const fed = (m.noFood ?? '').split('|').filter(Boolean);
  if (m.foodAsk && m.waresN === String(n - 1)) {
    // a list of wares with nothing to eat or drink, or someone who keeps no shop at all, counts as none; a shut shop doesn't
    const none = /Type buy or sell/.test(text) ? !FEEDS.test(low) && !DRINKS.test(low) : /nobody here to trade with|In town you could also/.test(text);
    if (none) { fed.push(m.foodAsk); m.noFood = fed.slice(-16).join('|'); } else if (!/: \d+ /.test(text)) m.shut = String(n);
    delete m.foodAsk;
  }
  if (m.waresN === String(n - 1)) {
    const offers = [...text.matchAll(/([A-Z][a-z' -]*?): (\d+) /g)].map((x) => ({ name: x[1]!.toLowerCase(), price: Number(x[2]) })).filter((o) => o.price <= coin);
    const wantDrink = drinkN < 2 || !!m.thirst, wantFood = foodN < 2 || !!m.hunger;
    const fits = offers.filter((o) => (wantDrink && DRINKS.test(o.name)) || (wantFood && FEEDS.test(o.name)));
    if (fits.length) { fits.sort((a, b) => a.price - b.price); m.waresN = String(n); return 'buy ' + fits[0]!.name; }
    const warm = !m.warm && (m.cold || coin >= 15) ? offers.find((o) => WARM.test(o.name) && (m.cold || coin - o.price >= 8)) : undefined;
    if (warm) { m.waresN = String(n); return 'buy ' + warm.name; }
    // a light that shines by itself first; a torch or a candle only with something to light it
    if (wantLight) {
      const lights = offers.filter((o) => LIGHTS.test(o.name) && !(m.unlit && o.name.includes(m.unlit)));
      const own = lights.find((o) => !/torch|candle/.test(o.name)) ?? lights.find(() => !m.fire);
      if (own) { m.waresN = String(n); return 'buy ' + own.name; }
      const box = offers.find((o) => /tinderbox/.test(o.name));
      if (m.fire && box) { m.waresN = String(n); return 'buy ' + box.name; }
    }
  }
  if (seller && coin >= 2 && short && n - Number(m.waresN ?? -99) > 4) { m.waresN = String(n); return 'wares'; }
  const needNow = !!m.hunger || !!m.thirst || foodN === 0;
  if (!seller && who && inTown && coin >= 2 && needNow && !fed.includes(who) && n - Number(m.waresN ?? -99) > 4 && n - Number(m.shut ?? -99) > 12) { m.foodAsk = who; m.waresN = String(n); return 'wares'; }
  // a light: ask each shopkeeper in town once what they have, and remember who had none
  const asked = (m.noLight ?? '').split('|').filter(Boolean);
  if (m.lightAsk && m.waresN === String(n - 1)) { if (!/: \d+ /.test(text) || !LIGHTS.test(low)) { asked.push(m.lightAsk); m.noLight = asked.slice(-16).join('|'); } delete m.lightAsk; }
  if (who && inTown && wantLight && !asked.includes(who) && m.waresN !== String(n - 1)) { m.lightAsk = who; m.waresN = String(n); return 'wares'; }
  const seekLight = wantLight && inTown && (!who || asked.includes(who));
  if (inTown) {
    if (m.collect && person && n % 2 === 0) { if (/counts|pays you|transfers|credits you|throws you|tosses you|slides|weighs out/.test(low)) delete m.collect; else return 'collect bounty'; }
    if (m.loot && person && n % 4 === 2) { const l = m.loot.split('|'); const it = l.pop()!; m.loot = l.join('|'); if (!WARM.test(it)) return 'sell ' + it; }
    if (/doesn't pay bounties/.test(text)) m.toSquare = '1';
    if (m.bountyAt && person) { delete m.bountyAt; if (!m.hunt) return 'bounties'; }
    if (person && n % 9 === 4 && !m.hunt && !m.collect) return 'bounties';
    if (m.toSquare && !square) { const g = goHome(); if (g) return g; }
    if (person && !m.asked) { m.asked = '1'; return 'talk'; }
    // round 8: the game names who takes on hands by the day, and the way there
    const hire = /takes on hands by the day[^.]*\. You could try: go (\w+)/.exec(text);
    if (hire && s.r() < 0.8) return 'go ' + hire[1]!;
    if (n % 5 === 0 && !/enough for one day/.test(low)) return 'work';
    if (!m.trained && m.way && coin >= 12 && n % 3 === 0) return 'train ' + m.way;
    if (!m.trained && person && n % 7 === 0) return 'train';
    if (n % 11 === 0) return 'quests';
    if (!m.cold && s.r() < (seekLight ? 0.5 : 0.15) && s.exits.length) { m.asked = ''; return 'go ' + pick(s.r, s.exits.filter((d) => d !== 'd' && d !== 'u').length ? s.exits.filter((d) => d !== 'd' && d !== 'u') : s.exits); }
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


/** The text and the pictures' words of a turn, as a bot reads it. */
export function textOf(m: Message[]): string { return m.map((x) => (x.kind === 'text' ? x.text : x.kind === 'art' ? x.alt : null)).filter((t): t is string => t !== null).join('\n'); }

/** The line and warning of every hazard, as a bot reads them. */
export const hazardWords = (reg: Registry): string[] => reg.all<{ line?: string; warn?: string } & Entry>('hazards').flatMap((h) => [h.line, h.warn]).filter((x): x is string => !!x);

/** After a turn: what the bot now sees (its last turn, and the nouns and exits of a room it looked at). */
export function observe(s: BotState, r: TurnResult): void {
  if (r.messages.some((m) => m.kind === 'scene' || (m.kind === 'text' && m.style === 'exits'))) {
    const text = textOf(r.messages);
    s.nouns = nounsFrom(text); s.exits = exitsFrom(text);
  }
  s.last = r;
}
