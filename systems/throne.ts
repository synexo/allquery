/**
 * Thrones, succession and coups (stage 5).
 *
 * Rulers are near-PC actors, so power changes hands through actions. In a
 * realm drawn at version 5 the chronicle's reigns stand (some began in a coup,
 * by their own stream) until someone acts:
 *
 * - `assassinate` the ruler at court (the seat region's town, or its heart) is
 *   a hard check past the guards. It succeeds or the guards throw you out.
 *   The reign falls (`fell:<n>` on `throne:<realm>`), the seal of office drops
 *   where they fell, the realm is in uproar (a regional event) and the news
 *   spreads as regicide.
 * - The throne stands empty for VACANCY_DAYS. Whoever comes to court holding
 *   regalia (a seal of office, an old crown) and isn't hated there may `claim`
 *   it; otherwise the heir is crowned. Either way someone fills it, and the
 *   chronicle carries on from them.
 * - A player who rules pays no fines in their own realm, is named on its
 *   notice boards and statues, and may `abdicate`. If they die for good, their
 *   reign falls too.
 *
 * Realms drawn before version 5 keep their closed-form reigns exactly.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Realm } from '../engine/society.js';
import type { Ruler } from '../engine/chronicle.js';
import type { Art4 } from '../engine/art/scene.js';
import { VACANCY_DAYS } from '../engine/chronicle.js';
import { v5 } from '../engine/powerplay.js';
import { worldDay } from '../engine/calendar.js';
import { recordDeed, standings } from '../engine/rumours.js';
import { regionalsAt } from '../engine/regionals.js';
import { check } from '../engine/body.js';
import { ensureLife, hurt, journalAdd, stats } from '../engine/life.js';
import { breakLaw } from './society.js';
import { disguiseWorn } from './identity.js';
import { heartOf } from './lore.js';
import { cap, compass, distWord } from '../engine/text.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const today = (c: GameContext) => worldDay(c.clock.now());
/** How hard it is to get past a ruler's guards. */
export const GUARD_DIFFICULTY = 7;
/** How long (world days) a toppled likeness is remembered beside the new one. */
const TOPPLED_DAYS = 48;

/** Who holds a realm's throne today, with a player's name read now (never stored). */
export function rulerNow(c: GameContext, R: Realm, day = today(c)): Ruler {
  const r = c.chronicle.rulerAt(R, day, c.store);
  const fill = (s: string) => s.replace(/\{player:([^}]+)\}/g, (_, id: string) => c.nameOfPlayer(id));
  return { ...r, name: fill(r.name), ...(r.vacant ? { vacant: { ...r.vacant, fallen: fill(r.vacant.fallen) } } : {}) };
}
/** "X rules as king" / "You rule as queen" / the empty throne, as a sentence. */
export function ruleSentence(c: GameContext, R: Realm, r = rulerNow(c, R)): string {
  if (r.vacant) return 'The throne of ' + R.name + ' stands empty since ' + r.vacant.fallen + ' ' + fellWord(r.vacant.how) + '; the heir, ' + r.vacant.heir + ', waits to be crowned.';
  if (r.player === c.player.id) return 'You rule as ' + r.title + ', from the ' + R.government.seat + ' in ' + c.world.regionName(...R.seat) + '.';
  return cap(r.name) + ' rules as ' + r.title + (r.consort === c.player.id ? ', with you beside them' : '') + ', from the ' + R.government.seat + ' in ' + c.world.regionName(...R.seat) + '.';
}
/** Whose order a notice is posted by. */
export function byOrder(c: GameContext, R: Realm, r = rulerNow(c, R)): string {
  if (r.vacant) return 'By order of the regency council of ' + R.name;
  if (r.player === c.player.id) return 'By your own order, as ' + r.title + ' of ' + R.name;
  return 'By order of ' + r.name + ', ' + r.title + ' of ' + R.name;
}
/** A line of the chronicle with players' names read now ("You claimed the empty throne..."). */
export function historyText(c: GameContext, text: string): string {
  return text.replace(/\{player:([^}]+)\}/g, (_, id: string) => { const n = c.nameOfPlayer(id); return n === 'you' ? 'You' : n; })
    .replace(/\bYou (claimed [^.]*?) and was crowned/, 'You $1 and were crowned').replace(/\bYou (gave up|died|was slain)/, (m, w: string) => (w === 'was slain' ? 'You were slain' : m));
}
const fellWord = (how: string) => (how === 'abdicated' ? 'gave up the throne' : how === 'died' ? 'died' : 'was slain');

/** A likeness torn down after a coup or a fall, remembered for a year beside the new ruler's. */
export function toppled(c: GameContext, R: Realm): string | null {
  const r = rulerNow(c, R);
  if (r.vacant) return today(c) - r.from < TOPPLED_DAYS ? r.vacant.fallen : null;
  if ((r.how !== 'coup' && r.how !== 'claim') || today(c) - r.from >= TOPPLED_DAYS) return null;
  const prev = rulerNow(c, R, r.from - 1);
  return prev.vacant ? prev.vacant.fallen : prev.name;
}

