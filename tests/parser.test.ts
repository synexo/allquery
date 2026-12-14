import { describe, expect, it } from 'vitest';
import { createParser, splitChain, isError } from '../engine/grammar.js';
import { coreRegistry } from './lib/helpers.js';

const p = createParser(coreRegistry());

describe('parser', () => {
  it('splits chains on then, ; and a full stop followed by a space', () => {
    expect(splitChain('take stone then go north; look. drop it')).toEqual(['take stone', 'go north', 'look', 'drop it']);
    expect(splitChain('name this place www.example.com')).toEqual(['name this place www.example.com']);
  });
  it('maps synonyms and directions', () => {
    const [a] = p.parse('pick up the grey stone');
    expect(isError(a!) ? null : [a!.verb, a!.object]).toEqual(['take', ['grey', 'stone']]);
    const [b] = p.parse('n');
    expect(isError(b!) ? null : [b!.verb, b!.dir]).toEqual(['go', 'n']);
  });
  it('suggests real verbs for unknown words', () => {
    const [e] = p.parse('tak stone');
    expect(isError(e!) && e.suggestions).toEqual(['take', 'talk']);
  });
});
