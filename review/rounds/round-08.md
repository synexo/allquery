# Round 8 (December 2026)

Round 8's outside reader (a fresh Claude with no build context, given only the pages and Joseph's prompt) read A working
life and Gods and spells. Its critique is kept unedited in `reviews/outside/round-08-working-life-gods.md` in the
project files. Its sharpest point: **a refusal that leaves the player stuck gives no way on.** "There is nobody here to
work for", "You say hello. Nobody answers" and "There is no water here" each ended a line of play, and the worker's one
job lead ("out working the land") went cold. The loop had never asked whether a refusal points somewhere. Fixes are
generator v32.

## At the start of the round (28 runs, round 7's game)

walking 14, same-again 10, promise 6, no-danger 5, sent-on 4, creature-picture 4, dull-stretch 4, same-picture 4,
no-purpose 3. With this round's new checks: dead-end and ambient-repeat flagged in a few runs each.

## What the outside read found that the loop had missed

- **Dead ends** (game): no work here, nobody answering and no water each said so and stopped. An empty house said its
  keeper was "out working the land" and nothing more.
- **"Easy" prey that can't be caught** (game): "The deer would be no match for you" before eight attacks with no kill;
  deer always run.
- **Lines that contradict the land** (game): new growth on snowfields, leaves turning in spring, a deer "between the
  trees" on bare hills, gulls and salt wind far inland.
- **Ambient lines repeat into noise** (game): "Birds are loud about their business" in 21 of 54 rooms; a sky line in
  nearly every room.
- **Slips** (game): "an useful scrap", "A deer are there too", "two driftwoods", and a money-changer example in a
  currency from another world.
- **The worker never worked and the mage never learned or prayed much** (bot): the worker skipped the lead it was handed
  and hunted; the mage cast spells it didn't know and prayed again after being told to wait for tomorrow.
- **The reading hint came in the dark**, where nothing can be read (game).

Left in the write-up, with no easy fix yet: glow sickness with no cause shown, a god who doesn't react to an insult at
once, hard-to-say names, region names that don't match the land ("Dunamore Snows" over green hills), many holes and
traps near cave mouths, exits that vanish with no reason, found coin that never becomes money unless sold, the powers
panel's picture, and the stump picture.

## What changed in the game (generator v32)

- Dead ends point on: no work and nobody answering out in the country name the nearest town, with taps to walk there; no
  water offers "where is water" (also for "fill"). In a town, "work" where nobody hires names who takes on hands by the
  day and the way. An empty house says when its keeper is back.
- Taps to go name one of the four ways ("go east"), never "go northeast".
- Easy prey that always runs is said to be quick, with what would do better than a blade. A creature's line keeps no
  trees where there are none.
- The sky and the season are said on a look, when they change, or once in ten turns.
- Gulls and salt wind only by water, new growth not on snow or dry scrub, leaves turning only in autumn.
- "a useful scrap", "two deer are there too", "two pieces of driftwood", in the words and the picture in words; the
  money-changer's example names this place's money; no reading hint in the dark.

## What changed in the bots

- The worker remembers it is in town, goes where the game says someone hires, works, and rests or moves on when told
  "that's enough for one day".
- The mage keeps the spells the game says it knows and casts only those, trains with teachers, prays where a god holds
  sway, and waits a day after "heard you today already".
- The trader follows the way to a shop and doesn't try a refused sale again in the same place.
- Only fighting bots (fighter, adventurer, delver, keeper) hunt by habit; none chase prey the game says is quick.
- The adventurer's brain goes where the game says someone hires.

## What changed in the evaluator

- Five new checks (since 8): **dead-end**, **easy-uncaught**, **ambient-repeat**, **out-of-season** and
  **retry-refused**.
- The grammar check reads the picture in words too, and catches "an us…", "A deer are" and "driftwoods".

## At the end of the round (28 runs)

| Check | Before | After |
|---|---|---|
| walking | 14 | 12 |
| same-again | 10 | 13 |
| promise | 6 | 7 |
| no-danger | 5 | 9 |
| sent-on | 4 | 3 |
| creature-picture | 4 | 2 |
| no-purpose | 3 | 1 |
| grammar | 1 | 0 (now reads the picture in words too) |
| dead-end | (new) | 3 (the adventurer, out of the worker's reach) |
| ambient-repeat | (new) | 2 |
| retry-refused | (new) | 4 |
| easy-uncaught, out-of-season | (new) | 0 |

A working life changed most: 28 of 101 turns are steps (66 before), with 24 different commands, 32 spoken lines, work
paid, an escort taken on and walked. no-danger rose because bots that aren't fighters now leave prey alone; that is the
honest page for a worker or a mage, and the check should learn to tell a quiet role from a dull one. same-again rose with
longer talks in town ("talk" twice to the same person).

## Next

- Making a start (the adventurer) is still two thirds steps and never works in its window.
- no-danger should count a threat seen and avoided, not only a fight.
- Round 9's outside reader: Making a start and Going down.
