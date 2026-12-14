/**
 * Shared worlds (stage 7): one log, many players. Presence, talk, letters and
 * spread-out lawful starts.
 */
import { describe, it, expect } from 'vitest';
import { createSharedWorld, newWorldSave, manualClock, createSecrets, realMsFor, START_CROWD, type SharedWorld } from '../engine/index.js';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';
import { LETTER_MINUTES } from '../systems/talk.js';

const reg = coreRegistry();
export function sharedWorld(seed: string) {
  const clock = manualClock();
  const w = createSharedWorld(newWorldSave(seed), { registry: reg, systems: coreSystems, clock, secrets: createSecrets(TEST_KEY, seed) });
  return { w, clock };
}
const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');
function two(w: SharedWorld) {
  w.join('ana', 'Ana'); w.join('bo', 'Bo');
  w.command('ana', 'look'); w.command('bo', 'look');
}

describe('a shared world', () => {
  it('is version 7, and two newcomers wake at the same lawful start and see each other', () => {
    const { w } = sharedWorld('sh-a');
    expect(w.version).toBeGreaterThanOrEqual(7);
    two(w);
    expect(w.game('ana')!.player.pos).toEqual(w.game('bo')!.player.pos);
    expect(text(w.command('ana', 'look'))).toMatch(/Bo is here\./);
    expect(w.game('ana')!.scene().players).toEqual(['Bo']);
    expect(w.world.lawAt(...(w.game('ana')!.player.pos!.slice(0, 2) as [number, number]))).toBe('sanctuary');
  });

  it('say reaches the room, shout reaches further, tell reaches anyone online, and ignore stops it', () => {
    const { w } = sharedWorld('sh-b');
    two(w);
    expect(text(w.command('ana', 'say hello there. how are you then?'))).toMatch(/You say: "hello there\. how are you then\?"/);
    expect(w.poll('bo').map((l) => l.s)).toEqual(['Ana says: "hello there. how are you then?"']);
    w.command('bo', 'tell Ana meet me by the well');
    expect(text(w.command('ana', 'look'))).toMatch(/Bo tells you: "meet me by the well"/);
    w.command('ana', 'reply on my way');
    expect(w.poll('bo').map((l) => l.s)).toContain('Ana tells you: "on my way"');
    w.command('bo', 'ignore Ana');
    w.command('ana', 'say can you hear me');
    expect(w.poll('bo')).toEqual([]);
    expect(text(w.command('ana', 'emote waves'))).toMatch(/see: Ana waves\./);
  });

  it('moderation refuses rude words and links, and a flood is slowed', () => {
    const { w } = sharedWorld('sh-c');
    two(w);
    expect(text(w.command('ana', 'say visit www.example.com'))).toMatch(/can't be said/);
    let slowed = false;
    for (let i = 0; i < 30; i++) if (/Catch your breath/.test(text(w.command('ana', 'say again ' + i)))) slowed = true;
    expect(slowed).toBe(true);
  });

  it('a letter posted from a town reaches a player who was away, a couple of hours later', () => {
    const { w, clock } = sharedWorld('sh-d');
    two(w);
    // walk Ana to a town
    const g = w.game('ana')!;
    const town = (() => { for (let r = 0; r < 60; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) { const [x, y] = [g.player.pos![0] + dx, g.player.pos![1] + dy]; if (w.world.room(x, y, 0).settlement) return [x, y, 0] as [number, number, number]; } return null; })();
    expect(town).not.toBeNull();
    g.player.pos = town;
    w.leave('bo');
    expect(text(w.command('ana', 'tell Bo hi'))).toMatch(/isn't in the world/);
    expect(text(w.command('ana', 'post Bo I found the mill. Come see.'))).toMatch(/seal the letter/);
    clock.advance(realMsFor(LETTER_MINUTES) + 1000);
    w.join('bo', 'Bo');
    const got = text(w.command('bo', 'wait'));
    expect(got).toMatch(/hands you a letter from Ana/);
    expect(text(w.command('bo', 'read letter'))).toMatch(/I found the mill\. Come see\.[\s\S]*signed Ana/);
  });

  it('newcomers spread: a crowded start opens a new lawful start in country nobody has seen', () => {
    const { w } = sharedWorld('sh-e');
    for (let i = 0; i <= START_CROWD; i++) { w.join('p' + i, 'P' + i); w.command('p' + i, 'look'); }
    const first = w.game('p0')!.player.pos!, last = w.game('p' + START_CROWD)!.player.pos!;
    expect(last).not.toEqual(first);
    expect(w.starts().length).toBe(2);
    expect(w.world.lawAt(last[0], last[1])).toBe('sanctuary');
  });

  it('what one player takes is gone for the other, and the save reloads to the same world', () => {
    const { w, clock } = sharedWorld('sh-f');
    two(w);
    const g = w.game('ana')!;
    const here = g.ctx.roomThings(g.ctx.key()).find((o) => w.world.kindDef(o.kind).portable);
    if (here) {
      w.command('ana', 'take ' + here.name);
      expect(text(w.command('bo', 'take ' + here.name))).not.toMatch(/You take/);
    }
    const s = w.save();
    const w2 = createSharedWorld(JSON.parse(JSON.stringify(s)), { registry: reg, systems: coreSystems, clock, secrets: createSecrets(TEST_KEY, 'sh-f') });
    w2.join('ana'); w2.join('bo');
    expect(w2.game('ana')!.ctx.inventory().map((o) => o.id)).toEqual(g.ctx.inventory().map((o) => o.id));
  });
});
