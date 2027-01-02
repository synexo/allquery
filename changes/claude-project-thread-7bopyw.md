Closes #117, #174, #240, #297, #299, #301, #304, #308, #341, #352, #394, #355, #398, #399, #400, #401, #402, #403, #405, #406, #407, #408, #409, #410, #411, #412, #413, #414, #450, #453, #454, #451, #452, #455.

- Everyone the player has talked to is remembered, not only the last forty, so "people you haven't met yet" never names
  someone already met (#398).
- A vehicle out of fuel with nothing to feed it, once left behind, is never offered to ride again (#400).
- On a mount, `travel to my house` (or any place the game's ways name in full) goes there as on foot with the mount
  along, never to an abandoned cabin whose name holds one of its words (#401).
- A captive whose captors fall in the fight in the room where they held them comes away at once, freed by force; a
  captor who walks out leaves the empty-camp choice shown again (#405).
- Rest and sleep aren't offered when something that fights comes into the room as the hour turns, within twenty world
  minutes, so the tap isn't refused with "Not with danger this close" (#174).
- A cure job's way to a shop or town that sells a cure is shown as far as a cure was looked for when it was taken, and the
  job ends, with nobody let down, once the asker is well again on their own (sickness is drawn day by day) (#406).
- A journey stops once, and says why, before it crosses by road into a realm whose guards would take something carried;
  going on after that crosses (#407).
- A keeper about to shut for the night isn't offered as a tap to trade with, and their wares say they are putting things
  away (#412).
- Work in another town is pointed to only when someone there will still be at work when the player gets there, by the
  walk's length, not only now (#399).
- Beside a beast that would meet a bounty, in a fight the player should win, the attack is the first tap, ranked as work in
  hand (#403).
- On a day already spent with the one courted, their town is no aim to go on toward, where the home country has them come
  to the player instead (#409).
- Already far from home, a married player is offered a job a short walk from where they stand; jobs that would carry them
  further away are still turned down (#410).
- Petitioners call a ruler back to the hall only from within a day's journey of it, and not while a job is about to run
  out (#352).
- A crafted thing of the best quality (a bandage) is craft in the journal, never artistry's named masterwork, which only a
  work composed in a square makes (toward #304).
- Small slips (#355): what guards seize at a border is taken out of hand too, so the weapon law never slings a sword the
  player no longer has; a raider's arrival no longer taps `look` for pressing on; what is in hand, worn or the only light
  is handed over for a need last; and dry food (a nutrient cube) is never offered for thirst.
- Wealth counts on after the mount: "You have X of the 100 you want besides your home and your mount", and the buy offer
  after the house keeps to the cheapest mount the count names and says what it would leave (toward #402).
- A lone step into a room the game just warned of a trap in stays a step, said as going in on your guard, and is never
  pressed on blind (toward #297).
- The server can run its world from a fixed date (`ALLQUERY_CLOCK_FROM`, server/clock.ts), and the server tests do, so the
  real date's outbreaks never reach a test's world (#240).
- A "travel to X around the Y" tap names the place in full ("sawfa's trouble", "riatan's home"), never a stray word of it,
  unless a word of the name is a way to go (toward #412).
- A keeper's wares say which ware would do for a job of the player's still to be found, and offer it first (#413).
- A cull whose quarry the size-up calls one that would surely kill you is set aside for a while, wherever it roams, rather
  than walked back to (#308).

- On a cull's tracks near its lair, the trail is followed: the job's way and journeys no longer lead back to the empty
  lair, and the tracks followed are ones a route reaches (#299).
- A step toward a place whose next room is left out as unsafe searches the way round it and keeps it, and a place that
  is itself left out (the room just fled) is offered no way at all (#299).
- Calling on one of the home country's people counts as seeing them that day (#299).
- People point to a neighbour's need, and offer it, only when it could be taken on: not one the rival took, and not one
  with too little time; someone here with a need not yet heard is talked to first (#299).
- The bounty's quarry gone to is the nearest fair one, and one of its kind here, fair to fight, is fought first (#299).
- The destiny's way to work taken on goes only to work taken on, not to the house (#299).
- A journey that couldn't move and stopped with a choice says only the choice, not also that there is no way on (#412).
- Seeking power with a rank held in a realm, work outside it is said but not tapped, since its court wouldn't count it;
  at the top rank, the choosing that decides is said with its day (#341).
- Wealth names a home as its next step until one is had (#402).
- A journey never stops "to get its bearings": one a few rooms short of its place, or on ground that hurts, goes on to it,
  and one stopped by what happened on the way says only that (#394).
- Border guards searching for strong drink no longer take water, brews or medicine, and a walk no longer stops at the
  border over a water bottle (#394).
- Each Renown step names the deed whose song brought it, and when two come at once, each names its own (#408).
- A boast tells the tale it was offered for, one of a kind not sung of yet when there is one (#408, #310).
- In a Renown drift, the director offers a tale of a kind not sung of yet, here or in a town near where it isn't sung yet:
  the one way to a song within a day (#408).
- After bracing, a big move shown (an aimed bite) is still dodged, not struck into.
- Below ground, a trap's warning is forgotten once the trap is disarmed or set off, and with nothing new left the way up
  is the step taken, on your guard past a warning, rather than a stroll round rooms already walked (#414).
- In worlds begun from this version, a region whose name is the same as, or a letter or two from, a neighbour's with the
  same word ("Zelmere Mere" beside "Zelmore Mere") gets another name; older worlds keep every name they have (#117).
- The run checks report story evidence: the longest stretches between story beats (a scene offered, a destiny step, a new
  act) and the named people met three times or more (part of #432).
- Landmarks have a use: news at a stone well with nobody about, old words on standing stones that tell a piece of the
  world's deep history, something left in a cabin, someone by a hermit's fire, a climb up a tower or great tree, a god at
  a shrine. A sight is offered only when it holds something for the player now, and the offer says what (part of #432).
- A masterwork is rare and named: it needs its whole plan in the work itself and a good day's hand, a near miss keeps
  the study and says so, and its name is in its form's own style ("The Ballad of the Heron", "Lines on the Lakeshore").
  A rough or fine work says so in the square, and the last job done for someone is a subject for a work (part of #432).
- A trade can be practised anywhere out of town, once a day in each region (`ply`); every job is practice in the skill it
  tests; each rank in a trade is a trial that the one you work for sets and judges another day, and the journal names
  them; the wage follows the rank held, a quarter more from journeyman on. Tired at your own house, its bed comes first
  (part of #432).
- Freight is trade you can follow: loading a crate names the known town nearby that would pay most for it and how much
  more than it cost, unloading says what the run made, a profitable run and a crate's best buyer are offered as other
  ways on, and in a town that would take a crate, unloading it is offered as a way to earn (part of #432).
- Fights use the ground and what you carry: dodging a charge with cover to hand (a tree, a boulder, a doorway) puts the
  cover between you and leaves the creature wider open; something small thrown as it gathers for a big move spoils it;
  and while it circles, backing off (`back off`) costs no free blow, which is the offer when badly hurt (part of #432).
- Fun across 5,000 turns, change 1: visitors who set out now arrive after a destiny's road is shown (closes #450), errands
  of one kind give way to another after three in a row, easy prey stops a trip once in a while, and a journey's first step
  isn't back into the room just left.
- Fun across 5,000 turns, changes 2 to 5: the home country grows by a town now and then; a town's square shows what its
  people got done; the one you married calls your children yours, and people who know you ask after your aim as people
  who know it (closes #453); a road's steps already met by the way come one at a time (closes #454); once every destiny is reached,
  chapters go on naming aims from what you have built; you can pay for a neighbour's work (`fund`); and lore, finished
  work and the sword sling are said less often.
- While sick, no way, step or journey leads into a town shut against the sickness, and routes go round it (closes #452);
  out of fuel, "type refuel" is said only with fuel in the pack, and the refusal names what it takes as "or" (closes #451);
  a way round one creature goes round each further one it would stop for when it can, and a walk's closing line comes
  before the choice it leaves (closes #455).
- The steps of a destiny taken up after another is reached come one at a time even once the next road is chosen, as tap
  play always does (the fix for #454 didn't fire then).
- Stakes that rise (toward a 10 over 5,000 turns, item 1): a realm where you hold a rank meets troubles (famine, flood,
  bandits, sickness, a feud) that call on you to `aid` its towns, a town a day; the need grows with rank and with each
  trouble weathered; seen through it is service the courts count, left unmet it is talked of. In the home country, coin
  raises great works (`raise well`, school, granary, bridge, hall, road) that stand in the square and help against the
  trouble they answer.
- Help that comes back (item 2): help that cost you something, and jobs done, are returned days later in that person's
  town, in the way your aim can use (coin, a good word, a word with the one you court, a meal by the fire).
- The story sends you below (item 3): in the middle game a town talks of the nearest dungeon's hoard, and the way there,
  down and along each level to the hoard is offered; badly hurt, the way up.
- Scenes that move on (item 4): six more kinds of want for the home country's people (a well, a forge, a feast, a herd,
  a healer, settled bounds).
- The family as people (item 5): a child at home wants your time (`play with <child>`), a grown child close to you comes
  along for a few days (`take along <child>`) and gets talking in the towns on the way, and a grown heir sends word of
  what they did while you were away.
- Less said again (item 6): a trap's sign down below is said from the surface on a look, when there is a reason to go
  down, or once in a while; a wait after a wait says nothing of its own.
- News that comes to you (item 7): word of the home country's people's wants in other towns comes to the town you are
  in, so it isn't a journey across the country to hear it.

- Toward a 10 over 5,000 turns, the second plan. Real ways to help with a want at its door: an hour's help, paying for what they need, the whole day (twice as far, and
  tiring) or keeping your strength for your own road. The one that suits how you stand is offered first.
- Ruling is the late game: a realm you rule meets a trouble most of its two-day spans, and a great work raised in a town
  you rule is paid half from the treasury.
- Fights worth having: easy prey stops a trip only for the hungry or someone carrying no food, else once in 300 turns;
  a delve goes on past a lair you would surely beat.
- The last repeats: the purse is said again only when it moved a tenth or a while has passed; a trap's sign below is
  said once a room from the surface; news no longer sends you to a town (it comes to you); a creature's size-up is said
  once in a while.
- The family: an older child wants other things; a grown heir tells you what they did when you are home, and helps the
  home town's people with their work.
- The year's own scenes: harvest, winter fuel, sowing and the summer fair in their seasons, and a stranger and a lost
  child at any time.
- Round 33, testing: a fork test (`npm run fork`) that plays each answer of a choice and reports what differs, and a blind
  scoring kit (`npm run blind`) so runs are scored by a fresh reader who never sees an earlier score.
- Round 33, consequences that land: help with a want can fail, paying earns less warmth and no favour, holding back lets
  the rival take the want up, the rival's doings read what they think of you, a town's mood is said in its square and read
  by canvassing, and judging your own spouse costs their regard or the town's.
- Round 33, people who remember: quarrels and debts between neighbours are scenes you can step into, told as settled
  afterwards; the grown heir's question has answers that shape their word; the one you married speaks of what happened.
- Round 33's bugs: waiting for ever below when every way is warned of, a tired mount refusing for hundreds of turns, a
  grave below never offered back, a hoard's chest never offered, elected the moment you stand, crowned mid fight, a
  newborn offered for apprenticeship.
- Round 33, after the blind score: the way up below never starts with a step into a room you would surely lose in, no rest
  is offered to mend while hunger or thirst would cut it short, and a child may be apprenticed from three days old.
- Round 33, second blind score: no offer to propose to a ruler's heir while married, and a famine's aid offered only when
  the grain can be paid for.
- Round 34, a late spine: a threat from an undelved dungeon grows toward home by stages; rally the towns (their mood
  decides), shelter home, or go down to its source and end it at the hoard; ignored, it ends in loss.
- Round 34, danger with teeth: a bad fight leaves a wound that only sleep, medicine or healing closes; sure kills of easy
  prey no longer stop trips; towns post a harder bounty; fighting bare-handed is said; disarms can fail deeper down.
- Round 34, a welcome back: after a break a short card says what happened and offers one way on, and jobs taken on wait.
- Round 34, testing: a second tap-only bot, the chooser (`--bot chooser`), that doesn't always take the first tap.
- Round 34's slips: no waiting for ever when cornered below, no going out into the dark again and again from a lit town,
  no stair walked down and up for a delve set aside, and a spouse who is also the rival no longer takes up your work.
- The core loop, items 1 and 5: a day with a shape (each morning in the home country, two or three things the day could
  hold; the one picked leads the day, visitors hold off while its place lies elsewhere, and the evening says how it went)
  and a novelty budget (the day's choices in the order of what was picked and seen least lately, the way out first when
  home has little new). A dead end below held by something that would likely win is rested in and then left, not paced.
- The core loop, items 2 to 4: a want's middle is a turning point and its last stage a crisis, with choices that make its
  ending likelier; the ending can fail, changes the town (cheaper wares or warmer people), and the next want follows from
  it. A holding of your own grows from a garden to a workshop with a hired hand to a stall in the square, costs coin,
  brings in coin each day and has problems to answer. Between towns of the home country a journey is one tap; now and
  then someone sends you to a town past it, with two stops on the way and a scene at the end.
- Round 36's slips: the odds of something not yet at you are of the fight after the blow it would likely strike as you
  come in, so a delve no longer presses on into such a room badly hurt; after a dodge, a big move shown that would leave
  you badly hurt is dodged again rather than struck into (two deaths in round 36); and below ground `head back` takes the
  way up and out in one tap, offered beside pressing on in place of a lesson.
- Content and travel round, step 1: a traveller on the road within eight rooms is met on a trip, not only one within
  two, and after a beast stopped a trip the next stop looks for a traveller first. A 5,000-turn lineage run met 27
  travellers to 50 beasts (about 10 to 62 before).
- Content and travel round, step 2: expeditions come every three days and go first to a town of a genre not yet met, up
  to 72 rooms out, and the home country grows first toward a town of a genre it lacks. A 5,000-turn lineage run stood in
  towns of 13 genres (8 before) and walked 57 regions (42), with no deaths.
- Content and travel round, step 3: a want's turning point and its crisis are each drawn from ten (nine new of each, with
  their own answers), with setups for all fourteen kinds of want and endings that echo the crisis: 689 new lines.
- With a home country, the power road's first rank is sought in the realm the home country lies in, not at a court far
  off on an errand (a 5,000-turn run took ranks in a far realm and made no step toward ruling for about 2,950 turns).
- Below ground the way to the stairs keeps out of rooms you would be turned from (a 5,000-turn run pressed on between two
  rooms of a sea cave for 410 turns); four journeys between the same two places in turn are set aside for the day; a
  visitor's turning point names the neighbour it brings in; press on no longer climbs out when only an alternative beside
  it said "the way up".
- Content and travel round, step 4: ties between the cast come in twelve kinds (rival, debt, envy, feud, fondness,
  mentor, partners, lent, secret, slight, kin, wager), each with ten scenes of its own: 117 new scenes and 1,192 lines.
  Worlds begun before keep their three kinds, since their ties may have been spoken of.
- Content and travel round, step 5: forty quarrels to judge (36 new), each with a verdict of its own for either side.
- The content round, step 6: traps ten times over. A hundred and twenty new traps (packs/traps/v51.json), forty-five that
  can lie in any world's dark and five more of each genre's own. In regions drawn at v51 a trap is as likely to be in a
  room as before, and which one it is is drawn among every trap that fits, so the dark holds far more kinds without more
  harm (`TRAPS_V`, `trapOf` in systems/society.ts).
- The content round's second check: a toll an empty purse can't pay is waved through and no longer counts as a crime
  (a run's realm hated the player from its first toll, and the power road stalled for 2,800 turns). A court that would
  raise the player but for its people's opinion says a bounty would mend it, and the power road offers one where the
  realm values it (`WAVED_V` in systems/finance.ts, `MEND_V` and `bountyWorth` in systems/quests.ts, `mendWay` in
  systems/destiny.ts).
- The content round, step 7: creatures in cousins. Fifty-seven new creatures (two for each beast every world shares, one
  for each genre's own), each with its own picture. A cousin fights as the creature it is like and stands in for some of
  its lairs in places drawn at v51, so there are as many creatures as before, of the same strength (`KIN_V`, `kinOf` in
  engine/creatures.ts).
- The content round's second check: a journey whose first step has something in it is still offered when there is a way
  round it, and stops with the choice of going round or facing it (a lost child was led 170 turns away from home while a
  shore crab beside the way kept the journey home from being offered; `ROUND_HALT_V` in systems/transport.ts).
- Fun recovery: from the second step of the content round on, a 5,000-turn run never reached the power destiny, so the
  last 2,800 turns had nothing to climb toward. The home realm frowned on generosity and heard of every kind act in the
  town scenes; its view sat at -10 however many bounties came in. What a faction holds against one kind of deed now
  pulls its view down at most two (`GRUDGE_V` in engine/rumours.ts), and the court's word on standing is said once a
  world day, not after every job (it was said 187 times).
  A married player seeks rank first in a realm of the home country that chooses its rulers: the home realm's throne
  passed by birth, so a run took three ranks there and could go no further. With both, two 5,000-turn lineage runs
  reach the power destiny and rule from turn 3133, all six destinies in each. Scorers are now also asked what the fun
  would be if they played it themselves (`PLAYED_Q` in tools/blind.ts).
- Round 41's slips: a day at home walks to the spouse's town by name, not `travel to home` ("You are already there" away
  from them); a plural thing in a scene's words takes a plural verb and a sentence it begins starts with a capital
  (`fillTold` in engine/text.ts: "the bounds come on", "on your word. The feast leaps ahead"); a realm's trouble says
  "one more day", not "1 more days"; the automatic checks count press on and a step on the diagonal as a move, so press
  on going back and forth between two rooms is found.
- The content round, step 9: more ways to say the 73 lines a long game says most (someone coming to find you, someone
  on their way, the offer to wait in town, a visitor's opening, how a neighbour's plan looks, the holding, and the
  townsfolk's news of their plans): 250 new wordings, one drawn each telling (`WORDS_V`, `wordings` in systems/cast.ts).
