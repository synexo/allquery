# The tap curator (generator v51)

Joseph, 2026-12-24: one holistic change to the tap-through experience, built as one work effort, not as a stream of
small issues. This document is the design; the code follows it in stages.

## Why

Round 30 averaged 4.5 out of 10 for tap-through play. The design reviews agree on the shape of the problem:

- The game already reaches 7 in dense stretches: a few towns close together, people with problems, jobs done back to
  back (renown's turns 171 to 350, lineage's 576 to 629, skill's 447 to 600).
- It loses fun in the gaps between them: about half of all turns spent moving, 74% of turns offering a single tap, and
  400 to 740 dead turns once a destiny's first big step is done (power after the stand, skill after journeyman, lineage
  after the wedding, wealth after the mount).

Three things in the code cause most of it:

1. **One tap.** `offerNext` returns as soon as any system line carries a tap, so whatever line spoke last (a stump to
   examine, a step toward a sight) is the whole offer. Choices beside it come only in towns, or out of town only at a
   "turning point" once every twelve turns.
2. **The tour.** `towardSomewhere` walks toward places *not seen yet* within two regions (a 5 x 5 block of regions), and
   the set of unseen places never runs out, so every quiet stretch becomes a tour outward. A full hand of far jobs makes
   it worse: nothing can be taken on, nothing held is shown, and the filler offers are all that is left.
3. **Milestones without a middle.** A destiny's steps are checkpoints. Between two steps the game offers whatever the
   step needs next, and when that is "wait nine days for the vote" or "more days of work somewhere", it offers nothing.

## The rule this design keeps

The core game stays a large, procedurally generated open world. Nothing here shrinks it, hand-builds content, or
changes what is generated. **The curator only changes what a player who taps is offered.** A player who types still has
the whole world, every verb, and every destiny reachable by their own road, chosen or not.

Concretely:

- The curator writes no deltas and changes no room, person or creature. What it remembers lives on the player
  (`player.circuit`, `player.acts`), like the other notes the offer system keeps (`trail`, `aim`, `offered`).
- New verbs an act needs (for example canvassing for a vote) are open to anyone, typed or tapped, with or without a
  destiny, and follow every existing rule (deltas, conservation, Nemesis rules).
- Everything is gated at the open version, 51 (`CURATE_V`, `CIRCUIT_V`, `ACTS_V`), so older games are unchanged.

## Layer 1: curated turns (`engine/curator.ts`, `curate()`)

Turns stay turns. After every turn `offerNext` decides what is offered; the curator then looks over the turn's taps and
does three things.

**At least two real options.** Every turn the player can act on offers at least two taps of different kinds. The second
is a real alternative with its own stakes, never filler: "go round the boar" beside "face it for the bounty", "take
Sawfa's job" beside "carry on to Lawi with Eldric", "lend a hand at the fire" beside "the day's work". It is said with a
few words on what it is for ("Or you could: talk to Larallie (she wants the post too)"). When the turn's own offer is a
danger, the second option is the other answer to it (dodge or strike, flee or fight on when the odds allow, eat or
drink). Nothing that would likely get the player killed is ever the alternative.

**Stakes first.** Candidates from the turn's own lines and from the offer hooks are ranked by what they risk or bring:

| Rank | What | Examples |
|---|---|---|
| 1 | Danger | a fight going badly, thirst, a hazard |
| 2 | The act at hand | the act's own step here: canvass, judge, work at the employer, a homecoming |
| 3 | Something to do here | accept, give, free, investigate, a day's work, lend a hand, talk to one of the cast |
| 4 | A journey with a purpose | to a job's place, a hand-in, the act's next town, a cast member with work |
| 5 | The home country | a town of the circuit not visited lately, someone of the cast not met |
| 6 | Filler | a bare step, a sight, examine or take something with no use, ask about the place |

The best candidate goes first; filler drops down the list and is never first while something ranked above it is
possible. A system line's own order is kept when it is a decision (a journey's stop, a situation's ways in, a fight):
the curator only adds to it.

**One line.** All the turn's taps end up on one suggestion line, so two lines never pull different ways. A tip keeps
its own tap, since it teaches the command it names.

**A command taught, when nothing else is real** (Joseph, 2026-12-24). With no real second option, the second tap teaches
a command that fits the moment: the map before a choice of way or a long trip, status when hurt, hungry or tired, the
jobs in hand, the hour at dusk, what people are saying in town, where water lies out in the open. Each is taught less
often once the player has used it. It is an organic tutorial, and its answer can shape the next choice (a look at the
map can decide the way).

## Layer 2: the home circuit (`player.circuit`)

At the start of a tap-through game (in the middle of turn one, once the player stands in their start town), the curator
picks a small home country out of the vast world:

- **Home**: the start town.
- **Towns**: home and up to five more settlements nearest it, within `CIRCUIT_REACH` (26) rooms, each joined by road to
  one already in it (a town across water or rock is no short ride), read from the places index as people's directions
  are. Like any directions, reading the index pins the regions it reads; nothing else is written.
