Closes nothing by number: the tap curator (docs/tap-curator.md), one holistic change to tap-through play (Joseph, 2026-12-24).

- The tap curator: every turn's taps go on one line, ranked by what they risk or bring, with at least two real options of
  different kinds; filler (a bare step, a sight, something to examine) never comes first while something with stakes can.
- The home circuit: the start town and up to five towns within 26 rooms, a dozen of their people as a recurring cast and
  a rival among them. Tap play is led through it: work waiting there before sights, its towns in turn, and the way back
  from outside it. Typed play reaches the whole world as before.
- Destinies as acts: three or four acts per destiny with a goal that counts up, a set piece from the circuit, a setback
  told in the rival's name, a costly choice and an offer of its own; a new act opens as one ends. Power's campaign adds
  `canvass` (a point at the count for each town of the realm spoken in). Nights at home bring lineage's child sooner.
  A fulfilled destiny ends on a choice of the next road, from two taps.
- Tap play holds the way to one of the home country's people with work until they are reached, rather than the nearest
  each turn (it flipped between two towns). A place too far for one journey is no longer stepped toward room by room as
  filler: a journey to the home town stood in longest ago comes first, and only somewhere within six rooms is stepped to.
- The short fix before round 31: lineage's household act counts nights slept at the spouse's home, names their town,
  and offers the way home and sleep from dusk, ahead of a job's way. A command is taught as a second tap twice at most
  (not again once used, unless the first hour's guide still waits for it); a closer look, or another way to go, is the
  second tap first. A trip to a town of the home country already seen is offered only when someone of the cast waits there.
- Tap play, phase 2 (Joseph, Dec 24): with no other viable second option the second tap is always a lesson in a command,
  fit to the moment, unused commands first (the "another way" filler is gone). A lone step is `press on`: the steps the
  game would offer, one after another, in one tap, until there is something to do. Scenes (systems/scenes.ts) play what the
  world already has: a homecoming at the spouse's house, the spouse's want in three steps round the home country, two of the
  cast at odds in a square, the rival met, and a job the rival took on while the player was away (the rival takes on one of
  the cast's needs about one day in two, `rivalPlan`, so it is no longer there to take). Each answer is a `choose` tap that
  changes someone's feelings, a night at home, a want carried forward or a deed told. Courtship leads to the door of the one
  courted, and nights at home and a want done both bring the child sooner.
- Tap play, phase 3 (Joseph, Dec 25: the three changes, built in full before a test):
  - Journeys: a tapped trip is one `travel to` that tells the way in a line and stops at most once, for something drawn
    from the way (a beast beside the road to hunt or leave, a traveller with a problem: lame, lost, thirsty, robbed, with
    news). Three arrivals at the same place in a short while set the trip aside. Below ground, `press on` delves: past
    empty passages to the nearest room with something in it (a creature that fights, something worth a look, the stairs a
    job needs, the job itself), never back into a room already delved. In a town, a step toward someone is `call on`
    them (new verb `meet`): the walk and the word in one tap.
  - Scenes (systems/decks.ts, systems/scenes.ts): every destiny's set piece, setback and costly choice is a scene, with
    two or more beats of its own, a rival scene and scenes any player meets (a want at someone's door, a favour). Every
    answer changes something (how someone feels, a point at a count, coin, a want carried forward, a deed told), and what
    came of it is shown on a later visit (an aftermath), so a scene never comes round with the same result.
  - The cast (systems/cast.ts): the home country's dozen people want things (a mill, a roof, a boat, an orchard, a school, a
    debt, a shop, a match) that move on a stage a day while the player is away, sooner for help (two stages a day at most),
    and once one is done the next begins. Coming into a town of the home country says how its people's wants have gone,
    and whether it was the player's doing or the rival's. The cast greet the player by what they did for them. The rival
    courts the one courted, undercuts prices (a sale fetches less a day), spoils a work, outbids a deal, tells a better
    tale or stands against the player, by destiny.
  - Fold-ins: a step of the spouse's want tried today and not won waits for tomorrow, and says so; a trouble below that
    turned the player back is set aside for good, not offered again.
  - People come to you (phase 3b, Joseph: "Build both"): waiting in a town of the home country brings one of its people,
    with the next stage of their want, work to ask about, trouble seen on the road, news, or, for someone whose job is done,
    to collect it (what was found is handed over there, and the walk back is saved). For lineage, the one courted comes into
    town to find you: a day of courting spent there, with a walk or the market, and a question on the way back. A day
    already spent with them no longer calls the player back from another town. The wait comes before a walk elsewhere that
    nothing presses, and beside something to do here the second tap is another thing to do here before a walk away.
  - Fuller job sites: the place of a job has a scene of its own beside the job (search the ground and keep or return what
    turns up, ask at the nearest door, set a mark for the next to come), drawn by the kind of job.
  - Help that sees a want through to its end finishes on what they offer for it: a share of coin, or more of their good
    will. Trouble looked into and a walk with the one courted have a second beat of their own.
  - A long way to a job is one journey, not a journey beside a step the same way.
  - Measured with `npm run tapstats` (300 turns, twelve bot seeds, six destinies): turns spent moving are 8 to 14.6% in
    every destiny (from 44 to 50%), a scene every 4 to 5 turns, scenes alike under one a run, something waiting on 97 to
    100% of arrivals in the home country. Over 1,000 turns moving rises to 16 to 21% (later turns go further afield).
  - The server's adventurer steps out of a hazard the way the game says leads out, before going back the way it came
    (round trips between two rooms of wild magic killed it four times in one run).
  - A beast beside the way is hunted with `choose hunt`: the step and the first blow in one tap. A delve keeps to a way a
    system's line gives (the way to a key, the way out), and never tries again a way that just refused it.

Fixes from the lineage check after phase 3 (check 51d, Joseph: "Fix these first"):

- A cull counts every one of its kind killed at or near the lair, says how many are still to go, and ends at the last.
- Someone already talked with or called on is offered as a word with them, never as someone not yet met.
- Only a town's own people come by when you wait there, one visitor an arrival and two at most a stay; someone from
  another town comes only with a reason (a job done for them, the one courted).
- Each visit and want plays once a town, and the town's people want different things, so a second neighbour brings
  something else; a few once-only scenes (advice, the cradle, a neighbour's help) play once in all. Four new visits a
  town's people come by with: a gift, a loan, a tale, an errand.
- Home is the spouse's town, and the word won for the spouse's want names the ally who gave it.
- Nothing looks forward to a child once one is born.
- An evening at home offers the night at home first, and a night a step from home counts. Home a while ago, the
  game no longer pulls the player home again by day (it went home, out and home three times in one run).
- Someone found who walks with you is taken home before anything else.
- A first quarrel is never "at it again", and siding with or against your spouse is felt at home.
- A job below ground, offered with no light of your own or past a way already turned back from, is said but not
  offered to take on.
- More for a town's people to bring, each once a town: a letter to write, something to mend, a trip to market, a song,
  and for wealth and lineage a load to carry, a tip, a match, a dance, a supper and a roof. A visitor comes before any
  walk away, and someone with a reason of their own (a job to collect, the one courted) isn't one of a stay's two.
- Below ground, with a locked door's key in hand, a way to the door past something you would likely lose to sets the
  work below aside and leads out (a wealth run went to the door and back for twenty turns).

Visitors who travel, and typed play (Joseph, Dec 25: "make them really travel, and lift the limit to 3"):

- Up to three visitors a stay. A visitor now really comes: word reaches them, they set out from where they live and
  take the time the walk takes, find you if you are still in the town, and walk home after. While on the way, with you
  or walking home, they aren't at home; while with you they are in your room. Nobody more than about an hour and a half
  away is asked.
- Typed play meets the same as tapped play: a wait worded any way ("z", "wait a while") brings a visitor, talking to
  someone however it is put counts as meeting them, sleeping at home counts however it is typed, and a scene's answer
  that is a real command counts however it is worded.

The slips of check 51e:

- A scene let pass with a wait no longer keeps visitors away; before, one unanswered scene left a room "busy" and every
  wait there came to nothing.
- Someone on their way to find the player is never walked to at home, and their house says they have gone out to find
  you. Beside waiting for them, the second tap is never a walk away.
- After dodging or bracing, the fight's answer is a blow, so a fight is never dodged or braced turn after turn.
- A trap's sign is never left out as said already, and pressing on stops short of a room with a set trap, so the warning
  shows before the step (Tamwyn's Shaft's steam jet).
- Helping someone with what they want is told as that work, in words that change from one time to the next.

### The storyteller (opt-in, generator v51)

- `storyteller on` turns on a storyteller that paces what comes a tapping player's way: one tension number, and one
  chooser that spaces the scenes, visitors, trip stops and setbacks the systems already bring (quiet, build, peak,
  release). Off until typed, and off, play is as it was. It only orders what normal play brings.
- With it on: a scene's answers come in a drawn order, an answer that takes time tires you, easy prey stops a trip only
  when it is worth something, each act's setback comes as its trouble builds and each finished act has a climax scene,
  and a stalled destiny presses the way to earn or to the work taken on.
- `npm run story` plays each destiny with it off and on, on the same seeds, and reports both side by side; `playtest`
  takes `--story on|off|ab`.
- With the storyteller on, tension now rises over a run's stretches and falls away after each peak, fights by the way
  come back now and then, visitors and scenes that help the destiny along aren't held back, and no one kind of visitor
  crowds the rest. `npm run story` also counts the stretch with no step toward the next road once a destiny is reached.

### Check 51f: the storyteller run's slips (closes #263)

- A scene or a trip's stop that was offered is answered: in the dark, and after midnight. No beast stops a trip in the dark.
- A night at home counts only when slept, and home at night is offered only to someone tired enough to sleep.
- The second tap never teaches a command used or taught in the last eight turns.
- An escort's way isn't set aside for a creature fled from far off, and the home circuit doesn't pull away someone leading.
- Someone on a long way to find you is waited for, and the wait says how far off they are.
- At a cull's empty lair, the tracks of one of its kind nearby are followed before the lair is waited at.
- "Ask about this place" is offered only where the answer would be news (#263), and a keeper's wares once in 30 turns.
- The way up and home waits while another job below in the same region is gone down for.
- "Call on" is offered only for someone who lives in the town you are in; renown points only to a need you could take on
  now, not one another has taken; a scene begun with the one you court is played out first.
- The scene shown last is the one an answer goes to; a boast is offered only when a tale can be told today; a bounty's tip
  isn't a tap to collect it before the kill; while someone is on their way to find you, no journey away is offered.
