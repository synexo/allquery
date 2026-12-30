/**
 * Landmarks with a use (generator v51, #432 from #262). What each kind of landmark holds for this player now, read by
 * engine/next.ts so a sight is walked to only when it holds something, and said with what it holds:
 *
 * - a stone well: news, from the folk who come to draw water (once a day at each well);
 * - a spring: fresh water, when thirsty;
 * - an old shrine: a god there not yet prayed to today;
 * - standing stones: old words cut beside the marks, telling a piece of the world's deep history and teaching where it
 *   happened (read once);
 * - an abandoned cabin: a chest or satchel with something still in it;
 * - a hermit's camp, a shrine's pilgrim: someone by the fire not yet spoken to;
 * - a ruined tower, a great tree: a climb not yet made.
 *
 * Here a landmark's use is offered as the next step (not prayer or a talk, which have offers of their own), and a known
 * landmark within a walk that holds something is one of the other ways on (`poolHooks`). Nothing is written to the world:
 * the uses read it, and what was used is noted on the player. Nothing here is secret.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Thing } from '../engine/world.js';
import { nextHooks, poolHooks, walkable, type Offer } from '../engine/next.js';
import { markUsed, lastUsed, usedToday, useAt, useHooks, USE_V, type Use } from '../engine/landmarks.js';
import { isIn } from '../engine/schedule.js';
import { h32 } from '../engine/hash.js';
import { ensureLife } from '../engine/life.js';
import { cap, compass, fill } from '../engine/text.js';
import { readHooks } from './core.js';

/** Thirst from which a spring's water is worth the walk. */
export const SPRING_THIRST = 35;
/** How near (rooms) a known landmark must be to be one of the other ways on. */
export const USE_NEAR = 10;

const dayOfPrayer = (c: GameContext) => Math.floor(c.clock.now() / (2 * 60 * 60 * 1000));

/** The first word of a thing's name the parser would take. */
const named = (o: Thing) => o.name.replace(/^(?:an?|the) /, '');

function useOfSite(c: GameContext, x: number, y: number): Use | null {
  const S = c.world.siteAt(x, y);
  if (!S) return null;
  const key = x + ',' + y + ',0', rm = c.world.room(x, y, 0);
  switch (S.id) {
    case 'well':
      return usedToday(c, x, y, 'news') ? null : { cmd: 'news', what: phrase(c, 'use.well') };
    case 'spring':
      return ensureLife(c).thirst >= SPRING_THIRST ? { cmd: 'drink', what: phrase(c, 'use.spring') } : null;
    case 'shrine': {
      const bowl = c.roomThings(key).find((o) => o.tags.includes('shrine'));
      const g = bowl ? c.world.powers.shrineGod(bowl.id) : null;
      if (g && c.store.prop(g.id, 'prayed:' + c.player.id) !== dayOfPrayer(c)) return { cmd: 'pray', what: fill(phrase(c, 'use.shrine'), { god: g.name }) };
      break;
    }
    case 'stones':
      return lastUsed(c, x, y, 'lore') === undefined ? { cmd: 'read standing stone', what: phrase(c, 'use.stones') } : null;
    case 'cabin': {
      const box = c.roomThings(key).find((o) => o.container && c.contentsOf(o).length > 0);
      if (box) return { cmd: c.isOpen(box) ? 'take all from ' + named(box) : 'open ' + named(box), what: phrase(c, 'use.cabin') };
      break;
    }
    case 'tower': case 'bigtree':
      if (!c.player.seen[x + ',' + y + ',1']) return { cmd: 'go up', what: phrase(c, S.id === 'tower' ? 'use.tower' : 'use.tree') };
      break;
  }
  // someone by the fire, at a camp or a shrine
  const a = rm.actor;
  if (a && (S.id === 'camp' || S.id === 'shrine') && !(c.player.talked ?? []).includes(a.id) && (!a.person || isIn(c.registry, a, c.phase(), rm.v, c.version)))
    return { cmd: 'talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase(), what: fill(phrase(c, 'use.someone'), { who: a.role }) };
  return null;
}
function phrase(c: GameContext, id: string): string { return c.registry.get<{ id: string; options: string[] } & import('../engine/packs.js').Entry>('phrases', id)?.options[0] ?? ''; }

useHooks.push((c, x, y) => (c.version >= USE_V ? useOfSite(c, x, y) : null));

// standing stones: old words beside the marks, a piece of the deep history (and where it happened, learned)
readHooks.push((c, o) => {
  if (c.version < USE_V || o.kind !== 'standing stone') return null;
  const [x, y, z] = c.pos();
  if (z !== 0 || c.world.siteAt(x, y)?.id !== 'stones') return null;
  const R = c.world.regionOf(x, y), v = c.world.room(x, y, 0).v;
  const hs = [...c.world.places.history(v)].sort((a, b) => Math.max(Math.abs(a.rx - R.rx), Math.abs(a.ry - R.ry)) - Math.max(Math.abs(b.rx - R.rx), Math.abs(b.ry - R.ry)) || (a.id < b.id ? -1 : 1));
  const out: Line[] = [{ t: 'text', s: o.text ?? 'Marks have been cut into its face.' }];
  if (!hs.length) { out.push({ t: 'text', s: phrase(c, 'use.stones.none') }); markUsed(c, x, y, 'lore'); return out; }
  const h = hs[h32(x + ',' + y) % Math.min(3, hs.length)]!;
  out.push({ t: 'text', s: fill(phrase(c, 'use.stones.read'), { tale: h.text, years: String(h.years) }) });
  c.learn(['hist:' + h.id]);
  markUsed(c, x, y, 'lore');
  return out;
});

// at a landmark, what it holds is the next step (prayer and a talk have offers of their own)
nextHooks.push((c) => {
  if (c.version < USE_V || c.lightHere() === 'dark') return null;
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const u = useAt(c, x, y);
  if (!u || u.cmd === 'pray' || u.cmd.startsWith('talk ') || u.cmd === 'go up') return null;
  return { cmd: u.cmd, say: cap(fill(phrase(c, 'use.here'), { what: u.what, cmd: u.cmd })) };
});

// a known landmark a walk away that holds something now is one of the other ways on
poolHooks.push((c): (Offer | null)[] => {
  if (c.version < USE_V) return [];
  const [x, y, z] = c.pos();
  if (z !== 0 || c.lightHere() === 'dark') return [];
  for (const e of c.world.places.near(x, y, 1)) {
    if (e.type !== 'landmark' || !e.id.startsWith('lm:') || e.d === 0 || e.d > USE_NEAR) continue;
    if (!c.player.seen[e.x + ',' + e.y + ',0'] && !c.player.known?.[e.id]) continue;
    const u = useAt(c, e.x, e.y);
    if (!u || !walkable(c, e)) continue;
    const cmd = 'travel to ' + e.name.toLowerCase();
    return [{ cmd, about: e.id, to: e.name, say: cap(fill(phrase(c, 'use.there'), { place: e.name, dir: compass(e.x - x, e.y - y), what: u.what, cmd })) }];
  }
  return [];
});

export const landmarksSystem: System = { id: 'landmarks', description: 'What a landmark holds for a player now: news at a well, a god at a shrine, lore on standing stones, a cabin to search, a climb.' };
