/**
 * The core system: the verbs of stage 0, and the generic event effects
 * (spawn, awaken) that let packs bring new things into visited places.
 */
import { QUALITY_V } from '../engine/quality.js';
import { loreHooks } from '../engine/lore.js';
import { boardText, trapSearch } from './society.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { DirectionDef, TraitDef, VerbDef, SiteDef } from '../engine/types.js';
import { an, cap, compass, distWord, fill, list, things } from '../engine/text.js';
import { wayOn } from '../engine/guide.js';
import { NEXT_V, waited } from '../engine/next.js';
/** Toward a 10 over 5,000 turns, item 6: a wait after a wait says nothing of its own. */
export const WAITS_V = 51;
import { GRAVE_V, ownGrave, phraseOf } from '../engine/life.js';
import { checkPlayerText } from '../engine/moderation.js';
import { ECHO_V, GRAMMAR_V, type ScopeItem } from '../engine/game.js';
import type { Thing, Actor } from '../engine/world.js';
import type { ActionDef } from '../engine/types.js';
import { askPerson } from './people.js';
import { isLocked } from './gear.js';
import { questTalk, workedFor } from './quests.js';
import { shopOf, tradeOffered, TRADE_V, waresLately } from './town.js';
import { recall } from '../engine/tiers.js';
import { artKit } from '../engine/art/kit.js';
import { mapAt, localMap, type Zoom } from '../engine/art/maps.js';
import { closeupOf, portraitOf } from './pictures.js';
import { eat as survivalEat, drink as survivalDrink, sleep } from './survival.js';

/** Where a thing in scope is right now, for a transfer's `from`. */
const placeOf = (c: GameContext, s: ScopeItem) => (s.where === 'in' ? s.parent!.id : s.where === 'inv' ? c.invKey : c.key());

const say = (t: Line['t'], s: string): Line[] => [{ t, s }];

function examineThing(c: GameContext, words: string[]): Line[] {
  const r = c.resolve(words, c.scope());
  if ('err' in r) {
    const [x, y, z] = c.pos(), s = c.world.siteAt(x, y);
    const w = words[words.length - 1];
    if (w && s && z === 0 && s.words.includes(w)) return say('text', s.desc);
    const a = c.actorHere();
    const nm = a ? a.name.toLowerCase() : '';
    if (a && w && (words.join(' ') === nm || nm.split(' ').includes(w) || a.role.toLowerCase().split(' ').includes(w))) {
      const rm = c.world.room(x, y, z);
      const woke = c.awakeLatents(a.id, 'actor', rm.v).map((l) => l.awakenedText).filter(Boolean);
      const out = say('text', a.name + ' is ' + an(a.trait) + ' ' + a.role + ' wrapped in a travel-stained cloak.' + (woke.length ? ' ' + woke.join(' ') : ''));
      if (c.version >= 4) out.unshift(portraitOf(c, a));
      return out;
    }
    return say('text', r.err);
  }
  if (!r.list.length) return say('text', 'There is nothing here worth a closer look.');
  const out: Line[] = [];
  for (const s of r.list.slice(0, 6)) {
    const o = s.o;
    c.player.last = o.id;
    c.q('describe(object ' + o.id + ', depth 1)');
    // version 30: "Some ripe berries", never "A ripe berries"
    let t = (c.version >= 30 && o.mass ? 'Some ' + o.name : cap(an(o.name))) + '. ' + o.examine;
    // version 44 (issue #88): "A white wind turbine, turning slowly.", not "A white wind turbine. A white wind turbine, ..."
    if (c.version >= ECHO_V && o.examine.toLowerCase().startsWith(t.slice(0, t.indexOf('. ')).toLowerCase())) t = cap(o.examine);
    if (o.container) {
      if (c.isOpen(o)) { const inner = c.contentsOf(o); t += ' Inside: ' + (inner.length ? things(inner) : 'nothing') + '.'; }
      else t += ' It is closed.';
    }
    if (o.readable) t += ' There is writing on it.';
    if (c.version >= GRAVE_V && ownGrave(c, o)) t += ' ' + (phraseOf(c, 'grave.own') ?? 'It is your own grave.');
    // version 35: how well it was made (engine/quality.ts)
    const qv = c.version >= QUALITY_V ? c.store.prop(o.id, 'quality') as number | undefined : undefined;
    if (qv !== undefined) t += qv === 3 ? ' It is a masterwork.' : qv === 2 ? ' It is fine work.' : qv === 0 ? ' It is rough work.' : ' It is plain, honest work.';
    const woke = c.awakeLatents(o.id, 'thing', o.v).map((l) => l.awakenedText).filter(Boolean);
    if (woke.length) t += ' ' + woke.join(' ');
    if (c.version >= 4 && r.list.length === 1) out.push(closeupOf(c, o));
    out.push({ t: 'text', s: t });
  }
  return out;
}

/** Check 51f (#263): asking about the place is offered after a talk only where it would be news: not in a town or region
 * already asked about (round check-story-ab tapped it 64 times in 500 turns, "You are in Nininia" each time). */
