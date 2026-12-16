/**
 * People of generator version 2: what they know and how they say it.
 *
 * knows(npc, topic) reads only real facts: the landmark index of the regions
 * within the person's range of knowing (packs/people `knows`, counted from their
 * home region), the deep history if they keep the old stories, and their own
 * genre's costumes. Answers come from the dialogue grammar (packs/text/dialogue).
 * A question nobody here could answer goes to the gap log.
 */
import { NEXT_V } from '../engine/next.js';
import { loreHooks, tongueHooks } from '../engine/lore.js';
import type { Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';
import type { GenreDef, PersonDef, TraitDef } from '../engine/types.js';
import type { IndexEntry } from '../engine/places.js';
import { cap, compass, distWord, fill, list } from '../engine/text.js';
import { pick } from '../engine/streams.js';

const SELF = ['you', 'yourself', 'self', 'name', 'job', 'work'];
const HOME = ['home', 'live', 'family'];
const HERE = ['here', 'place', 'land', 'region', 'area', 'this'];
const HISTORY = ['history', 'past', 'old', 'story', 'stories', 'legend', 'legends', 'ago', 'before', 'ancient'];
const ROAD = ['road', 'roads', 'way', 'track', 'highway'];
const COSTUME: Record<string, string[]> = {
  healer: ['healer', 'hurt', 'heal', 'healing', 'doctor', 'medic', 'wound', 'sick'],
  currency: ['money', 'currency', 'coin', 'coins', 'buy', 'pay', 'trade', 'price'],
  threat: ['danger', 'dangers', 'threat', 'enemy', 'enemies', 'safe', 'monsters'],
  ruler: ['ruler', 'king', 'boss', 'lord', 'law', 'charge', 'rules'],
  faith: ['god', 'gods', 'faith', 'pray', 'prayer', 'religion', 'temple'],
};

const WATER = ['water', 'drink', 'thirsty', 'lake', 'river', 'spring', 'well'];

/** The index entries a person knows: everything within their range of their home region. */
export function knownEntries(c: GameContext, a: Actor): IndexEntry[] {
  const [hx, hy] = a.homeRegion ?? c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
  const k = a.knows ?? 0, out: IndexEntry[] = [];
  for (let dx = -k; dx <= k; dx++) for (let dy = -k; dy <= k; dy++) out.push(...c.world.places.index(hx + dx, hy + dy));
  return out;
}

/** Answer `ask <person> about <topic>` for a version 2 person. */
export function askPerson(c: GameContext, a: Actor, topic: string[]): Line[] {
  // version 5: the old days are told in the speaker's own tongue
  const tg = tongueHooks.ask?.(c, a, topic.filter((w) => !['the', 'a', 'an', 'of', 'to'].includes(w)));
  if (tg?.block) return tg.lines;
  return [...(tg?.lines ?? []), ...answer(c, a, topic)];
}
function answer(c: GameContext, a: Actor, topic: string[]): Line[] {
  const W = c.world, [x, y, z] = c.pos(), rm = W.room(x, y, z);
  const P = c.registry.require<PersonDef>('people', a.person!);
  const G = c.registry.require<GenreDef>('genres', a.genre!);
  const reply = (s: string): Line[] => [{ t: 'npc', s: a.name + ' says, "' + s + '"' }];
  const say = (id: string, vars: Record<string, string>, salt: string) => fill(pick(W.streamFor('dialogue', a.id, id + ':' + salt), W.phrases(id)), vars);
  const words = topic.filter((w) => !['the', 'a', 'an', 'of', 'to'].includes(w));
  c.q('knows(actor ' + a.name + ', ' + (words.join(' ') || 'nothing') + ')');
  if (!words.length) return reply('Ask me about something, then. This place, the roads, the old days.');
  const w = words[words.length - 1]!, all = words.join(' ');
  const lore = loreHooks.ask?.(c, a, words);
  if (lore) return lore;
  const home = a.home ? W.places.index(...a.homeRegion!).find((e) => e.id === a.home) : undefined;
  if (SELF.includes(w) || w === a.name.toLowerCase()) {
    const trait = c.registry.require<TraitDef>('traits', a.trait);
    return reply(say('dlg.self', { name: a.name, job: P.job }, w) + ' ' + (home ? say('dlg.home', { home: home.name }, w) : say('dlg.home.none', {}, w)) + ' ' + trait.self);
  }
  if (HOME.includes(w)) return reply(home ? say('dlg.home', { home: home.name }, w) : say('dlg.home.none', {}, w));
  if (HERE.includes(w) || w === W.regionOf(x, y).base.toLowerCase()) {
    if (rm.settlement) {
      const line = say('dlg.here.settlement', { place: rm.settlement.name, word: rm.settlement.word, trade: rm.settlement.trade }, w);
      // version 33: "a arcology" reads "an arcology"
      return reply(c.version >= NEXT_V ? line.replace(/, a ([aeiou])/i, ', an $1') : line);
    }
    return reply(say('dlg.here.region', { region: W.regionOf(x, y).name }, w));
  }
  if (ROAD.includes(w) && rm.road) {
    const ends = rm.road.ends.map((id) => W.places.index(...(id.slice(4).split(',').map(Number) as [number, number])).find((e) => e.id === id)!).filter((e) => e && !(rm.settlement && e.id === rm.settlement.id));
    if (ends.length) {
      c.learn(ends.map((e) => e.id));
      const dirs = rm.road.links.map((k) => { const [lx, ly] = k.split(',').map(Number) as [number, number]; return compass(lx - x, ly - y); });
      return reply(say('dlg.road', { dirs: list([...new Set(dirs)]), name: list(ends.map((e) => e.name)) }, w));
    }
  }
  for (const [costume, keys] of Object.entries(COSTUME)) if (keys.includes(w)) return reply(say('dlg.costume.' + costume, G.costumes, w));
  const events = W.places.history(rm.v);
  const history = (ev: (typeof events)[number] | undefined): Line[] => {
    if (!P.lore) return reply(say('dlg.history.none', { job: P.job }, w));
    const [hx, hy] = a.homeRegion!;
    const h = ev ?? [...events].sort((p, q) => Math.max(Math.abs(p.rx - hx), Math.abs(p.ry - hy)) - Math.max(Math.abs(q.rx - hx), Math.abs(q.ry - hy)))[0];
    if (!h) return reply(say('dlg.history.none', { job: P.job }, w));
    c.learn(['hist:' + h.id]);
    return reply(say('dlg.history', { years: String(h.years), event: h.text }, w));
  };
  if (HISTORY.includes(w)) return history(undefined);
  // places: what this person could know
  // water close enough to see: point at it rather than at a far lake
  if (WATER.includes(w)) {
    for (const [dx, dy] of [[0, 0], [0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const B = W.biomeDef(W.biomeAt(x + dx, y + dy));
      if (B.water) return reply(cap(say(dx || dy ? 'dlg.water.near' : 'dlg.water.here', { water: B.label.toLowerCase(), dir: compass(dx, dy) }, w)));
    }
  }
  const mine = knownEntries(c, a).filter((e) => e.type !== 'history');
  // a place asked for by its full name: they know it, or it is beyond them (never a different place that shares a word)
  const exact = mine.filter((e) => e.name.toLowerCase() === all);
  if (!exact.length && words.length > 1 && W.places.near(x, y, 8).some((e) => e.type !== 'history' && e.name.toLowerCase() === all)) return reply(say('dlg.place.far', {}, w));
  const known = exact.length ? exact : mine.filter((e) => e.words.includes(w) || e.name.toLowerCase().includes(all));
  if (known.length) {
    const e = known.sort((p, q) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) - Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) || (p.id < q.id ? -1 : 1))[0]!;
    const d = Math.max(Math.abs(e.x - x), Math.abs(e.y - y));
    c.learn([e.id]);
    if (d === 0) return reply('You are standing in it.');
    let s = cap(say('dlg.place.near', { name: e.name, dist: distWord(d), dir: compass(e.x - x, e.y - y) }, w));
    if (e.trade) s += ' ' + say('dlg.place.trade', { trade: e.trade }, w);
    return reply(s);
  }
  // an event of the deep history, by one of its words
  const ev = events.find((h) => h.words.some((hw) => words.includes(hw)));
  if (ev) return history(ev);
  // somewhere beyond their knowing?
  const beyond = W.places.near(x, y, 3).some((e) => e.type !== 'history' && e.words.includes(w));
  if (beyond) return reply(say('dlg.place.far', {}, w));
  if (['water', 'village', 'town', 'settlement', 'market', 'inn', 'holdfast', 'hamlet'].includes(w)) { c.gap('unanswered', all); return reply(say('dlg.place.unknown', { topic: w }, w)); }
  c.gap('unanswered', all);
  return reply(say('dlg.unknown', { topic: all }, w));
}
