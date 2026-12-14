/**
 * Building and homes (stage 5, version 5 games).
 *
 * A structure (packs/structures) is a rule over tags and counts: four pieces
 * of wood make a lean-to, wood and hides a hut, stone and wood a cottage. The
 * pieces can be carried or lie in the room (a log too heavy to lift still
 * counts). Building is one `spawn` delta that names its materials, and the
 * materials move into the structure, so nothing is made from nothing and
 * pulling it down gives them back.
 *
 * Built homes belong to their builder (an `owner` set). The owner sets who may
 * shelter there (`home rules open|closed`) and keeps it up by coming back: a
 * home left alone RUIN_WEEKS falls to ruin, and anyone may repair a ruin and
 * take it. Town houses keep their paid upkeep (systems/society.ts).
 *
 * Built things stand in rooms the world already made; new rooms with their own
 * addresses (a cellar under a cottage) are in GAPS.md.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import type { Art4 } from '../engine/art/scene.js';
import { journalAdd, ensureLife } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { worldDay } from '../engine/calendar.js';
import { list } from '../engine/text.js';
import { v5 } from '../engine/powerplay.js';
import { makeHooks } from './craft.js';
import { shelterHooks } from './survival.js';
import { builtHomeHere, homeHooks, RUIN_WEEKS } from './society.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

export interface StructureDef extends Entry { makes: string; needs: { tags: string[]; count: number }[]; tool?: string[]; home?: boolean; genres?: string[]; text: string }
/** Wood it takes to mend a ruined home. */
export const REPAIR_WOOD = 2;

const weekOf = (c: GameContext) => Math.floor(worldDay(c.clock.now()) / 7);
const structures = (c: GameContext) => c.registry.all<StructureDef>('structures').filter((S) => (S as StructureDef & { since: number }).since <= c.version);

/** Structures that suit this place: no genre limit, or the room's genre among them. */
function suited(c: GameContext): StructureDef[] {
  const g = c.world.room(...c.pos()).genre ?? 'wild';
  return structures(c).filter((S) => !S.genres || S.genres.includes(g));
}

/** What a structure would use, from what you carry and what lies here, and what it still lacks. */
export function gather(c: GameContext, S: StructureDef): { inputs: { o: Thing; from: string }[]; missing: string[] } {
  const eq = c.player.equipped;
  const inv = c.inventory().filter((o) => eq?.wield !== o.id && !(eq?.worn ?? []).includes(o.id)).map((o) => ({ o, from: c.invKey }));
  const here = c.roomThings(c.key()).filter((o) => !o.tags.includes('fixture') && !o.tags.includes('built') && !o.tags.includes('building') && !o.tags.includes('transport')).map((o) => ({ o, from: c.key() }));
  const pool = [...inv, ...here], used = new Set<string>(), inputs: { o: Thing; from: string }[] = [], missing: string[] = [];
  for (const need of S.needs) {
    let n = 0;
    for (const p of pool) {
      if (n >= need.count) break;
      if (used.has(p.o.id) || !need.tags.every((t) => p.o.tags.includes(t))) continue;
      used.add(p.o.id); inputs.push(p); n++;
    }
    if (n < need.count) missing.push((need.count - n) + ' more ' + need.tags.join(' ') + (need.count - n > 1 ? ' pieces' : ' piece'));
  }
  for (const t of S.tool ?? []) if (!c.inventory().some((o) => o.tags.includes(t))) missing.push('something ' + t + ' to work with');
  return { inputs, missing };
}

/** Why nothing can be built here, or null. */
function cannotBuild(c: GameContext): string | null {
  const [x, y, z] = c.pos();
  const rm = c.world.room(x, y, z);
  if (rm.settlement) return 'This is town land; build outside the town.';
  if (z > 0) return 'There is nowhere to build up here.';
  if (c.roomThings(c.key()).some((o) => o.id.startsWith('build:'))) return 'Something is already built here.';
  return null;
}