export const PLACE_NEWS_V = 51;
const placeKey = (c: GameContext) => { const [x, y] = c.pos(); return c.world.places.settlementAt(x, y)?.s.id ?? c.world.regionCoords(x, y).join(','); };
const askedPlace = (c: GameContext) => ((c.player as { askedPlace?: string[] }).askedPlace ?? []).includes(placeKey(c));
function ask(c: GameContext, topic: string[]): Line[] {
  const p = c.actorHere();
  if (!p) return say('text', 'There is nobody here to ask.');
  if (c.version >= PLACE_NEWS_V && ['here', 'place'].includes(topic[topic.length - 1] ?? '')) {
    const a = ((c.player as { askedPlace?: string[] }).askedPlace ??= []), k = placeKey(c);
    if (!a.includes(k)) { a.push(k); if (a.length > 60) a.splice(0, a.length - 60); }
  }
  const [x, y] = c.pos(), W = c.world, R = W.regionOf(x, y);
  if (p.person) return askPerson(c, p, topic);
  const reply = (s: string) => say('npc', p.name + ' says, "' + s + '"');
  c.q('knows(actor ' + p.name + ', ' + (topic.join(' ') || 'nothing') + ')');
  if (!topic.length) return reply('Ask me about something, then.');
  const w = topic[topic.length - 1]!;
  const trait = c.registry.require<TraitDef>('traits', p.trait);
  if (['you', 'yourself', 'self', p.name.toLowerCase()].includes(w)) return reply('I am ' + p.name + '. ' + trait.self);
  if (['here', 'place', 'land', 'region', 'area', R.base.toLowerCase()].includes(w)) {
    const L = R.landmark, d = L ? Math.max(Math.abs(L.x - x), Math.abs(L.y - y)) : 0;
    return reply('This is ' + R.name + '. ' + (!L ? 'Not much to it.' : d === 0 ? 'You are standing at its ' + L.def.name + '.' : 'There is ' + an(L.def.name) + ' ' + distWord(d) + ' to the ' + compass(L.x - x, L.y - y) + '.'));
  }
  if (['water', 'drink', 'lake', 'river', 'spring'].includes(w)) {
    const f = W.findWater(x, y, 20);
    c.q('search(water near ' + x + ',' + y + ')');
    return reply(f ? (f.d === 0 ? 'You are standing in it, near enough.' : 'There is ' + an(f.what) + ' ' + distWord(f.d) + ' to the ' + compass(f.x - x, f.y - y) + '.') : 'Water? Not around here.');
  }
  if (['waking', 'woke', 'eyes', 'me', 'myself', 'memory', 'who'].includes(w)) return reply(c.phrase('ask.waking', W.streamFor('dialogue', p.id, 'waking')));
  const site = c.registry.all<SiteDef>('sites').find((L) => L.words.includes(w));
  if (site) {
    const f = W.findSite(x, y, site.words[0]!, 3);
    c.q('search(' + site.words[0] + ' within 3 regions)');
    if (f) return reply(f.d === 0 ? 'You are standing at it.' : 'The ' + f.name + ' at ' + f.region + '? ' + cap(distWord(f.d)) + ' to the ' + compass(f.x - x, f.y - y) + '.');
    return reply('I have heard of such things, but not near here.');
  }
  return reply(fill(c.phrase('ask.unknown', W.streamFor('dialogue', p.id, 'unknown:' + w)), { topic: w }));
}

const ZOOMS: Record<string, Zoom> = { region: 'region', realm: 'region', country: 'region', world: 'world', realms: 'world', everything: 'world', here: 'local', local: 'local', near: 'local' };

function mapView(c: GameContext, i: Intent): Line[] {
  // version 4: maps at every zoom, as pictures with their words
  if (c.version >= 4) {
    const zoom = i.object.map((w) => ZOOMS[w]).find(Boolean) ?? 'local';
    if (zoom !== 'local') {
      const m = mapAt(c, artKit(c.registry), zoom);
      c.q('map(' + zoom + ', what you have seen and been told)');
      return [{ t: 'art', s: m.alt, art: m.spec }, { t: 'dim', s: zoom === 'region' ? 'Type map for the rooms around you, or map world for every realm you have been in.' : 'Type map for the rooms around you, or map region for your own country.' }];
    }
  }
  const pz = c.pos()[2], tm = textMap(c);
  c.q('map(visited rooms + terrain field)');
  const out: Line[] = [{ t: 'pre', s: tm.rows.join('\n') }, { t: 'dim', s: 'Key: ' + tm.key.join(', ') + '.' }];
  if (c.version >= 2 && pz === 0) out.push({ t: 'text', s: mapSummary(c) });
  if (pz !== 0) out.push({ t: 'text', s: pz < 0 ? 'You are ' + (pz === -1 ? 'one level' : -pz + ' levels') + ' below ground. The map shows the rooms of this level you have been in.' : 'You are above the ground.' });
  if (c.version >= 4 && pz === 0) {
    const m = localMap(c, artKit(c.registry));
    out.unshift({ t: 'art', s: m.alt, art: m.spec });
    out.push({ t: 'dim', s: 'Type map region or map world to see further.' });
  }
  return out;
}

const AROUND: [number, number, string][] = [[0, 1, 'north'], [1, 0, 'east'], [0, -1, 'south'], [-1, 0, 'west']];

/** The map in words, for players who listen rather than look: what lies each way, and the places they know of nearby. */
/**
 * What one place on the ground is, for the map: its glyph, its label in the key, and the words the line under the
 * map uses for it. The map and that line both read it, so they never disagree (a town drawn north is a town said north).
 */
