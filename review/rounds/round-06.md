# Round 6 (December 2026)

Round 6 changed how the loop reviews. Joseph gave a whole first-hour page to a Claude with no build context and asked it
to critique the game and the bot; its read was sharper than the loop's. Why, in short:

- **Fresh eyes.** It knew nothing of the code, so it forgave nothing a newcomer wouldn't. Our read knew why a line was
  there and let it pass.
- **One session, turn by turn.** It read a hundred turns in order and held each against the one before: the weather
  between two rooms a step apart, a stat that changed with no word, stars under a grey lid of cloud. The checks counted
  events across many runs and never compared one turn with the next.
- **Writing for a reader.** It named small slips ("the the", "There is berries", "A ripe berries") that a count of
  fumbles never sees, and it asked what each turn felt like, not only what happened.

So from this round on, each round starts a fresh reviewer (an Agent subagent) on one or two whole pages it hasn't seen,
with only the page and Joseph's prompt, and keeps its critique unedited in `reviews/outside/`. Every point it makes that
neither the checks nor our read caught becomes a check where a check can catch it (review/GUIDE.md, step 3b). This round
had two outside reads: Joseph's (the first hour) and a fresh subagent's (A working life and Going down). Fixes are
generator v30.

## At the start of the round

With this round's new checks run over round 5's game (28 runs): sky-clash 28, hidden-exit 18, silent-change 13,
vanished 11, grammar 10, out-of-place 9, nag 6, weather-jump 6, stuck-walk 2. The older checks: walking 12, same-again 8,
same-picture 4.

## What the outside reads found that the loop had missed

- **The sky disagreed with itself** (both reads): a skylark and bees at midnight, stars out under rain, cloud shadows
  racing under a grey lid, the sun drawn in a storm (game).
- **Weather jumped between rooms a step apart**: rain, then a clear sky, then rain again in the same hour (game).
- **Town lines in the wild**: "even on the roofs" and streetlights on an empty heath, a billboard on a cyberpunk moor,
  "between the trees" on open scrub (game).
- **A stat rose with no word**: the most health went from 19 to 22 and presence from 3 to 4, seen only in status (game).
- **A creature vanished**: "a deer watches you", then "attack deer": "There is no deer here to fight" (game). Roaming moves
  on the hour, and the turn's ten minutes could cross it.
- **Travel stuck at easy prey, and walking through radiation** (subagent): version 29's walk stopped for anything that
  would fight, so a hare stopped every walk; and the way chosen went straight through a hazard (game).
- **A way down the words never mentioned** (Joseph): "You can go … and down" on a heath with no cave in sight (game).
- **The same tip again and again**: "The folded note you carry has writing on it" six times; the way to a lit town on
  every step in the dark, 22 times in one run (game).
- **Slips**: "the the grey cough", "There is berries", lines starting in lower case ("a rowboat costs …") (game).
- **The picture didn't show what the words named**: gulls, gorse, a heron, mist, a faint path were in the words and not
  in the picture (game).
- **The delver never went down, and bots swung at creatures one room away** (subagent): the bot read "just ahead to the
  east" as here (bot).

## What changed in the game (generator v30)

