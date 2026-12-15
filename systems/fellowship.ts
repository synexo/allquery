/**
 * Players together (stage 7, version 7 shared worlds): parties, guilds, trade,
 * claims and petitions.
 *
 * Parties. `invite` a player here to your party; they `join`. A party has a
 * channel (`psay`), a shared journal (`fellows` shows what each member did last)
 * and a loot rule its leader sets (`loot free|turns`): with turns, what a creature
 * leaves when a member kills it is held for one member at a time, in turn, for
 * LOOT_MINUTES. Membership is a delta, so it lasts across visits.
 *
 * Guilds are player-made group actors with a name, ranks (leader, officer,
 * member), a channel (`gsay`), a treasury (a ledger account, `guild:<n>`, filled
 * with `tithe` and drawn by officers with `draw`) and claims: a member may give
 * their home to the guild (`guild claim`), and then every member may shelter
 * and keep things there. A guild is founded by petitioning a realm's court for
 * a charter (`petition charter <name>`), which costs CHARTER_FEE.
 *
 * Trade. `trade with <player>` opens a window both sides fill (`trade offer
 * <thing|n coin>`) and both confirm (`trade accept`). Any change unconfirms; on
 * the second accept every thing and coin moves at once, or nothing does. The
 * window shows worth as a shop would reckon it, in the local currency.
 *
 * Claims. A player's first home in a version 7 world carries a protecting claim
 * for CLAIM_WEEKS from when they took it: nobody else may take things from its
 * room or take it over as a ruin while the claim stands. A guild home is
 * claimed for as long as the guild holds it.
 *
 * Petitions (packs/petitions) are heard at a town square: a pardon (a fine
 * settled for less, if the realm thinks well enough of you), a guild charter,
 * or a plain hearing the court answers in its own words.
 */