/** From version 27, the map's key names each site drawn (a cairn, a cave mouth). */
export const KEY_V = 27;
function cellAt(c: GameContext, x: number, y: number): { glyph: string; label: string; words: string } {
  const W = c.world, v2 = c.version >= 2 && W.regionOf(x, y).v >= 2;
  const set = v2 ? W.places.settlementAt(x, y) : null;
  if (set) return { glyph: '#', label: 'a settlement', words: set.s.name };
  if (v2 && W.places.roadAt(x, y)) return { glyph: '+', label: 'a road', words: 'a road' };
  const site = W.siteAt(x, y);
  // version 27: the key names the site itself (a cairn), as the line under the map does, not just 'a site'
  if (site) return { glyph: 'o', label: c.version >= KEY_V ? an(site.name.toLowerCase()) : 'a site', words: site.name.toLowerCase() };
  const B = W.biomeDef(W.biomeAt(x, y));
  return { glyph: B.glyph ?? '?', label: B.label.toLowerCase(), words: B.label.toLowerCase() };
}

/**
 * The rooms around you as text: two characters a room so the squares look
 * square, a frame and a north mark, cropped to what you have seen, with a key
 * that names only what is drawn. Above ground, the land; below, the rooms of
 * this level you have walked, and the ways up and down.
 */
function textMap(c: GameContext): { rows: string[]; key: string[] } {
  const [px, py, pz] = c.pos(), W = c.world;
  const labels = new Map<string, string>([['@', 'you']]);
  const name = (g: string, label: string) => {
    const l = labels.get(g);
    if (!l) labels.set(g, label);
    else if (!l.split(' or ').includes(label)) labels.set(g, l + ' or ' + label);
  };
  const grid: (string | null)[][] = [];
  for (let y = py + 5; y >= py - 5; y--) {
    const row: (string | null)[] = [];
    for (let x = px - 9; x <= px + 9; x++) {
      if (x === px && y === py) { row.push('@'); continue; }
      if (pz !== 0) {
        if (!c.player.seen[x + ',' + y + ',' + pz]) { row.push(null); continue; }
        const ex = W.exits(x, y, pz);
        if (ex.d) { row.push('>'); name('>', 'a way down'); }
        else if (ex.u) { row.push('<'); name('<', 'a way up'); }
        else { row.push('.'); name('.', 'a room you have been in'); }
        continue;
      }
      const near = Math.max(Math.abs(x - px), Math.abs(y - py)) <= 1;
      if (!c.player.seen[x + ',' + y + ',0'] && !near) { row.push(null); continue; }
      const cell = cellAt(c, x, y);
      row.push(cell.glyph); name(cell.glyph, cell.label);
    }
    grid.push(row);
  }
  // crop to the rooms drawn, so the map is not mostly empty
  let top = grid.length, bottom = -1, left = grid[0]!.length, right = -1;
  grid.forEach((row, j) => row.forEach((g, i) => { if (g !== null) { top = Math.min(top, j); bottom = Math.max(bottom, j); left = Math.min(left, i); right = Math.max(right, i); } }));
  const body = grid.slice(top, bottom + 1).map((row) => row.slice(left, right + 1).map((g) => g ?? ' ').join(' '));
  const w = body[0]!.length;
  const rows = [' '.repeat(Math.floor(w / 2) + 2) + 'N', '\u250c' + '\u2500'.repeat(w + 2) + '\u2510', ...body.map((r) => '\u2502 ' + r + ' \u2502'), '\u2514' + '\u2500'.repeat(w + 2) + '\u2518'];
  const key = [...labels].map(([g, l]) => g + ' ' + l);
  return { rows, key };
}

function mapSummary(c: GameContext): string {
  const [px, py] = c.pos(), W = c.world, parts: string[] = [];
  const by = new Map<string, string[]>();
  for (const [dx, dy, word] of AROUND) {
    const here = cellAt(c, px, py).words, cell = cellAt(c, px + dx, py + dy);
    const label = cell.glyph === '#' && cell.words === here ? 'more of ' + here : cell.words;
    by.set(label, [...(by.get(label) ?? []), word]);
  }
  for (const [label, ways] of by) parts.push(ways.length === 4 ? label + ' all round' : label + ' to the ' + list(ways));
  let s = 'Around you: ' + list(parts) + '.';
  const seen = c.player.seen, known = c.player.known ?? {};
  const places = W.places.near(px, py, 1).filter((e) => e.type !== 'history' && e.d > 0 && ![...by.keys()].some((l) => l === e.name || l === 'more of ' + e.name) && (known[e.id] || seen[e.x + ',' + e.y + ',0'])).slice(0, 3);
  if (places.length) s += ' ' + cap(list(places.map((e) => e.name + ', ' + distWord(e.d) + ' to the ' + compass(e.x - px, e.y - py)))) + '.';
  return s;
}

/** Words for a rule's tags in help ("flammable things", "needs fire"). */
const tagWords = (tags: string[]) => list(tags.map((t) => t.replace(/-/g, ' ')));

