# Round 1 (December 2026)

The first round of the sample review (review/GUIDE.md). Joseph went through the first hour by hand and wrote down eight
problems; this round turned each into a check, ran every check over all seven samples, and then read the pages and
the views sheets as a player and as a reviewer would.

## What the checks found

| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A first hour | 48 of 100 | 13 | 39 | 12 | 0 | 0 | 1 | 1 | 18 | 5 | 0 |
| Making a start | 56 of 100 | 14 | 33 | 9 | 0 | 0 | 0 | 3 | 10 | 12 | 0 |
| Market day | 47 of 101 | 15 | 27 | 7 | 0 | 0 | 0 | 1 | 0 | 7 | 0 |
| A working life | 48 of 101 | 14 | 35 | 5 | 0 | 0 | 0 | 2 | 0 | 13 | 1 |
| Gods and spells | 65 of 101 | 13 | 56 | 10 | 1 | 0 | 1 | 2 | 32 | 6 | 0 |
| Going down | 68 of 100 | 10 | 50 | 4 | 0 | 0 | 3 | 2 | 21 | 11 | 0 |
| Court and companions | 47 of 100 | 26 | 25 | 41 | 0 | 0 | 6 | 2 | 9 | 5 | 0 |

## By check

| Check | Samples | What it looks for |
|---|---|---|
| map-words | 2 of 7 | The text map and the "Around you" line under it say the same thing lies each way. |
| colour-words | 7 of 7 | A thing named for its colour ("a blue flower") is drawn in that colour. |
| scenery-or-thing | 1 of 7 | The bot tries to take something the game listed beside the things it can take, and it turns out to be scenery. |
| looks-never-takes | 6 of 7 | The bot examines small things it could carry but never picks any up. |
| stats-unseen | 5 of 7 | The player's health, needs and skills are shown at least once. |
| no-danger | 7 of 7 | Somewhere in a session there is a creature to fight or flee: a hundred turns with no threat is dull. |
| reflection-first | 7 of 7 | A new character can see their reflection (and so shape how they look) in the very first room. |
| fumbles | 7 of 7 | The game refuses a command the bot typed (an unknown word, a thing not there). |
| cues-ignored | 1 of 7 | When the game says what to type, or offers a suggestion, the bot does it before long. |
| walking | 4 of 7 | Most turns do something besides walking, and no long stretch is only steps. |
| dark | 4 of 7 | The player doesn't spend long in rooms too dark to see, where the picture and the words show nothing. |
| hurt-without-warning | 3 of 7 | When the character is badly hurt, the player saw it coming or chose the risk. |
| walks-into-harm | 3 of 7 | When the game warns of danger (a killing cold, a trap, radiation), the bot turns back rather than walk on into it. |
| dull-stretch | 2 of 7 | Something new happens often: a new place, someone speaking, a new thing, a fight, an event. |
| same-again | 5 of 7 | The bot doesn't repeat a command and get the very same answer again soon after. |
| no-purpose | 3 of 7 | Early on, the player is given something to do: a need to take on, work, a place to find. Wandering with no aim is the first thing a new player tires of. |
| same-picture | 6 of 7 | The pictures change as the player goes: no long run of views that look all but the same (the same field, the same black). |
| wall-of-text | 2 of 7 | A room's description fits on a phone screen (under about 70 words). |

The full list, with links to each turn, is what `npm run review -- --round 1` writes to `review-out/findings.md`.

## Joseph's notes, and the check that now catches each

| His note | Check | Found in |
|---|---|---|
| The map draws a town, the line under it says meadow and hills | map-words | 2 of 7 samples |
| "take brick" won't budge, and nothing said which things are scenery | scenery-or-thing | 1 of 7 (the bot rarely tries) |
| A blue or white flower drawn yellow, red berries drawn blue | colour-words | 7 of 7: every flower, feather, shell, pinecone and coin given a colour in words is drawn in its material's colours |
| The bot examines things and never takes them | looks-never-takes | 6 of 7 |
| The character's health and needs are never shown | stats-unseen | 5 of 7 |
| Something reflective in the very first room, offered until used | reflection-first | 7 of 7: never in the first room; in two samples never at all |
| No combat in 100 turns | no-danger | 7 of 7: creatures show up in five, and none is ever fought |
| Picture map and text map side by side, key below | (a page layout, checked by eye) | all |