import { isAdventurer } from '../engine/brain.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import type { DeltaStore } from '../engine/deltas.js';
import { checkPlayerText } from '../engine/moderation.js';
import { realMsFor } from '../engine/clock.js';
import { list, cap, fill } from '../engine/text.js';
import { worth, localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { journalAdd } from '../engine/life.js';
import { standingWith, recordDeed } from '../engine/rumours.js';
import { nameAndRest } from './talk.js';
import { takeHooks } from './core.js';
import { killHooks } from './combat.js';
import { repairHooks, homeGuestHooks } from './building.js';
import { builtHomeHere, finesOwed, weekOf } from './society.js';

export const FELLOWSHIP_V = 7;
/** How long what a creature leaves is held for the party member whose turn it is (world minutes). */
export const LOOT_MINUTES = 60;
/** How long a newcomer's first home is protected from others (world weeks from when they took it). */
export const CLAIM_WEEKS = 12;
/** A guild charter's fee (local currency) and the largest party. */
export const CHARTER_FEE = 20, PARTY_MAX = 8;
export const RANKS = ['member', 'officer', 'leader'] as const;
type Rank = (typeof RANKS)[number];

export interface PetitionDef extends Entry {
  words: string[];
  /** pardon: settle fines for a share; charter: found a guild; hearing: a word from the court. */
  grants: 'pardon' | 'charter' | 'hearing';
  /** pardon: the share of the fine still paid; charter: the fee. */
  fee?: number;
  /** The least standing with the realm's rulers for the petition to be granted. */
  minStanding?: number;
  granted: string;
  refused: string;
}

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= FELLOWSHIP_V;
const OFF = 'There is nobody else in this world to band together with.';

// ---- membership (deltas) ----
export const memberOf = (c: GameContext, pid: string, kind: 'party' | 'guild') => (c.store.prop('member:' + pid, kind) as string | null | undefined) ?? null;
const membersOf = (c: GameContext, group: string) => c.store.propsOf(group).filter(([k, v]) => k.startsWith('m:') && v).map(([k]) => k.slice(2));
const rankOf = (c: GameContext, guild: string, pid: string) => (c.store.prop(guild, 'm:' + pid) as Rank | null | undefined) ?? null;
const guildName = (c: GameContext, guild: string) => String(c.store.prop(guild, 'name') ?? 'a guild');
function setMember(c: GameContext, pid: string, kind: 'party' | 'guild', group: string | null, value: unknown = true) {
  const was = memberOf(c, pid, kind);
  if (was && was !== group) c.record({ op: 'set', id: was, prop: 'm:' + pid, value: null });
  c.record({ op: 'set', id: 'member:' + pid, prop: kind, value: group });
  if (group) c.record({ op: 'set', id: group, prop: 'm:' + pid, value });
}
/** Send to every online member of a group but the sender. */
function tellGroup(c: GameContext, group: string, line: Line) {
  for (const m of membersOf(c, group)) if (m !== c.player.id) c.peers?.send(m, [line]);
}
/** Players in the same party or guild as this one (claims and loot read it). */
export function fellows(c: GameContext, pid: string, other: string): boolean {
  for (const k of ['party', 'guild'] as const) { const g = memberOf(c, pid, k); if (g && g === memberOf(c, other, k)) return true; }
  return false;
}

/** Invitations live on the invited player's record until they answer (not saved as deltas). */
type Invites = Record<string, string>;
const invitesOf = (p: { invites?: Invites }) => (p.invites ??= {});

// ---- parties ----
function invite(c: GameContext, text: string, kind: 'party' | 'guild'): Line[] {
  if (!on(c)) return say('There is nobody to invite.');
  if (!c.peers) return say(OFF);
  const m = nameAndRest(c, text);
  if (!m) return say(text.trim() ? 'There is nobody called that in this world.' : 'Invite whom?');
  const them = c.peers.ctx(m.id), name = c.peers.nameOf(m.id);
  if (m.id === c.player.id) return say('You are already in your own company.');
  if (isAdventurer(m.id)) return say(name + ' goes their own way and joins no party or guild.');
  if (!them || them.key() !== c.key()) return say('Invite someone standing with you. ' + name + ' isn\'t here.');
  let group = memberOf(c, c.player.id, kind);
  if (kind === 'guild') {
    if (!group) return say('You belong to no guild. A realm\'s court grants a charter: petition charter <name>.');
    if (rankOf(c, group, c.player.id) === 'member') return say('Only the officers of ' + guildName(c, group) + ' may invite new members.');
    if (memberOf(c, m.id, 'guild')) return say(name + ' already belongs to a guild.');
  } else {
    if (!group) {
      const n = Number(c.store.prop('party:' + c.player.id, 'n') ?? 0) + 1;
      group = 'party:' + c.player.id + ':' + n;
      c.record({ op: 'set', id: 'party:' + c.player.id, prop: 'n', value: n });
      c.record({ op: 'set', id: group, prop: 'leader', value: c.player.id });
      setMember(c, c.player.id, 'party', group);
    }
    if (membersOf(c, group).length >= PARTY_MAX) return say('Your party is as big as a party can be.');
    if (memberOf(c, m.id, 'party') === group) return say(name + ' is already with you.');
  }
  invitesOf(them.player as { invites?: Invites })[kind] = group;
  c.peers.send(m.id, [{ t: 'npc', s: c.peers.nameOf(c.player.id) + ' invites you to join ' + (kind === 'guild' ? guildName(c, group) : 'their party') + '. Type join to accept.', opts: ['join'] }]);
  return say('You invite ' + name + ' to join ' + (kind === 'guild' ? guildName(c, group) : 'your party') + '.');
}

function join(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nothing to join.');
  const inv = invitesOf(c.player as { invites?: Invites });
  const kind: 'party' | 'guild' | undefined = /guild/i.test(i.raw) ? 'guild' : /party/i.test(i.raw) ? 'party' : inv.party ? 'party' : inv.guild ? 'guild' : undefined;
  const group = kind ? inv[kind] : undefined;
  if (!kind || !group) return say('Nobody has invited you to join anything. Someone in a party or guild can invite you.');
  delete inv[kind];
  if (kind === 'party' && membersOf(c, group).length >= PARTY_MAX) return say('That party is full now.');
  if (kind === 'guild' && !c.store.prop(group, 'name')) return say('That guild is no more.');
  setMember(c, c.player.id, kind, group, kind === 'guild' ? 'member' : true);
  const me = c.peers?.nameOf(c.player.id) ?? 'Someone';
  tellGroup(c, group, { t: 'npc', s: me + ' joins ' + (kind === 'guild' ? guildName(c, group) : 'the party') + '.' });
  return [{ t: 'text', s: 'You join ' + (kind === 'guild' ? guildName(c, group) : 'the party') + '. Type ' + (kind === 'guild' ? 'gsay' : 'psay') + ' to speak to them, and fellows to see who they are.' }, ...journalAdd(c, 'people', 'Joined ' + (kind === 'guild' ? guildName(c, group) : 'a party') + '.')];
}

function quit(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nothing to leave.');
  const kind: 'party' | 'guild' = /guild/i.test(i.raw + ' ' + i.text) ? 'guild' : 'party';
  const group = memberOf(c, c.player.id, kind);
  if (!group) return say('You are in no ' + kind + '.');
  if (kind === 'guild' && rankOf(c, group, c.player.id) === 'leader' && membersOf(c, group).length > 1) return say('Promote someone to lead ' + guildName(c, group) + ' before you go: promote <name>.');
  tellGroup(c, group, { t: 'npc', s: (c.peers?.nameOf(c.player.id) ?? 'Someone') + ' leaves ' + (kind === 'guild' ? guildName(c, group) : 'the party') + '.' });
  setMember(c, c.player.id, kind, null);
  c.record({ op: 'set', id: group, prop: 'm:' + c.player.id, value: null });
  if (kind === 'party' && c.store.prop(group, 'leader') === c.player.id) {
    const next = membersOf(c, group)[0];
    c.record({ op: 'set', id: group, prop: 'leader', value: next ?? null });
  }
  return say('You leave ' + (kind === 'guild' ? guildName(c, group) : 'the party') + '.');
}

function groupSay(c: GameContext, text: string, kind: 'party' | 'guild'): Line[] {
  if (!on(c)) return say('Nobody is listening.');
  const group = memberOf(c, c.player.id, kind);
  if (!group) return say('You are in no ' + kind + '.');
  if (!c.peers?.allow('say', 20)) return say('You have said a lot just now. Catch your breath.');
  const t = checkPlayerText(text, 'say', c.registry);
  if (!t.ok) return say(t.reason === 'empty' ? 'Say what?' : 'That can\'t be said here.');
  const tag = kind === 'guild' ? '[' + guildName(c, group) + '] ' : '[party] ';
  for (const m of membersOf(c, group)) if (m !== c.player.id && !c.peers.ctx(m)?.player.ignores?.includes(c.player.id)) c.peers.send(m, [{ t: 'npc', s: tag + c.peers.nameOf(c.player.id) + ': "' + t.text + '"' }]);
  return say(tag + 'You: "' + t.text + '"', 'dim');
}

/** Who is in your party and guild, where they are, and what each did last (the group journal). */
function fellowsVerb(c: GameContext): Line[] {
  if (!on(c)) return say('You travel alone.');
  const out: Line[] = [];
  for (const kind of ['party', 'guild'] as const) {
    const group = memberOf(c, c.player.id, kind);
    if (!group) continue;
    const ms = membersOf(c, group);
    const label = kind === 'guild' ? guildName(c, group) : 'Your party';
    const who = ms.map((m) => {
      const n = c.nameOfPlayer(m), r = kind === 'guild' ? rankOf(c, group, m) : c.store.prop(group, 'leader') === m ? 'leader' : null;
      return (m === c.player.id ? 'you' : n) + (r && r !== 'member' ? ' (' + r + ')' : '') + (m !== c.player.id && c.peers?.isOnline(m) ? '' : m === c.player.id ? '' : ', away');
    });
    out.push({ t: 'text', s: label + ': ' + list(who) + '.' });
    if (kind === 'party') out.push({ t: 'dim', s: 'Loot: ' + ((c.store.prop(group, 'loot') as string | undefined) ?? 'free') + '.' });
    else {
      const purse = c.store.purse(group);
      out.push({ t: 'dim', s: 'Treasury: ' + (Object.keys(purse).length ? Object.entries(purse).map(([cur, n]) => money(n, cur)).join(', ') : 'empty') + '.' });
    }
    for (const m of ms) {
      if (m === c.player.id) continue;
      const g = c.peers?.ctx(m);
      const last = g?.player.journal?.at(-1);
      if (last) out.push({ t: 'dim', s: c.nameOfPlayer(m) + ' lately: ' + last.text });
    }
  }
  return out.length ? out : say('You are in no party or guild. Invite someone standing with you: invite <name>.');
}

function lootRule(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('There is nothing to share.');
  const group = memberOf(c, c.player.id, 'party');
  if (!group) return say('Loot rules are for parties. Invite someone first.');
  const want = /turn|round|fair|share/i.test(text) ? 'turns' : /free|any|all|first/i.test(text) ? 'free' : null;
  const now = (c.store.prop(group, 'loot') as string | undefined) ?? 'free';
  if (!want) return say('Your party\'s loot is ' + now + '. Type loot turns (each kill held for one of you in turn) or loot free.');
  if (c.store.prop(group, 'leader') !== c.player.id) return say('Only the party\'s leader sets the loot rule.');
  c.record({ op: 'set', id: group, prop: 'loot', value: want });
  tellGroup(c, group, { t: 'dim', s: 'The party\'s loot is now ' + want + '.' });
  return say('The party\'s loot is now ' + want + '.');
}

// ---- guild ranks and treasury ----
function promote(c: GameContext, text: string, up: boolean): Line[] {
  if (!on(c)) return say('There is nobody to promote.');
  const group = memberOf(c, c.player.id, 'guild');
  if (!group) return say('You belong to no guild.');
  if (rankOf(c, group, c.player.id) !== 'leader') return say('Only the leader of ' + guildName(c, group) + ' changes ranks.');
  const m = nameAndRest(c, text);
  if (!m || rankOf(c, group, m.id) === null) return say('There is nobody called that in ' + guildName(c, group) + '.');
  if (m.id === c.player.id) return say('You lead already.');
  const r = rankOf(c, group, m.id)!, i = RANKS.indexOf(r);
  const next = RANKS[Math.max(0, Math.min(RANKS.length - 1, i + (up ? 1 : -1)))]!;
  if (next === r) return say(c.nameOfPlayer(m.id) + ' is already ' + (up ? 'as high' : 'as low') + ' as a rank goes.');
  c.record({ op: 'set', id: group, prop: 'm:' + m.id, value: next });
  if (next === 'leader') c.record({ op: 'set', id: group, prop: 'm:' + c.player.id, value: 'officer' });
  tellGroup(c, group, { t: 'dim', s: c.nameOfPlayer(m.id) + ' is now ' + (next === 'leader' ? 'the leader' : 'an ' + next) + ' of ' + guildName(c, group) + '.' });
  return say(c.nameOfPlayer(m.id) + ' is now ' + (next === 'leader' ? 'the leader' : 'an ' + next) + ' of ' + guildName(c, group) + '.');
}

function amountOf(text: string): number | null {
  const m = /(\d+)/.exec(text);
  return m ? Number(m[1]) : null;
}

function treasury(c: GameContext, text: string, into: boolean): Line[] {
  if (!on(c)) return say('There is no treasury here.');
  const group = memberOf(c, c.player.id, 'guild');
  if (!group) return say('You belong to no guild.');
  const n = amountOf(text), cur = localCurrency(c);
  if (!n || n <= 0) return say((into ? 'Tithe' : 'Draw') + ' how much? For example: ' + (into ? 'tithe 5' : 'draw 5'));
  if (into) {
    if (!pay(c, playerAccount(c.player.id), group, n, cur, 'tithe')) return say('You don\'t have ' + money(n, cur) + '.');
    tellGroup(c, group, { t: 'dim', s: c.nameOfPlayer(c.player.id) + ' puts ' + money(n, cur) + ' into the treasury.' });
    return say('You put ' + money(n, cur) + ' into the treasury of ' + guildName(c, group) + '.');
  }
  if (rankOf(c, group, c.player.id) === 'member') return say('Only officers draw from the treasury of ' + guildName(c, group) + '.');
  if (!pay(c, group, playerAccount(c.player.id), n, cur, 'draw')) return say('The treasury doesn\'t hold ' + money(n, cur) + '.');
  tellGroup(c, group, { t: 'dim', s: c.nameOfPlayer(c.player.id) + ' draws ' + money(n, cur) + ' from the treasury.' });
  return say('You draw ' + money(n, cur) + ' from the treasury of ' + guildName(c, group) + '.');
}

/** Give the home you stand in to your guild: every member may shelter and keep things there. */
function guildClaim(c: GameContext): Line[] {
  if (!on(c)) return say('There is nothing to claim.');
  const group = memberOf(c, c.player.id, 'guild');
  if (!group) return say('You belong to no guild.');
  const H = builtHomeHere(c);
  if (!H || !H.mine) return say('Stand in a home of your own to give it to ' + guildName(c, group) + '.');
  c.record({ op: 'set', id: H.id, prop: 'guild', value: group });
  tellGroup(c, group, { t: 'dim', s: c.nameOfPlayer(c.player.id) + ' gives their ' + H.name + ' to the guild.' });
  return say('Your ' + H.name + ' is now a house of ' + guildName(c, group) + '. Every member may shelter here and keep things here, and nobody else may take them.');
}

// ---- claims ----
interface Claim { pid: string; week: number }
/** The claim on a home: the owner's newcomer claim while it lasts, or its guild's. */
export function claimOn(c: GameContext, homeId: string): { by: string; guild?: string } | null {
  const g = c.store.prop(homeId, 'guild') as string | undefined;
  if (g && c.store.prop(g, 'name')) return { by: g, guild: g };
  const cl = c.store.prop(homeId, 'claim') as Claim | undefined;
  if (cl && weekOf(c) - cl.week < CLAIM_WEEKS) return { by: cl.pid };
  return null;
}
function mayUse(c: GameContext, claim: { by: string; guild?: string }): boolean {
  if (claim.guild) return memberOf(c, c.player.id, 'guild') === claim.guild;
  return claim.by === c.player.id;
}
/** A player's first home in a version 7 world gets a newcomer's claim, once. */
function firstHomeClaim(c: GameContext): Line[] {
  // a claim protects a newcomer from other players, so it is made only in a shared world
  if (!on(c) || !c.peers || c.store.prop('member:' + c.player.id, 'claimed')) return [];
  const H = builtHomeHere(c);
  if (!H || !H.mine) return [];
  c.record({ op: 'set', id: H.id, prop: 'claim', value: { pid: c.player.id, week: weekOf(c) } });
  c.record({ op: 'set', id: 'member:' + c.player.id, prop: 'claimed', value: H.id });
  return [{ t: 'dim', s: 'Your first home is under a newcomer\'s claim: for ' + CLAIM_WEEKS + ' weeks nobody else may take what you keep here or take it over.' }];
}
takeHooks.push((c, o) => {
  if (!on(c)) return null;
  // the party's turn at what a kill left
  const held = c.store.prop(o.id, 'heldFor') as { pid: string; until: number } | undefined;
  if (held && held.pid !== c.player.id && c.clock.now() < held.until) return 'The ' + o.name + ' is ' + c.nameOfPlayer(held.pid) + '\'s, by your party\'s turns.';
  const H = builtHomeHere(c);
  if (!H) return null;
  const cl = claimOn(c, H.id);
  return cl && !mayUse(c, cl) ? 'This is ' + (cl.guild ? 'a house of ' + guildName(c, cl.guild) : c.nameOfPlayer(cl.by) + '\'s home') + '. What is kept here isn\'t yours to take.' : null;
});
repairHooks.push((c) => {
  if (!on(c)) return null;
  const H = builtHomeHere(c);
  if (!H || !H.ruined) return null;
  const cl = claimOn(c, H.id);
  return cl && !mayUse(c, cl) ? say('The ' + H.name + ' is fallen in, but it is still under ' + (cl.guild ? guildName(c, cl.guild) + '\'s' : c.nameOfPlayer(cl.by) + '\'s') + ' claim. You can\'t take it over.') : null;
});
homeGuestHooks.push((c, homeId) => {
  // a guild house shelters every member of its guild
  const g = c.store.prop(homeId, 'guild') as string | undefined;
  return on(c) && !!g && memberOf(c, c.player.id, 'guild') === g;
});
killHooks.push((c, k) => {
  if (!on(c)) return [];
  const group = memberOf(c, c.player.id, 'party');
  if (!group || c.store.prop(group, 'loot') !== 'turns') return [];
  const ms = membersOf(c, group);
  if (ms.length < 2) return [];
  const turn = Number(c.store.prop(group, 'turn') ?? 0);
  const pid = ms[turn % ms.length]!;
  c.record({ op: 'set', id: group, prop: 'turn', value: turn + 1 });
  const until = c.clock.now() + realMsFor(LOOT_MINUTES);
  (k.def.yields ?? []).forEach((_, n) => c.record({ op: 'set', id: 'kill:' + k.id + ':' + n, prop: 'heldFor', value: { pid, until } }));
  return k.def.yields?.length ? [{ t: 'dim', s: 'By the party\'s turns, this one is ' + (pid === c.player.id ? 'yours' : c.nameOfPlayer(pid) + '\'s') + '.' }] : [];
});

// ---- trade ----
interface Side { things: string[]; coin: number; ok: boolean }
interface Trade { a: string; b: string; cur: string; sides: Record<string, Side> }
const trades = new WeakMap<DeltaStore, Map<string, Trade>>();
const tradeMap = (c: GameContext) => { let m = trades.get(c.store); if (!m) trades.set(c.store, (m = new Map())); return m; };
const other = (t: Trade, me: string) => (t.a === me ? t.b : t.a);

function window(c: GameContext, t: Trade): Line[] {
  const show = (pid: string) => {
    const s = t.sides[pid]!;
    const items = s.things.map((id) => c.thing(id)).filter((o): o is Thing => !!o).map((o) => o.name + ' (worth about ' + worth(c.registry, c.world.kindDef(o.kind), o.tags) + ')');
    if (s.coin) items.push(money(s.coin, t.cur));
    return (pid === c.player.id ? 'You offer ' : c.nameOfPlayer(pid) + ' offers ') + (items.length ? list(items) : 'nothing yet') + (s.ok ? ', and has accepted' : '') + '.';
  };
  return [{ t: 'text', s: show(c.player.id) }, { t: 'text', s: show(other(t, c.player.id)) }, { t: 'dim', s: 'Type trade offer <thing> or trade offer <n> coin, then trade accept. Any change unaccepts both. Trade cancel to stop.' }];
}

function trade(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('There is nobody to trade with but the shops.');
  if (!c.peers) return say('There is nobody else in this world to trade with.');
  const map = tradeMap(c), me = c.player.id;
  const words = text.trim();
  const t = map.get(me);
  const tell = (line: string) => { if (t) c.peers!.send(other(t, me), [{ t: 'npc', s: line }]); };
  const sub = /^(offer|give|add|accept|ok|confirm|agree|cancel|stop|close|clear)\b\s*(.*)$/i.exec(words);
  if (!sub) {
    if (t && !words) return window(c, t);
    const m = nameAndRest(c, words.replace(/^with\s+/i, ''));
    if (!m) return say(words ? 'There is nobody called that in this world.' : 'Trade with whom? Stand with another player and type trade with <name>.');
    if (m.id === me) return say('You can\'t trade with yourself.');
    if (isAdventurer(m.id)) return say(c.peers.nameOf(m.id) + ' goes their own way and trades only in shops.');
    const them = c.peers.ctx(m.id);
    if (!them || them.key() !== c.key()) return say('You can trade only with someone standing with you.');
    if (map.get(m.id) && other(map.get(m.id)!, m.id) !== me) return say(c.peers.nameOf(m.id) + ' is trading with someone else just now.');
    if (t) map.delete(other(t, me));
    const nt: Trade = { a: me, b: m.id, cur: localCurrency(c), sides: { [me]: { things: [], coin: 0, ok: false }, [m.id]: { things: [], coin: 0, ok: false } } };
    map.set(me, nt); map.set(m.id, nt);
    c.peers.send(m.id, [{ t: 'npc', s: c.peers.nameOf(me) + ' opens a trade with you. Type trade to see it, trade offer <thing> to add to it, trade accept when it suits you.', opts: ['trade'] }]);
    return say('You open a trade with ' + c.peers.nameOf(m.id) + '.').concat(window(c, nt));
  }
  if (!t) return say('You aren\'t trading with anyone. Type trade with <name>.');
  const verb = sub[1]!.toLowerCase(), rest = sub[2]!.trim();
  const mine = t.sides[me]!, theirs = t.sides[other(t, me)]!;
  if (/cancel|stop|close/.test(verb)) {
    map.delete(t.a); map.delete(t.b);
    tell(c.peers.nameOf(me) + ' calls off the trade.');
    return say('You call off the trade.');
  }
  if (verb === 'clear') { mine.things = []; mine.coin = 0; mine.ok = theirs.ok = false; tell(c.peers.nameOf(me) + ' takes back everything they offered.'); return window(c, t); }
  if (/offer|give|add/.test(verb)) {
    const n = /^(\d+)\s*(coins?|money|cash|caps|\w+)?$/i.exec(rest);
    if (n) {
      const want = Number(n[1]);
      if (c.store.balance(playerAccount(me), t.cur) < mine.coin + want) return say('You don\'t have that much ' + t.cur + '.');
      mine.coin += want;
    } else {
      const r = c.resolve(rest.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w)), c.inventory().map((o) => ({ o, where: 'inv' as const })));
      if ('err' in r) return say(r.err.replace('here', 'in your pack'));
      const o = r.list[0]!.o;
      if (c.player.equipped && Object.values(c.player.equipped).includes(o.id)) return say('Take the ' + o.name + ' off first.');
      if (!mine.things.includes(o.id)) mine.things.push(o.id);
    }
    mine.ok = theirs.ok = false;
    tell(c.peers.nameOf(me) + ' changes their offer. Type trade to see it.');
    return window(c, t);
  }
  // accept
  const them = other(t, me), tc = c.peers.ctx(them);
  if (!tc || tc.key() !== c.key()) { map.delete(t.a); map.delete(t.b); return say('The trade falls through: ' + c.peers.nameOf(them) + ' isn\'t here any more.'); }
  mine.ok = true;
  if (!theirs.ok) { tell(c.peers.nameOf(me) + ' accepts the trade. Type trade accept to close it.'); return say('You accept. Waiting for ' + c.peers.nameOf(them) + '.'); }
  // both accepted: check everything first, then move everything
  const inv = (pid: string) => 'inv:' + pid;
  for (const pid of [t.a, t.b]) {
    const s = t.sides[pid]!;
    if (s.things.some((id) => c.store.locationOf(id) !== inv(pid)) || c.store.balance(playerAccount(pid), t.cur) < s.coin) {
      map.delete(t.a); map.delete(t.b);
      tell('The trade falls through: something offered is gone.');
      return say('The trade falls through: something offered is gone.');
    }
  }
  for (const pid of [t.a, t.b]) {
    const s = t.sides[pid]!, to = other(t, pid);
    for (const id of s.things) c.transfer(id, inv(pid), inv(to));
    if (s.coin) pay(c, playerAccount(pid), playerAccount(to), s.coin, t.cur, 'trade');
  }
  map.delete(t.a); map.delete(t.b);
  tell('The trade is done.');
  return say('The trade is done.');
}

