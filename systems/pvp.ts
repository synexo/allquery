/**
 * Fights between players (stage 7, version 7 shared worlds). Opt-in, always.
 *
 * Nobody can be attacked by another player without consent, anywhere, lawless
 * country included. Consent is one of two things:
 *
 *  - a duel: `duel <name>` challenges; the other answers `duel <you>`, and the
 *    duel holds until one of them yields or is beaten. A duel is consent for
 *    that fight alone, so it is lawful even on sanctuary ground.
 *  - open fighting: a player who types `pvp on` agrees to fights with any other
 *    player who has typed it too, outside sanctuaries. Starting areas are always
 *    sanctuaries, and a newcomer starts with pvp off. Local law still holds:
 *    where the realm forbids violence, the attacker is fined like any other
 *    attacker, and the deed spreads as news.
 *
 * Fights between players don't kill: at the last point of health the loser is
 * beaten, the fight ends, and nothing is taken. `pvp off` waits until
 * PVP_COOLDOWN minutes have passed since the last blow, so nobody escapes a
 * fight they started. None of this touches hostile creatures or people, so the
 * Nemesis rules (CLAUDE.md) are untouched: a fight between players changes only
 * those two players' health.
 */
import { isAdventurer } from '../engine/brain.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { DeltaStore } from '../engine/deltas.js';
import { ensureLife, resistOf, stats, journalAdd, vowed } from '../engine/life.js';
import { practise, skillLevel } from '../engine/body.js';
import { playerSwing } from '../engine/power.js';
import { realMsFor } from '../engine/clock.js';
import { recordDeed } from '../engine/rumours.js';
import { breakLaw, reveal } from './society.js';
import { fightHooks, weaponOf } from './combat.js';
import { nameAndRest } from './talk.js';

export const PVP_V = 7;
/** World minutes after the last blow before a player may turn pvp off. */
export const PVP_COOLDOWN = 10;
/** How long a challenge to a duel stands (world minutes). */
export const CHALLENGE_MINUTES = 30;

const say = (s: string): Line[] => [{ t: 'text', s }];
const on = (c: GameContext) => c.version >= PVP_V;

interface Duels { challenges: Map<string, { to: string; until: number }>; duels: Map<string, string> }
const state = new WeakMap<DeltaStore, Duels>();
const duelsOf = (c: GameContext) => { let d = state.get(c.store); if (!d) state.set(c.store, (d = { challenges: new Map(), duels: new Map() })); return d; };
/** The player this one is duelling, if any. */
export function duelling(c: GameContext, pid: string): string | null { return duelsOf(c).duels.get(pid) ?? null; }

/** May this player fight that one here, and on what terms? */
export function mayFight(c: GameContext, me: string, them: string, x: number, y: number): 'duel' | 'open' | 'sanctuary' | 'no-consent' | 'not-me' {
  if (duelsOf(c).duels.get(me) === them) return 'duel';
  const mine = me === c.player.id ? c.player : c.peers?.ctx(me)?.player;
  const theirs = c.peers?.ctx(them)?.player;
  if (!mine?.pvp) return 'not-me';
  if (!theirs?.pvp) return 'no-consent';
  if (c.world.lawAt(x, y) === 'sanctuary') return 'sanctuary';
  return 'open';
}

function endFight(c: GameContext, a: string, b: string) {
  const d = duelsOf(c);
  if (d.duels.get(a) === b) d.duels.delete(a);
  if (d.duels.get(b) === a) d.duels.delete(b);
}

