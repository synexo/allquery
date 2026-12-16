# Round 9 (December 2026)

Joseph's principle for this round: **always a tap**. A player should be able to play the whole game by tapping one
reasonable offer each turn, and when there is nothing better to suggest, the game should at least offer a way toward
somewhere more interesting. Text only. Fixes are generator v33.

The round's outside reader (a fresh Claude with no build context, given only the pages and Joseph's prompt) read the
Just tapping sample and the start of the game. Its critique is kept unedited in
`reviews/outside/round-09-tapping-start.md` in the project files. It agreed that a tap each turn helps a newcomer, and
suggested two to four taps a turn; Joseph asked for at least one, so the game offers one.

## What the loop found once every turn had a tap

- A tapper walked back and forth: a walk stopped by something ahead was followed by a step the other way.
- In dungeons a tapper lost its way, went round the same maze rooms, walked back into what had just driven it off, and
  went down into the dark with no light for a trouble.
- The same offer came back again and again ("You could try: examine shrine" after examining it), and the same reason
  was said every turn.
- Offers led onto ground the game had just warned of (a trap's signs, a hazard).
- After dark with no light, offers climbed a tower and came straight back down, walked out of a lit town into the dark
  toward a landmark, and paced two dark rooms.
- A fight that could be won was dropped mid-fight for "examine wheat seed"; easy game was never offered as a hunt.
- 23 creatures were still drawn with a stand-in or another creature's shape.
- Slips: "a arcology"; a town's rides listed in every shop.

## What changed in the game (generator v33)

See CHANGELOG.md, Generator v33. In short: a tap after every turn (`engine/next.ts`), ways that make sense (no step into
a warned trap or a hazard, stairs already found below ground, back out when there's nothing deeper, a trouble fled from
left a while), troubles first, after-dark taps that keep to lit streets or lead to a known town, the next blow in a fight
you can win, easy game as a hunt, and the 23 creatures drawn.

## What changed in the review and the bots (both builds measured with the same tools)

- New: `no-tap` (a turn with nothing to tap), a By sample table, and the `tapper` bot with its Just tapping sample.
- Fairer checks: a bare tap the player took isn't a nag; a shape another creature no longer uses isn't shared; gulls a
  step from water are near water; "more of" a town on the map's line matches the map's settlement mark.
- Bots: heeding bots take general offers less often, take on troubles they are offered, go round warned traps, don't
  retry a walk that stopped before its first step, don't climb up out of the dark on the surface, and now heed "travel
  to <Town>, where the streets are lit" (a capital letter had kept them from ever matching it).

## Round 9 against round 8

Every sample played 16 times with different bot seeds (128 runs each), on round 8's game (main, 73f0b16) and round 9's,
with the same review, bots and samples. Runs flagged; lower is better. The right-hand pair leaves out Just tapping,
since round 8 has no taps for the tapper to play.

| Check | r8 | r9 | r8 (no tapping) | r9 (no tapping) |
|---|---|---|---|---|
| no-tap | 128 | 0 | 112 | 0 |
| same-again | 52 | 36 | 52 | 36 |
| stats-unseen | 16 | 1 | 0 | 0 |
| ambient-repeat | 24 | 8 | 8 | 8 |
| dead-end | 9 | 0 | 9 | 0 |
| cues-ignored | 8 | 0 | 8 | 0 |
| creature-picture | 7 | 0 | 7 | 0 |
| retry-refused | 7 | 0 | 7 | 0 |
| dark | 9 | 5 | 9 | 5 |
| dull-stretch | 12 | 10 | 12 | 10 |
| no-danger | 55 | 48 | 39 | 48 |
| walking | 36 | 56 | 36 | 40 |
| promise | 20 | 23 | 20 | 23 |
| fumbles | 10 | 12 | 10 | 12 |
| sent-on | 9 | 11 | 9 | 11 |
| no-purpose | 10 | 9 | 4 | 9 |
| out-of-season | 1 | 2 | 1 | 2 |
| nag | 0 | 1 | 0 | 1 |

Unchanged or within one run: scenery-or-thing, fight-end, hurt-without-warning, walks-into-harm, same-picture,
weather-jump, stuck-walk.

Worse, and why as far as the loop can tell:

- **no-danger** (39 to 48 without tapping): bots that heed taps spend turns talking, examining and taking on troubles,
  and taps never offer a fight that isn't plainly winnable, so fewer runs meet a fight. Court and companions (7 to 11)
  and First hour (2 to 8) moved most.
- **walking** (36 to 40): taps lead to troubles and towns by walking or travel; Going down walks more between stairs.
- **no-purpose** (4 to 9): Court and companions and Market day; the courtier and trader are sent to troubles less often
  in the first 30 turns, as talk now comes first.
- **promise, fumbles, sent-on, out-of-season, nag**: two or three runs of 128 each, within what one bot seed moves.

## Next

Round 10: meet danger more often without making the game harsher (a creature worth meeting on the way to a trouble, a
hunt offered earlier), and see why courtiers take on fewer troubles early.
