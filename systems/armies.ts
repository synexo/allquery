/**
 * Armies that march (stage 13, generator v12): see engine/armies.ts for where an
 * army is. This system shows armies where they stand, lists the realm's armies
 * (`armies`), lets a player march with one to its next battle (`march`), and
 * raises the price of food and drink in a region where an army is quartered.
 *
 * Marching is a coarse weight on a battle, the same as enlisting: nobody in the
 * army knows you, ranks you or answers you (the actor rules in CLAUDE.md). A player
 * on the march is carried along with the column, a region at a time; walking off
 * on your own leaves the march.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Art4 } from '../engine/art/scene.js';
import type { KindDef } from '../engine/types.js';
import { priceHooks } from '../engine/economy.js';
import { recordDeed } from '../engine/rumours.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { cap, compass, distWord, fill } from '../engine/text.js';
import { warId, battleWinner, BATTLE_DAYS } from '../engine/war.js';
import { ARMY_V, armiesIn, armiesOf, dayNow, type Army } from '../engine/armies.js';
import { heartOf } from './lore.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
interface Marching { army: string; battle: number; at: string; realm: [number, number]; enemy: [number, number] }
type Marcher = { marching?: Marching };
const me = (c: GameContext) => c.player as typeof c.player & Marcher;
const on = (c: GameContext) => c.version >= ARMY_V;

function here(c: GameContext): { rx: number; ry: number; heart: boolean; armies: Army[] } {
  const [x, y, z] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  if (!on(c) || z !== 0 || c.world.regionOf(x, y).v < 4) return { rx, ry, heart: false, armies: [] };
  const armies = armiesIn(c, rx, ry);
  const heart = armies.length > 0 && heartOf(c, rx, ry).every((v, i) => v === [x, y][i]);
  return { rx, ry, heart, armies };
}

/** The army's line for where it is now, filled. */
function lineOf(c: GameContext, a: Army): string {
  const dir = a.to ? compass(a.to[0] - a.rx, a.to[1] - a.ry) : '';
  const L = a.phase === 'camp' ? a.def.lines.camp : a.phase === 'home' ? a.def.lines.home : a.def.lines.march;
  return fill(L, { army: a.def.word, realm: a.R.name, size: String(a.size * 100), soldiers: a.def.soldiers, dir, enemy: a.O.name });
}

function armies(c: GameContext): Line[] {
  if (!on(c)) return say('Nobody here speaks of armies on the move.');
  const [x, y, z] = c.pos();
  if (z !== 0 || c.world.regionOf(x, y).v < 4) return say('Nobody here speaks of armies on the move.');
  const R = c.world.society.realmOf(...c.world.regionCoords(x, y));
  const list = armiesOf(c, R, dayNow(c));
  if (!list.length) return say(R.name + ' has no army in the field.');
  const half = Math.floor(c.regionSize / 2);
  return list.map((a) => {
    // toward the middle of the army's region: nothing is drawn there, so nothing is pinned
    const ax = a.rx * c.regionSize + half, ay = a.ry * c.regionSize + half;
    const away = Math.max(Math.abs(ax - x), Math.abs(ay - y));
    const where = a.rx === Math.floor(x / c.regionSize) && a.ry === Math.floor(y / c.regionSize) ? 'here, in ' + c.world.regionName(a.rx, a.ry) : 'in ' + c.world.regionName(a.rx, a.ry) + ', ' + distWord(away) + ' to the ' + compass(ax - x, ay - y);
    const doing = a.phase === 'camp' ? 'in camp before the next battle with ' + a.O.name : a.phase === 'home' ? 'marching home' : 'marching to the war with ' + a.O.name;
    return { t: 'text' as const, s: 'The ' + a.def.word + ' of ' + R.name + ', about ' + a.size * 100 + ' ' + a.def.soldiers + ', is ' + where + ', ' + doing + '.' };
  });
}