/** Whether the player rules the realm they stand in. */
export function rulesHere(c: GameContext): boolean {
  if (!c.player.rules) return false;
  const [x, y] = c.pos();
  return c.world.society.realmOf(...c.world.regionCoords(x, y)).id === c.player.rules;
}

/** The realm whose court you stand in (its seat's town, or the heart of its seat), in a version 5 realm. */
export function courtHere(c: GameContext): Realm | null {
  if (!v5(c)) return null;
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const [rx, ry] = c.world.regionCoords(x, y);
  const R = c.world.society.realmOf(rx, ry);
  if (R.v < 5 || R.seat[0] !== rx || R.seat[1] !== ry) return null;
  const rm = c.world.room(x, y, z);
  if (rm.settlement) return R;
  const [hx, hy] = heartOf(c, rx, ry);
  return hx === x && hy === y ? R : null;
}

/** Where a realm's court sits: the first square of its seat's town, else the heart of its seat region. */
export function courtSpot(c: GameContext, R: Realm): { x: number; y: number; town?: string } {
  const st = c.world.places.settlement(R.seat[0], R.seat[1]);
  if (st?.cells[0]) { const [x, y] = st.cells[0].split(',').map(Number) as [number, number]; if (c.world.room(x, y, 0).exists) return { x, y, town: st.name }; }
  const [x, y] = heartOf(c, ...R.seat);
  return { x, y };
}

function assassinate(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You think better of it.');
  ensureLife(c);
  const R = courtHere(c);
  if (!R) return say('There is no ruler here. Rulers keep court at the seat of their realm.');
  const [x, y] = c.pos();
  if (c.world.lawAt(x, y) === 'sanctuary') return say('This is sanctuary ground. You cannot bring yourself to raise a hand here.');
  const r = rulerNow(c, R);
  if (r.vacant) return say('The throne is empty already.');
  if (r.player === c.player.id) return say('You can\'t do away with yourself like that.');
  void i;
  const st = stats(c);
  const bonus = (st.reflex ?? 2) + (c.player.sneaking ? 2 : 0) + (disguiseWorn(c) ? 1 : 0);
  c.player.turn += 1;
  const roll = check(c.world.S, c.player.id, 'assassinate:' + R.id + ':' + r.n, c.player.turn, bonus, GUARD_DIFFICULTY);
  if (!roll.ok) {
    recordDeed(c, 'attack-person', r.name);
    return [{ t: 'npc', s: 'Guards close round ' + r.name + ' before you are near. You are beaten and thrown out of the ' + R.government.seat + '.' }, ...hurt(c, 3, 'at the hands of the guards'), ...breakLaw(c, 'attack-person', 'the peace of the court')];
  }
  c.record({ op: 'set', id: 'throne:' + R.id, prop: 'fell:' + r.n, value: { day: today(c), by: c.player.id, how: 'slain' } });
  const seal = 'regalia:' + R.id + ':' + r.n;
  if (!c.store.spawn(seal)) c.record({ op: 'spawn', id: seal, kind: 'seal of office', at: c.key(), v: c.version, source: 'throne:' + R.id });
  recordDeed(c, 'regicide', r.name + ', ' + r.title + ' of ' + R.name);
  return [
    { t: 'event', s: 'You get past the guards. ' + cap(r.name) + ', ' + r.title + ' of ' + R.name + ', falls, and the court breaks into uproar.' },
    { t: 'dim', s: 'The seal of office lies where it fell. Whoever holds regalia here in the next ' + VACANCY_DAYS + ' days may claim the empty throne; after that, the heir is crowned.' },
    ...breakLaw(c, 'kill-person', 'the peace of the court'),
    ...journalAdd(c, 'regicide', 'Slew ' + r.name + ', ' + r.title + ' of ' + R.name + '.'),
  ];
}

function claim(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('Nothing here is yours to claim.');
  ensureLife(c);
  const R = courtHere(c);
  if (!R) return say('A throne is claimed at court, in the seat of its realm.');
  const r = rulerNow(c, R);
  if (!r.vacant) return say(r.player === c.player.id ? 'The throne is already yours.' : 'The throne is not empty: ' + r.name + ' holds it.');
  const regalia = c.inventory().find((o) => o.tags.includes('regalia'));
  if (!regalia) return say('The regency council will hear no claim from someone who holds no regalia: a seal of office, or a crown.');
  const [x, y] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  const st = standings(c, rx, ry).find((s) => s.id === R.faction);
  if (st && st.standing <= -6) return say('The court will not have you. They know too well what you have done.');
  if (c.player.rules && c.player.rules !== R.id) return say('You already rule elsewhere. Give that up first.');
  const alt = i.text.toLowerCase().includes(R.government.rulerAlt.toLowerCase()) && R.government.rulerAlt !== R.government.ruler;
  const title = alt ? R.government.rulerAlt : R.government.ruler;
  c.record({ op: 'set', id: 'throne:' + R.id, prop: 'claim:' + r.n, value: { day: today(c), by: c.player.id, title } });
  c.player.rules = R.id;
  c.player.turn += 1;
  recordDeed(c, 'claim-throne', 'the throne of ' + R.name);
  return [
    { t: 'event', s: 'You raise the ' + regalia.name + ' before the court. One by one, they kneel. You are ' + title + ' of ' + R.name + '.' },
    { t: 'dim', s: 'Your laws hold here, and nobody fines a ruler in their own realm. Type abdicate to give it up.' },
    ...journalAdd(c, 'rule', 'Claimed the throne of ' + R.name + ' as ' + title + '.'),
  ];
}