function strikePlayer(c: GameContext, them: string, ranged: boolean): Line[] {
  const peers = c.peers!, tc = peers.ctx(them)!, me = c.player.id;
  const myName = peers.nameOf(me), theirName = peers.nameOf(them);
  const [x, y] = c.pos();
  const terms = mayFight(c, me, them, x, y);
  if (terms === 'not-me') return say('You haven\'t agreed to fight other players. Type pvp on to agree, or challenge ' + theirName + ': duel ' + theirName + '.');
  if (terms === 'no-consent') return say(theirName + ' hasn\'t agreed to fight. You could challenge them to a duel: duel ' + theirName + '.');
  if (terms === 'sanctuary') return say('This is sanctuary ground. Only a duel both of you agree to may be fought here.');
  const wpn = weaponOf(c, ranged);
  if (!wpn) return say('You have nothing to shoot with.');
  ensureLife(c);
  const body = ensureLife(tc);
  const now = c.clock.now();
  c.player.pvpAt = now; tc.player.pvpAt = now;
  const out: Line[] = [];
  if (terms === 'open') {
    reveal(c);
    recordDeed(c, 'attack-player', theirName);
    out.push(...breakLaw(c, 'attack-person', 'the peace'));
  }
  const st = stats(c), ts = stats(tc), skill = ranged ? 'ranged' : 'melee', stat = wpn.w.stat ?? (ranged ? 'reflex' : 'body');
  const sw = playerSwing(c.world.S, me, 'player:' + them, c.player.turn, ranged ? 'shoot' : 'hit', skillLevel(c.registry, c.player, skill), st[stat] ?? 2, Math.floor((ts.reflex ?? 2) / 2), wpn.w.damage, wpn.w.type, resistOf(tc));
  practise(c.registry, c.player, skill);
  if (!sw.hit) {
    peers.send(them, [{ t: 'text', s: myName + ' swings at you and misses.' }]);
    return [{ t: 'text', s: 'You miss ' + theirName + '.' }, ...out];
  }
  const dmg = Math.min(sw.dmg, Math.max(0, body.hp - 1));
  body.hp -= dmg;
  if (body.hp > 1) {
    peers.send(them, [{ t: 'text', s: myName + ' hits you' + (sw.hard ? ' hard' : '') + '.' }]);
    return [{ t: 'text', s: 'You hit ' + theirName + (sw.hard ? ' hard' : '') + '.' }, ...out];
  }
  // beaten: the fight ends, and nothing is taken
  const wasDuel = terms === 'duel';
  endFight(c, me, them);
  if (wasDuel) recordDeed(c, 'win-duel', theirName);
  peers.send(them, [{ t: 'text', s: myName + ' beats you. You are down, hurt but alive. The fight is over.' }, ...journalAdd(tc, 'people', (wasDuel ? 'Lost a duel to ' : 'Beaten in a fight by ') + myName + '.')]);
  return [{ t: 'text', s: 'You beat ' + theirName + '. They are down, hurt but alive, and the fight is over.' }, ...out, ...journalAdd(c, 'people', (wasDuel ? 'Won a duel against ' : 'Beat ') + theirName + '.')];
}

fightHooks.push((c, words, ranged) => {
  if (!on(c) || !c.peers || !words.length) return null;
  const m = nameAndRest(c, words.join(' '));
  if (!m || m.rest) return null;
  if (m.id === c.player.id) return say('You can\'t fight yourself.');
  const tc = c.peers.ctx(m.id);
  if (!tc || tc.key() !== c.key()) return say(c.peers.nameOf(m.id) + ' isn\'t here.');
  return strikePlayer(c, m.id, ranged);
});

function pvp(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('There is nobody else to fight.');
  const t = text.trim().toLowerCase();
  const now = c.clock.now();
  if (/^(on|yes|agree|enable|true)$/.test(t)) {
    if (c.player.pvp) return say('You have already agreed to fight other players who agree.');
    // an adventurer the server plays never fights a player (CLAUDE.md, the Nemesis rules)
    if (isAdventurer(c.player.id)) return say('You go your own way and fight no other player.');
    c.player.pvp = true;
    return say('You agree to fight other players who have agreed too, outside sanctuaries. Local law still holds. Type pvp off to stop.');
  }
  if (/^(off|no|stop|disable|false)$/.test(t)) {
    if (!c.player.pvp) return say('You haven\'t agreed to fight other players.');
    const wait = (c.player.pvpAt ?? 0) + realMsFor(PVP_COOLDOWN) - now;
    if (wait > 0) return say('Not with blows still fresh. Wait a little before you put down your guard.');
    c.player.pvp = false;
    return say('You no longer agree to fights with other players. Only a duel you accept can bring one.');
  }
  return say(c.player.pvp ? 'You have agreed to fight other players who agree, outside sanctuaries. Type pvp off to stop.' : 'You haven\'t agreed to fight other players, and nobody can attack you. Type pvp on to agree, or challenge someone: duel <name>.');
}