function build(c: GameContext, S: StructureDef): Line[] {
  const why = cannotBuild(c);
  if (why) return say(why);
  const g = gather(c, S);
  if (g.missing.length) return say('To build ' + an(S.makes) + ' you still need ' + list(g.missing) + '.');
  ensureLife(c);
  const n = (c.player.tally?.built ?? 0) + 1;
  (c.player.tally ??= {}).built = n;
  const id = 'build:' + c.player.id + ':' + n;
  c.record({ op: 'spawn', id, kind: S.makes, at: c.key(), v: c.version, source: 'build', materials: g.inputs.map((p) => p.o.id) });
  for (const p of g.inputs) c.transfer(p.o.id, p.from, id);
  const out: Line[] = [{ t: 'text', s: S.text }];
  if (S.home) {
    c.record({ op: 'set', id, prop: 'owner', value: { pid: c.player.id, week: weekOf(c), built: true } });
    out.push({ t: 'dim', s: 'Come back to it now and then, or it will fall to ruin. Type home rules open to let travellers shelter here.' });
  }
  recordDeed(c, 'build', an(S.makes));
  out.push(...journalAdd(c, 'build', 'Built ' + an(S.makes) + '.'));
  return out;
}

const matches = (S: StructureDef, words: string[]) => words.length > 0 && (S.makes === words.join(' ') || S.id === words.join(' ') || words.every((w) => S.makes.split(/[\s-]+/).some((p) => p.startsWith(w))));

function buildable(c: GameContext): Line[] {
  if (cannotBuild(c)) return [];
  const ready = suited(c).filter((S) => !gather(c, S).missing.length);
  if (!ready.length) return [];
  return [{ t: 'dim', s: 'Here you could build ' + list(ready.map((S) => an(S.makes))) + '.' }];
}

/** The built thing here that you made (yours to pull down). */
const ownBuild = (c: GameContext) => c.roomThings(c.key()).find((o) => o.id.startsWith('build:' + c.player.id + ':'));

function demolish(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You can\'t take that down.');
  const o = ownBuild(c);
  const words = i.text.toLowerCase().split(/[\s-]+/).filter((w) => w && !c.parser.filler.has(w));
  if (!o || (words.length && !words.every((w) => o.name.toLowerCase().split(/[\s-]+/).some((p) => p.startsWith(w))))) return say('You haven\'t built anything here to take down.');
  const H = builtHomeHere(c);
  if (H && H.own && H.own.pid !== c.player.id) return say('It isn\'t yours any more.');
  const back = c.store.movedInto(o.id);
  for (const id of back) c.transfer(id, o.id, c.key());
  c.transfer(o.id, c.key(), 'used');
  return say('You take the ' + o.name + ' down. What it was made of lies here again.');
}

/**
 * Later systems that mend other things (wrecked producers, a ship's hull) take the repair verb through here:
 * each returns null when it isn't its business, and the first answer wins.
 */
export const repairHooks: ((c: GameContext, i: Intent) => Line[] | null)[] = [];

function repair(c: GameContext, i: Intent): Line[] {
  if (c.version >= 6) for (const h of repairHooks) { const r = h(c, i); if (r) return r; }
  if (!v5(c)) return say('There is nothing here to repair.');
  const H = builtHomeHere(c);
  if (!H) return say(i.text ? 'There is nothing here you could repair.' : 'Repair what?');
  if (!H.ruined) return say(H.mine ? 'Your ' + H.name + ' is sound.' : 'The ' + H.name + ' is sound, and it belongs to someone.');
  const wood = c.inventory().filter((o) => o.tags.includes('wood') && c.player.equipped?.wield !== o.id).slice(0, REPAIR_WOOD);
  if (wood.length < REPAIR_WOOD) return say('To mend the ruined ' + H.name + ' you need ' + REPAIR_WOOD + ' pieces of wood.');
  for (const o of wood) c.transfer(o.id, c.invKey, H.id);
  const was = H.own?.pid;
  c.record({ op: 'set', id: H.id, prop: 'owner', value: { pid: c.player.id, week: weekOf(c), built: true } });
  if (was !== c.player.id) recordDeed(c, 'claim-ruin', 'a ruined ' + H.name);
  return [{ t: 'text', s: 'You patch the walls and the roof. The ' + H.name + (was === c.player.id ? ' is yours again, sound.' : ' is yours now.') }, ...journalAdd(c, 'property', (was === c.player.id ? 'Mended my ' : 'Took over a ruined ') + H.name + '.')];
}

