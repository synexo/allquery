/**
 * Talk between players (stage 7, version 7 shared worlds).
 *
 * say      everyone online in the same room hears it
 * shout    everyone online within SHOUT_ROOMS rooms on the same level
 * emote    a gesture the room sees ("emote waves" reads "Ana waves.")
 * tell     a private message to one player online anywhere in the world
 * reply    a private message back to whoever last told you something
 * who      who else is in the world now
 * ignore   stop hearing a player (talk and letters); unignore undoes it
 * post     a letter, sent from a town, that reaches a player even while they
 *          are away: a post rider hands it to them a little later
 *
 * Every word passes the moderation filter (engine/moderation.ts) and a small
 * rate limit per player. Talk is never saved: history stores ids, never what was
 * said. Letters are deltas (a letter is a thing), so they last; their text is
 * private to the two players and never leaves the server (engine/shared.ts).
 * Reporting a player sends their last words to the moderators.
 */
import { isAdventurer } from '../engine/brain.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Thing } from '../engine/world.js';
import { checkPlayerText } from '../engine/moderation.js';
import { realMsFor } from '../engine/clock.js';
import { list } from '../engine/text.js';
import { readHooks, reportHooks } from './core.js';

export const TALK_V = 7;
/** How far a shout carries (rooms, same level). */
export const SHOUT_ROOMS = 6;
/** World minutes a letter takes to reach someone. */
export const LETTER_MINUTES = 120;
/** Rate limits per player, per real minute. */
export const RATES = { say: 20, shout: 6, tell: 20, letter: 5 } as const;

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= TALK_V;
const ALONE = 'You speak, but nobody else walks this world to hear you.';

/** What each player last said, for reports (memory only, never saved). */
const lastWords = new Map<string, string>();

function ignores(c: GameContext, who: string, from: string): boolean {
  return !!c.peers?.ctx(who)?.player.ignores?.includes(from);
}

/** Moderated text, or the reason it was refused. */
function clean(c: GameContext, raw: string, kind: 'say' | 'letter'): { text: string } | { refused: Line[] } {
  const t = checkPlayerText(raw, kind, c.registry);
  if (!t.ok) return { refused: say(t.reason === 'empty' ? 'Say what?' : t.reason === 'too long' ? 'That is too much to say at once.' : 'That can\'t be said here.') };
  lastWords.set(c.player.id, t.text);
  return { text: t.text };
}

/** Split "Ana Bell hello there" into a known player and the rest, trying the longest name first. */
export function nameAndRest(c: GameContext, text: string): { id: string; rest: string } | null {
  const words = text.trim().replace(/^to\s+/i, '').split(/\s+/);
  for (let n = Math.min(4, words.length); n >= 1; n--) {
    const name = words.slice(0, n).join(' ').replace(/[:,]$/, '');
    const id = c.peers?.find(name);
    if (id) return { id, rest: words.slice(n).join(' ').replace(/^[:,]\s*/, '') };
  }
  return null;
}

function speak(c: GameContext, raw: string, loud: boolean): Line[] {
  if (!on(c)) return say('Nobody is listening.');
  if (!c.peers) return say(ALONE);
  if (!c.peers.allow(loud ? 'shout' : 'say', loud ? RATES.shout : RATES.say)) return say('You have said a lot just now. Catch your breath.');
  const t = clean(c, raw, 'say');
  if ('refused' in t) return t.refused;
  const me = c.peers.nameOf(c.player.id);
  const hear = loud ? c.peers.near(SHOUT_ROOMS) : c.peers.here();
  for (const p of hear) {
    if (ignores(c, p.id, c.player.id)) continue;
    const there = loud && p.pos.join(',') !== c.key();
    c.peers.send(p.id, [{ t: 'npc', s: me + (loud ? ' shouts' : ' says') + (there ? ' from somewhere near' : '') + ': "' + t.text + '"' }]);
  }
  return say('You ' + (loud ? 'shout' : 'say') + ': "' + t.text + '"' + (hear.length ? '' : loud ? ' Nobody answers.' : ''), 'dim');
}

