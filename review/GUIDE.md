# The sample review: how a round runs

The sample pages (https://synexo.github.io/allquery/samples/) are what a person sees before they install. Each round
we play them again and judge them twice: once by machine, for what can be counted, and once by eye, the way a player
or a games reviewer would. Then we fix the game, the sample player (the bot), the page, and the review itself.

## 1. Play and check

```
npm run review -- --round N        # plays every sample, writes ./review-out
```

`./review-out` holds:

- `findings.md` (and `findings.json`): what the checks in `tools/review.ts` found, sample by sample, each with the
  turn it shows on (linked to the live page) and who should fix it: `game`, `bot`, `page`, or `game+bot`.
- `pages/`: the sample pages as this branch would publish them. Open `pages/index.html` in a browser.
- `<slug>-views.png`: every picture a sample shows, six to a row, with `<slug>-views.txt` giving each one's turn.
  A whole hour of pictures in one look shows what a viewer's eye takes in: runs of the same field, runs of black.

## 2. Read the checks first

They are cheap and certain. Look hardest at the ones owned by `game+bot`: the bot did what the game told it could,
and the game said no (or the other way round). Each of those is two things to fix, one on each side.

A check can be wrong. When a finding is false, fix the check before going on (and add a case to
`tests/review.test.ts` so it stays fixed).

## 3. Then read as a player, and as a reviewer

Read at least the first hour page and one other, whole, in a browser at phone width, and look at every views sheet.
Write down, in plain words:

- **Is it understandable?** At each turn, would a new player know what they're looking at, what they can do, and why
  the game just answered as it did? Where do the words and the picture disagree?
- **Is it fun?** Where does it get exciting, and where does it go flat? Count the turns between things worth telling
  a friend about.
- **Does it make me want to keep playing?** What's the hook in the first ten turns, and is it ever followed up? Does
  the player have an aim by turn thirty?
- **Does the bot play like a person?** Does it follow what the game suggests, take what it looks at, check on itself,
  turn back from danger? A bot that plays badly hides a good game, and a bot that plays too well hides a confusing one.

Mark each thing you notice with who fixes it, as the checks do.

### 3b. An outside read (from round 6)

Our own read knows the code, so it forgives what a newcomer wouldn't, and counts events where a reader follows turn
against turn. Each round, start a fresh reviewer with no build context (an Agent subagent is fine) on one or two whole
sample pages it hasn't seen. Give it only the page and Joseph's prompt, word for word:

> This is a sample session of a game Claude is building for me. It's being played by a bot Claude built. Critique the
> game and bot constructively to assist with improvement.

Ask it to cite turns. Keep its critique as written, unedited, in `/mnt/project-files/reviews/outside/round-NN-<pages>.md`.
Then diff it against the checks and your own read: every point it made that neither caught is a miss. Joseph's own
critiques go in the same folder and count the same way (genre blending is intended; drop that point).

Read the **Coverage** table in findings.md too: verbs never tried, tips and suggestions taken, people and things looked
at, needs offered, taken and met. A sample whose bot never tries what its page promises (a delver that never goes down)
shows the game less well than its checks suggest.

## 4. Improve the evaluator

For everything the eyes found that the checks didn't, the outside read's misses first, ask: could a check have caught it? If so, add one to `CHECKS`
in `tools/review.ts` with `since` set to this round, and run the review again to see it fire. Also loosen or tighten
checks that cried wolf or stayed quiet. The aim is that each round the machine catches what the eyes caught last
round, so the eyes can look further next time. Turn-against-turn checks catch most of what an outside read finds:
the sky, the weather and the stats from one turn to the next, words that can't hold here, the same tip again and
again. Keep the misses that no check can catch (a quest that feels the same in every genre, a companion who never
speaks) in the round's write-up, under "found but not fixed yet".

## 5. Write the round down

Write `review/rounds/round-NN.md`:

1. The measures table and the by-check table from `findings.md`.
2. What the eyes found, under the three questions above.
3. What changed in the evaluator this round, and why.
4. The fixes planned, one line each, with who owns them, in the order they'll land. Each fix is its own pull request.

Then make the fixes, merge them, refresh the published samples (they rebuild on every merge to main) and start the
next round from step 1. A round is done when its planned fixes have landed or been moved to the next round's plan.