/** The player's reign ends: by giving it up, or by dying for good. */
function fall(c: GameContext, how: 'abdicated' | 'died'): boolean {
  const id = c.player.rules;
  if (!id) return false;
  const [bx, by] = id.split(',').map(Number) as [number, number];
  const R = c.world.society.realmAt(bx, by);
  const r = c.chronicle.rulerAt(R, today(c), c.store);
  delete c.player.rules;
  if (r.player !== c.player.id) return false;
  c.record({ op: 'set', id: 'throne:' + R.id, prop: 'fell:' + r.n, value: { day: today(c), by: c.player.id, how } });
  return true;
}

function abdicate(c: GameContext): Line[] {
  if (!v5(c) || !c.player.rules) return say('You hold no throne to give up.');
  const [bx, by] = c.player.rules.split(',').map(Number) as [number, number];
  const R = c.world.society.realmAt(bx, by);
  if (rulerNow(c, R).consort === c.player.id) return say('You rule beside ' + rulerNow(c, R).name + '; the throne is theirs, not yours to give up.');
  fall(c, 'abdicated');
  c.player.turn += 1;
  return [{ t: 'event', s: 'You set down the rule of ' + R.name + '. The throne stands empty; the heir will be crowned in ' + VACANCY_DAYS + ' days.' }, ...journalAdd(c, 'rule', 'Gave up the throne of ' + R.name + '.')];
}

function court(c: GameContext): Line[] {
  if (!v5(c)) return say('There is no court here.');
  const R = courtHere(c);
  if (!R) {
    const [x, y] = c.pos();
    const H = c.world.society.realmOf(...c.world.regionCoords(x, y));
    if (H.v < 5) return say('Nobody here talks of the court.');
    // from version 10 (honours) the way there too: to the heart of the seat, where the court sits (being told of it pins it, as with any place)
    const [sx, sy] = c.version >= 10 ? heartOf(c, H.seat[0], H.seat[1]) : [x, y];
    const way = c.version >= 10 && (sx !== x || sy !== y) ? ', ' + distWord(Math.max(Math.abs(sx - x), Math.abs(sy - y))) + ' to the ' + compass(sx - x, sy - y) : '';
    return say('The court of ' + H.name + ' sits in ' + c.world.regionName(...H.seat) + way + '.');
  }
  return [{ t: 'title', s: 'The court of ' + R.name }, { t: 'text', s: ruleSentence(c, R) }];
}

/** Regional events under way here, and the court if you stand in it. */
function present(c: GameContext): Line[] {
  if (!v5(c)) return [];
  const out: Line[] = [];
  const [x, y] = c.pos();
  // each event once, and once a visit: told again only in another region, or when what is under way changes
  const [rx, ry] = c.world.regionCoords(x, y);
  const lines = [...new Set(regionalsAt(c, rx, ry).map((r) => r.def.line))];
  const heard = rx + ',' + ry + ':' + lines.join('|');
  const p = c.player as { heardRegional?: string };
  if (lines.length && p.heardRegional !== heard) for (const s of lines) out.push({ t: 'dim', s });
  p.heardRegional = lines.length ? heard : undefined;
  const R = courtHere(c);
  if (R) out.push({ t: 'npc', s: 'This is the court of ' + R.name + '. ' + ruleSentence(c, R) });
  return out;
}

/** A permanent death ends a reign. */
function tick(c: GameContext): Line[] {
  if (!v5(c) || !c.player.rules || !c.player.ended) return [];
  fall(c, 'died');
  return [];
}

function picture(c: GameContext, art: Art4): void {
  if (!v5(c)) return;
  const [x, y] = c.pos();
  for (const r of regionalsAt(c, ...c.world.regionCoords(x, y))) if (r.def.mark && !art.marks.includes(r.def.mark)) art.marks.push(r.def.mark);
}

export const throneSystem: System = {
  id: 'throne',
  description: 'Thrones, succession, coups and regional events after big deeds (stage 5).',
  actions: { assassinate, claim, abdicate: (c) => abdicate(c), court: (c) => court(c) },
  present,
  tick,
  picture,
};