function duel(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('There is nobody to duel.');
  if (!c.peers) return say('There is nobody else in this world.');
  const m = nameAndRest(c, text);
  if (!m) return say(text.trim() ? 'There is nobody called that in this world.' : 'Duel whom? duel <name>.');
  const me = c.player.id, them = m.id, peers = c.peers, theirName = peers.nameOf(them);
  if (them === me) return say('You can\'t duel yourself.');
  if (isAdventurer(them) || isAdventurer(me)) return say((isAdventurer(me) ? 'You go your own way' : theirName + ' goes their own way') + ' and duels nobody.');
  const tc = peers.ctx(them);
  if (!tc || tc.key() !== c.key()) return say('Challenge someone standing with you. ' + theirName + ' isn\'t here.');
  const v = vowed(c, 'attack');
  if (v) return say('You swore a ' + v.word + '\'s vow: ' + v.text);
  const d = duelsOf(c), now = c.clock.now();
  if (d.duels.get(me) === them) return say('You are already duelling ' + theirName + '.');
  if (d.duels.has(me) || d.duels.has(them)) return say((d.duels.has(me) ? 'You are' : theirName + ' is') + ' already in a duel.');
  const theirs = d.challenges.get(them);
  if (theirs && theirs.to === me && theirs.until > now) {
    d.challenges.delete(them); d.challenges.delete(me);
    d.duels.set(me, them); d.duels.set(them, me);
    peers.send(them, [{ t: 'text', s: peers.nameOf(me) + ' accepts your challenge. The duel begins: attack ' + peers.nameOf(me) + ', or yield.' }]);
    return say('You accept ' + theirName + '\'s challenge. The duel begins: attack ' + theirName + ', or yield.');
  }
  d.challenges.set(me, { to: them, until: now + realMsFor(CHALLENGE_MINUTES) });
  peers.send(them, [{ t: 'text', s: peers.nameOf(me) + ' challenges you to a duel, to the first fall. Type duel ' + peers.nameOf(me) + ' to accept.', opts: ['duel ' + peers.nameOf(me)] }]);
  return say('You challenge ' + theirName + ' to a duel. It is theirs to accept.');
}

function yieldVerb(c: GameContext): Line[] {
  if (!on(c)) return say('There is nothing to yield.');
  const them = duelling(c, c.player.id);
  if (!them) return say('You aren\'t in a duel. To stop open fights, type pvp off.');
  endFight(c, c.player.id, them);
  const peers = c.peers!;
  recordDeed(peers.ctx(them) ?? c, 'win-duel', peers.nameOf(c.player.id));
  peers.send(them, [{ t: 'text', s: peers.nameOf(c.player.id) + ' yields. You win the duel.' }]);
  return [{ t: 'text', s: 'You yield to ' + peers.nameOf(them) + '. The duel is over.' }, ...journalAdd(c, 'people', 'Yielded a duel to ' + peers.nameOf(them) + '.')];
}

export const pvpSystem: System = {
  id: 'pvp',
  description: 'Opt-in fights between players: duels by consent, open fights between players who both agree, under local law; never lethal (stage 7).',
  actions: { pvp: (c, i) => pvp(c, i.text), duel: (c, i) => duel(c, i.text), yield: (c) => yieldVerb(c) },
};