// ---- petitions ----
function petition(c: GameContext, text: string): Line[] {
  if (!on(c)) return say('There is no court here to hear you.');
  const rm = c.world.room(...c.pos());
  if (!rm.settlement?.square) return say('Petitions are heard at a town\'s square, where the court sends its clerks.');
  const [rx, ry] = c.world.regionCoords(c.pos()[0], c.pos()[1]);
  const R = c.world.society.realmOf(rx, ry);
  const words = text.trim().toLowerCase();
  const all = c.registry.at<PetitionDef>('petitions', c.version);
  const P = all.find((p) => p.words.some((w) => words.startsWith(w))) ?? all.find((p) => p.grants === 'hearing');
  if (!P) return say('There is no court here to hear you.');
  const cur = localCurrency(c), v = { name: R.name, title: R.title, ruler: cap(R.title) };
  const standing = standingWith(c, R.government.weights, rx, ry);
  if (standing < (P.minStanding ?? -10)) return say(fill(P.refused, v));
  if (P.grants === 'pardon') {
    const owed = finesOwed(c, R.faction);
    if (!owed) return say('You owe ' + R.title + ' nothing. There is nothing to pardon.');
    const due = Math.ceil(owed * (P.fee ?? 0.5));
    if (!pay(c, playerAccount(c.player.id), 'sink:fines', due, cur, 'pardon')) return say('The pardon costs ' + money(due, cur) + ', which you don\'t have.');
    c.record({ op: 'set', id: R.faction, prop: 'fine:' + c.player.id, value: 0 });
    return [{ t: 'text', s: fill(P.granted, v) + ' You pay ' + money(due, cur) + ' and the rest of your fines are forgiven.' }, ...journalAdd(c, 'law', 'Pardoned by ' + R.title + '.')];
  }
  if (P.grants === 'charter') {
    if (memberOf(c, c.player.id, 'guild')) return say('You already belong to a guild.');
    const raw = text.trim().replace(new RegExp('^(' + P.words.join('|') + ')\\s*(for\\s+)?', 'i'), '');
    const t = checkPlayerText(raw, 'name', c.registry);
    if (!t.ok) return say(t.reason === 'empty' ? 'Name the guild: petition charter <name>.' : 'The clerk won\'t write that name down.');
    if (c.store.prop('world:guilds', t.text.toLowerCase())) return say('There is already a guild called ' + t.text + '.');
    const fee = P.fee ?? CHARTER_FEE;
    if (!pay(c, playerAccount(c.player.id), 'sink:charter', fee, cur, 'charter')) return say('A charter costs ' + money(fee, cur) + ', which you don\'t have.');
    const n = Number(c.store.prop('world:guilds', 'n') ?? 0) + 1, id = 'guild:' + n;
    c.record({ op: 'set', id: 'world:guilds', prop: 'n', value: n });
    c.record({ op: 'set', id: 'world:guilds', prop: t.text.toLowerCase(), value: id });
    c.record({ op: 'set', id, prop: 'name', value: t.text });
    c.record({ op: 'set', id, prop: 'realm', value: R.faction });
    setMember(c, c.player.id, 'guild', id, 'leader');
    recordDeed(c, 'found-guild', t.text);
    return [{ t: 'text', s: fill(P.granted, v) + ' ' + t.text + ' is chartered, and you lead it. Invite members with guild invite <name>.' }, ...journalAdd(c, 'people', 'Founded the guild ' + t.text + '.')];
  }
  return say(fill(P.granted, v));
}

