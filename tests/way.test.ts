/**
 * Version 26: the way stays shown. A person who sends a newcomer to someone with a trouble offers the first step, each
 * place on the way says which way they are, a trouble taken on shows the way to it and then home; a creature in view
 * says how a fight with it would go, and the guide shows how to hunt.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { STEP_V } from '../systems/quests.js';
import { TRAVEL_V } from '../engine/next.js';
import { sizeUp, SIZE_V } from '../systems/combat.js';
import type { CreatureDef } from '../engine/types.js';

const follow = (game: ReturnType<typeof newGame>['game'], out: string[], max = 30) => {
  let last = out;
  for (let i = 0; i < max; i++) {
    const step = /You could try: (go [nsew]), toward/.exec(last.join('\n'));
    if (!step) return;
    last = play(game, [step[1]!]);
    out.push(...last);
  }
};

describe('the way stays shown (version 26)', () => {
  // From version 34 the way is offered as a journey first (tests/round34.test.ts); these keep the step-by-step way.
  it('a pointer offers the first step, each place on the way says where they are, and following it gets you there', () => {
    const { game } = newGame('allquery-1', { startInTown: true, fixedVersion: TRAVEL_V - 1 });
    const out = play(game, ['look', 'talk']);
    const who = /Go and see ([A-Z][a-z]+) the|If it's work you want, ([A-Z][a-z]+) the|but ([A-Z][a-z]+) the/.exec(out.join('\n'));
    expect(who, out.join('\n')).not.toBeNull();
    const name = who!.slice(1).find(Boolean)!;
    expect(out.join('\n')).toMatch(new RegExp('You could try: go [nsew], toward ' + name));
    const shown = out.length;
    follow(game, out);
    expect(out.slice(shown).join('\n')).toMatch(new RegExp('On your way: ' + name + ' the [a-z ]+ is '));
    expect(out.slice(shown).join('\n')).toMatch(new RegExp(name + ', [^\\n]*is here\\.'));
    expect(game.player.aim).toBeUndefined();
  });

  it('a trouble taken on shows the way to it', () => {
    const { game } = newGame('allquery-1', { startInTown: true, fixedVersion: TRAVEL_V - 1 });
    const out = play(game, ['look', 'talk']);
    follow(game, out);
    const after = play(game, ['talk', 'accept', 'go n', 'go s']);
    expect(after.join('\n')).toMatch(/On your way: [A-Z][a-z]+'s trouble lies /);
  });

  it('older games keep the old talk', () => {
    const { game } = newGame('allquery-1', { startInTown: true, fixedVersion: STEP_V - 1 });
    const out = play(game, ['look', 'talk', 'go e', 'look']).join('\n');
    expect(out).not.toMatch(/toward [A-Z]|On your way/);
    expect(out).toMatch(/You could try: ask [a-z]+ about this place/);
  });

  it('a creature in view says how a fight would go, from the same arithmetic as a fight', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    play(game, ['look', 'status']);
    const reg = game.ctx.registry;
    const weak = reg.require<CreatureDef>('creatures', 'deer');
    const easy = sizeUp(game.ctx, { id: 'test:deer', def: { ...weak, hp: 1, attack: 0, defence: 0 } } as never);
    const deadly = sizeUp(game.ctx, { id: 'test:big', def: { ...weak, behaviour: 'predator', hp: 400, attack: 30, defence: 30 } } as never);
    expect(easy).toMatch(/^The deer (looks easy prey|would be no match)/);
    expect(easy).toMatch(/run if you go for it|quick to run/);
    expect(deadly).toMatch(/too strong|surely kill/);
    expect(SIZE_V).toBe(26);
  });

  it('status names a wayfarer with an article', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    play(game, ['look']);
    game.player.origin = 'wayfarer';
    const out = play(game, ['status']).join('\n');
    if (game.ctx.registry.get('origins', 'wayfarer')) expect(out).toMatch(/You are a wayfarer,/);
  });
});