function march(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nobody to march with.');
  const m = me(c);
  if (/^(stop|off|out|no more|leave|halt)\b/i.test(i.text.trim())) {
    if (!m.marching) return say('You are not marching with anyone.');
    delete m.marching;
    return say('You fall out of the column and let it go on without you.');
  }
  if (m.marching) return say('You already march with the army. Type march stop to fall out.');
  const h = here(c);
  const a = h.armies.find((x) => x.phase !== 'home');
  if (!a) return say(h.armies.length ? 'This army is going home; its war is over.' : 'There is no army here to march with. Type armies to hear where they are.');
  if (!h.heart) return say('The column is nearby, at the heart of this country. Go there to fall in.');
  ensureLife(c);
  const id = warId(a.R, a.O), key = 'help:' + a.battle + ':' + c.player.id;
  if (!c.store.prop(id, key)) c.record({ op: 'set', id, prop: key, value: a.R.id });
  m.marching = { army: a.id, battle: a.battle, at: c.key(), realm: [a.R.bx, a.R.by], enemy: [a.O.bx, a.O.by] };
  recordDeed(c, 'fight-war', 'for ' + a.R.name + ' against ' + a.O.name);
  const days = Math.max(0, Math.ceil(a.battle * BATTLE_DAYS - dayNow(c)));
  return [{ t: 'text', s: fill(a.def.lines.join, { army: a.def.word, realm: a.R.name, enemy: a.O.name, days: String(days) }) }, ...journalAdd(c, 'war', 'Marched with the ' + a.def.word + ' of ' + a.R.name + ' against ' + a.O.name + '.')];
}

/** Carry a marching player along with the column; when the battle is fought, tell them how it went. */
function tick(c: GameContext): Line[] {
  const m = me(c).marching;
  if (!m || !on(c)) return [];
  if (c.key() !== m.at) { delete me(c).marching; return say('You have left the march; the column goes on without you.', 'dim'); }
  const R = c.world.society.realmAt(...m.realm), O = c.world.society.realmAt(...m.enemy);
  const t = dayNow(c);
  if (t >= m.battle * BATTLE_DAYS) {
    delete me(c).marching;
    const W = battleWinner(c, R, O, m.battle);
    return [{ t: 'event', s: 'The battle with ' + O.name + ' is fought, and you stand in the line for ' + R.name + '. ' + (W.id === R.id ? R.name + ' holds the field.' : O.name + ' carries the day, and the column falls back.') }];
  }
  const a = armiesOf(c, R, t).find((x) => x.id === m.army);
  if (!a) { delete me(c).marching; return say('The army is gone; you are on your own again.', 'dim'); }
  const [px, py] = c.pos(), [rx, ry] = c.world.regionCoords(px, py);
  if (a.rx === rx && a.ry === ry) return [];
  const [hx, hy] = heartOf(c, a.rx, a.ry);
  c.player.pos = [hx, hy, 0];
  c.player.seen[c.key()] = 1;
  m.at = c.key();
  return [{ t: 'text', s: 'You march with the ' + a.def.word + ' of ' + R.name + '. By now you have come to ' + c.world.regionName(a.rx, a.ry) + '.' }, ...c.describe(true)];
}

/** An army quartered in a region eats it: food and drink cost more while it is there. */
priceHooks.push((c: GameContext, K: KindDef) => {
  if (!on(c)) return 1;
  const tags = K.tags ?? [];
  if (!tags.includes('food') && !tags.includes('drink')) return 1;
  const [x, y, z] = c.pos();
  if (z !== 0) return 1;
  const a = armiesIn(c, ...c.world.regionCoords(x, y));
  return a.length ? Math.max(...a.map((v) => v.def.quarter)) : 1;
});

export const armiesSystem: System = {
  id: 'armies',
  description: 'Armies that march to the front, between battles and home (stage 13).',
  actions: { armies: (c) => armies(c), march },
  tick,
  describe(c) {
    const h = here(c);
    if (!h.armies.length) return [];
    return h.armies.map((a) => (h.heart ? cap(a.def.sight) + '. ' : '') + lineOf(c, a));
  },
  picture(c, art: Art4) {
    const h = here(c);
    if (h.heart) for (const a of h.armies) art.marks.push(a.phase === 'camp' ? 'army:camp' : 'army:march');
  },
};
