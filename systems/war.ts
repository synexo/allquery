/**
 * Wars and diplomacy at the front (stage 6): see engine/war.ts for the closed
 * forms. This system tells players about the wars of the realm they stand in,
 * lets them fight for a side in the next battle at the front (`enlist`), shows
 * the front and treaty-held land in descriptions and pictures, and writes each
 * treaty down the first time a player hears of it.
 *
 * Fighting for a side is a coarse weight on a battle, never a fight with a named
 * enemy: nobody at the front remembers you, ranks you or answers you (the actor
 * rules in CLAUDE.md).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Art4 } from '../engine/art/scene.js';
import type { Realm } from '../engine/society.js';
import { worldDay } from '../engine/calendar.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd, ensureLife } from '../engine/life.js';
import { list } from '../engine/text.js';
import { warsNow, frontOf, tally, treatyOf, holderOf, warId, BATTLE_DAYS, WAR_V, TREATY_YEARS } from '../engine/war.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const today = (c: GameContext) => worldDay(c.clock.now());

function where(c: GameContext) {
  const [x, y, z] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  const on = c.version >= WAR_V && c.world.regionOf(x, y).v >= 4;
  return { x, y, z, rx, ry, on, R: on ? c.world.society.realmOf(rx, ry) : null };
}

/** The enemy whose front this region lies on, today, if any. */
export function frontHere(c: GameContext): { R: Realm; O: Realm } | null {
  const h = where(c);
  if (!h.on || !h.R || h.z !== 0) return null;
  for (const O of warsNow(c, h.R, today(c))) if (frontOf(h.R, O).some(([fx, fy]) => fx === h.rx && fy === h.ry)) return { R: h.R, O };
  return null;
}

/** Write a treaty down the first time anyone reads it (idempotent by key). */
function remember(c: GameContext, a: Realm, b: Realm, year: number): void {
  const T = treatyOf(c, a, b, year);
  if (!T) return;
  const id = 'treaty:' + warId(a, b).slice(4) + ':' + year;
  if (c.store.prop(id, 'terms') === undefined) c.record({ op: 'set', id, prop: 'terms', value: T }, 'world');
}

function war(c: GameContext): Line[] {
  const h = where(c);
  if (!h.on || !h.R) return say('Nobody here speaks of any war you could follow.');
  const R = h.R, d = today(c), year = Math.floor(d / YEAR_DAYS), out: Line[] = [];
  const wars = warsNow(c, R, d);
  for (const O of wars) {
    const t = tally(c, R, O, year, d + 1);
    out.push({ t: 'text', s: R.name + ' is at war with ' + O.name + '. This year ' + t.battles + ' battles have been fought at the front: ' + R.name + ' won ' + t.won[R.id] + ', ' + O.name + ' ' + t.won[O.id] + '.' });
  }
  const peace: string[] = [];
  for (const O of [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => c.world.society.realmAt(R.bx + dx!, R.by + dy!))) {
    for (let y = year - 1; y >= Math.max(0, year - TREATY_YEARS); y--) {
      const T = treatyOf(c, R, O, y);
      if (!T) continue;
      remember(c, R, O, y);
      const winner = T.winner === R.id ? R : O, loser = T.winner === R.id ? O : R;
      peace.push(T.ceded ? 'the war with ' + O.name + ' ended ' + (year - y) + ' years ago, and ' + winner.name + ' took land from ' + loser.name : 'the war with ' + O.name + ' ended ' + (year - y) + ' years ago, with nothing gained');
      break;
    }
  }
  if (!wars.length) out.push({ t: 'text', s: R.name + ' is at peace with its neighbours.' });
  if (peace.length) out.push({ t: 'dim', s: 'People remember that ' + list(peace) + '.' });
  const f = frontHere(c);
  if (f) out.push({ t: 'dim', s: 'You stand at the front. Type enlist to fight for ' + R.name + ' in the next battle.' });
  return out;
}

function enlist(c: GameContext, _i: Intent): Line[] {
  const f = frontHere(c);
  if (!f) return say(where(c).on ? 'There is no battle to join here. Fighting is at the front, where two realms at war meet.' : 'There is no war here to fight in.');
  const next = Math.floor(today(c) / BATTLE_DAYS) + 1, key = 'help:' + next + ':' + c.player.id;
  const id = warId(f.R, f.O);
  if (c.store.prop(id, key)) return say('You are already sworn to the next battle. It is fought in ' + (next * BATTLE_DAYS - today(c)) + ' days.');
  ensureLife(c);
  c.record({ op: 'set', id, prop: key, value: f.R.id });
  recordDeed(c, 'fight-war', 'for ' + f.R.name + ' against ' + f.O.name);
  return [{ t: 'text', s: 'You give your name to a sergeant of ' + f.R.name + '. You will stand in the line at the next battle against ' + f.O.name + ', in ' + (next * BATTLE_DAYS - today(c)) + ' days.' }, ...journalAdd(c, 'war', 'Fought for ' + f.R.name + ' against ' + f.O.name + '.')];
}

export const warSystem: System = {
  id: 'war',
  description: 'Wars at the front, coarse battles, treaties that move borders (stage 6).',
  actions: { war: (c) => war(c), enlist },
  describe(c) {
    const h = where(c);
    if (!h.on || !h.R || h.z !== 0) return [];
    const f = frontHere(c);
    if (f) return ['Trenches and burnt carts mark the front between ' + f.R.name + ' and ' + f.O.name + '.'];
    const holder = holderOf(c, h.rx, h.ry, today(c));
    if (holder.id !== h.R.id) return ['By treaty this land now answers to ' + holder.name + ', not ' + h.R.name + '.'];
    return [];
  },
  picture(c, art: Art4) {
    if (frontHere(c)) art.marks.push('war:front');
  },
};