## What the eyes found

**Understandable?** Mostly, turn by turn. The first room of the first hour is a good opening: a clockmakers' town,
an airship overhead, a constable, a shrine, a play bill. But too much of what the words say isn't in the picture
(colours above), and too much of the picture is black. Night now comes every day (the clock moves 10 minutes a turn),
and an outdoor night with clouds or rain draws an almost black frame: the Gods and spells sample shows 32 near-black
pictures in a row, the first hour 12. Dark caves are the same, and "Going down", the dungeon sample, is mostly black
or night. A player can't tell one black room from the next.

**Fun?** The first ten turns are, and then it goes flat. The town's hooks (a play about the queen, a static rot
spreading through the screens, a market board) are never followed. Nothing is fought in any sample. When the
character is hurt it is by traps, cold and radiation, often with no warning a player would notice, and once from
16 health to 2 in one step.

**Want to keep playing?** Not yet. By turn thirty, the first hour, Going down and Court and companions have given
the player no aim: nobody has offered a need, work or a place to find. A new player wanders, and so does the bot.

**The bot.** It follows the game's suggestions better than last time, but it still walks about half its turns,
looks at things without taking them, never checks itself, walks on after the game warns of a killing cold or a snare,
goes into the dark without a light, asks the same person the same thing twice, and types nouns the game asks it to
pick between ("examine bone": "Which bone?").

## What changed in the evaluator

The review is new this round: `npm run review` (tools/review.ts, scripts/review.ts) plays the samples and runs 18
checks. Eight come from Joseph's notes; the rest from reading the pages:

- **fumbles, cues-ignored, walking, same-again, dull-stretch, wall-of-text**: what a viewer finds tiresome.
- **dark** and **same-picture**: long runs of black or near-identical frames (the views sheets made these obvious,
  so the review now writes a sheet of every view per sample).
- **hurt-without-warning** (the game's fault) and **walks-into-harm** (the bot's): one check at first, split when the
  eyes saw that some hurts were warned of and the bot walked on anyway.
- **no-purpose**: no need or work offered in the first thirty turns.

Fixed while reading: colour words come from the words beside a thing as well as its kind's name ("a blue flower" is
the kind "flower"), scenery is told from things to carry by the kind (a gate or a boulder isn't "something it could
carry"), a "Which bone?" counts as a fumble, the line under the map is read correctly when one terrain lies in three
directions, and a check counts samples, not findings.

Next round the evaluator should also look for: hooks a room raises that are never followed (an event, a bill, a
plague), people named in the words but missing from the picture, and how many turns pass between moments worth
telling a friend about.

## Planned fixes, in order

Each is its own pull request. Game changes that alter what is generated or drawn go in at the next generator version,
so places already seen stay the same.

1. **Game: the map line agrees with the map.** "Around you" names a town, road or site where the map draws one.
2. **Game: colours in words are the colours drawn.** A colour word in a thing's name picks its picture's colour.
3. **Game: scenery and things to carry are told apart.** "You notice" lists what you can pick up; the buildings and
   fixtures are said separately, so nobody tries to take a brick terrace.
4. **Game: a reflection in every first room**, offered again (a puddle, a window, a polished plate) until the player
   uses it, with a plain warning that it is their one chance before their looks are fixed.
5. **Game: nights you can see.** An outdoor night draws a dim, moonlit landscape, never black; a dark cave shows what
   a light would show, faintly, and the guide says where to get a light.
6. **Game: something to do, and something to fear, in the first hour.** The first person met offers a small need;
   a weak hostile creature lives near the start, outside the safe ground, and the guide points to it. Traps that
   hurt give a sign first.
7. **Game: stats when they matter.** A short status line when health or a need changes a lot, and the guide teaches
   `status` early.
8. **Bot: plays like a person.** Takes what it examines, checks `status` now and then, turns back from a warning or
   the dark without a light, picks one of the things the game names when asked "Which?", and doesn't ask twice.
9. **Page: the two maps side by side**, the picture on the left, the text map on the right, the key under both.

Then round 2: refresh the samples, run the review, read them again.
