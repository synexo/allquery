# Round 2 (December 2026)

Round 2 played the samples on the game with round 1's fixes in it (colours in words, scenery apart, a mirror where
you wake, readable nights, people who point to a neighbour's trouble), read the pages and the views sheets, and fixed
what stood out. Fixes are generator v26.

## At the start of the round

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 37 of 100 | 15 | 18 | 24 | 0 | 0 | 0 | 1 | 0 | 8 | 0 |
| Making a start | 56 of 100 | 14 | 34 | 3 | 3 | 0 | 0 | 2 | 0 | 7 | 0 |
| Market day | 36 of 100 | 18 | 31 | 13 | 3 | 0 | 3 | 3 | 0 | 3 | 0 |
| A working life | 45 of 100 | 18 | 36 | 10 | 4 | 0 | 0 | 8 | 0 | 5 | 0 |
| Gods and spells | 55 of 101 | 14 | 39 | 6 | 4 | 0 | 3 | 6 | 0 | 8 | 0 |
| Going down | 51 of 100 | 11 | 37 | 13 | 7 | 1 | 6 | 7 | 0 | 7 | 0 |
| Court and companions | 60 of 100 | 19 | 22 | 8 | 5 | 0 | 3 | 3 | 0 | 21 | 0 |

Round 1's checks mostly went quiet: colours, the map line, the mirror, stats and darkness now pass in every sample.

## What the eyes found

- **Sent, but never arrived.** In the first hour five people told the player "Go and see Rovoo the pedlar, a short walk
  to the northeast". The bot talked to each of them again and again and never went. Two causes: the bot let a chat
  push the heading out of its mind (bot), and the game gave only a compass word for a place nine rooms off, with no
  way to ask again or see it on the road (game). "where is rovoo" said it had never heard of any rovoo.
- **The tip said one thing, the bot did another.** "Pick something up with take, for example take the stone" was
  followed by "take brick" (bot): it picked a word at random.
- **Talking to the same person five times** for the same answer (bot).
- **No fights.** Creatures near starting towns are deer, herons and hares, which run, and nothing tells a newcomer that
  they can hunt one or how a fight would go (game).
- **Small words**: "You are wayfarer" (game); "examine flower" with two flowers here asks "Which flower" (bot, and the
  guide's own example used the one word).
- **Pictures**: towns, people, nights and colours read well now. The hare is drawn as a brown four-legged animal much
  like a dog (next round).

## What changed in the game (generator v26)

- A person who sends you somewhere offers the first step as a tap, and each place on the way says "On your way: Rovoo
  the pedlar is close by to the north", with the next step. A trouble taken on shows the way to it, then the way home.
- Each creature in view gets a line on how a fight would go, from the same arithmetic a fight uses.
- The guide shows hunting the first time a creature is in view.
- "You are a wayfarer"; guide examples name a thing in full when two share a word.

## What changed in the bot

Follows the way it is shown, does a guide example as written, talks to each person once, skips a fight that looks too
strong.

## What changed in the evaluator

- **which** (new): the bot named a thing by one word where two share it. These used to count as fumbles, which made the
  game look worse than it was: asking which is fair.
- **sent-on** (new): someone sends the player to a person; does the player get there?
- **no-purpose** now blames the bot, not the game, when the game did point somewhere and nothing came of it.

## At the end of the round

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 45 of 100 | 17 | 28 | 15 | 7 | 1 | 5 | 0 | 0 | 4 | 0 |
| Making a start | 60 of 100 | 14 | 35 | 2 | 2 | 0 | 0 | 0 | 0 | 7 | 0 |
| Market day | 36 of 100 | 18 | 31 | 13 | 3 | 0 | 3 | 0 | 0 | 3 | 0 |
| A working life | 39 of 101 | 17 | 20 | 52 | 1 | 0 | 0 | 0 | 0 | 5 | 0 |
| Gods and spells | 58 of 101 | 18 | 42 | 8 | 3 | 0 | 5 | 3 | 0 | 6 | 0 |
| Going down | 55 of 100 | 12 | 51 | 54 | 7 | 0 | 0 | 0 | 0 | 2 | 0 |
| Court and companions | 40 of 100 | 28 | 12 | 47 | 3 | 0 | 1 | 3 | 0 | 3 | 0 |

| Check | Samples | What it looks for |
|---|---|---|
| map-words | 0 of 7 | The text map and the "Around you" line under it say the same thing lies each way. |
| colour-words | 0 of 7 | A thing named for its colour ("a blue flower") is drawn in that colour. |
| scenery-or-thing | 0 of 7 | The bot tries to take something the game listed beside the things it can take, and it turns out to be scenery. |
| looks-never-takes | 0 of 7 | The bot examines small things it could carry but never picks any up. |
| stats-unseen | 0 of 7 | The player's health, needs and skills are shown at least once. |
| no-danger | 6 of 7 | Somewhere in a session there is a creature to fight or flee: a hundred turns with no threat is dull. |
| reflection-first | 0 of 7 | A new character can see their reflection (and so shape how they look) in the very first room. |
| fumbles | 2 of 7 | The game refuses a command the bot typed (an unknown word, a thing not there). |
| which | 6 of 7 | The bot names a thing by one word where two things here share it, and the game has to ask which. |
| sent-on | 1 of 7 | When someone sends the player to a person with a trouble, the player gets there. |
| cues-ignored | 1 of 7 | When the game says what to type, or offers a suggestion, the bot does it before long. |
| walking | 3 of 7 | Most turns do something besides walking, and no long stretch is only steps. |
| dark | 0 of 7 | The player doesn't spend long in rooms too dark to see, where the picture and the words show nothing. |
| hurt-without-warning | 0 of 7 | When the character is badly hurt, the player saw it coming or chose the risk. |
| walks-into-harm | 0 of 7 | When the game warns of danger (a killing cold, a trap, radiation), the bot turns back rather than walk on into it. |
| dull-stretch | 0 of 7 | Something new happens often: a new place, someone speaking, a new thing, a fight, an event. |
| same-again | 3 of 7 | The bot doesn't repeat a command and get the very same answer again soon after. |
| no-purpose | 2 of 7 | Early on, the player is given something to do: a need to take on, work, a place to find. Wandering with no aim is the first thing a new player tires of. |
| same-picture | 0 of 7 | The pictures change as the player goes: no long run of views that look all but the same (the same field, the same black). |
| wall-of-text | 1 of 7 | A room's description fits on a phone screen (under about 70 words). |

The first hour now goes: wake in Renso, choose a face in the mirror (with a warning before it is settled), hear about
Rovoo, follow the way out of town, size up and swing at a hare, take on finding Rovoo's lost child, find her, bring her
home, get paid in honey, and be sent on to the next person with a trouble.

## Next round

1. **Fights in every sample** (no-danger is still 6 of 7): the other bots should hunt or fight what they can beat, and
   at least one sample should meet something that fights back.
2. **Creature pictures**: the hare and other small animals need their own shapes.
3. **"which" in 6 of 7**: the bots should name things in full when two share a word.
4. **Walking** (3 of 7): long stretches of plain steps in Making a start, Gods and spells and Going down.
5. Evaluator: a check that a creature in the words is drawn as that creature, and one that a fight has an outcome the
   reader can follow (hit, miss, fled, won).