/** What a verb's rules do, in words, read from packs/actions. */
function ruleHelp(c: GameContext, verb: string): string[] {
  return c.registry.all<ActionDef>('actions').filter((r) => r.verb === verb).map((r) =>
    cap(verb) + ' works on things that are ' + tagWords(r.needs) + (r.not?.length ? ' (not ' + tagWords(r.not).replace(' and ', ' or ') + ')' : '')
    + (r.tool ? ', if you have something ' + tagWords(r.tool).replace(' and ', ' or ') + ' with you' : '')
    + (r.place ? ', where there is ' + tagWords(r.place).replace(' and ', ' or ') : '')
    + ': ' + (r.effect.becomes ? 'it becomes ' + r.effect.becomes : r.effect.state ? 'it becomes ' + c.registry.get<import('../engine/types.js').StateDef>('states', r.effect.state)?.word : 'it changes') + (r.effect.yields?.length ? ', and you get ' + list(r.effect.yields.map((k) => an(k))) : '') + '.');
}

/**
 * Help topics: which verbs belong together. A verb a later pack adds and no
 * topic names lands under "more", so new packs still document themselves.
 */
const HELP_TOPICS: [id: string, title: string, verbs: string[]][] = [
  ['looking', 'Looking around', ['look', 'examine', 'read', 'search', 'map', 'where', 'locate', 'time', 'wait', 'remember']],
  ['moving', 'Getting about', ['go', 'climb', 'enter', 'ride', 'dismount', 'refuel', 'travel', 'traverse']],
  ['things', 'Things you carry', ['take', 'drop', 'inventory', 'open', 'close', 'use', 'wear', 'wield', 'remove', 'unlock', 'lock', 'give', 'eat', 'drink', 'throw', 'burn', 'cut', 'break', 'light', 'douse', 'fill', 'empty']],
  ['people', 'People', ['talk', 'ask', 'quests', 'accept', 'hire', 'tame', 'feed', 'dismiss', 'companions', 'tongues', 'goby', 'disguise']],
  ['yourself', 'Yourself', ['status', 'journal', 'sleep', 'body', 'augment', 'age', 'reflect', 'reshape', 'keep', 'vow', 'train', 'titles', 'standing']],
  ['fighting', 'Fighting and stealth', ['attack', 'shoot', 'flee', 'sneak', 'steal', 'disarm', 'set', 'fire', 'hull', 'guard', 'pvp', 'duel', 'yield']],
  ['money', 'Money and work', ['wares', 'buy', 'sell', 'work', 'pay', 'bounties', 'collect', 'account', 'deposit', 'withdraw', 'borrow', 'repay', 'fence', 'convert', 'goods', 'freight', 'load', 'unload', 'sabotage']],
  ['making', 'Making, farming and homes', ['make', 'recipes', 'scribe', 'brews', 'plant', 'water', 'harvest', 'crops', 'home', 'repair', 'demolish', 'homerules', 'key', 'unkey', 'handover', 'connect', 'disconnect', 'power', 'breed', 'summon', 'animate', 'recharge', 'carve', 'name']],
  ['magic', 'Spells and gods', ['cast', 'spells', 'study', 'hack', 'wish', 'pray', 'offer', 'insult', 'gods', 'prophecy']],
  ['realm', 'The realm and its news', ['news', 'laws', 'history', 'legends', 'holidays', 'songs', 'spread', 'compose', 'deface', 'war', 'enlist', 'armies', 'march', 'court', 'claim', 'assassinate', 'abdicate', 'honours', 'advance', 'stand', 'propose', 'audience']],
  ['players', 'Other players', ['who', 'say', 'shout', 'emote', 'tell', 'reply', 'ignore', 'unignore', 'post', 'invite', 'ginvite', 'join', 'quit', 'psay', 'gsay', 'fellows', 'loot', 'promote', 'demote', 'tithe', 'draw', 'gclaim', 'trade', 'petition']],
  ['game', 'The game itself', ['help', 'alias', 'hints', 'report']],
];

/** The topics this game has verbs for, each with its verbs in topic order; unplaced verbs go under "more". */
function helpTopics(verbs: VerbDef[]): { id: string; title: string; verbs: VerbDef[] }[] {
  const byId = new Map(verbs.map((v) => [v.id, v]));
  const placed = new Set<string>();
  const out = HELP_TOPICS.map(([id, title, ids]) => {
    const vs = ids.map((x) => byId.get(x)).filter((v): v is VerbDef => !!v);
    vs.forEach((v) => placed.add(v.id));
    return { id, title, verbs: vs };
  });
  out.push({ id: 'more', title: 'More', verbs: verbs.filter((v) => !placed.has(v.id)) });
  return out.filter((t) => t.verbs.length);
}

/** A few commands that would do something here and now, named with what is here. */
function helpHere(c: GameContext): string[] {
  const out: string[] = [];
  const a = c.actorHere();
  if (a?.person) out.push('talk');
  if (a && shopOf(c, a) && (c.version < TRADE_V || tradeOffered(c, a))) out.push('wares');
  const thing = c.lightHere() !== 'dark' ? c.roomThings(c.key()).find((o) => o.portable) ?? c.roomThings(c.key())[0] : undefined;
  if (thing) out.push('examine the ' + thing.name);
  if (!out.length) out.push('map');
  return out.slice(0, 3);
}

/**
 * Help is generated from the verbs and action rules in the packs, so new packs
 * document themselves. Plain help is short enough for a phone screen: the few
 * commands everyone needs, a few that work here, and the topics; "help all",
 * "help <topic>" and "help <command>" say more.
 */
