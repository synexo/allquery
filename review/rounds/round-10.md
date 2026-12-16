# Round 10 (December 2026)

Joseph's aims for this round: cut walking for a player who only taps (the main issue he picked from round 9), and
offer fights at about even odds, saying the risk in the line. Fixes are generator v34.

The round's outside reader (a fresh Claude with no build context, given only the pages and Joseph's prompt) read Just
tapping and Going down. Its critique is kept unedited in `reviews/outside/round-10-tapping-going-down.md` in the
project files. It found tapping alone now finishes short troubles end to end (two rescues, an errand, an escort), and
listed what is left: a recovered photograph that doesn't finish its trouble, a tapper's late game of sightseeing while
a finished trouble waits to be told back, offers that fail (`pray` where prayers fall flat, `wares` with nothing to
sell), ambient lines that come back on every square, genre leaks, and a delver that never goes down in its window.
Those carry into the destiny rounds (11 to 20), where a tapper's whole week is measured.

## What the loop found

- A tapper stepped one room at a time toward everything; a trouble's way bounced north and south.
- Loops: terms turned down were pressed again every turn; a cave mouth was climbed down and up; a town was paced at night
  with the trouble out in the dark; a lair was waited at over and over; a dungeon's ladder was walked up and down.
- Offered taps the game then refused (the new `refused-tap` check): a journey to a place past a walk's reach, to a
  trouble under other ground, or where no way could be found; buy taps for things the player couldn't pay for.
- Fights were offered only when plainly winnable, so a tapper met almost no danger.

## What changed in the game (generator v34)

See CHANGELOG.md, Generator v34: journeys instead of steps (`travel to`), loops closed, offered journeys the walk can
always take, the way along a dungeon level to a trouble, buy taps that can be paid for (a light first), fights about
even offered with "about even, it could go either way", and fewer repeated lines.

## What changed in the review

- New `refused-tap`: a command the game offered as a tap, then refused (a walk that got some of the way is not a refusal).
- Fairer: the way on (a step, or now a journey) is a pointer, not a nag; a fight's odds line ("could go either way",
  "could kill you", "a fair match") counts as a warning before a hurt.

## Round 10 against round 9

Every sample played 16 times with different bot seeds (128 runs each), on round 9's game and round 10's, with the same
review, bots and samples. Runs flagged; lower is better.

Noise, from splitting round 9's runs in halves: per 16-seed comparison a check typically moves 3 to 5 runs by chance,
and up to 6 to 12 at the 90th percentile (walking and no-danger the most, no-purpose and sent-on the least).

| Check | r9 | r10 | r9 (no tapping) | r10 (no tapping) |
|---|---|---|---|---|
| walking | 56 | 33 | 40 | 27 |
| no-danger | 48 | 34 | 48 | 34 |
| refused-tap | 10 | 0 | 10 | 0 |
| dull-stretch | 10 | 6 | 10 | 6 |
| dark | 5 | 2 | 5 | 2 |
| promise | 23 | 21 | 23 | 21 |
| fumbles | 12 | 16 | 12 | 16 |
| retry-refused | 0 | 7 | 0 | 7 |
| cues-ignored | 0 | 6 | 0 | 6 |
| ambient-repeat | 8 | 13 | 8 | 6 |
| stats-unseen | 1 | 4 | 0 | 0 |
| same-picture | 9 | 12 | 9 | 12 |
| fight-end | 2 | 5 | 2 | 5 |

Within a run or two: sent-on, no-purpose, same-again, hurt-without-warning, walks-into-harm, nag, stuck-walk,
out-of-season, which, junk-word, map-words, weather-jump.

What the counts mean, and the worse ones:

- **no-purpose** counts a run whose first 30 turns hold no need offered or taken on, no work and no bounty. 9 to 10 is
  noise. **promise** (21) and **sent-on** (12) are flat too: both are about the window a page shows, not the game.
- **fumbles** (+4) and **retry-refused** (+7) are scripted bots typing (the mage's `offer bread` with none carried, the
  worker trying work again); none is an offered tap. **cues-ignored** (+6) is heeding bots just under its 50% line.
- **ambient-repeat** in Just tapping: journeys end at landmarks, and "This place stands out" is true of each.
- **stats-unseen** in Just tapping: `status` is offered once after turn 15, but a trouble's way can come first.
- **fight-end** and **same-picture**: more fights now, some broken off by bots; more travel ends at look-alike places.

## Just tapping, on its own

The tapper alone, 100 turns over 16 seeds (round 9 → round 10): took on a need 7 → 16, met a need 4 → 11, reached a
second town 1 → 13, bought 9 → 15, fought 13 → 8, steps 635 → 187, journeys 10 → 222. Walking is flagged when over half
a run's turns are steps, or eight steps or walks come in a row; it flagged 16 of 16 tapping runs in round 9 and 5 of 16
now. A tapper fights less (journeys pass easy creatures by) and won no fight in those 100 turns.
