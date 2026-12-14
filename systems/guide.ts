/**
 * Guidance verbs (generator version 2): where is (from what the player has
 * seen or been told), player aliases, and switching the first-hour hints.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import { isError } from '../engine/grammar.js';
import { cap, compass, distWord } from '../engine/text.js';
import { checkPlayerText } from '../engine/moderation.js';

const say = (s: string): Line[] => [{ t: 'text', s }];

/** Where the player remembers something to be: places seen, or told of, or read about. Never anything else. */
function locate(c: GameContext, i: Intent): Line[] {
  const words = i.text.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && !['is', 'are', 'the', 'a', 'an', 'some', 'nearest', 'closest', 'to'].includes(w));
  if (!words.length) return say('Where is what? For example: where is water.');
  const w = words[words.length - 1]!, all = words.join(' ');
  const [x, y] = c.pos(), W = c.world;
  const seen = c.player.seen, known = c.player.known ?? {};
  const best: { name: string; x: number; y: number }[] = [];
  for (const e of W.places.near(x, y, 4)) {
    if (e.type === 'history') continue;
    if (!(e.words.includes(w) || e.name.toLowerCase().includes(all))) continue;
    const cells = e.type === 'settlement' ? W.places.settlement(Math.floor(e.x / c.regionSize), Math.floor(e.y / c.regionSize))?.cells ?? [] : [e.x + ',' + e.y];
    if (known[e.id] || cells.some((k) => seen[k + ',0'])) best.push(e);
  }
  // water and sites you walked past count too
  if (['water', 'drink', 'lake', 'river', 'spring', 'well'].includes(w)) {
    for (const k of Object.keys(seen)) {
      const [sx, sy, sz] = k.split(',').map(Number) as [number, number, number];
      if (sz !== 0) continue;
      const b = W.biomeDef(W.biomeAt(sx, sy)), s = W.siteAt(sx, sy);
      if (b.water || s?.water) best.push({ name: s?.water ? 'the ' + s.name : 'the ' + b.label, x: sx, y: sy });
    }
  }
  c.q('memory(player, ' + all + ')');
  if (!best.length) return say('You don\'t know where to find ' + (w === 'water' ? 'water' : 'any ' + all) + '. Someone who lives nearby might, or a map.');
  best.sort((p, q) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) - Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) || (p.name < q.name ? -1 : 1));
  const b = best[0]!, d = Math.max(Math.abs(b.x - x), Math.abs(b.y - y));
  return say(d === 0 ? 'You are there: ' + b.name + '.' : 'You remember ' + b.name + ', ' + distWord(d) + ' to the ' + compass(b.x - x, b.y - y) + '.');
}

/** alias <phrase> = <command>: a phrase this player chose maps to a real command, for them only. */
function alias(c: GameContext, i: Intent): Line[] {
  // the raw line keeps the "=" that the parser drops; the first word is "alias" itself
  const body = i.raw.trim().replace(/^\S+\s*/, '');
  const m = /^\s*(.+?)\s*(?:=|\bmeans\b|\bas\b)\s*(.+?)\s*$/i.exec(body);
  const list = [...c.aliases()];
  if (!m) return say(list.length ? 'Your aliases: ' + list.map(([p, cmd]) => '"' + p + '" means "' + cmd + '"').join('; ') + '.' : 'Make your own words for commands, for example: alias peek = look');
  const phrase = c.aliasKey(m[1]!), command = m[2]!.trim();
  if (!phrase || phrase.length > 40 || command.length > 80) return say('Keep an alias short: a few words for a command.');
  if (!checkPlayerText(phrase, 'name', c.registry).ok) return say('That alias won\'t do.');
  if (c.parser.parse(command).some(isError) || !c.parser.parse(command).length) return say('"' + command + '" isn\'t a command I know, so it can\'t be an alias.');
  if (c.parser.parse(phrase).every((p) => !isError(p)) && !list.some(([p]) => p === phrase)) return say('"' + phrase + '" already means something. Pick a word of your own.');
  c.record({ op: 'alias', phrase, command } as never);
  c.q('delta.write(alias ' + phrase + ')');
  return say('From now on, "' + phrase + '" means "' + command + '" for you.');
}

function unalias(c: GameContext, i: Intent): Line[] {
  const phrase = c.aliasKey(i.text);
  if (!c.aliases().has(phrase)) return say('You have no alias "' + phrase + '".');
  c.record({ op: 'alias', phrase, command: '' } as never);
  return say('"' + phrase + '" means nothing special any more.');
}

function hints(c: GameContext, i: Intent): Line[] {
  const g = (c.player.guide ??= { done: [], shown: 0, last: 0 });
  const w = i.text.trim().toLowerCase();
  if (w === 'off') { g.off = true; return say('Hints are off. Type hints on to have them back.'); }
  if (w === 'on') { g.off = false; g.last = 0; g.shown = 0; return say('Hints are on. They will fade as you find your feet.'); }
  return say(cap(g.off ? 'hints are off' : 'hints are on') + '. Type hints off or hints on.');
}

export const guideSystem: System = {
  id: 'guide',
  description: 'Where is (from what you have seen or been told), your own aliases, and first-hour hints.',
  actions: { locate, alias, unalias, hints },
};