function help(c: GameContext, i: Intent): Line[] {
  const verbs = c.parser.verbs.filter((v) => v.help && !v.meta);
  const want = i.object.join(' ');
  const rules = new Set(c.registry.all<ActionDef>('actions').map((r) => r.verb));
  const topics = helpTopics(verbs);
  const usage = (v: VerbDef) => v.help!;
  if (want === 'all' || want === 'everything' || want === 'commands') {
    const out: Line[] = [{ t: 'title', s: 'Every command' }];
    for (const t of topics) out.push({ t: 'text', s: t.title + ': ' + list(t.verbs.map(usage)) + '.' });
    out.push({ t: 'dim', s: 'Directions: n, s, e, w, up, down. seed <word> starts a different world; reset forgets your changes to this one.' });
    return out;
  }
  const topic = want ? topics.find((t) => t.id === want || t.id === want + 's' || t.title.toLowerCase() === want) : undefined;
  if (topic) {
    const out: Line[] = [{ t: 'title', s: topic.title }];
    for (const v of topic.verbs) out.push({ t: 'text', s: usage(v) });
    if (topic.verbs.some((v) => rules.has(v.id))) out.push({ t: 'dim', s: 'Type help and a command, such as help burn, to see what it works on.' });
    return out;
  }
  if (want) {
    const v = verbs.find((x) => x.id === want || x.words.includes(want));
    if (!v) return say('text', 'There is no command or topic called ' + want + '. Type help to see the topics.');
    const out: Line[] = [{ t: 'title', s: v.help! }, { t: 'text', s: 'You can also say: ' + list(v.words.map((w) => '"' + w + '"')).replace(' and ', ' or ') + '.' }];
    for (const r of ruleHelp(c, v.id)) out.push({ t: 'text', s: r });
    return out;
  }
  const has = (id: string) => verbs.some((v) => v.id === id);
  const out: Line[] = [
    { t: 'title', s: 'Things to try' },
    { t: 'text', s: 'Look: look, examine <thing>' + (has('map') ? ', map' : '') + '.' },
    { t: 'text', s: 'Move: n, s, e, w, up, down.' },
    { t: 'text', s: 'Carry: take <thing>, drop <thing>, inventory.' },
    { t: 'text', s: 'People: talk, ask <person> about <topic>.' },
  ];
  const here = helpHere(c);
  out.push({ t: 'suggest', s: 'Here you could try: ' + list(here).replace(/ and ([^,]*)$/, ' or $1') + '.', opts: here });
  const more = topics.filter((t) => t.id !== 'game');
  out.push({ t: 'dim', s: 'More: help and a topic (' + list(more.map((t) => t.id)).replace(/ and ([^,]*)$/, ' or $1') + '), or help all for every command.' });
  return out;
}

