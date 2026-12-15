# Round 4 (December 2026)

Round 4 played the samples on the game with round 3's fixes in it (gentle game near towns, creatures that run, the way
never into a wall), read the pages and the views sheets, and fixed what stood out. Fixes are generator v28.

## At the start of the round

Over 28 runs: walking 17, fumbles 14, same-again 12, same-picture 10, wall-of-text 4, dark 7. About half of all turns
were single steps, long escorts went on blind at night, and someone walking with you was never drawn.

## What the eyes found

- **Half the turns were "go w".** A pointer to a person three regions away is thirty steps of the same picture (game).
- **Walking blind at night**: an escort went on in the dark with nothing in the picture, and the guided bot paced between
  two dark rooms (game and bot).
- **"Fenra is with you" never showed in the picture** (game).
- **"Polyxe's trouble"**: a letter's way was named for the sender, so the bot walked to the right place and then didn't
  know what to do there (game).
- **"examine boulders"** failed where the room listed "two huge boulders" (game).
- **Broken town text**: a bare fragment of evening music, and a legend reading "the fleet under burned" where the name
  had been forgotten (game).
- **A room was a wall of text** once systems had added weather, music and company to it (game).
- **Walks into a boar**: once walking was in, the first version walked straight into creatures that killed (game and bot).
- **Back and forth at a coast**: "travel to Ninemiia" walked east, then west, then east again where the lake blocked the
  straight way, and leaving an old fight ended a walk after one step (game).

## What changed in the game (generator v28)

- **Walking in one go**: `travel to` a place you know, or to the person the game is showing the way to, walks up to six
  rooms, finding the way round a coast or a thicket (`wayToward`), and stops at a person, a creature, a town, anything
  that happens, or the dark. It stops short of a creature too strong for you and says so. The way shown on each step uses
  the same search, so the cue and the walk agree. "You walk west three times and north twice."
- **Company on the road**: someone walking with you is drawn beside you, named in the picture's words, and carries a
  lantern at night.
- **Arriving**: the way to a letter's recipient is named for them, and at the place the game says what to do.
- **The dark**: outdoors at night with no light, the game offers the walk to the nearest town you know.
- **Smaller things**: plurals mean them all ("take feathers"); taking what you already carry says so; walking out of a
  fight says so; whole sentences for music and forgotten names; what systems add to a room is a second paragraph.

## What changed in the bots

They take the walk when offered, do what the game says on arriving, keep away from a creature the game called too strong,
head for a lit town in the dark rather than pace, answer "which one?" with one of the two the game named, and only use
words for what they have seen.

## What changed in the evaluator

- **walking** counts walks as well as steps, and a new average (walks per run).
- **which** flags only when the bot doesn't answer the question.
- **fight-end** knows "break off the fight" and doesn't blame the game when the next turn says so.

## At the end of the round

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 35 of 100 | 18 | 33 | 24 | 4 | 3 | 6 | 0 | 2 | 6 | 0 |
| Making a start | 45 of 101 | 22 | 39 | 22 | 5 | 8 | 7 | 0 | 7 | 4 | 0 |
| Market day | 37 of 101 | 19 | 24 | 13 | 5 | 5 | 2 | 0 | 0 | 8 | 0 |
| A working life | 40 of 101 | 21 | 34 | 14 | 4 | 3 | 7 | 1 | 0 | 11 | 0 |
| Gods and spells | 48 of 101 | 15 | 40 | 9 | 9 | 1 | 5 | 0 | 3 | 9 | 0 |
| Going down | 37 of 100 | 14 | 55 | 59 | 5 | 13 | 19 | 0 | 0 | 2 | 0 |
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
| creature-picture | 0 of 7 | A creature in the picture is drawn by a shape made for it, not by one it shares with other animals or a stand-in. |
| fight-end | 0 of 7 | When a fight stops, the words say how: the creature died, ran, or the player stopped or fled. |
| cues-ignored | 1 of 7 | When the game says what to type, or offers a suggestion, the bot does it before long. |
| walking | 1 of 7 | Most turns do something besides walking, and no long stretch is only steps. |
| dark | 0 of 7 | The player doesn't spend long in rooms too dark to see, where the picture and the words show nothing. |
| hurt-without-warning | 2 of 7 | When the character is badly hurt, the player saw it coming or chose the risk. |
| walks-into-harm | 0 of 7 | When the game warns of danger (a killing cold, a trap, radiation), the bot turns back rather than walk on into it. |
| dull-stretch | 0 of 7 | Something new happens often: a new place, someone speaking, a new thing, a fight, an event. |
| same-again | 3 of 7 | The bot doesn't repeat a command and get the very same answer again soon after. |
| no-purpose | 0 of 7 | Early on, the player is given something to do: a need to take on, work, a place to find. Wandering with no aim is the first thing a new player tires of. |
| same-picture | 3 of 7 | The pictures change as the player goes: no long run of views that look all but the same (the same field, the same black). |
| wall-of-text | 0 of 7 | A room's description fits on a phone screen (under about 70 words). |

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
| fumbles | 1 of 28 |
| which | 0 of 28 |
| sent-on | 4 of 28 |
| creature-picture | 2 of 28 |
| fight-end | 1 of 28 |
| cues-ignored | 3 of 28 |
| walking | 13 of 28 |
| dark | 0 of 28 |
| hurt-without-warning | 5 of 28 |
| walks-into-harm | 1 of 28 |
| dull-stretch | 3 of 28 |
| same-again | 10 of 28 |
| no-purpose | 1 of 28 |
| same-picture | 7 of 28 |
| wall-of-text | 0 of 28 |

On average a run shows 6.5 fight turns, 26.5 spoken lines, 4.4 things taken, 0.0 fumbles and 42% steps, with 7.1 walks.

Compared with round 3 over 28 runs: fumbles 14 to 1, dark 7 to 0, wall-of-text 4 to 0, walking 17 to 13, steps from 54%
to 42% of turns, no deaths.

## Next round

1. **Traps with no sign** (hurt-without-warning 5 of 28): "go d" into a pit of snakes or a jet of steam with nothing
   said before it. A trap should leave a sign the careful can see.
2. **The same picture for a long trek** (same-picture 7 of 28): a snowy night walk is ten near-identical views.
3. **same-again** (10 of 28): bots asking `work`, `inventory` or `sell` again and getting the same answer.
4. **Sent on and never arriving** (sent-on 4 of 28): a person three regions away is too far for a sample's hour.
