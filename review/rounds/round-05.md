# Round 5 (December 2026)

Round 5 played the samples on the game with round 4's fixes in it (walking in one go, company on the road, plurals),
read the pages and the views sheets, and fixed what stood out. Fixes are generator v29.

## At the start of the round

Over 28 runs: walking 13, same-again 10, same-picture 7, hurt-without-warning 5, sent-on 4.

## What the eyes found

- **A trap just inside a cave mouth hurt with no sign.** Signs showed only underground, so "go d" from the surface
  dropped the player into snakes or steam (game).
- **A walk ended in a wolf's jaws.** Walks stopped short only of strong creatures; a wolf that "looks a fair match"
  bit first, before the player could choose (game).
- **Standing still under a raider's rebar.** Told "the raider would surely kill you", the bot stayed and prayed while it
  was beaten down to 1 health (bot).
- **"offer coin" at a shrine**: "You see no coin here", though the purse was full (game).
- **Asking again for the same answer**: status, map, talk, where-is, and work after "that's enough for one day" (bot).
  "pay upkeep" with no house (bot). A failed disarm was counted as a fumble (evaluator).
- **The same heath for fifty turns**: purple heather and grey stones, view after view (next round).

## What changed in the game (generator v29)

- Trap signs show from the surface too, and the way is said in words: "Careful: there are scuff marks and a glint of wire
  down below."
- A walk stops short of any creature that would fight, says how it sizes up, and lets the player choose.
- "offer coin" at a shrine leaves a coin from the purse for the god.

## What changed in the bots

They get away from a creature the game called too strong when it sets on them, read the new signs, forget refusals on
arriving somewhere new (so work is tried again in the next town), don't ask the same question twice for the same answer,
and pay upkeep only on a house they own.

## What changed in the evaluator

- **fumbles** no longer counts a disarm that didn't work as a refused command.

## At the end of the round

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 38 of 100 | 18 | 23 | 16 | 4 | 3 | 10 | 0 | 2 | 9 | 0 |
| Making a start | 46 of 101 | 16 | 44 | 23 | 3 | 12 | 19 | 0 | 0 | 4 | 0 |
| Market day | 36 of 100 | 17 | 27 | 8 | 7 | 4 | 2 | 0 | 0 | 4 | 0 |
| A working life | 31 of 101 | 19 | 46 | 58 | 2 | 5 | 12 | 0 | 0 | 4 | 0 |
| Gods and spells | 48 of 101 | 14 | 36 | 11 | 6 | 4 | 11 | 1 | 0 | 7 | 0 |
| Going down | 36 of 100 | 14 | 52 | 58 | 6 | 12 | 19 | 0 | 0 | 1 | 0 |
| Court and companions | 44 of 100 | 23 | 44 | 36 | 3 | 1 | 12 | 0 | 3 | 7 | 0 |

| Check | Samples | What it looks for |
|---|---|---|
| map-words | 0 of 7 | The text map and the "Around you" line under it say the same thing lies each way. |
| colour-words | 0 of 7 | A thing named for its colour ("a blue flower") is drawn in that colour. |
| scenery-or-thing | 1 of 7 | The bot tries to take something the game listed beside the things it can take, and it turns out to be scenery. |
| looks-never-takes | 0 of 7 | The bot examines small things it could carry but never picks any up. |
| stats-unseen | 0 of 7 | The player's health, needs and skills are shown at least once. |
| no-danger | 0 of 7 | Somewhere in a session there is a creature to fight or flee: a hundred turns with no threat is dull. |
| reflection-first | 0 of 7 | A new character can see their reflection (and so shape how they look) in the very first room. |
| fumbles | 1 of 7 | The game refuses a command the bot typed (an unknown word, a thing not there). |
| which | 0 of 7 | The bot names a thing by one word where two things here share it, the game has to ask which, and the bot doesn't answer. |
| sent-on | 0 of 7 | When someone sends the player to a person with a trouble, the player gets there. |
| creature-picture | 1 of 7 | A creature in the picture is drawn by a shape made for it, not by one it shares with other animals or a stand-in. |
| fight-end | 1 of 7 | When a fight stops, the words say how: the creature died, ran, or the player stopped or fled. |
| cues-ignored | 0 of 7 | When the game says what to type, or offers a suggestion, the bot does it before long. |
| walking | 2 of 7 | Most turns do something besides walking, and no long stretch is only steps. |
| dark | 0 of 7 | The player doesn't spend long in rooms too dark to see, where the picture and the words show nothing. |
| hurt-without-warning | 1 of 7 | When the character is badly hurt, the player saw it coming or chose the risk. |
| walks-into-harm | 1 of 7 | When the game warns of danger (a killing cold, a trap, radiation), the bot turns back rather than walk on into it. |
| dull-stretch | 0 of 7 | Something new happens often: a new place, someone speaking, a new thing, a fight, an event. |
| same-again | 2 of 7 | The bot doesn't repeat a command and get the very same answer again soon after. |
| no-purpose | 1 of 7 | Early on, the player is given something to do: a need to take on, work, a place to find. Wandering with no aim is the first thing a new player tires of. |
| same-picture | 1 of 7 | The pictures change as the player goes: no long run of views that look all but the same (the same field, the same black). |
| wall-of-text | 0 of 7 | A room's description fits on a phone screen (under about 70 words). |

## Over more runs

Each sample played 4 times with different bot seeds (28 runs): how many runs each check flags. One run moves a lot when the bot changes; this is the steadier measure.

| Check | Runs flagged |
|---|---|
| map-words | 0 of 28 |
| colour-words | 0 of 28 |
| scenery-or-thing | 2 of 28 |
| looks-never-takes | 1 of 28 |
| stats-unseen | 0 of 28 |
| no-danger | 1 of 28 |
| reflection-first | 0 of 28 |
| fumbles | 1 of 28 |
| which | 0 of 28 |
| sent-on | 3 of 28 |
| creature-picture | 2 of 28 |
| fight-end | 3 of 28 |
| cues-ignored | 3 of 28 |
| walking | 12 of 28 |
| dark | 0 of 28 |
| hurt-without-warning | 1 of 28 |
| walks-into-harm | 2 of 28 |
| dull-stretch | 2 of 28 |
| same-again | 8 of 28 |
| no-purpose | 2 of 28 |
| same-picture | 5 of 28 |
| wall-of-text | 0 of 28 |

On average a run shows 5.8 fight turns, 28.0 spoken lines, 3.9 things taken, 0.0 fumbles and 41% steps, with 7.7 walks.

Compared with round 4 over 28 runs: hurt-without-warning 5 to 1, same-again 10 to 8, fumbles 1 to 1, no deaths.

## Next round

1. **The same picture for a long stretch** (same-picture 5 of 28): heath, snow and grassland at the same hour look alike
   for ten or more views. The words say "cloud shadows race over the slopes" or "a faint path pressed into the grass", and
   the picture shows none of it.
2. **Walking** (12 of 28): still the most common finding; long escorts.
3. **Sent on and never arriving** (sent-on 3 of 28).