export const coreSystem: System = {
  id: 'core',
  description: 'Looking, moving, carrying, reading, talking and marking the world.',
  actions: {
    look: (c, i: Intent) => (i.object.length && !i.dir ? examineThing(c, i.object) : c.describe(true)),
    examine: (c, i) => examineThing(c, i.object),
    go: (c, i) => (i.dir ? c.move(i.dir) : say('text', 'Go which way?')),
    climb: (c) => c.move('u'),
    enter: (c) => c.move('d'),
    take: (c, i) => {
      // version 44: "take all from grave" takes only what is in the grave (round 17: it took everything in the room)
      const from = c.version >= GRAVE_V ? i.object.indexOf('from') : -1;
      let pool = c.scope().filter((s) => s.where !== 'inv'), words = i.object;
      if (from >= 0) {
        const box = c.resolve(i.object.slice(from + 1), pool.filter((s) => s.o.container && s.where !== 'in'));
        if ('err' in box) return say('text', box.err);
        if (box.list.length !== 1) return say('text', 'Take from which: ' + things(box.list.map((s) => s.o)) + '?');
        const b = box.list[0]!.o;
        if (!c.isOpen(b)) return say('text', 'The ' + b.name + ' is closed.');
        pool = pool.filter((s) => s.parent?.id === b.id);
        words = i.object.slice(0, from);
        if (!pool.length) return say('text', 'There is nothing in the ' + b.name + '.');
        if (!words.length) words = ['all'];
      }
      const r = c.resolve(words, pool);
      if ('err' in r) {
        // version 28: what you already carry is said so, not "you see no"
        if (c.version >= 28 && !r.all && /^You see no /.test(r.err)) { const h = c.resolve(i.object, c.scope().filter((s) => s.where === 'inv')); if ('list' in h) return say('text', 'You already have the ' + h.list[0]!.o.name + '.'); }
        return say('text', r.all ? 'There is nothing to take.' : r.err);
      }
      const chosen = r.all ? r.list.filter((s) => s.o.portable) : r.list;
      if (!chosen.length) return say('text', 'There is nothing here you can carry.');
      const out: Line[] = [];
      for (const s of chosen) {
        if (!s.o.portable) { out.push({ t: 'text', s: 'The ' + s.o.name + ' won\'t budge.' }); continue; }
        const no = takeHooks.map((h) => h(c, s.o)).find((x) => x);
        if (no) { out.push({ t: 'text', s: no }); continue; }
        if (!c.transfer(s.o.id, placeOf(c, s), c.invKey)) { out.push({ t: 'text', s: 'The ' + s.o.name + ' is gone.' }); continue; }
        c.player.last = s.o.id;
        c.q('delta.write(' + s.o.id + ' → inventory)');
        out.push({ t: 'text', s: 'You take the ' + s.o.name + (s.parent ? ' from the ' + s.parent.name : '') + '.' });
      }
      return out;
    },
    drop: (c, i) => {
      const pool = c.inventory().map((o) => ({ o, where: 'inv' as const }));
      const r = c.resolve(i.object, pool);
      if ('err' in r) return say('text', r.all ? 'You carry nothing.' : r.err.replace('see no', 'have no').replace(' here', ''));
      return r.list.map((s) => {
        const no = dropHooks.map((h) => h(c, s.o)).find((x) => x);
        if (no) return { t: 'text', s: no } as Line;
        if (!c.transfer(s.o.id, c.invKey, c.key())) return { t: 'text', s: 'You no longer have the ' + s.o.name + '.' } as Line;
        c.q('delta.write(' + s.o.id + ' → room ' + c.key() + ')');
        return { t: 'text', s: 'You put down the ' + s.o.name + '.' } as Line;
      });
    },
    inventory: (c) => {
      const items = c.inventory();
      return say('text', items.length ? 'You are carrying ' + things(items) + '.' : 'You are carrying nothing at all. Even your pockets are empty.');
    },
    open: (c, i) => openClose(c, i, true),
    close: (c, i) => openClose(c, i, false),
    read: (c, i) => {
      const r = c.resolve(i.object, c.scope());
      if ('err' in r) return say('text', r.err);
      const o = r.list[0]!.o;
      c.player.last = o.id;
      c.q('describe(object ' + o.id + ', writing)');
      const board = boardText(c, o.kind);
      if (board) return board;
      for (const h of readHooks) { const r = h(c, o); if (r) return r; }
      if (o.readable && o.facts) c.learn(o.facts);
      return say('text', o.readable && o.text ? o.text : 'There is nothing written on the ' + o.name + '.');
    },
    talk: (c) => {
      const p = c.actorHere();
      if (!p) { const on = wayOn(c, 'way.hello'); return on ? [{ t: 'text', s: 'You say hello. Nobody answers.' }, on] : say('text', 'You say hello. Nobody answers.'); }
      c.q('greet(actor ' + p.name + ')');
      const t = c.registry.require<TraitDef>('traits', p.trait);
      if (p.person && c.version >= 3) {
        const need = questTalk(c, p);
        // version 46: wares only where the keeper would trade now
        const shop = shopOf(c, p) && (c.version < TRADE_V || tradeOffered(c, p)) && !waresLately(c, p.id);
        // version 44: someone you have taken on work for knows you, and says so
        const back = workedFor(c, p.id) ? c.registry.get<{ id: string; options: string[] }>('phrases', 'greet.back')?.options : undefined;
        const known = recall(c, p) ?? (back?.length ? p.name + ' looks up. "' + back[(c.player.turn ?? 0) % back.length] + '"' : undefined);
        const ask = 'ask ' + p.name.toLowerCase() + ' about this place';
        // (check 51f, #263: only where it would be news)
        const askNews = !(c.version >= PLACE_NEWS_V && askedPlace(c));
        // version 26: when the need lines already suggest a step (toward someone with a trouble), that is the suggestion
        const stepped = c.version >= 26 && need.some((l) => l.t === 'suggest');
        // version 33: a trouble just asked of you is the first thing to tap
        const offered = c.version >= NEXT_V && !stepped ? need.findIndex((l) => l.t === 'dim' && /^Type accept to take it on/.test(l.s)) : -1;
        if (offered >= 0) {
          need.splice(offered, 1);
          return [{ t: 'npc', s: known ?? p.name + ' looks up. "' + greetOf(c, p, t) + '"' }, ...talkHooks.flatMap((h) => h(c, p)), ...need,
            { t: 'suggest', s: 'You could try: accept, to take it on' + (askNews ? ', or ' + ask : '') + (shop ? ', or wares to see what they sell' : '') + '.', opts: ['accept', ...(askNews ? [ask] : []), ...(shop ? ['wares'] : [])] }];
        }
        return [{ t: 'npc', s: known ?? p.name + ' looks up. "' + greetOf(c, p, t) + '"' }, ...talkHooks.flatMap((h) => h(c, p)), ...need,
          ...(stepped || (!askNews && !shop) ? [] : [{ t: 'suggest' as const, s: 'You could try: ' + (askNews ? ask + (shop ? ', or wares to see what they sell' : '') : 'wares, to see what they sell') + '.', opts: askNews ? (shop ? [ask, 'wares'] : [ask]) : ['wares'] }])];
      }
      if (p.person) return [{ t: 'npc', s: p.name + ' looks up. "' + t.greet + '"' }, { t: 'dim', s: 'Try: ask ' + p.name.toLowerCase() + ' about this place, about the old days, or about somewhere you want to go.' }];
      return [{ t: 'npc', s: p.name + ' looks up. "' + t.greet + '"' }, { t: 'dim', s: 'Try: ask ' + p.name.toLowerCase() + ' about water, or about this place.' }];
    },
    ask: (c, i) => ask(c, i.topic ?? []),
    drink: (c, i) => {
      if (c.version >= 3) return survivalDrink(c, i);
      const [x, y, z] = c.pos(), f = z === 0 ? c.world.findWater(x, y, 0) : null;
      return say('text', f ? 'You drink. The water is cold and tastes of stone.' : 'There is no water here.');
    },
    eat: (c, i) => (c.version >= 3 ? survivalEat(c, i) : say('text', 'You think better of it.')),
    carve: (c, i) => {
      const raw = i.text.replace(/^(on|into|in)\s+\S+\s*/i, '').trim();
      if (!raw) return say('text', 'Carve what?');
      const chk = checkPlayerText(raw, 'carve', c.registry);
      if (!chk.ok) return say('text', chk.reason === 'too long' ? 'That is too much to carve. Keep it under 60 letters.' : 'Your hand will not carve that.');
      const text = chk.text;
      c.record({ op: 'carve', at: c.key(), text });
      c.q('delta.write(room ' + c.key() + ' carving)');
      return say('text', 'You scratch "' + text + '" into the ground. It will be here when you come back.');
    },
    name: (c, i) => {
      const raw = i.text.replace(/^(this\s+)?(place\s+)?/i, '').trim();
      if (!raw) return say('text', 'Name it what?');
      const chk = checkPlayerText(raw, 'name', c.registry);
      if (!chk.ok) return say('text', chk.reason === 'too long' ? 'That name is too long. Keep it under 40 letters.' : 'That name will not stick here.');
      const text = chk.text;
      c.record({ op: 'name', at: c.key(), text });
      c.q('delta.write(room ' + c.key() + ' name)');
      return say('text', 'From now on, this place is ' + text + '.');
    },
    // (toward a 10 over 5,000 turns, item 6: a run of waits is told as one, so a wait after a wait says nothing of its own)
    wait: (c, i) => (c.version >= 3 && /^rest\b/i.test(i.raw.trim()) ? sleep(c, false) : c.version >= WAITS_V && waited(c) ? [] : say('text', 'Time passes.')),
    time: (c) => say('text', 'By the light, it is about ' + c.hour() + ':00, ' + c.phase() + '.'),
    where: (c) => {
      const [x, y, z] = c.pos(), R = c.world.regionOf(x, y);
      const law = c.world.lawAt(x, y);
      return [{ t: 'text', s: 'You are in ' + R.name + '.' + (law === 'sanctuary' ? ' This is sanctuary land: here no one may harm another.' : '') }, { t: 'dim', s: 'Address: world "' + c.world.seed + '" / region(' + R.rx + ',' + R.ry + ') / room(' + x + ',' + y + ',' + z + ') · generator v' + R.v }];
    },
    map: (c, i) => mapView(c, i),
    search: (c) => search(c),
    report: (c, i) => {
      const text = i.text.trim().slice(0, 200);
      if (!text) return say('text', 'Report what? Say what is wrong, for example: report the name of this place is rude');
      for (const h of reportHooks) { const r = h(c, text); if (r) return r; }
      const target = c.store.nameOf(c.key())?.did ?? c.store.carvings(c.key()).at(-1)?.did ?? 'room:' + c.key();
      c.record({ op: 'report', target, text });
      return say('text', 'Thank you. A moderator will look at it.');
    },
    help: (c, i) => help(c, i),
  },
  effects: {
    /** Put new things into rooms players have already seen. */
    spawn: (c, eff, ev) => {
      const kind = String(eff.kind), count = Number(eff.count ?? 1);
      const rooms = c.seenGroundRooms();
      if (!rooms.length) return [];
      const r = c.world.streamFor('event:' + ev.id, 'world', 'spawn:' + kind);
      const out: Line[] = [];
      for (let n = 0; n < count; n++) {
        const at = rooms[Math.floor(r() * rooms.length)]!;
        const id = 'ev:' + ev.id + '#' + kind + '.' + n;
        c.record({ op: 'spawn', id, kind, at, v: c.version, source: 'event:' + ev.id }, 'event:' + ev.id);
        c.q('delta.write(spawn ' + id + ' at ' + at + ')');
        if (at === c.key()) out.push({ t: 'dim', s: 'Something lands nearby with a soft thud.' });
      }
      return out;
    },
    /** Wake a latent property on actors in rooms players have already seen. */
    awaken: (c, eff) => {
      const latent = String(eff.latent);
      for (const k of c.seenGroundRooms()) {
        const [x, y, z] = k.split(',').map(Number) as [number, number, number];
        const rm = c.world.room(x, y, z);
        if (!rm.actor) continue;
        if (c.world.latents(rm.actor.id, 'actor', c.version).some((l) => l.id === latent)) {
          c.record({ op: 'awaken', entity: rm.actor.id, latent }, 'event:' + eff.latent);
          c.q('delta.write(awaken ' + latent + ' in ' + rm.actor.name + ')');
        }
      }
      return [];
    },
  },
};