- **The cast**: up to twelve townsfolk of those towns (so a journey to the town finds them), the regions' recurring
  cast first (`castOf`, already drawn). They are who the curator points to for work and set pieces, and a word with one
  of them is offered again each day: people you know, with news since.
- **A rival**: one of the cast, drawn on the player's own `curator` stream and named by what they want (the post, the
  same trade, the same hand, the same square). A rival is a neighbour who wants the same thing the player wants, never
  a foe: nothing they do is about a fight, they rank nobody, and nothing about them changes because the player fought
  anything (Nemesis rules 1 to 4 hold).

Stored on the player once, so it never shifts. Then:

- **Tap suggestions favour the circuit.** (With work in hand, the jobs' own ways lead; more work is pointed to only with
  fewer than two jobs held.) The filler that drove the tour (`towardSomewhere`'s unseen places two regions
  out) keeps to the circuit: the next circuit town with someone unmet or work waiting, in turn, instead of the next
  unseen place outward. People with jobs (`needNear`) and work (`earnHooks`) inside the circuit come before strangers
  outside it.
- **Circuit towns are places to travel to** from anywhere in the home country (a `walkHooks` entry), so going between
  them is one tap and one line ("On the way through Halden Heath you pass ...").
- **Beyond the circuit is an expedition.** The home country is the anchor jobs keep near (the same rule that keeps a
  married lineage player's jobs near home): a job that leads far out of it is said, not tapped. After the first 300
  turns, and then once every 400, one such job may be taken on as an expedition, told as one when it begins. Sights
  past the circuit are offered only a little way out (`SIGHT_RIM`), and when the home country has nothing at all to
  offer (no work waiting, every town seen lately) the wider world opens to wander as it always did, until something
  calls the player back.
- **The circuit is told.** On the first full look at home the player hears of it in one line ("Folk here speak of the
  towns round about: Lawi to the east, Nininia, Woowom ..."), and those towns become known, as being told of them
  always does.

Manual play is untouched: a typed `travel to`, `go`, `ask about` reaches everything it reached before.

## Layer 3: destinies as acts (`systems/acts.ts`, `player.acts`)

Each destiny becomes a campaign of three or four **acts**. An act has:

- a **goal** you can see progress on ("Canvass Tebin's towns before the vote: 2 of 4. Seven days left."),
- a **set piece** when it opens, drawn from the circuit (its court, a workshop, the family, the rival),
- a **setback** once in the act, drawn from what the world already does (an outbreak, a rival's move told as news, a
  storm on a work, a broken link in a supply), never from a fight,
- a **costly choice**: a dear, quicker way through that anyone may take (most exist already: pledge, alms, masterclass,
  apprentice, venture),
- and its **next offer**, which the curator ranks second only to danger.

When an act ends the next one starts at once, so the gaps after a milestone have a goal of their own. The existing
destiny steps stay what they are (the `destiny` command, marks, milestones and rounds still count them); the acts fill
the time between and around them. The acts per destiny, built from what each circuit holds:

| Destiny | Act I | Act II | Act III | Act IV |
|---|---|---|---|---|
| Power | **A name at court**: work for the home realm's people until a first rank | **Rising**: ranks two and three, judging and roles in the realm's towns | **The campaign**: after the stand, canvass each circuit town of the realm, answer the rival's moves, until the vote | **The seat**: hold court, grant petitions, keep the realm's towns |
| Skill | **Taken on**: a way, then days at the circuit's employer of the trade until apprentice | **The bench**: journeyman, with the rival's workshop across the square | **The masterpiece**: work days at the circuit's employers in their hours, a commission, until master | |
| Lineage | **Courtship**: the one courted lives in the circuit; woo on new days, do something for them | **The wedding** | **The household**: homecomings that are scenes, the spouse's want, a neighbour's need, nights at home toward the child | **The heir**: the child grows up near home |
| Wealth | **A roof**: the house, saved for in the circuit | **The road**: the mount, with its price counted | **The fortune**: a hundred besides, counted, from ventures, trade between circuit towns and commissions | |
| Renown | **A tale**: a first deed, told in the square (the boast) | **Told abroad**: deeds of new kinds in each circuit town, each told where it was done | **A name**: the last kinds, the costly alms, songs heard back | |
| Artistry | **The first work** | **A fine hand**: works in each circuit square, field studies | **The masterwork**: the plan's four parts, a commission, the rival's work beside yours | |

Power's campaign has the one new world action: `canvass`, in the square of a town of the realm the player stands for,
once a town and up to four, each adding a point to the stand (written into the stand itself, beside pledges, so the
count stays pure). Lineage's household counts nights slept at home with the spouse.

**After a destiny is fulfilled** the player chooses the next road. The fulfilment scene ends with two taps naming two
destinies not yet reached (the one the player's deeds have gone furthest along first), so "you may achieve wealth, find
it boring, and switch to lineage". Choosing one starts its first act at once. This is the one place `destiny` is
offered as a tap. Typed play can still change destiny at any time.

Every act is reachable by manual play without choosing its destiny: acts only order what is offered; the deeds,
ranks, purchases and works that make the steps are the same for everyone.

## What does not change

- Generation: no new streams that change rooms, people or creatures already drawn. The circuit and the rival are
  drawn on the player's `curator` stream.
- Manual play: every verb, every place, every destiny's steps.
- The Nemesis rules: the rival is a social figure, never a foe; no act reads or changes a creature because of a fight.
- Older games: everything here is gated at v51.

## Testing

- `tests/curator51.test.ts`: two taps nearly every turn in tap play, on one line, stakes before filler; the circuit
  (towns, cast, rival, stable once drawn, inside reach, told once); acts (titles and set pieces for all, the next act at
  once, the road choice after fulfilment); canvassing; typed play still reaches places outside the circuit.
- Short runs: `npm run playtest -- --round <name> --turns 300 --only <two destinies>` on the playtest seed, rotating
  destinies, read against the round 30 design reviews. The numbers to watch: single-tap turns (74%, aim under 35%),
  choice (10%, aim 40%), turns moving (50%, aim under 30%), rooms from home, longest stretch with no act progress.
- A design reviewer scores a short run at each stage's end. A full six-destiny round only when the coordinator agrees.

## Stages

1. Curated turns: two options, stakes first, one line.
2. The home circuit, its cast and rival, circuit journeys and expeditions.
3. Acts for all six destinies, and the road chosen after a fulfilment.

Each stage merges to main when CI passes.

## Phase 2 (after the fun checks)

The first fun checks scored lineage 4 and then 3: the acts' set pieces and setbacks were sentences, and the household act a
count. Phase 2 builds things to play, still only from what the world generates:

1. **Press on.** A lone step is one tap that walks on until there is something to do (systems/onward.ts).
2. **Scenes.** Setups with two or three answers, each changing something: homecomings, the spouse's three-step want,
   quarrels among the cast, the rival met, a job the rival took (systems/scenes.ts).
3. **The rival acts.** About one day in two the rival takes on one of the cast's needs while the player is elsewhere; it is
   found on return, in the asker's words and as a scene in their square.

Lessons stand in for a missing second option, always (Joseph). Measure with short runs: scenes played, moving turns.

## Phase 3 (Joseph, Dec 25: three big changes, built in full, then tested)

1. **Journeys.** Every tapped trip is one tap told in a line or two that stops at most once, for something drawn from the
   way: a beast beside the road (hunt it or leave it), a traveller with a problem. Below ground, `press on` skips empty
   passages to the next room with something in it. In a town, `call on <name>` is the walk and the word in one tap.
   Target: under 15% of turns moving.
2. **Scenes.** Each act's set piece, setback and costly choice is a scene for every destiny, with beats of its own and a
   rival scene (systems/decks.ts). Every answer changes someone or something, and the next visit shows what came of it.
   Target: a scene at least every 15 turns in every destiny.
3. **The cast.** The home country's people want things that move on while the player is away and remember what the player
   did; the rival courts, undercuts, spoils or outbids by destiny; every arrival in the home country has something waiting.

Measured (`npm run tapstats`, 300 turns, three bot seeds per destiny): a scene every 7 to 10 turns, none twice alike; 99 to
100% of arrivals with something waiting; moving 13 to 23% of turns (was 44 to 50%). The rest of the moving share is trips
between the home country's towns, each already one tap: what is left is how much there is to do on arriving, not the way.

### Phase 3b: people come to you, fuller job sites (Joseph: "Build both")

- **Visits**: a `wait` in a town of the home country brings one of its people: someone whose job is done, to collect it
  there; for lineage, the one courted, for a day of courting; else the nearest of the cast with their want's next stage,
  a beat, work to ask about, trouble on the road or news. Each comes again after a while (the collector and the courted once a day), eight a stay. The wait is offered before a walk
  that nothing presses, and the second tap beside something to do here is another thing to do here before a walk away.
- **Job sites**: the place of a job has a scene beside the job: search the ground (keep or return what turns up), ask at
  the nearest door, or set a mark for whoever comes next.
- **Second beats**: help that sees a want through ends on what is offered for it (coin or good will); trouble looked into
  and a walk with the one courted go on a beat further. A long way to a job is one journey, never beside a step.

Measured (300 turns, twelve bot seeds per destiny): moving 8 to 14.6% in every destiny; a scene every 4 to 5 turns, under
one alike a run; 97 to 100% of arrivals with something waiting. Over 1,000 turns moving is 16 to 21%: later on the player
goes out past the home country and below ground more.

## After check 51d (the lineage check after phase 3)

The reviewer's three changes, as built: one visitor an arrival and two at most, only the town's own people unless someone
has a reason to travel (a job to collect, the one courted); each visit or want kind plays once a town, a second neighbour
bringing another; and what is started is finished (culls count kills near the lair and say how many are left, a found
person or a night at home is the first tap, and deep jobs the player won't be led to aren't offered in tap play).
