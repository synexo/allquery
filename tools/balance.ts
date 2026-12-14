/**
 * Balance reports (npm run balance): what each origin, role, weapon and armour is worth, read from the packs and
 * the power model (engine/power.ts), so a pack that makes one far better than the rest shows here and fails the
 * limits in tests/balance.test.ts. Simulated play (tools/sim.ts) adds how far goal-driven bots get.
 */
import type { Registry } from '../engine/packs.js';
import type { CreatureDef, KindDef, AbilityDef } from '../engine/types.js';
import { winRate, abilityEfficiency, type Fighter } from '../engine/power.js';
import { maxHp } from '../engine/body.js';
import { worth } from '../engine/economy.js';

interface Bundle { id: string; word?: string; stats?: Record<string, number>; skills?: Record<string, number>; abilities?: string[]; spells?: string[]; genres?: string[] }

export interface BundleRow {
  kind: 'origin' | 'role'; id: string; genres: string;
  /** Stat points, skill levels, abilities and spells it gives. */
  stats: number; skills: number; abilities: number; spells: number;
  /** One number for what it is worth: a stat point is 1, a skill level 0.5, an ability 1, a spell 0.5. */
  budget: number;
  /** Win rate with a spear, alone, against the creatures of danger 1, 2 and 3 (mean of each band). */
  fight: [number, number, number];
}

const S = 4242;
const spear = { damage: 4, type: 'pierce' };

function fighterOf(reg: Registry, b: Bundle): Fighter {
  const st: Record<string, number> = {};
  for (const s of reg.all<{ id: string } & import('../engine/packs.js').Entry>('stats')) st[s.id] = 2 + (b.stats?.[s.id] ?? 0);
  return { body: st.body ?? 2, reflex: st.reflex ?? 2, hp: maxHp(st), melee: b.skills?.melee ?? 0, weapon: spear, armour: {} };
}

/** Creatures fought by hand, by danger band. */
function bands(reg: Registry): CreatureDef[][] {
  const fought = reg.all<CreatureDef>('creatures').filter((C) => C.behaviour !== 'tame' && (C.resist?.kinetic ?? 0) < 3 && (C.resist?.pierce ?? 0) < 3);
  return [1, 2, 3].map((d) => fought.filter((C) => (C.danger ?? 1) === d));
}

export function bundleRows(reg: Registry): BundleRow[] {
  const B = bands(reg), out: BundleRow[] = [];
  for (const kind of ['origin', 'role'] as const) for (const b of reg.all<Bundle & import('../engine/packs.js').Entry>(kind + 's')) {
    const stats = Object.values(b.stats ?? {}).reduce((a, x) => a + x, 0);
    const skills = Object.values(b.skills ?? {}).reduce((a, x) => a + x, 0);
    const abilities = (b.abilities ?? []).length, spells = (b.spells ?? []).length;
    const f = fighterOf(reg, b);
    const fight = B.map((band) => band.length ? Math.round(100 * band.reduce((a, C) => a + winRate(S, f, C, 60), 0) / band.length) / 100 : 0) as [number, number, number];
    out.push({ kind, id: b.id, genres: (b.genres ?? ['any']).join(' '), stats, skills, abilities, spells, budget: stats + skills / 2 + abilities + spells / 2, fight });
  }
  return out;
}

export interface GearRow { id: string; kind: 'weapon' | 'armour'; power: number; price: number; perCoin: number }

export function gearRows(reg: Registry): GearRow[] {
  const out: GearRow[] = [];
  for (const K of reg.all<KindDef>('kinds')) {
    const price = worth(reg, K, K.tags ?? []);
    if (K.weapon) { const power = K.weapon.damage + (K.weapon.ranged ? 1 : 0); out.push({ id: K.id, kind: 'weapon', power, price, perCoin: price ? Math.round(100 * power / price) / 100 : 0 }); }
    const ar = (K as { armour?: Record<string, number> }).armour;
    if (ar) { const power = Object.values(ar).reduce((a, x) => a + x, 0); out.push({ id: K.id, kind: 'armour', power, price, perCoin: price ? Math.round(100 * power / price) / 100 : 0 }); }
  }
  return out;
}

export function abilityRows(reg: Registry): { id: string; efficiency: number; cost: number }[] {
  return reg.all<AbilityDef>('abilities').map((A) => ({ id: A.id, efficiency: Math.round(100 * abilityEfficiency(A)) / 100, cost: A.cost.amount }));
}

/** The whole report as Markdown. */
export function balanceMarkdown(reg: Registry): string {
  const L: string[] = ['# Balance report', '', 'Read from the packs and the power model. Fight is the win rate with a spear against creatures of danger 1, 2 and 3.', ''];
  for (const kind of ['origin', 'role'] as const) {
    L.push('## ' + (kind === 'origin' ? 'Origins (drawn by chance, so they should be even)' : 'Roles (chosen, so none should be a trap)'), '', '| id | genres | stats | skills | abilities | spells | budget | fight 1 / 2 / 3 |', '|---|---|---|---|---|---|---|---|');
    for (const r of bundleRows(reg).filter((x) => x.kind === kind)) L.push(`| ${r.id} | ${r.genres} | ${r.stats} | ${r.skills} | ${r.abilities} | ${r.spells} | ${r.budget} | ${r.fight.join(' / ')} |`);
    L.push('');
  }
  L.push('## Weapons and armour', '', '| id | kind | power | price | power per coin |', '|---|---|---|---|---|');
  for (const g of gearRows(reg).sort((a, b) => b.perCoin - a.perCoin)) L.push(`| ${g.id} | ${g.kind} | ${g.power} | ${g.price} | ${g.perCoin} |`);
  L.push('', '## Abilities', '', '| id | cost | efficiency |', '|---|---|---|');
  for (const a of abilityRows(reg)) L.push(`| ${a.id} | ${a.cost} | ${a.efficiency} |`);
  return L.join('\n') + '\n';
}