/** Stage 7: a report about something a later system owns (a player's words). Null when it isn't theirs. */
/** Stage 7: a system may refuse a take (claims, a party's turns at loot) with a reason. */
/** Stage 7: a system may refuse a drop (a player's limit on things left lying in one region) with a reason. */
export const dropHooks: ((c: GameContext, o: Thing) => string | null)[] = [];
export const takeHooks: ((c: GameContext, o: Thing) => string | null)[] = [];
export const reportHooks: ((c: GameContext, text: string) => Line[] | null)[] = [];
/** Stage 7: later systems that write on things (a player's letter) read them out here. Null when it isn't theirs. */
export const readHooks: ((c: GameContext, o: Thing) => Line[] | null)[] = [];

/** Kinds a hidden cache can hold, by chance. Secret: drawn from the server key, never the seed. */
const CACHE_KINDS = ['coin', 'key', 'knife', 'ribbon', 'crystal', 'candle'];
const CACHE_CHANCE = 1 / 12;

/**
 * SEARCH digs for what's hidden here. Whether a room hides a cache, and what's
 * in it, comes from the secret layer, so no client can map caches from the seed.
 * Each room can be searched out once per world (from version 7, once per player: each finds their own).
 */
/**
 * Later systems that make caches likelier or richer in some rooms (version 8 dungeons):
 * the first that answers sets the chance and what a cache there may hold.
 */