function homeRules(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You have no home of your own to set rules for.');
  const H = builtHomeHere(c);
  if (!H || !H.mine) return say('You have no home here. Rules are set in a home you built or took.');
  const raw = (i.raw + ' ' + i.text).toLowerCase();
  const want = /\bclose|\bclosed|\bshut|\bkeep|\block|\bprivate/.test(raw) ? 'closed' : /\bopen|\banyone|\blet\b|\btravell/.test(raw) ? 'open' : null;
  const now = (c.store.prop(H.id, 'rules') as string | undefined) ?? 'closed';
  if (!want) return say('Your ' + H.name + ' is ' + (now === 'open' ? 'open to travellers' : 'closed to others') + '. Type home rules open or home rules closed.');
  if (want === now) return say('It is already ' + (now === 'open' ? 'open to travellers.' : 'closed to others.'));
  c.record({ op: 'set', id: H.id, prop: 'rules', value: want });
  if (want === 'open') recordDeed(c, 'open-home', 'travellers');
  return say(want === 'open' ? 'You leave the door unbarred. Any traveller may shelter in your ' + H.name + '.' : 'You bar the door. Only you may shelter in your ' + H.name + ' now.');
}

function homeHere(c: GameContext): Line[] | null {
  const H = builtHomeHere(c);
  if (!H) return null;
  if (H.ruined) return say('The ' + H.name + ' has fallen to ruin; nobody has lived in it for weeks. Anyone may repair it and take it (' + REPAIR_WOOD + ' pieces of wood).');
  if (!H.mine) return say('This ' + H.name + ' belongs to ' + c.nameOfPlayer(H.own!.pid) + '. It is ' + (H.closed ? 'closed to others.' : 'open to travellers.'));
  return say('This ' + H.name + ' is yours, and ' + (H.closed || !c.store.prop(H.id, 'rules') ? 'closed to others' : 'open to travellers') + '. You keep it up by coming back; stay away ' + RUIN_WEEKS + ' weeks and it falls to ruin.');
}

export const buildingSystem: System = {
  id: 'building',
  description: 'Structures built from tags and counts, homes with owners and rules, ruin and repair (stage 5).',
  actions: { demolish, repair, homerules: homeRules },
  tick(c) {
    if (!v5(c)) return [];
    // coming back to your home is its upkeep
    const H = builtHomeHere(c);
    if (H?.mine && H.own!.week < weekOf(c)) c.record({ op: 'set', id: H.id, prop: 'owner', value: { ...H.own!, week: weekOf(c) } });
    return [];
  },
  present(c) {
    if (!v5(c)) return [];
    const H = builtHomeHere(c);
    if (!H) return [];
    if (H.ruined) return [{ t: 'dim', s: 'The ' + H.name + ' here has fallen to ruin.' }];
    if (!H.mine) return [{ t: 'dim', s: 'The ' + H.name + ' here belongs to ' + c.nameOfPlayer(H.own!.pid) + (H.closed ? '; its door is barred.' : '; its door stands open to travellers.') }];
    return [];
  },
  picture(c, art: Art4) {
    if (!v5(c)) return;
    const H = builtHomeHere(c);
    if (H?.ruined) art.marks.push('home:ruined');
    else if (H?.closed && !H.mine) art.marks.push('home:closed');
  },
};

makeHooks.push({
  make(c, _i, words) {
    const S = suited(c).find((s) => matches(s, words)) ?? structures(c).find((s) => matches(s, words));
    if (!S) return null;
    if (S.genres && !suited(c).includes(S)) return say('Nobody here would know how to put ' + an(S.makes) + ' together.');
    return build(c, S);
  },
  recipes: buildable,
});
/** Stage 7: who else a home shelters besides its owner (a guild house shelters its guild). */
export const homeGuestHooks: ((c: GameContext, homeId: string) => boolean)[] = [];
shelterHooks.push((c, o) => {
  if (!o.id.startsWith('build:')) return false;
  const own = c.store.prop(o.id, 'owner') as { pid: string; week: number } | undefined;
  if (!own) return false;
  if (weekOf(c) - own.week >= RUIN_WEEKS) return true;
  return own.pid !== c.player.id && c.store.prop(o.id, 'rules') !== 'open' && !homeGuestHooks.some((h) => h(c, o.id));
});
homeHooks.push(homeHere);