export const fellowshipSystem: System = {
  id: 'fellowship',
  description: 'Parties, guilds with ranks, treasuries and claims, player trade, newcomer claims and petitions to the court (stage 7).',
  actions: {
    invite: (c, i) => invite(c, i.text, 'party'),
    ginvite: (c, i) => invite(c, i.text, 'guild'),
    join: (c, i) => join(c, i),
    quit: (c, i) => quit(c, i),
    psay: (c, i) => groupSay(c, i.text, 'party'),
    gsay: (c, i) => groupSay(c, i.text, 'guild'),
    fellows: (c) => fellowsVerb(c),
    loot: (c, i) => lootRule(c, i.text),
    promote: (c, i) => promote(c, i.text, true),
    demote: (c, i) => promote(c, i.text, false),
    tithe: (c, i) => treasury(c, i.text, true),
    draw: (c, i) => treasury(c, i.text, false),
    gclaim: (c) => guildClaim(c),
    trade: (c, i) => trade(c, i.text),
    petition: (c, i) => petition(c, i.text),
  },
  tick: (c) => firstHomeClaim(c),
  present(c) {
    if (!on(c)) return [];
    const H = builtHomeHere(c);
    const cl = H ? claimOn(c, H.id) : null;
    if (!cl || mayUse(c, cl)) return [];
    return [{ t: 'dim', s: cl.guild ? 'It is a house of ' + guildName(c, cl.guild) + '.' : 'It is under a newcomer\'s claim.' }];
  },
};