- A room's sentence that can't hold here and now is left out, or cut at its last comma ("You are among scattered
  trees."); an air line that can't hold gives way to one of the genre's that can.
- Weather comes in fronts of 3 x 3 regions, and stepping out from under one is said.
- A way down is in the room's words; a covered sky is drawn grey with no sun, moon or stars, and at night under cloud
  "no stars show through the cloud".
- The picture draws 27 motifs named in the words: gulls, birds, a hawk, a heron, breath, leaves, gorse, heather, thorn,
  reeds, driftwood, flowers, bracken, lizards, frogs, roots, stones, lichen, sheep, cloud shadows, mist, a faint path,
  pools, dust, tracks and waves.
- A stat or the most health that changes is said ("You feel hardier: the most health you can have is now 22.").
- A creature seen as you strike is still there to strike for 15 world minutes; one that moved further says where.
- Walks pass easy prey and go round hazards; a walk that can't take a step offers the way round.
- A tip comes at most three times, the way to a lit town in the dark once in 20 turns, prose lines start with a capital,
  "the the" and "There is berries" are mended, the alt text names the creatures in the picture, the reflection reminder
  goes quiet after three, and an examined thing reads "Some berries", not "A berries".

## What changed in the bots

They step up to prey just ahead instead of swinging at air, don't take a bird circling overhead for a creature to chase,
get away when badly hurt with something still at them (resting is refused then), and the delver goes down at a cave
mouth, takes lights, keys and rope, and asks people the way to a dungeon.

## What changed in the evaluator

- Ten new checks (since 6): **sky-clash**, **weather-jump**, **out-of-place**, **silent-change**, **grammar**,
  **vanished**, **stuck-walk**, **nag**, **suggest-done** and **hidden-exit**.
- A **coverage** table for every run: verbs used and never tried, tips and suggestions taken, people and things looked
  at, needs offered, taken and met.
- **same-picture** now counts only views of different places (one place looked at twice isn't a dull picture).
- review/GUIDE.md has the outside read as step 3b.

## At the end of the round

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 38 of 100 | 18 | 23 | 16 | 4 | 3 | 10 | 0 | 2 | 9 | 0 |
| Making a start | 54 of 101 | 15 | 31 | 12 | 6 | 4 | 6 | 0 | 0 | 7 | 0 |
| Market day | 32 of 100 | 20 | 24 | 18 | 6 | 6 | 1 | 0 | 0 | 6 | 0 |
| A working life | 40 of 101 | 24 | 31 | 13 | 5 | 0 | 0 | 0 | 0 | 7 | 0 |
| Gods and spells | 47 of 101 | 19 | 38 | 7 | 4 | 6 | 3 | 1 | 4 | 6 | 0 |
| Going down | 41 of 100 | 16 | 47 | 34 | 3 | 4 | 5 | 0 | 11 | 4 | 0 |
| Court and companions | 42 of 100 | 18 | 47 | 26 | 2 | 8 | 7 | 0 | 3 | 3 | 0 |

## Coverage

Over every turn each sample played, not only the turns its page shows. Tips taken: a "try …" line followed within three turns. Chips taken: the next command was one of the suggestions.

| Sample | Verbs | Tips taken | Chips taken | Examined | Talked | Needs offered, taken, met | Never tried |
|---|---|---|---|---|---|---|---|
| A first hour | 20 | 5 of 10 (50%) | 14 of 15 (93%) | 12 | 5 | 1, 1, 0 | search, eat, drink, use, buy, sell, work, sleep, make, journal |
| Making a start | 25 | 0 of 21 (0%) | 13 of 16 (81%) | 45 | 7 | 0, 0, 0 | read, use, buy, accept, make, journal |
| Market day | 23 | 6 of 15 (40%) | 8 of 18 (44%) | 38 | 14 | 4, 1, 0 | read, search, eat, drink, use, work, travel, sleep, make, journal, down |
| A working life | 31 | 3 of 19 (16%) | 13 of 20 (65%) | 26 | 18 | 4, 1, 1 | search, use, sell, make, down |
| Gods and spells | 29 | 5 of 12 (42%) | 5 of 12 (42%) | 49 | 4 | 2, 1, 0 | use, buy, sell, work, make, journal |
| Going down | 23 | 4 of 10 (40%) | 30 of 41 (73%) | 33 | 10 | 2, 1, 1 | read, eat, use, buy, sell, work, journal |
| Court and companions | 19 | 3 of 7 (43%) | 16 of 23 (70%) | 12 | 8 | 3, 1, 1 | read, search, eat, drink, use, buy, sell, work, sleep, make, reflect, journal |

## Over more runs

Each sample played 4 times with different bot seeds (28 runs): how many runs each check flags. One run moves a lot when the bot changes; this is the steadier measure.

| Check | Runs flagged |
|---|---|
| map-words | 0 of 28 |
| colour-words | 0 of 28 |
| scenery-or-thing | 1 of 28 |
| looks-never-takes | 0 of 28 |
| stats-unseen | 0 of 28 |
| no-danger | 2 of 28 |
| reflection-first | 0 of 28 |
| fumbles | 3 of 28 |
| which | 0 of 28 |
| sent-on | 2 of 28 |
| creature-picture | 0 of 28 |
| fight-end | 0 of 28 |
| cues-ignored | 3 of 28 |
| walking | 15 of 28 |
| dark | 1 of 28 |
| hurt-without-warning | 0 of 28 |
| walks-into-harm | 0 of 28 |
| dull-stretch | 2 of 28 |
| same-again | 6 of 28 |
| no-purpose | 1 of 28 |
| same-picture | 3 of 28 |
| wall-of-text | 0 of 28 |
| sky-clash | 0 of 28 |
| weather-jump | 1 of 28 |
| out-of-place | 0 of 28 |
| silent-change | 0 of 28 |
| grammar | 0 of 28 |
| vanished | 0 of 28 |
| stuck-walk | 0 of 28 |
| nag | 2 of 28 |
| suggest-done | 0 of 28 |
| hidden-exit | 0 of 28 |

On average a run shows 4.5 fight turns, 20.6 spoken lines, 4.4 things taken, 0.1 fumbles and 43% steps, with 5.6 walks.

Compared with the start of the round over 28 runs: sky-clash 28 to 0, hidden-exit 18 to 0, silent-change 13 to 0,
vanished 11 to 0, grammar 10 to 0, out-of-place 9 to 0, nag 6 to 2, weather-jump 6 to 1, stuck-walk 2 to 0,
same-again 8 to 6, same-picture 4 to 3. Walking is up from 12 to 15: walks no longer stop for every hare, so more of
them run long.

## Found but not fixed yet

From the outside reads and this round's own, with no easy fix this round:

1. **The size-up can promise too much.** "The wild boar would be no match for you", and the boar took 17 of 19 health
   and killed the player who then tried to rest (Gods and spells, turn 306). It reads the win rate, not what winning
   costs (game).
2. **Escorts are empty walks.** The person walking with you never speaks, and arriving is flat; the needs read the same
   in every genre (game).
3. **Hooks are left hanging**: a ghost and a ghost hunter in the same village never meet; a quarantine is never
   explained (game).
4. **Region names that don't fit the land** ("Ulton Crags" over grassy hills), flint described the same way every time,
   filler things on every floor, and long repeats on revisits (game).
5. **Suggestions of done actions and menu commands that redraw the picture** (no runs flagged by the new checks this
   round, but the outside read saw them) (game).
6. **Bots never reflect, rarely make, use or sell** (coverage): the guided first hour reflects, the others don't (bot).
7. **Walking** (15 of 28): long walks with nothing between; the page's window should favour turns that move toward
   what the page promises (page).
8. **Weather fronts still meet**: one step across a front's edge changes the sky, now said in words (1 of 28).

## Next round

1. A fresh outside read of two pages it hasn't seen (Market day and Court and companions).
2. The size-up's promise against what a fight costs; fleeing when badly hurt.
3. Escorts that talk, and arrivals that land.
