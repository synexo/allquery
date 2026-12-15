# Round 3 (December 2026)

Round 3 played the samples on the game with round 2's fixes in it (the way stays shown, creatures sized up, the guide
teaches hunting), read the pages and the views sheets, and fixed what stood out. Fixes are generator v27.

## At the start of the round

The table at the end of round 2: six of seven samples never fought anything, and six of seven named a thing by one
word where two shared it.

## What the eyes found

- **Nothing to fight near town.** Starting towns are sanctuaries, so nothing hostile lives there, and gentle game
  (hares, deer, crows) was rare: most samples never saw a creature (game). The bots that did see one never went for it
  (bot).
- **"It will run if you go for it" was not true.** The hare was hit twice, missed three times and just sat there, and
  nothing said how hurt it was; the bot then walked off mid-fight (game and bot).
- **"Which flower?"** The bot carried a blue flower and examined "flower" in a room with a purple one (bot).
- **Pacing between two dark rooms**: a bot in a dark cave turned back, found it dark too, and turned back again for
  twenty turns (bot). The review counted none of it as dark, because the cave says "too dark to see much" and the check
  only knew "too dark to make anything out" (evaluator).
- **An escort led the wrong way**: with someone walking beside you to another town, the way shown pointed back to the
  home you had just left, and the bot paced in front of it (game). Steps shown on the way could point into a wall (game).
- **The map key said "o a site"** where the line under it said "a cairn to the south" (game).
- **Pictures**: the hare, rat, deer and blight-beetle shared two shapes; the hare looked like a dog. Long runs of dark
  night views where an escort walked on with no light (next round).

## What changed in the game (generator v27)

- Gentle game is commoner in new regions, on a stream of its own (nothing hostile, so sanctuaries stay safe).
- A blow that doesn't kill says how the creature is; a wary creature struck at runs to a neighbouring room and the player
  is told which way, so they can follow it.
- Hares, rats, deer and beetles are drawn as themselves (the art kit now takes the newest part made for a creature).
- The map key names each site; an escort's way leads to where they are going; a step shown never points into a wall.

## What changed in the bots

They hunt what the game says looks easy or fair, keep at a fight while it stands, follow a creature that runs, take what
a kill leaves, name a thing in full (including what they carry), only use words for things they have seen, take a step
they are shown, don't sleep when the game says they aren't tired, and climb out of a dark cave.

## What changed in the evaluator

- **creature-picture** (new): a creature in the picture is drawn by a shape made for it, not one it shares.
- **fight-end** (new): when a fight stops, the words say how. Its first version missed "goes still" and "drops" and
  blamed the game for deaths it didn't recognise; it now reads the kill's own lines.
- **dark** now counts caves ("too dark to see much").
- **same-again** no longer counts two misses in a row in a fight.
- **More runs** (`--seeds`, default 3): one run moves a lot when the bot changes (no-danger went 2, then 4, then 1 of 7
  between near-identical runs), so each sample is played again with other bot seeds and every check is counted over all
  runs. That table is the one to steer by.

## At the end of the round

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 47 of 100 | 13 | 26 | 4 | 4 | 4 | 3 | 1 | 1 | 11 | 0 |
| Making a start | 66 of 100 | 11 | 30 | 1 | 6 | 0 | 0 | 1 | 5 | 12 | 0 |
| Market day | 37 of 101 | 19 | 24 | 13 | 5 | 5 | 2 | 0 | 0 | 8 | 0 |
| A working life | 40 of 100 | 19 | 23 | 10 | 8 | 1 | 2 | 1 | 2 | 11 | 0 |
| Gods and spells | 48 of 101 | 17 | 28 | 11 | 7 | 6 | 7 | 1 | 1 | 7 | 0 |
| Going down | 77 of 100 | 13 | 52 | 78 | 2 | 3 | 6 | 1 | 30 | 1 | 0 |
| Court and companions | 72 of 100 | 10 | 45 | 76 | 3 | 11 | 16 | 0 | 21 | 1 | 0 |