function emote(c: GameContext, raw: string): Line[] {
  if (!on(c)) return say('Nobody is watching.');
  if (!c.peers) return say('Nobody is here to see it.');
  if (!c.peers.allow('say', RATES.say)) return say('You have done a lot just now. Catch your breath.');
  const t = clean(c, raw, 'say');
  if ('refused' in t) return t.refused;
  const line = c.peers.nameOf(c.player.id) + ' ' + t.text.replace(/[.!?]*$/, '') + '.';
  for (const p of c.peers.here()) if (!ignores(c, p.id, c.player.id)) c.peers.send(p.id, [{ t: 'npc', s: line }]);
  return say('The others here see: ' + line, 'dim');
}

function tellTo(c: GameContext, to: string, raw: string): Line[] {
  if (!c.peers) return say(ALONE);
  if (to === c.player.id) return say('You mutter to yourself.');
  const name = c.peers.nameOf(to);
  if (!c.peers.isOnline(to)) return say(name + ' isn\'t in the world just now. A letter would reach them: go to a town and type post ' + name + ' and then your letter.');
  if (!c.peers.allow('tell', RATES.tell)) return say('You have sent a lot just now. Catch your breath.');
  const t = clean(c, raw, 'say');
  if ('refused' in t) return t.refused;
  if (!ignores(c, to, c.player.id)) {
    c.peers.send(to, [{ t: 'npc', s: c.peers.nameOf(c.player.id) + ' tells you: "' + t.text + '"' }], { replyTo: true });
  }
  return say('You tell ' + name + ': "' + t.text + '"', 'dim');
}

function tell(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('Nobody is listening.');
  const m = nameAndRest(c, text);
  if (!m) return say(text.trim() ? 'There is nobody called that in this world.' : 'Tell whom what? For example: tell Ana meet me by the well');
  if (!m.rest) return say('Tell ' + c.peers!.nameOf(m.id) + ' what?');
  return tellTo(c, m.id, m.rest);
}

function reply(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('Nobody is listening.');
  if (!c.player.replyTo) return say('Nobody has told you anything yet.');
  return tellTo(c, c.player.replyTo, text);
}

function who(c: GameContext): Line[] {
  if (!on(c) || !c.peers) return say('As far as you can tell, you are alone in this world.');
  const all = c.peers.online();
  if (!all.length) return say('Nobody else is in the world just now.');
  const here = all.filter((p) => p.pos.join(',') === c.key());
  const near = all.filter((p) => !here.includes(p) && p.pos[2] === c.pos()[2] && Math.max(Math.abs(p.pos[0] - c.pos()[0]), Math.abs(p.pos[1] - c.pos()[1])) <= SHOUT_ROOMS);
  // adventurers (characters the server plays) are named as such, in no order but the world's own
  const named = (p: { id: string; name: string }) => p.name + (isAdventurer(p.id) ? ' (an adventurer)' : '');
  const out = [{ t: 'text', s: all.length + (all.length === 1 ? ' other is' : ' others are') + ' in the world: ' + list(all.map(named)) + '.' } as Line];
  if (here.length) out.push({ t: 'dim', s: 'Here with you: ' + list(here.map(named)) + '.' });
  if (near.length) out.push({ t: 'dim', s: 'Within shouting distance: ' + list(near.map(named)) + '.' });
  return out;
}

function ignore(c: GameContext, text: string, off: boolean): Line[] {
  if (!on(c)) return say('There is nobody to ' + (off ? 'listen to' : 'ignore') + '.');
  const id = c.peers?.find(text.trim());
  if (!id) {
    if (!off && !text.trim() && c.player.ignores?.length) return say('You are ignoring ' + list(c.player.ignores.map((i) => c.peers!.nameOf(i))) + '.');
    return say('There is nobody called that in this world.');
  }
  if (id === c.player.id) return say('You can\'t ignore yourself, much as you might like to.');
  const L = (c.player.ignores ??= []);
  const name = c.peers!.nameOf(id);
  if (off) {
    if (!L.includes(id)) return say('You aren\'t ignoring ' + name + '.');
    L.splice(L.indexOf(id), 1);
    return say('You listen to ' + name + ' again.');
  }
  if (!L.includes(id)) L.push(id);
  return say('You no longer hear ' + name + ': not what they say, shout or write to you. Type unignore ' + name + ' to undo it.');
}

