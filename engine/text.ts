/** Small English helpers shared by every text renderer. */

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** A name with 'the' in front, unless it already has one ('the grey cough'). */
export const theWord = (w: string): string => (/^the /i.test(w) ? w : 'the ' + w);
export const an = (w: string): string => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
export const plural = (w: string): string =>
  w.endsWith('knife') ? w.slice(0, -2) + 'ves' : /(s|sh|ch|x)$/.test(w) ? w + 'es' : w + 's';

export function list(words: string[]): string {
  return words.length <= 1 ? (words[0] ?? '') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}

const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
/** "a grey stone, two feathers and an old coin" */
export function things(objs: { name: string; mass?: boolean }[]): string {
  const seen = new Map<string, number>(), mass = new Set<string>();
  for (const o of objs) { seen.set(o.name, (seen.get(o.name) ?? 0) + 1); if (o.mass) mass.add(o.name); }
  return list([...seen].map(([n, c]) => (mass.has(n) ? 'some ' + n : c > 1 ? (NUM[c] ?? String(c)) + ' ' + plural(n) : an(n))));
}

const TAN_22_5 = 0.4142135623730951;
/** Eight-point compass direction of (dx, dy), using only comparisons (no trig). */
export function compass(dx: number, dy: number): string {
  if (dx === 0 && dy === 0) return 'here';
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ay <= ax * TAN_22_5) return dx > 0 ? 'east' : 'west';
  if (ax <= ay * TAN_22_5) return dy > 0 ? 'north' : 'south';
  return (dy > 0 ? 'north' : 'south') + (dx > 0 ? 'east' : 'west');
}

/** Version 32: the one way of north, south, east or west that leads most toward (dx, dy), for a "go" that works. */
export function step(dx: number, dy: number): string {
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'north' : 'south';
}

export function distWord(d: number): string {
  return d <= 3 ? 'close by' : d <= 10 ? 'a short walk' : d <= 25 ? 'a long walk' : 'far off';
}

/** Fill {placeholders} in a phrase. */
export function fill(s: string, vars: Record<string, string>): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k]! : m));
}
/** Version 51 (round 41's scorer): `fill`, where a thing put in that is plural ("the bounds") takes a plural verb after it,
 * and a sentence begun by what was put in starts with a capital ("... on your word. The feast leaps ahead"). */
const PLURAL_VERB: Record<string, string> = { is: 'are', has: 'have', was: 'were', goes: 'go', comes: 'come', stands: 'stand', shows: 'show', looks: 'look', leaps: 'leap', holds: 'hold', works: 'work' };
export function fillTold(s: string, vars: Record<string, string>): string {
  let t = s;
  for (const [k, v] of Object.entries(vars)) {
    if (!/^the \S+s$/.test(v) || /ss$/.test(v)) continue;
    t = t.replace(new RegExp('\\{' + k + '\\} (' + Object.keys(PLURAL_VERB).join('|') + ')\\b', 'g'), (_m, w: string) => '{' + k + '} ' + PLURAL_VERB[w]);
  }
  return fill(t, vars).replace(/([.!?]["”’]? )([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
}
