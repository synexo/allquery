/**
 * The storyteller's command and its tension (generator v51; engine/story.ts has the chooser, docs: the storyteller
 * design). `storyteller on` turns it on for this player, `storyteller off` turns it off, `storyteller` says which.
 * The tick reads what the turn did to the player (hurt taken, a fight, a flight, sleep, a job about to run out) and moves
 * the tension by it. It writes nothing but the player's own story notes.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { STORY_V, ease, feel, setStory, storyOf, storyOn } from '../engine/story.js';
import { lastVerb } from '../engine/next.js';
import { limits } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { beset } from './survival.js';

const phrase = (c: GameContext, id: string, or: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? or;

function storyteller(c: GameContext, text: string): Line[] {
  if (c.version < STORY_V) return [{ t: 'text', s: 'There is no storyteller here.' }];
  const w = text.toLowerCase().trim();
  if (/^(?:on|yes|start|begin)\b/.test(w)) { setStory(c, true); return [{ t: 'text', s: phrase(c, 'story.on', 'The storyteller is on.') }]; }
  if (/^(?:off|no|stop|end)\b/.test(w)) { if (storyOf(c)) setStory(c, false); return [{ t: 'text', s: phrase(c, 'story.off', 'The storyteller is off.') }]; }
  return [{ t: 'text', s: storyOn(c) ? phrase(c, 'story.is.on', 'The storyteller is on.') : phrase(c, 'story.is.off', 'The storyteller is off.') }];
}

/** What the turn did to the player, as tension. */
function tick(c: GameContext): Line[] {
  if (!storyOn(c)) return [];
  const s = storyOf(c)!, t = c.player.turn ?? 0;
  if (s.at === t) return [];
  s.at = t;
  ease(c);
  const b = c.player.body;
  if (b) {
    const most = limits(c).hp || 1;
    if (s.hp !== undefined && b.hp < s.hp) feel(c, ((s.hp - b.hp) / most) * 90);
    s.hp = b.hp;
  }
  if (c.diedNow?.()) feel(c, 30);
  let fight = false;
  try { fight = beset(c); } catch { /* no body yet */ }
  if (fight) { feel(c, (s as { fought?: boolean }).fought ? 2 : 6); (s as { lastFight?: number }).lastFight = t; }
  (s as { fought?: boolean }).fought = fight;
  const v = lastVerb(c);
  if (v === 'flee') feel(c, 6);
  if (v === 'sleep') feel(c, -(c.world.room(...c.pos()).settlement ? 30 : 20));
  if (v === 'rest') feel(c, -5);
  const now = c.clock.now();
  if ((c.player.quests ?? []).some((q) => q.state === 'open' && q.until - now <= realMsFor(24 * 60))) feel(c, 0.3);
  return [];
}

export const storySystem: System = {
  id: 'story',
  description: 'The storyteller (generator v51): opt-in pacing of what comes a player\'s way, quiet, build, peak and release.',
  actions: { storyteller: (c, i) => storyteller(c, i.text ?? '') },
  tick: (c) => tick(c),
};