/** REPORT a player: their last words go to the moderators. Returns null when the text names no player. */
export function reportPlayer(c: GameContext, text: string): Line[] | null {
  const m = c.version >= TALK_V ? nameAndRest(c, text) : null;
  if (!m) return null;
  const said = lastWords.get(m.id) ?? '';
  c.record({ op: 'report', target: 'player:' + m.id, text: (m.rest || 'player') + (said ? ' | last said: ' + said : '') });
  return say('Thank you. A moderator will look at it. You can also type ignore ' + c.peers!.nameOf(m.id) + '.');
}

// ---- letters ----
/** Letters waiting for a player: id and when they were posted (ms). */
function mailFor(c: GameContext, to: string): { id: string; t: number }[] {
  return c.store.propsOf('mail:' + to).map(([id, v]) => ({ id, t: (v as { t: number }).t })).filter((m) => !c.store.spawn(m.id));
}

function post(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('There is no post here.');
  const rm = c.world.room(...c.pos());
  if (!rm.settlement) return say('Letters go with the post riders that serve every town. Find a town to post one from.');
  const m = nameAndRest(c, text.replace(/^(?:a\s+)?letter\s+(?:to\s+)?/i, ''));
  if (!m) return say(text.trim() ? 'The post knows nobody called that in this world.' : 'Post a letter to whom? For example: post Ana I found the old mill');
  if (m.id === c.player.id) return say('You fold the letter and put it back in your pocket.');
  if (!m.rest) return say('Write what to ' + c.peers!.nameOf(m.id) + '?');
  if (!c.peers!.allow('letter', RATES.letter)) return say('The post rider won\'t take any more letters from you for a while.');
  const t = clean(c, m.rest, 'letter');
  if ('refused' in t) return t.refused;
  const n = Number(c.store.prop('post:' + c.player.id, 'n') ?? 0) + 1;
  const id = 'post:' + c.player.id + ':' + n;
  c.record({ op: 'set', id: 'post:' + c.player.id, prop: 'n', value: n });
  c.record({ op: 'set', id, prop: 'letter', value: { from: c.player.id, to: m.id, text: t.text } });
  c.record({ op: 'set', id: 'mail:' + m.id, prop: id, value: { t: c.clock.now() } });
  return say('You seal the letter and give it to the post rider for ' + c.peers!.nameOf(m.id) + '. It will reach them in a couple of hours, wherever they are.');
}

/** A post rider brings letters that have had time to arrive (after any acting turn). */
function deliver(c: GameContext): Line[] {
  if (!on(c)) return [];
  const out: Line[] = [];
  for (const m of mailFor(c, c.player.id)) {
    if (c.clock.now() - m.t < realMsFor(LETTER_MINUTES)) continue;
    const L = c.store.prop(m.id, 'letter') as { from: string } | undefined;
    if (!L || c.player.ignores?.includes(L.from)) continue;
    c.record({ op: 'spawn', id: m.id, kind: 'letter', at: c.key(), v: c.version, source: 'post' });
    if (!c.transfer(m.id, c.key(), c.invKey)) continue;
    out.push({ t: 'event', s: 'A post rider finds you and hands you a letter from ' + c.nameOfPlayer(L.from) + '.' });
  }
  return out;
}

function readLetter(c: GameContext, o: Thing): Line[] | null {
  const L = c.store.prop(o.id, 'letter') as { from: string; to: string; text: string } | undefined;
  if (!L) return null;
  return [{ t: 'text', s: 'The letter reads: "' + c.store.open(L.text) + '"' }, { t: 'dim', s: 'It is signed ' + c.nameOfPlayer(L.from) + '.' }];
}
readHooks.push(readLetter);
reportHooks.push(reportPlayer);

export const talkSystem: System = {
  id: 'talk',
  description: 'Players talk: say, shout, emote, private tells, who, ignore, and letters that reach players who are away (stage 7).',
  actions: {
    say: (c, i) => speak(c, i.text, false),
    shout: (c, i) => speak(c, i.text, true),
    emote: (c, i) => emote(c, i.text),
    tell: (c, i) => tell(c, i.text),
    reply: (c, i) => reply(c, i.text),
    who: (c) => who(c),
    ignore: (c, i) => ignore(c, i.text, false),
    unignore: (c, i) => ignore(c, i.text, true),
    post: (c, i) => post(c, i.text),
  },
  tick: (c) => deliver(c),
};
