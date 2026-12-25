/**
 * Group fights (stage 12, generator v11): a party that fights together fights
 * better than its members one by one.
 *
 * - **Side by side**: a party member's strike on a creature is noted on it
 *   (`struck:<pid>`, in-fight state on the one fought, like `hp` and `angry`).
 *   Striking a creature that others of your party here struck in the last few
 *   minutes finds an opening (packs/tactics `flank`: a bonus to the hit for each,
 *   up to a limit).
 * - **One fight**: a creature angry at one of your party fights you too while you
 *   stand with them, so the party shares the danger instead of one member
 *   taking all of it.
 * - **Guarding**: `guard <name>` steps in front of a party member for a few
 *   turns; a creature's attack on them comes to you instead.
 * - **Shared kills**: everyone in the party here who fought the creature
 *   (`share`) has the kill count for them: their journal, a cull they were asked
 *   for, and a bounty (`shareHooks` in combat.ts).
 *
 * The Nemesis rules hold: all of this is about the one creature being fought,
 * and nothing here changes any other creature or ranks anyone.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Creature } from '../engine/creatures.js';
import { realMsFor } from '../engine/clock.js';
import { fill, list } from '../engine/text.js';
import { journalAdd } from '../engine/life.js';
import { angerHooks, creatureHits, hitHooks, killHooks, shareHooks, swingHooks } from './combat.js';
import { memberOf } from './fellowship.js';
import { questKill } from './quests.js';
import { nameAndRest } from './talk.js';

export const GROUP_V = 11;
interface TacticDef { id: string; line: string; bonus?: number; max?: number; minutes?: number; turns?: number; guardLine?: string; [k: string]: unknown }
type Guarding = { guarding?: { pid: string; until: number } };

const on = (c: GameContext) => c.version >= GROUP_V && !!c.peers;
const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const tactic = (c: GameContext, id: string) => c.registry.require<TacticDef>('tactics', id);
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

/** Others of this player's party standing here now, with their games. */
export function partyHere(c: GameContext): { id: string; name: string; ctx: GameContext }[] {
  if (!on(c)) return [];
  const mine = memberOf(c, c.player.id, 'party');
  if (!mine) return [];
  const out: { id: string; name: string; ctx: GameContext }[] = [];
  for (const p of c.peers!.here()) {
    if (memberOf(c, p.id, 'party') !== mine) continue;
    const pc = c.peers!.ctx(p.id);
    if (pc && !pc.player.ended) out.push({ id: p.id, name: p.name, ctx: pc });
  }
  return out;
}
/** Did this player strike the creature in the last few minutes? */
const fought = (c: GameContext, k: Creature, pid: string, minutes: number) => {
  const t = c.store.prop(k.id, 'struck:' + pid) as number | undefined;
  return t !== undefined && c.clock.now() - t <= realMsFor(minutes);
};

// side by side: a strike is noted, and allies on the same creature open it up
swingHooks.push((c, k) => {
  const allies = partyHere(c);
  if (!allies.length) return { bonus: 0, lines: [] };
  c.record({ op: 'set', id: k.id, prop: 'struck:' + c.player.id, value: c.clock.now() });
  const F = tactic(c, 'flank');
  const on = allies.filter((a) => fought(c, k, a.id, F.minutes ?? 10));
  if (!on.length) return { bonus: 0, lines: [] };
  return { bonus: Math.min(F.max ?? 2, on.length * (F.bonus ?? 1)), lines: [{ t: 'dim', s: fill(F.line, { allies: list(on.map((a) => a.name)) }) }] };
});

// one fight: a creature angry at one of the party fights whoever of it stands here
angerHooks.push((c, k) => {
  const angry = c.store.prop(k.id, 'angry') as string | undefined;
  return !!angry && partyHere(c).some((a) => a.id === angry);
});

// guarding: an attack on a ward goes to their guard
let redirecting = false;
hitHooks.push((c, k, when) => {
  if (redirecting) return null;
  const g = partyHere(c).find((a) => { const gd = (a.ctx.player as Guarding).guarding; return gd?.pid === c.player.id && gd.until >= a.ctx.player.turn; });
  if (!g) return null;
  const G = tactic(c, 'guard');
  redirecting = true;
  try {
    const theirs = creatureHits(g.ctx, k, when);
    c.peers!.send(g.id, [{ t: 'text', s: fill(G.guardLine ?? G.line, { ward: c.nameOfPlayer(c.player.id), guard: g.name, creature: k.def.word }) }, ...theirs]);
  } finally { redirecting = false; }
  return [{ t: 'text', s: fill(G.line, { guard: g.name, creature: k.def.word, ward: 'you' }) }];
});

// shared kills: whoever of the party here fought it has it count
killHooks.push((c, k) => {
  const S = c.version >= GROUP_V ? tactic(c, 'share') : null;
  if (!S) return [];
  const killer = c.nameOfPlayer(c.player.id);
  for (const a of partyHere(c)) {
    if (!fought(c, k, a.id, S.minutes ?? 10)) continue;
    const lines: Line[] = [{ t: 'text', s: fill(S.line, { creature: k.def.word, killer }) }];
    lines.push(...journalAdd(a.ctx, 'kill', 'Killed ' + an(k.def.word) + ', with ' + killer + '.', k.def.danger));
    lines.push(...questKill(a.ctx, k.lair, k));
    for (const h of shareHooks) lines.push(...h(a.ctx, k));
    c.peers!.send(a.id, lines);
  }
  return [];
});

function guard(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nobody here to guard.');
  const me = c.player as typeof c.player & Guarding;
  const text = i.text.trim().toLowerCase();
  if (!text) {
    if (me.guarding && me.guarding.until >= c.player.turn) return say('You are guarding ' + c.nameOfPlayer(me.guarding.pid) + '. Type guard nobody to stop.');
    return say('Guard whom? Name someone in your party who stands with you.');
  }
  if (/^(nobody|no one|none|noone|off|stop)$/.test(text)) { delete me.guarding; return say('You stop guarding anyone.'); }
  const m = nameAndRest(c, i.text);
  if (!m) return say('There is nobody called that in this world.');
  if (m.id === c.player.id) return say('You can only guard someone else.');
  const ally = partyHere(c).find((a) => a.id === m.id);
  if (!ally) return say('You can guard only someone of your party who stands here with you.');
  const G = tactic(c, 'guard');
  me.guarding = { pid: m.id, until: c.player.turn + (G.turns ?? 6) };
  c.peers!.send(m.id, [{ t: 'dim', s: c.nameOfPlayer(c.player.id) + ' stands guard over you.' }]);
  return say('You stand guard over ' + ally.name + '. Attacks on them come to you for the next ' + (G.turns ?? 6) + ' turns.');
}

/** Who guards whom here. */
function present(c: GameContext): Line[] {
  if (!on(c)) return [];
  const out: Line[] = [];
  const me = (c.player as Guarding).guarding;
  const allies = partyHere(c);
  if (me && me.until >= c.player.turn && allies.some((a) => a.id === me.pid)) out.push({ t: 'dim', s: 'You are guarding ' + c.nameOfPlayer(me.pid) + '.' });
  for (const a of allies) { const g = (a.ctx.player as Guarding).guarding; if (g?.pid === c.player.id && g.until >= a.ctx.player.turn) out.push({ t: 'dim', s: a.name + ' is guarding you.' }); }
  return out;
}

export const groupSystem: System = {
  id: 'group',
  description: 'Group fights: a party fights side by side, guards each other and shares its kills (stage 12).',
  actions: { guard },
  present,
};
