# Round 7 (December 2026)

Round 7's outside reader (a fresh Claude with no build context, given only the pages and Joseph's prompt) read Market day
and Court and companions. Its critique is kept unedited in `reviews/outside/round-07-market-day-court.md` in the project
files. Its sharpest point was one the loop had never asked: **neither page showed what its blurb promised.** The trader
never traded and the courtier never went to court. Fixes are generator v31.

## At the start of the round

With this round's seven new checks run over round 6's game (28 runs): dark-alt 17, event-as-tip 16, promise 15,
placeholder 8, unseen-illness 6, junk-word 4, bare-again 1. The older checks: walking 15, same-again 6, grammar 4,
same-picture 3.

## What the outside read found that the loop had missed

- **The pages didn't keep their promise** (bot and sample choice): no sale, purchase or freight on Market day; no court,
  tongues or brews on Court and companions. The trader's town (seed hollow) has no shop at all.
- **The trader built commands from stray words** ("buy here", "sell in", "buy Willpellin") and sold what it didn't carry.
- **Merchants didn't say their price**, and "wares" near one said "could also" after nothing (game).
- **"buy crate of charms" loaded freight** instead of buying from the merchant (game: "buy crate" is a load word).
- **A merchant's line kept saying "selling 3" after two were sold** (game).
- **Blanks where a name should be**: "and someone was never found" (game).
- **Events dressed as tips**: stopping short of a trap and coming home came as hints (game).
- **A dark room's picture in words still listed what was in it** (game, for screen readers).
- **An illness the game mentioned didn't show in status** (game).
- **"warm air" on a snowfield, "wind and rain" over snow, "a arcology"** (game).
- **Walks stopped often and silently**, at a town's edge, for a person in the town you set out from, at a weather front.
- **The reflection was offered and never taken** (bot).

Left in the write-up, with no easy fix yet: a crow kill's overblown "First blood", identical needs in nearby towns, a
sibling who talks like a stranger, "Is it morning already?" at midday, marsh fever caught in a forest, the density of
trap warnings near cave mouths, a deer bouncing between rooms, a silent escort, thin wilderness, and "ask about this
place" being thin outside towns.

## What changed in the game (generator v31)

- Merchants say what they have, how many and the price, with a tap to buy; "buy crate of charms" buys from them; their
  line counts what is left. A shop's wares and the freight board offer the cheapest few as taps.
- A town street with no shop says who keeps one and which way, with a tap to go there.
- A walk can take up to 24 steps; people in the town you set out from and weather fronts don't stop it, and every stop
  says why.
- No warm air in the cold; sleet and blizzards over snow; "an arcology"; "someone whose name is lost".
- Stopping short of a trap and coming home are events. Status shows an illness and what would ease it. A dark room's
  picture in words says only that it is too dark.

## What changed in the bots and samples

- The trader buys from what the game offers (taps), sells only what it carries, and asks wares once per place.
- The courtier goes to court, asks about tongues, honours and brews early, and says "stand for election".
- Every heeding bot looks at its reflection when offered.
- Market day moves to seed `spice` (a neon sprawl with shops and merchants); its blurb says so.
- Each page's window is chosen to hold what its blurb promises (`PROMISES` in tools/samples.ts).

## What changed in the evaluator

- Seven new checks (since 7): **placeholder**, **event-as-tip**, **dark-alt**, **unseen-illness**, **junk-word**,
  **bare-again** and **promise**. The grammar check catches "a" before a vowel.
- `PROMISES` moved from the review to the samples, so the window and the check read the same list.

## At the end of the round (28 runs)

| Check | Before | After |
|---|---|---|
| dark-alt | 17 | 0 |
| event-as-tip | 16 | 0 |
| promise | 15 | 4 |
| walking | 15 | 11 |
| placeholder | 8 | 0 |
| unseen-illness | 6 | 0 |
| grammar | 4 | 0 |
| junk-word | 4 | 0 |
| bare-again | 1 | 0 |
| same-again | 6 | 6 |
| same-picture | 3 | 4 |

## Next

- The delver finds a dungeon late or not at all in some runs (the going-down promise); the adventurer rarely works.
- Walking is still the commonest finding: bots wander when nothing calls them on.
- Round 8's outside reader: A working life and Gods and spells.