| Check | Samples | What it looks for |
|---|---|---|
| map-words | 0 of 7 | The text map and the "Around you" line under it say the same thing lies each way. |
| colour-words | 0 of 7 | A thing named for its colour ("a blue flower") is drawn in that colour. |
| scenery-or-thing | 0 of 7 | The bot tries to take something the game listed beside the things it can take, and it turns out to be scenery. |
| looks-never-takes | 0 of 7 | The bot examines small things it could carry but never picks any up. |
| stats-unseen | 0 of 7 | The player's health, needs and skills are shown at least once. |
| no-danger | 1 of 7 | Somewhere in a session there is a creature to fight or flee: a hundred turns with no threat is dull. |
| reflection-first | 0 of 7 | A new character can see their reflection (and so shape how they look) in the very first room. |
| fumbles | 5 of 7 | The game refuses a command the bot typed (an unknown word, a thing not there). |
| which | 0 of 7 | The bot names a thing by one word where two things here share it, and the game has to ask which. |
| sent-on | 2 of 7 | When someone sends the player to a person with a trouble, the player gets there. |
| creature-picture | 0 of 7 | A creature in the picture is drawn by a shape made for it, not by one it shares with other animals or a stand-in. |
| fight-end | 2 of 7 | When a fight stops, the words say how: the creature died, ran, or the player stopped or fled. |
| cues-ignored | 1 of 7 | When the game says what to type, or offers a suggestion, the bot does it before long. |
| walking | 3 of 7 | Most turns do something besides walking, and no long stretch is only steps. |
| dark | 2 of 7 | The player doesn't spend long in rooms too dark to see, where the picture and the words show nothing. |
| hurt-without-warning | 0 of 7 | When the character is badly hurt, the player saw it coming or chose the risk. |
| walks-into-harm | 0 of 7 | When the game warns of danger (a killing cold, a trap, radiation), the bot turns back rather than walk on into it. |
| dull-stretch | 1 of 7 | Something new happens often: a new place, someone speaking, a new thing, a fight, an event. |
| same-again | 4 of 7 | The bot doesn't repeat a command and get the very same answer again soon after. |
| no-purpose | 2 of 7 | Early on, the player is given something to do: a need to take on, work, a place to find. Wandering with no aim is the first thing a new player tires of. |
| same-picture | 2 of 7 | The pictures change as the player goes: no long run of views that look all but the same (the same field, the same black). |
| wall-of-text | 1 of 7 | A room's description fits on a phone screen (under about 70 words). |

## Over more runs

Each sample played 4 times with different bot seeds (28 runs): how many runs each check flags. One run moves a lot when the bot changes; this is the steadier measure.

| Check | Runs flagged |
|---|---|
| map-words | 0 of 28 |
| colour-words | 0 of 28 |
| scenery-or-thing | 0 of 28 |
| looks-never-takes | 0 of 28 |
| stats-unseen | 0 of 28 |
| no-danger | 2 of 28 |
| reflection-first | 0 of 28 |
| fumbles | 14 of 28 |
| which | 1 of 28 |
| sent-on | 5 of 28 |
| creature-picture | 2 of 28 |
| fight-end | 2 of 28 |
| cues-ignored | 2 of 28 |
| walking | 17 of 28 |
| dark | 7 of 28 |
| hurt-without-warning | 5 of 28 |
| walks-into-harm | 0 of 28 |
| dull-stretch | 5 of 28 |
| same-again | 12 of 28 |
| no-purpose | 2 of 28 |
| same-picture | 10 of 28 |
| wall-of-text | 4 of 28 |

On average a run shows 4.0 fight turns, 31.2 spoken lines, 4.8 things taken, 0.7 fumbles and 54% steps.

## Next round

1. **Walking at night with no light** (dark 7 of 28, and the court sample spent 21 turns in the dark): an escort or a long
   walk at night goes on blind. Bots should buy a light in town when the game says one would help, or rest until
   morning; the game could have someone walking with you suggest stopping for the night.
2. **Someone walking with you isn't drawn** ("Fenra is with you" never shows in the picture).
3. **Fumbles** (14 of 28): bots still type set commands (`read notice board`, `fill flask`) where those things aren't.
4. **Walking** (17 of 28, about half of all turns are steps): long escorts and pointers to people far off.
5. **same-again** (12 of 28): `status`, `map` and `inventory` asked twice in a row.