export const cacheHooks: ((c: GameContext) => { chance: number; kinds: string[] } | null)[] = [];
/**
 * Version 9: what a search turns up when nothing is hidden (forage: herbs, stones, scrap). The first hook
 * that answers speaks; none answering leaves the old words.
 */
/** Run when a search turns up no cache; `again` when this room was searched before (say only what is new). */
/** Lines a person adds when greeted (stage 11: how they address someone of rank). */
export const talkHooks: ((c: GameContext, a: Actor) => Line[])[] = [];
/** Version 44: how a person greets the player in place of their trait's words (a ruler by title, not as a stranger).
 * The first hook that answers speaks. Must read only. */
export const greetHooks: ((c: GameContext, a: Actor) => string | null)[] = [];
const greetOf = (c: GameContext, a: Actor, t: TraitDef) => { for (const h of greetHooks) { const g = h(c, a); if (g) return g; } return byFire(c, t.greet); };
/** Version 44 (issue #87): "Come, sit by the fire" only where there is a fire; elsewhere the greeting stops before it. */
function byFire(c: GameContext, g: string): string {
  if (c.version < GRAMMAR_V) return g;
  const fire = c.world.phrases('greet.fire'), said = (s: string) => fire.some((p) => s.toLowerCase().includes(p));
  if (!said(g) || c.roomThings(c.key()).some((o) => o.tags.includes('fire') || o.tags.includes('hearth'))) return g;
  const kept = (g.match(/[^.!?]+[.!?]+\s*/g) ?? [g]).filter((s) => !said(s)).join('').trim();
  return kept || g;
}
export const findHooks: ((c: GameContext, again: boolean) => Line[] | null)[] = [];
const found = (c: GameContext, fallback: string, again = false): Line[] => {
  for (const h of findHooks) { const r = h(c, again); if (r) return r; }
  return say('text', fallback);
};

function search(c: GameContext): Line[] {
  const [x, y, z] = c.pos(), k = c.key();
  c.q('secret(room ' + k + ', cache)');
  if (!c.secrets) return found(c, 'You search the ground but find nothing hidden here.');
  const trap = trapSearch(c);
  if (trap.length) return trap;
  const art = loreHooks.search?.(c);
  if (art) return art;
  // stage 7 (shared worlds): a cache is loot for each player, found once by each, so nobody races a newcomer to it
  const mine = c.version >= 7, flag = mine ? 'searched:' + c.player.id : 'searched';
  if (c.store.prop('room:' + k, flag)) return found(c, mine ? 'You have already searched here thoroughly.' : 'Someone has already searched here thoroughly.', true);
  c.record({ op: 'set', id: 'room:' + k, prop: flag, value: true });
  let hook: { chance: number; kinds: string[] } | null = null;
  for (const h of cacheHooks) if ((hook = h(c))) break;
  const kinds = hook?.kinds.length ? hook.kinds : CACHE_KINDS;
  if (z > 0 || c.secrets.draw('cache', k, 'present') >= (hook ? hook.chance : CACHE_CHANCE)) return found(c, 'You search the ground but find nothing hidden here.');
  const r = c.secrets.stream('cache', k, 'kind');
  const kind = kinds[Math.floor(r() * kinds.length)]!;
  if (!c.registry.get('kinds', kind)) return say('text', 'You search the ground but find nothing hidden here.');
  const id = 'cache:' + k + '#' + kind + (mine ? '@' + c.player.id : '');
  c.record({ op: 'spawn', id, kind, at: k, v: c.version, source: 'secret:cache' });
  c.q('delta.write(spawn ' + id + ')');
  void x; void y;
  // your own find goes straight into your pack, so nobody else in the room can pick it up first
  if (mine && c.transfer(id, k, c.invKey)) return say('text', 'You dig where the ground looks disturbed, turn up ' + an(c.world.object(id)?.name ?? kind) + ', and pocket it.');
  return say('text', 'You dig where the ground looks disturbed and turn up ' + an(c.world.object(id)?.name ?? kind) + '.');
}

function openClose(c: GameContext, i: Intent, open: boolean): Line[] {
  const r = c.resolve(i.object, c.scope());
  if ('err' in r) return say('text', r.err);
  const o = r.list[0]!.o;
  c.player.last = o.id;
  const verb = open ? 'open' : 'close';
  if (!o.container || o.alwaysOpen) return say('text', 'You can\'t ' + verb + ' the ' + o.name + '.');
  if (open && c.version >= 3 && isLocked(c, o)) return say('text', 'The ' + o.name + ' is locked.');
  c.record({ op: 'set', id: o.id, prop: 'open', value: open });
  c.q('delta.write(' + o.id + (open ? ' open)' : ' closed)'));
  if (!open) return say('text', 'You close the ' + o.name + '.');
  c.q('describe(contents of ' + o.id + ')');
  const inner = c.contentsOf(o);
  return say('text', 'You open the ' + o.name + '. ' + (inner.length ? 'Inside you find ' + things(inner) + '.' : 'It is empty.'));
}

export type { DirectionDef };
