# Changelog

Newest first. Every generator version gets a heading of the form `## Generator vN`; a test checks this.
Engine changes that do not change what the world generates go under **Unreleased engine**.

## Generator v50

Fixes for fun round 29: journeys that get somewhere, swaps that wait, the director in step with jobs, lineage after the wedding, purchases, the travelogue

Part of #351 (the count toward a mount; the ride after buying came with #362).

- After the house, the wealth destiny says how far the purse is from a mount and 100 besides ("You have 70 of the 155
  a mount and 100 besides would take"), with each "Next:" line and on the work offer, as the house's count does
  before it. The price is the cheapest mount sold in a town seen, kept once noted so the sum holds still as you move.
- Once the purse covers it, the way to that town is the offer ("You have enough for a camel and 100 besides, and
  Haeheim sells them").

Closes #342.

- At a creature's told spring, charge or shot, a fight going your way offers `dodge` again (and `brace` where it is the
  answer): the answer had been taken off the turn as not a fight move, and `flee` offered in its place. In 1,000-turn
  tap-only runs of all six destinies, the player dodged 132 times (from 4) and fled 20 times (from 82); deaths fell from
  3 to 0, power was fulfilled at turn 685 (from 959) and wealth at 630 (from 687), while renown came at 793 (from 733).
- With a dodge or a brace offered in a fight, nothing else is offered beside it, as with an attack.
- A storm's dark by day or at dawn holds back a trouble's way, as the night does, so the way to a lit town is the one
  walk offered.
- At a full hand, the tap to keep on with a journey is never one to the town the player already stands in.

Round 29 lineage review (fun-wins queue 4): lineage after the wedding.

- A married player whose aim is a household keeps near home. Someone asking for help whose job lies more than 32 rooms
  from home says it would take you far from home, and taking it on is no longer the tap (`accept` still takes it on).
  People point only to neighbours whose jobs lie near home, and a journey doesn't stop for someone whose job lies far
  from it.
- The pacing director gives a married lineage player a family aim: far from home, the way home ("Riatan is at home in
  Sabawbrook, and a while there would do you both good"); near home, a world event in the home town or a neighbour with
  work. Home is a place to travel to while it is the aim.
- A person the director holds to is reached at their room, so the hold is let go there and not only when its presses run out.
- A journey that came to its place isn't offered again after a step on ("You were on your way to home" just after
  arriving).

Closes #340.

- The pacing director and a job's way no longer take turns between two rooms. Two steps taken in turn are set aside
  after four steps, not six; the director holds one place until it is reached, and stands down at night (when work and
  teaching are shut) and while a job is within a day of running out. In 1,000-turn tap-only runs, back-and-forth
  stretches fell from 10 to 5 across the six destinies; artistry was fulfilled at turn 401 (from 832), wealth at 687
  (from 907) and power at 959 (not fulfilled before), while renown came at 733 (from 612) and skill took one step fewer.

Toward #221 (an empty camp).

- A captive found with the captors out is a choice instead of a walk away: cut them loose and go now, or, with captors who keep records, go through their things first for the ledger, which takes a while and is cut short if the captors are on their way back.


Closes #346.

- Coin, a tool kept for use, or food is never offered as what meets a need: no repair kit for the sick, no merit token for a circuit, no ration pack for a machine. Offered by hand, it is handed back.
- Accepting takes on the need just stated; if another has come up since, the asker says things have moved on instead of handing over a different job.


Closes #345.

- Someone asking for help offers the job as a tap only with time to spare: three times the way there and back, plus the trips for jobs already taken on that run out sooner. A job with time for the way but none to spare says so, and can still be taken on by typing accept.


Closes #157.

- A cure job with no cure in hand and no shop seen selling one shows the way to the nearest town you know of where a keeper sells a cure for the sickness. When nobody near does, the person asking says so and the job isn't offered as a tap.


Toward #308 (the artistry and renown parts).

- With a full hand of jobs on a journey, keeping on is the only tap; taking a new job instead of one held is said with its cost but never left as the tap when the journey drops out.
- A job named after someone's name loses its article: "You give up Naidai's parcel to smuggle."


Closes #307.

- A trouble below whose way down lies in dangerous ground is set aside for a while and said once, not walked into and led out of again.
- Below ground with every way on warned of, the way up is said as a way out ("leave it for now"), never "if you go on, go carefully: go up", and the trouble below is set aside for a while.


Toward #355 (the quests slips).

- A watch's warning given at the house says it lies right here, not the way to the lair.
- "You already have N jobs on your hands" counts every job held, as the job list does.
- A parcel or letter carried for a job that is given up or runs out goes back to the one who gave it, and is never left in the pack to be sold or used as a part.


Closes #256.

- The way to a locked door's key goes along the level on the near side of the door, never back to the door itself, and a job's way past the door waits while no key is carried.
- A key that lies past something you would likely lose to sets the job below aside, says why once, and offers a safe way out.

Closes #349.

- A bounty's quarry that would surely kill the player is told of at the poster but not walked to, and the way goes to
  one of its kind it is fair to fight, so the step no longer flips between two of them (`QUARRY_FAIR_V`). A job only
  left to hand in comes before a bounty for the wealth destiny.

Toward #297 and #299.

- With every way from a room one the game warned of, the stroll goes "carefully" only into a room where nothing would
  likely win (odds of 0.45 or more); with every way like that, it waits (`SAFEST_V`). Round 29 was sent south into a
  bear's room, then told to step back out, again and again. A flight never runs into a room the game warned of a trap in.
- On the surface, a cave mouth just come up from no longer sends the player to "the way down you found" next door, which
  was the same one (`STAIRS_BELOW_V`; round 29 stepped south and north between them twelve times). And keeping on to a
  journey's town isn't offered once the journey has come to it.

Closes #348.

- Stepping in to face a creature a journey stopped for makes the fight the offer, with its odds ("You have come to face
  the clockwork hound. You could try: attack clockwork hound (you should win)."), never the way on past it (`FACE_V`).

Toward #301 (an escort whose walk gave up is still left until a walk from elsewhere tries again).

- Someone walking with you to where they are going leads. Their way is offered before courting, a day's work, another
  job or a sight, and before a job that runs out sooner (`LEAD_V`). Round 29 took on two more jobs and strolled west with
  an escort to Vehase waiting. In the same run on this branch, the escort is delivered at once.

Toward #301 (a test only).

- `tests/lead50.test.ts` checks that an escort whose way is parked doesn't hold up another job's way. A review of #391
  found this case at an earlier commit of that PR; the code that merged doesn't have it, and the test keeps it that way.

Closes #353.

- A size-up said earlier in a turn, and said again as it stands now, is not said a second time when it comes out the same
  as the room's own size-up later in the turn (`SIZE_ONCE_V`). Round 29 said "The goblin looks easy prey for you." twice
  when a journey stopped for a creature.

Closes #347.

- A journey among the other ways on goes only to a place the player knows now. Looking for those ways can teach a place,
  and that is put back afterwards, so round 29 offered "travel to risill (a town)" and travel then knew of no Risill. No
  `travel to` that travel wouldn't find is offered at all (`FOUND_V`, `KNOWN_V`).
- Of several things alike, the one whose whole name is the words is the one meant (`EXACT_V`), and a sale is offered only
  by a name the sale finds: "sell rune blade" beside an old and a slender rune blade was refused three times.

Closes #344.

- A journey of 20 rooms or more names the country it went through, besides where it set out and where it ends: "On the
  way through Corby Fen and Rosden Wood you pass a cave mouth." or "Your way goes through Vareby Downs." No stop and no
  tap (`ROAD_LOG_V`).

Closes #354.

- Below ground with a job's thing in hand, a step along the level toward the way up says that the way up goes that way
  ("the way up goes west from here"), so it never reads as a step the wrong way (`UP_WAY_V`). Round 29's checks counted
  these as wrong ways in four of six runs.

Toward #312 (the small slips in words; two suggestions that pull apart are left for a fix of their own).

- Home is gone to, never "to home" ("come home at last", "on your way home"); "one more job", not "1 more jobs"; "them"
  for a pair worn ("the goggles and aren't wearing them"); and one of a coin is singular ("a toll of 1 Nelelaeae time
  credit") (`WORDS50_V`).
- A nutrient cube, a ration pack, a pie slice, a strip of jerky and a bowl of noodles are counted, never "some pale
  nutrient cube", for things drawn at 50 or later (`COUNTED_V`).

No journey back and forth (#338; version 50).

- **Journeys** never step straight back into the room they just left; another way on is taken, and with none the trip
  stops and says so (round 29 walked west and east 72 times between a room and one beside a deadly one).
- **A journey that comes back to where it set out** is set aside for now and said plainly ("You can't find a way on to
  Vehase from here, not for now."), never told as a walk.

Purchases change play, part one: what you ride (#351; version 50).

- **A mount or vehicle just bought** is ridden at once: its tap is the turn's own, whatever else the turn offers
  (round 29's camel was bought as the destiny was fulfilled, the road's step took the turn, and it was never ridden).
- **A land mount or vehicle of yours here** is offered before a long journey on foot ("Your camel is here, and it is a
  long way to Vehase.").
- **The first ride on it** says what it saved ("On foot that would have been 14 rooms of walking...").

Purchases change play, part two: the house (version 50).

- **A house of yours** is a place to sleep and mend: a night in your own bed heals you whole.
- **Tired** within a journey of it (24 rooms), or **badly hurt** within reach of it (12 rooms), the way there is offered
  ("Your house in Xazaz is 9 rooms off, and a night in your own bed would mend you.").
- **The first time you stand in it** is told as a scene, and goes in the journal.

The way back to your grave (#151; version 50).

- **Your grave a few rooms off** (up to 8) with things still in it is offered the way back to, not only on its own square
  ("Your grave is near, with what you carried in it."), once the place you fell is safe to go back to.

A full hand passes people in trouble (#339; version 50).

- **Journeys** with four jobs or more already taken on don't stop for someone in trouble; stopping only led a player who
  taps to give up a job for the stranger's (round 29: 46 jobs given up across six runs, against 14).
- **An asker met with a full hand** is said to be one you could leave for someone else, first; giving up another job for
  theirs is said with its cost ("abandon ...") but never offered as the tap, and a job taken less than 20 turns ago is
  never the one named (`LEAVE_IT_V`, `SWAP_WAIT` in systems/quests.ts).
- **A journey stopped by something deadly** with no way round sets the step into it aside, so no other way-shower taps it.

No stop for what you already carry (version 50).

- **A journey** no longer stops for a find of a kind already carried, a light when you carry one, or a weapon no better
  than the best you carry (round 29 stopped for six rusty crude blades with one in hand, four lanterns after one was bought).
- **A way out of a hazard on the surface** keeps to the surface when it can, instead of going down into a cave below
  (a tapper went down out of the cold, was led up out of the cave, and went down again for 300 turns).

The health line as the turn ends (#160; version 50).

- **A health line said during a turn** (after a sleep or a rest) gives the health as the turn ends, so the mend offer
  under it never names one more ("Health 14 of 28" and then "health 15 of 28" in round 29).

No journey into a hazard at a sight (#311; version 50).

- **A sight whose room hurts now** (killing wind, bitter cold, radiation) is never the walk offered.
- **A journey to one** stops short of it on safe ground and says why ("The standing stones of Belanton Barrens is just
  ahead, but the bitter cold there would hurt you, so you stop short of it."); a trouble's place or a home is still
  walked into.
- **At a full hand**, keeping on is offered beside giving a job up only while the journey can still be taken; a journey
  set aside leaves the choice said but not tapped, so giving a job up is never the only tap (#339).

Journeys that read like journeys (version 50).

- **A long journey** says in one line what it passed, without stopping for any of it: "On the way you pass a cave mouth,
  a great tree and the streets of Tokrikplex." (towns gone through and sights by the way, at most three).

A sickness that passes on its own says so (#306; version 50).

- **Sick with no cure in reach**, once a day it is said when the sickness should pass, with rest to ease it ("You are
  sick with the grey cough, and you have no cure for it. It should pass on its own in about 4 days."). A cure carried,
  sold here or sold in a town near still comes first.
- **Waking**: the healers never bring a player back somewhere with no way on (a tapper woke in a town ringed by deep water
  and stood there for the rest of the run).

A torch and the dark (#350; version 50).

- **In the dark** with something to light and a way to light it, lighting it is the first tap.
- **A torch with nothing to light it** makes a tinderbox the light a shop offers you after dark.
- **In a town after dark** with no light of your own and no lit street to go on to, the night is waited out there
  (sleep, or wait), not walked out into and back from (round 29 did it seven times in a one-square town).
- **A job is never offered your only light** (round 29 gave its only lantern to a repair job, then went dark).

## Generator v49

Fixes for fun round 28: the pacing director, journeys that stop only for real decisions, tired mounts led on foot, jobs that fit the time

Toward #319 (step 2).

- A destiny's beat acts as well as speaks, for power and renown: on its turn, a world event's role here is offered first
  (relief after a disaster, tending the sick, a feast), and with no job taken on, someone near with work is pointed to,
  said with what the work brings the aim (service a court counts, a tale people tell). The way to them stays shown, and
  one journey takes the player there. A drift whose destiny has nothing to offer falls back on the same set piece.
- A step a hook keeps offering (a job's way past something that fights) is no longer offered once it has refused from
  that room: one 1,000-turn run tapped "go south" into a locked door 740 times.

- A book of power carried with a spell still to learn is offered among the other ways on in the middle game (`learn from <book>`; a kind tried in vain isn't offered again for a long while), and is never used up as paper for a work while it can still teach (version 48). Part of #259: the give-first and cure-job parts are for quests.

Closes #302 (in part: the way to court and the step's terms; the court line after a job is quests').

- A power destiny gives up the way to a court only when journeys toward it gain nothing on where they set out from,
  not on the nearest the player ever stood, so a job far off no longer makes every journey back count as no nearer
  (`COURT_GAIN_V`). A court given up is sought again once the player stands a good deal nearer than where it was
  given up (`COURT_NEARER`).
- A court being sought is offered only while it would still see the player, in the words it would say, never "can
  raise you now" when standing has fallen short.
- The next step's terms ("a third rank: ... needs standing ... and service ...") name the realm climbed, where the
  highest rank is held, with standing as its court weighs it, wherever the player stands.

Toward #319 (step 1 of the pacing director).

- **A pacing director**: after 80 turns in the middle game with no step toward the destiny aimed at, the destiny's own
  offer is the turn's one tap, said with the aim ("It has been a while since anything brought you nearer to your aim,
  to ..."), before the jobs' ways, sights and journeys the systems offer. It never takes over something to do here (a
  find on the way, someone to talk to, a job to take, a fight), a fight or a hunt, someone hurt or ill, the dark, or
  danger; and it presses at most 24 times in one drift before keeping quiet again. In 1,000-turn tap-only runs the skill
  run took four steps instead of three (longest stretch with no step 511 turns, from 643), and the wealth run's longest
  stretch fell from 548 to 341 turns; the other destinies were unchanged.

Toward #319 (step 3).

- Someone asking for help says how long the job has left ("It has to be done within about 3 days."). A job that would
  run out before its place could be reached and its asker come back to says so ("too little time to get there and
  back") and isn't offered as a tap; typed, `accept` still takes it on.

- Out of town too, in the middle game, the game's offer comes with up to two other kinds of step beside it, each with a few words on what it is for ("travel to hock (a day's wage)", "wait (let time pass)"). Looking for them leaves the player's notes as they were, so a player who only taps goes the same way (version 48). Part of #219: taking the only sensible step without asking isn't done yet.

Toward #221 (negotiations).

- Terms carried to someone are a choice at their door: talk them round (the chance is said in words), or sweeten the deal with coin of your own, which is sure but costs you, is told as bought, and pleases the one who sent you less.


Closes #296. Closes #300.

- A job's own parcel is no longer offered for sale, nor offered to someone else as the thing their job wants, so a smuggling job is not lost by a tap.
- Below ground with a job's thing in hand, the way up and home is the offer, said as such, instead of a stroll deeper with hints swinging between down and up.

Toward #299 (the hirers next door; the cull at an empty lair is the quests fixer's, and the two-room rounds wait on engine/next.ts).

- Someone said to take on hands by the day is someone who would take the player on now: at work, not set against them,
  and the player not too tired for the work (games at version 49). Round 28 was sent from one hirer who wouldn't take
  them to the one next door and back, eight times.

Toward #299 (the two-room rounds below ground; the hirers next door come in their own fix).

- With every way from a room one the game warned of, the step taken is the way on, toward the way up below ground, and
  never back into the room just left (games at version 49). Main after round 28 sent a tapper "carefully" back the
  way it came while the line that leads out sent it on, 213 steps between two rooms of a mine.

Toward #299 (the checks only; the game's two-room rounds are left to a later fix).

- The playtest checks find steps back and forth between two rooms with a talk or a look between them (six steps
  within 20 turns), where the old check wanted ten turns of strict A, B, A, B and reported none in round 28.
- A new check, "back again", finds one journey ending in the same room four times within 60 turns, with time spent
  elsewhere between (a cull at an empty lair walked to and away from again and again).

Ways round that go round (#298; version 49).

- **Journeys**: no way round is offered for a creature in the very room the journey is going to (its lair, a bounty's
  quarry), nor one whose first step is into the creature's room; with no way round from something that would likely
  win, the stop offers no step into it. A walk that ended where it began no longer says it walked "a long way".

Not straight back to where you fell (#184; version 48).

- **After a death**: for 80 turns, no place within three rooms of where you fell is offered as a way to go (a sight, a
  town, a trouble), so the first taps after waking lead elsewhere. It can still be walked to by hand.

A tired mount is led, not refused (#305; version 49).

- **Mounts** tire by every eight rooms ridden a step at a time, as a ride of eight rooms does, not by every room (round 28's
  camel was spent six turns after it was bought, on a journey's steps).
- **Too tired to carry you**, `travel` leads the mount on foot (`ride.lead`) while it rests, instead of refusing 86 times.

Journeys stop only for real decisions (#257; Joseph: "only real decisions"; version 49).

- **Finds** stop a journey only when taking them is a choice worth a stop: something the player lacks (a light, a cure
  while sick, something to carry water in), a key, or something worth 10 or more that is not written (a book or a
  data chip is picked up in passing and read). New sights and walking in or out from under a weather front no longer
  stop it.
- **No bearings line** ("You stop to get your bearings") where a stop's choice already says why the journey stopped.
- **Turning back**: stopped by something that would likely win, with no way round (or already going round it), the
  choice is to turn back the way you came, and the trip there is set aside for now instead of walking straight back.

One rating a turn (#143; version 49).

- **Sizing up**: a creature's size-up said earlier in a turn (as you came in) is said again as things stand at the end of
  the turn, after its blows, so it is never "no match for you" and "too much for you" in the same turn.

## Generator v48

Fun round 28: aims kept on journeys, situations to look into, fuel, tales, studies and the masterwork

Closes #261.

- The masterwork is a project you can see coming: it wants a sure hand (craft 4), something fine to make it with, a field
  study of its subject and a town that knows your name, and a work made with all four is a masterwork. What is still
  missing is said after each work and with the artistry step, and once it is all in hand the work is offered in a square.
- A work about someone here pleases them, once each.

Closes #266.

- World events near the player offer a role: in a town touched by a disaster, an outbreak or a feast day, `lend a hand`
  takes part in the clean-up, tends the sick (once a day) or joins the feast. Each is a deed told as its own kind, so news,
  songs and renown hear of it, and it pleases whoever is there. On a feast day an artist in the square is offered a work
  about it.

- Making never uses up a thing a job waits for: a recipe passes over anything promised to someone, as eating and selling do (version 48). Closes #163.

Closes #260.

- Field studies: `sketch` away from towns, by daylight or your own light, once a room and up to three a day, makes a quick
  study of what is here (a creature in view, a landmark, the land) and practises craft. A study kept and worked up in a
  square makes a finer work, and is offered as the subject of a commission or a work there.
- Commissions are asked of any hand (craft 1), pay more with fame where you stand, and a famous artist is asked for a work
  made with something. Anywhere in a town, the way to a commission waiting in the square is offered.

Closes #258.

- Songs weigh a deed by its size: a kill of a harmless creature (a hare, a deer) is never sung and doesn't count toward
  renown; a kill of something dangerous, or a lair's guardian, is sung after two days and travels a region a day.
- The songs a town sings come with your tales still on their way there and when they arrive, and a renown seeker hears,
  when a deed is done, where and when it will first be sung.
- `boast`: in a town, to someone there, once a day, a round for the house tells your newest tale not sung there yet; its
  song begins there the next day and spreads from there. Offered to a renown seeker for a kind of deed not sung yet.

Closes #252.

- The thing a job needs, lying in the room (a stolen heirloom at an empty lair), is offered to take before anything else that is not a danger, so it is no longer left behind while `wait` or `read` is offered.

Toward #253 (the warned job's tap goes to the nearest; the issue stays open for journeys that circle).

- Of the jobs about to run out, the way shown and tapped is now to the nearest, the one the warning names as nearest, not one far off the other way.


Closes #264.

- Taking on a job past a full hand says whose job will have to wait; a full hand with a job out of reach offers to give that one up for the new one (`abandon <who>`).
- A job given up or left to run out lowers its asker's opinion of you and is talked of where they live, never sung.


Toward #221 (jobs to look into; rescues were made situations in v47).

- A job to look into is no longer done by arriving: the place shows what is going on and offers to watch from cover, go closer (you may be seen, but what you find is paid for), or go back with a glimpse; each is told and thanked differently.


Toward #259 (the spellbook part is the destinies fixer's).

- Someone asking for what you already carry (medicine, meat, a part, a cure for their sickness) is offered `accept`, then the hand-over at once; a cure job not yet in hand shows the way to a shop you have seen selling one, and there offers to buy it.


Closes #176.

- A job ready to hand in to someone who is out until later no longer walks you back to their empty door again and again; at the door you are told once when they will be back.


Toward #265 (the pickup tap beside a hazard's way out is in engine/next.ts).

- Your kin, found again at your old home, greet you as family rather than as a stranger.
- A job to clear a troll lair is called "trolls" in the job list, its warnings and its end, not "goblins".


Closes #188. Closes #166.

- Below ground with a job's thing already in hand, the way no longer leads back along the level or to a locked door's key; it leads up and home.
- A job down in the dark with no light of your own offers a light a keeper here sells, and the "you will want a light first" warning comes once in a while instead of on every step.


Closes #158.

- Below ground, when the only way to a job goes past something that will fight, the step on is offered and said, rather than the job dropped, unless it is a fight you would likely lose.

Toward #251 (left open)

- A journey to something the game is showing the way to (a job, a teacher, a hand-in) that stopped for something on the way, a find, someone or a sight, is offered to go on once that is seen to, before another job's way, a sight or a day's work elsewhere (version 48). A journey to a sight is left as before.

Closes #137, closes #248.

- The stage 7 gate compares two players' looks only when both were taken at the same hour and part of the day; a pair
  that straddles dusk is taken again (the server's clock is real, so the phase could change between two looks).
- The load test waits up to three minutes for a call the server keeps slowing down, instead of a hundred tries: new
  accounts share one anonymous rate limit, and one player could lose a hundred tries in a row.

Closes #179

- The playtest checks (tools/runcheck.ts) find a circle: a round of three to six rooms walked three times running, too
  short for the loop window, and count its turns among the turns spent in loops. No change to play.

Toward #146 (left open: raiders and `fire` beside a dead vehicle)

- A town that sells a vehicle that burns fuel sells its fuel too: coal for a steam carriage, a power cell for a
  hoverbike (`FUEL_V`, `fuelFor` in systems/transport.ts). Riding one that runs low with nothing carried to feed it, in
  such a town, buying its fuel is offered (version 48).

Closes #167, closes #180.

- A thing's adjective whose hyphened part is already a word of its kind's name is left out, so a door is a "barred door",
  never an "iron-barred barred door" (places drawn at version 48 or later).
- The offer to fill a vessel names it without its state word: "the stoppered flask is empty".
- A note found by water says "There is water here", not "Water to the here" (places drawn at version 48 or later).
- Walking away from a creature that never fights back (a deer that ran, a tame one) no longer says you break off a fight.

Closes #169

- Mounting no longer leaves a tap on bare `travel` ("Go which way?"): the line names a real place the mount could take you,
  the way the game is showing first, else the nearest place it can reach, and taps `travel to` it (version 48).

Closes #283

- A player who only taps no longer goes round three rooms for hundreds of turns. A route's next step into a room where
  something would surely kill you goes round it when it can (`DETOUR_V`, engine/route.ts). Twelve steps among three
  rooms or fewer, or a long back-and-forth with no new room, is a round: for a while no step between its rooms is
  offered, whoever offers it, and the stroll leaves it (`TIGHT_V`, engine/next.ts). middle44 now checks every seed on
  its own (version 48).

Closes #255

- When every way from here is one the game warned of (a trap's sign, a hazard, something that would likely win), the stroll no longer walks into it unsaid: badly hurt, it offers a rest; else a wait for the way to clear; and if neither will do, the step says what it walks into. Below ground, badly hurt, the way past a warning is no longer taken (version 48).

No blow on the turn a badly hurt player comes in (#144; version 48).

- **Fights**: at a third of health or less, a creature that turns on you as you step into its room says so, and strikes
  from the next turn, so there is a turn to get away or stand (in-fight state only; Nemesis rule 1 holds).

The way to a cure goes only to a cure there is (#254; version 48, since #271 landed after the v47 release).

- **Cures seen**: a shop is remembered for a sickness only for what would be offered to take for it (something to eat,
  or tagged a cure); a shop whose only medicine is a bandage is not (round 27 was sent back to one).
- **Steps to the shop** keep to one route, so they no longer go back and forth between two rooms beside it.

No tap into what the game warned of (#255; version 48).

- **Ways out of a hazard** keep out of a room with a trap still set while there is another (round 27 fled bog gas down
  into a cave ringed by traps, and died in one).
- **Hurt beside warned rooms**: at half health or less, where every way on was warned of or hurts, the tap is to rest
  first.
- **Journeys** never stop to ask while standing on ground that hurts: not for a find, a sight or a person, and they go
  round a creature ahead without asking when there is a way round. In two 1,000-turn playtest runs, "will kill you if
  you stay" warnings fell from 24 and 20 to 5 and 7.

A creature that falls on you stays for the fight (#171; version 48).

- **Fights**: a creature that attacks you unprovoked is held where it struck for the fight, as one you strike is, so the
  flee or the blow offered next turn isn't refused with "There is nothing here to run from".

A vehicle that can go no further is left (#146; version 48).

- **Travel**: riding a vehicle that is broken, or out of fuel with none carried, `travel to` leaves it where it stands and
  goes on foot, saying so (`ride.leave`), instead of refusing again and again. A mount is never left this way.

In and out of town with a blade, unfined (#149; version 48).

- **The weapon law**: the weapon is slung each time you come into a town that wants blades sheathed, not only the first
  time that day, so walking out and back in is never fined. A fine falls only on taking it in hand inside the town.

## Generator v47

The design-review cycle: journeys, choices, a place's line said once, earning before sights, and the power and wealth fixes

Part of #222.

- **Alms, renown's costly last choice** (`ALMS_V` in systems/destiny.ts): in a town square, once a day, `give alms` gives
  `ALMS_COIN` to the poor (`sink:largesse`), told as the `alms` form of the `give` deed (packs/deeds/v47-alms.json), a kind
  of its own for renown; renown offers it when its last kind is still missing.

Part of #222.

- **A destiny spoken of between its steps** (`BEATS_V`, systems/destiny.ts): after `BEAT_TURNS` turns with no step and
  no beat, someone here asks about it, the one you married comes to mind, or you turn it over on the road, saying the
  next step and what it asks (`beat.*` phrases).
- **One marriage** (`ONE_WED_V`, systems/household.ts): a player wed to a realm's heir courts and marries nobody else, and
  someone married in a household doesn't ask for an heir's hand, so two destinies' facts never contradict.

Closes #204.

- **Power leads back to the realm climbed** (`CLIMB_V`, systems/quests.ts and systems/destiny.ts): the realm climbed is
  where the player holds their highest rank (else the one served most). The court line after a job speaks only of it,
  and a job done outside it says it doesn't count there (`court.elsewhere`); out of it, with no court to seek, the way
  back to a known town of it is offered (`court.back`). In the playtest's power run (1,000 turns), other realms' courts
  were no longer announced (they had been ten times) and the way back to Vevane was offered five times.

Part of #225.

- **Craft brings commissions** (`COMMISSION_V` in systems/lore.ts): someone with craft `COMMISSION_LEVEL` or more in a
  town square is asked by the townsfolk for a work, its form drawn by town and day (the `lore` stream); making that form
  there that day is paid once (`faucet:commission`, in `ONCE_PAYS`), more for a surer hand.

Closes #222.

- **Costly last choices for lineage, skill and wealth** (`COSTLY_V` in systems/destiny.ts), each a world action anyone may
  take, offered (kept) only when its destiny's last step is the one left: `apprentice <child>` at home sends a child away
  to learn a trade for `FOSTER_COIN`, and they come home grown (`early` on the child, read by the household tick);
  `study under the master` with a teacher of the trade, once per skill, for `MASTERCLASS_COIN`, gives a level; `venture`
  with a trader at work puts `VENTURE_COIN` into a caravan that comes back `VENTURE_DAYS` later as `VENTURE_BACK` or is
  lost (a draw on the `venture` stream; `faucet:venture` is paid once by key). With power's pledge, artistry's material
  and renown's alms, every destiny now has one. In the playtest, lineage reached its heir on turn 1267 this way.

Closes #154.

- **A court summons only when it would raise you** (`COURT_TRUE_V`, systems/destiny.ts): `courtWhy` weighs standing as the
  court itself will (in the region of the town it sits in, not the seat's), and the rank's fee, so the way to court is
  offered only when seeking advancement there will work.

Closes #206.

- **The court waits for an escort** (`COURT_TRUE_V` in systems/destiny.ts): while someone walks with the player (an escort
  under way), the way to court is not offered, so the two no longer pull opposite ways.

Part of #225.

- **Fame changes how strangers meet you** (`FAME_V` in systems/identity.ts): where news of `FAMED` or more of the
  player's good deeds has reached and people would know them by it (a disguise hides them), keepers ask less and pay
  more (`FAME_OP` on their opinion in prices) and say why on their wares, and strangers greet the player by what they
  have heard (a greeting hook in systems/honours.ts, after a title). Read only from the public news.

Closes #225.

- **Rank calls the guards** (`GUARDS_V` in systems/honours.ts): in a town of a realm where the player holds a rank, once a
  day there, `call the guards` drives off whatever is fighting them (each goes back to its lair for a while, and is no
  longer at them: in-fight state only); a losing fight there offers it as the danger tap (`call the guards` joins
  `FIGHT_OR_FLIGHT` in engine/next.ts).
- **Rank pays** (`RANK_PAY_V` in systems/quests.ts): each rank held in the realm a job is done for adds `RANK_PAY` of its
  pay, and the payment says so.

Part of #212.

- **Wealth saves for the house first** (`HOME_FIRST_V`, systems/destiny.ts): with no home yet, a mount is offered only
  while the house stays in reach after buying it (the mount had taken 80 of 116 saved), and the way to work says how far
  the purse is from a house ("You have 86 of the 120 a house costs").

Closes #212.

- **The price of a house is kept for it** (`KEEP_COIN_V` and `keepCoinHooks` in systems/town.ts, `HOME_FIRST_V` in
  systems/destiny.ts): with wealth aimed at and no home yet, a shop's buy taps and the thing saved for leave the price of a
  house alone (food and drink still offered); the way to an empty house is kept, and with none in this town, the journey
  to the nearest town seen that has one. In the playtest the home came at turn 686 (it had not come in 1,000 turns).

Part of #225.

- **Rank opens judging** (`JUDGE_V`, systems/destiny.ts): someone of rank in a realm is asked, once a day by day in its
  towns, to settle a quarrel between two townsfolk drawn on the `polity` stream (`judge`, then `judge for <name>`). It is a
  need met, told as judging (the `judge` form of finish-need), so it is service to the realm, a deed renown counts as its
  own kind, and the one found for thinks better of the player.

Closes #175, #195.

- **Lessons that count** (`LESSON2_V`, systems/town.ts): a lesson goes about a third of the way to the next level,
  however high, and says so: "Your making rises to 6", or how many more lessons like it the next level is. Artistry had
  stalled at craft 5, since a lesson gave a fixed four points and the sixth level asks forty-four.
- **Travel to home is home** (`WHOLE_PLACE_V`, systems/transport.ts): a place named in full comes before one whose name
  only holds the words, so `travel to home` walks to your own household, not to a job-giver's "Lelian's home".

Closes #173.

- **Renown's lever ends at the door** (`COURT_TRUE_V` in systems/destiny.ts): standing with someone whose need is a kind of
  deed not yet sung of the player, renown offers `talk to <them>`, then `accept`, instead of nothing (which let a walk
  elsewhere take over).

Part of #222.

- **A rival at the choosing, and a pledge that costs** (`RIVAL_V` in systems/honours.ts): when a name goes forward, the
  side that holds the seat is named and how the name stands beside it (stronger, close or weaker, from the chronicle's
  `incumbentScore` and the count's luck). While it may not carry the day, `pledge` at court gives `PLEDGE_COIN` to the
  realm's people (`sink:largesse`) for a point more at the count, up to `PLEDGE_MAX`; the pledge is written into the stand,
  so `rulerAt` stays pure, and it is kept when the name goes forward again.

Part of #222.

- **Setbacks drawn from the world** (`SETBACK_V` in systems/destiny.ts), told once each, one in `SETBACK_GAP` turns at
  most, to whoever aims at the destiny they touch: lineage, the spouse falls ill in an outbreak at home and word comes to
  go home; renown, the news of a deed reached a region with the name lost in the telling; wealth and skill, an outbreak in
  the region, during which food and cures cost `SICK_PRICE` times as much in its markets (a price hook anyone meets).

Part of #222.

- **The weather spoils a rough work** (`WEATHER_V` in systems/lore.ts): a mural, painting, garland or weaving that is
  neither fine nor named, made at v47 or later (`wv` on the work), is spoiled by the first harsh weather over its region
  within `SPOIL_DAYS` of being made (`spoiledBy`, a pure function of the seed's weather). The square says so to everyone;
  word reaches the maker wherever they are (`player.works`, told once); the artistry road offers that square again.

No issues closed (a crash in the playtest script).

- `savingFor` lives in survival.ts (town.ts passes it on), so loading survival first no longer leaves finance's sell hooks half made: the playtest script works again.

No issues closed (a first step toward #221).

- A captive held at a lair is a situation, drawn on the job's own stream: a scene, and more than one way in. Cut them loose quietly (`free <who>`; you may be seen, and then the captors in the room turn on you), fight the captors, or, with captors who bargain, buy them back (`ransom <who>`, paid to `sink:ransom`). Each way is told differently in the news (deed forms `rescue-quiet`, `rescue-ransom`, and a `pay-ransom` deed of its own), and the one who asked says and feels it differently.
- People are taken only by those who take people: from version 47 a rescue's captors are never wild beasts or insects.

No issues closed (a first step toward #223).

- A recurring cast: in each region a few people (drawn from its own people) want things far more often than the rest, are pointed to first when someone asks about work, and are tied to each other in pairs (one owes another, two want the same post, one has what another wants). Talking with one of them says one of their ties a day.

Closes #214.

- A job the walk has just given up on is left (said once, by the walk), not stepped toward a room at a time until it runs out, even when it is about to run out; a journey that just stopped short offers the step on, not the same journey again.

Closes #210.

- A trouble below set aside for going round stays set aside from the surface too, though something else is set aside after it (a creature left be, another job): each place set aside is kept on its own a while.

Closes #218.

- Below ground, turned back by something ahead that would likely kill you, the way up says so, not that there is nothing new down here.

Closes #215.

- A bounty earned and not yet collected is gone for before another job's way is offered (a job about to run out, or only left to be told, still comes first).

Closes #183.

- At the house of a watch not yet kept, the watch (`wait`) is offered, not the way to another job.

No issues closed (more of #221).

- A side prize at a captors' camp: captors who keep records have a ledger naming who buys from them, which `rifle camp` takes first (they may see you). Brought home with the captive, it pays a little more and the news says the captors' trade was exposed.

Closes #245.

- The stage 7 gate walks its two players together and sends again a step one of them was answered without taking, so a race between their steps no longer leaves them a room apart (a test fix only).

No issues closed (Joseph asked for the Linux tests to be split).

- CI runs the Linux tests in six parts side by side, with the server and load test in a seventh job, and one check, "Test on ubuntu-latest", that passes only when all of them do. Each test file runs in one part, and the snapshot and simulated-play checks are dealt across all six; a run with no part set still runs everything. Windows still runs everything in one job after a merge to main.

Closes #211

- More words agree: "an alderman", "some glittering shards", "some silver driftwood", "a rad rat has set up", "they could be useful" of something plural, "You have the torch; take it to them", and no "travel to Vehase, toward Vehase"; the turn's suggestions are mended too, not only what came before them (version 47). The vessel's gun line and "fuel and a can of fuel" are left for the vessels pass.

Closes #208

- A suggestion whose words put a place one way and whose step goes another says the way there turns aside ("Naenmi is to the north, but the way there goes west from here"); the run checks no longer count a diagonal that holds the step, or such a line, as the wrong way (version 47).

Toward #208

- A trouble below whose way in is where you stand is offered as going down, not a walk that goes nowhere; and on a journey stopped by a hard fight with no way round, the walk says it is no fight for you rather than offering to face it (version 47).

Toward #213 (left open)

- In the middle game, a way to earn comes before anything to look at or a sight: a day's work with someone at work here, someone near with a job, someone in town hiring, or a known town nearby where someone hires (version 47). A step toward someone that isn't the way they lie says why. Someone far off with a job is offered as a journey, not step by step, and after a journey stops short one step on is offered, then the journey again.

Closes #227

- A line about the area (a power that won't answer here, a shrine's god, news in the sky, a custom) is said on a look and on coming into the area, stays quiet while it goes on being true, and comes again only after a while away (version 47).

Closes #226

- A way that refused a step from a room (a locked door, a cliff) is never offered again from that room: a hazard's way out takes the next way and says which way won't let you through, and no other line offers it either (version 47).

Closes #205

- A walk that stopped for a creature ahead (or the dark), or went nowhere, isn't offered again from the same room for a while, and a walk whose first step would stop for a creature isn't offered at all (version 47). In a power playtest, travels that went nowhere fell from 34 to 1.

Nothing bought is sold back (round 26 wealth review).

- **Selling**: a thing bought from a shop is never offered for sale (a sack of grain bought for 7 was offered at 3 the
  next turn).

The way to a cure (round 26 playtest issue #217).

- **Remembered shops**: a shop seen selling a cure is remembered, and sick with no cure carried or sold where you stand,
  the tap is the way to the nearest one that sells a cure for that sickness: when it is near, not while badly hurt, and
  let be for a day after thirty turns without getting there.

Journeys with encounters (Joseph's issue #239, on #220).

- **No knowing what can't be known**: a journey plans only on the ground and its hazards, not round creatures nobody
  has seen.
- **Stops with a choice**: when a creature that would fight comes into view in the next room, the journey stops and
  shows it, with its size-up: go round it (and carry on in one tap) or face it. When it would likely hurt you badly or
  worse, going round comes first. It also stops for someone in trouble, a find worth taking or a sight not seen
  before, each with a choice, and carries on in one tap.
- **Playtest checks** count the stops on each journey of 20 rooms or more.
- **Going round**: the tap to go round reads `travel to <place> around the <creature>`; the old words ended with a way
  ("to the south"), so they were taken as a step that way, straight into the creature.
- **Mending in town** sets off again as a journey after one stopped short on the way.
- **Troubles**: a walk reaches every trouble with a way to show, so a way shown before a lost one was found is still a
  tap that works (quests.ts, one walk hook).

Travel is a journey (design review issue #220, with #205, #209 and #214).

- **One tap per trip**: `travel to` goes all the way (up to 72 steps), round creatures that would fight when there is a
  way round, and says what it kept clear of ("On the way you keep clear of a wolf and a cave spider.").
- **Stops that matter**: on the way it stops for someone with a need, a creature in the way with no way round (and then
  offers to face it), something at you, a town or the dark; not for every pedlar or creature in sight.
- **Told once**: a long walk is one line, not a list of steps.

Riding goes where walking goes (round 26 wealth review, #169).

- **Riding**: `travel to` a trouble, a quarry or someone you are going back to walks there with the mount, as on foot.
  Before, every such tap was refused once a mount was bought ("You could travel to ..."), so after the mount a wealth
  run went a step at a time for hundreds of turns.

Fights as small puzzles (design review issue #224, a first step).

- **The next move shown**: each round a creature at you shows what it will do, from its kind: a wolf drops low to
  spring, a boar lowers its head to charge, a drone takes aim, or it circles, or snaps.
- **Answers that matter**: `dodge` meets a spring, charge or shot and leaves it open; `brace` takes a blow on your guard
  for half; a big move not answered lands half again; a strike while it circles lands easier. The fight's tap answers
  what was shown.
- **No face-it toward a deadly foe** (#207): a creature in the way of a walk that would likely win is offered only as a
  way round, never as "face it"; with no way round, the walk says so.
- **Not back into what you fled** (#196): a stroll with no safe way left still never steps straight back into the room
  just fled from.

## Generator v46

The fun batch: the hand-in first, needs in their askers' words, power in one realm, a ruler's day, the artist's choice, shops that trade, the purse, loot to sell and saving

Closes #165.

- **The artist chooses the work** (`CHOOSE_V`, systems/lore.ts): a bare `compose` in a square offers up to three works
  to choose from (`workChoices`: one made with something carried, then other forms, the subjects going round), and the
  artistry offer is that choice. Nothing a player needs is picked to make a work with unless named: food, drink, a cure,
  something to carry water or things in, a light, armour, a weapon, money or something warm (the flask had gone into one
  mosaic after another). Anyone who has made a work before is offered one in a square with none of theirs, so works go
  on after craft 6. In the playtest's artistry run (2,000 turns), works came in seven forms and went on after the destiny
  was fulfilled.

Closes #198.

- **The way back to the one courted, in legs** (`LEGS_V`, systems/destiny.ts): while a courtship is under way, the one
  courted's town is a place to travel to however far (a walk hook), and from three rooms off the offer is
  `travel to <town>`, saying how far it is (`court.way`); more than `COURT_NEAR` rooms off, it calls the player back
  even on a day already spent with them. In the playtest's lineage run (1,000 turns), bare steps toward the town went
  from 147 to 4 and the wedding came at turn 299 (was 427).

Closes #152.

- **A ruler's day comes first** (`REIGN_V`, systems/honours.ts): the crowning still to come, standing again before the
  term ends and holding court are kept (offered however often) and taken before strangers and sights; away from court by
  day with the day's court not held, the way back is offered ("Petitioners wait in the hall"). The way to a court that
  can raise the player is kept too (systems/destiny.ts). In the playtest's power run (2,000 turns), the crowning came at
  turn 530 (it never came) and court was held seven times (never).

Closes #187, closes #182.

- **Needs asked in their askers' own words** (systems/quests.ts, `ASK_V`): each need has several wordings; two
  neighbours with the same trouble ask it differently, the same person always the same way, and some begin with their
  trade or their town.
- **Power keeps to one realm** (`POWER_V`): seeking power, the realm where most of your jobs were done comes first when
  someone points you to work, its people's work is offered when you have nothing taken on, and each job done says how
  many more its court asks before it will hear you.

Closes #177, #197.

- Home with what someone asked for, and them here, the hand-in is the one offer: no other job's way is shown or offered
  beside it (round 25 offered the way to another trouble first, and it was taken).
- While someone walks with you, no sight or journey elsewhere is offered (round 21 walked an escort thirteen rooms the
  wrong way to an abandoned cabin), and the dark doesn't stop their way: they carry a light, and the offer says so.

Border searches and quarantines said plainly (round 16 and 17 playtest issue #126).

- **Border searches**: what the guards take is counted ("They take two long spears") instead of naming the same thing
  again and again.
- **Quarantines**: a player seen slipping into a town shut against the sick is told plainly that they are in and may
  stay, and fined for it.

One rest mends (round 21 playtest issue #178).

- **Rest**: hurt, one rest mends until you are whole (up to twelve rests' worth), costing a little hunger and thirst, and
  stops when hunger or thirst grows pressing, saying which. The health is said once at the end, not after every point.

The purse said after each payment (round 17 playtest issue #100).

- **After a payment**: any turn that changes your purse (a buy, a wage, a fine, a death) ends with what it comes to all
  told, in the coin of where you stand, other coin counted at what a changer here gives (the sum destinies count).
- **In status**: more than one kind of coin is given as that one sum, with the largest three kinds it is made of.

Something to save for (round 17 playtest issue #101, the part about big purchases).

- **Saving**: a shop's cheapest lasting thing that you can't pay for yet (worth 40 or more) is remembered and said, with
  how much more it would take. `status` says how far off it is, and back at that shop with enough, buying it is the
  tap.

Loot offered for sale (round 17 playtest issue #101, the part about selling).

- **Selling**: beside a keeper at work who would buy something you carry and have no use for (a hide, a venom sac, a
  servo, a watch), the tap is to sell it, the best price first, with what it would fetch. Food, drink, lights, cures,
  tools, weapons and armour, keys, writing and freight are never offered.

Wares offered only where trade can happen (round 17 playtest issue #99).

- **Only where they would trade**: `wares` is offered only beside a keeper at work who will deal with you and while you
  owe no fine here, not at a shop shut for the night or a keeper who won't trade.
- **Saying why**: a keeper who won't deal says whether it is how you treated them or word of your deeds, and that a
  gift might change their mind.
- **Passing through**: a merchant's goods are said as theirs, passing through, after the keeper's refusal, so they
  aren't taken for the keeper's.

Pictures and words agree at death and arrival (round 16 playtest issue #125).

- **Waking**: brought back somewhere other than the place a death's words name (no shrine near, no town), the words no
  longer claim a shrine or a healer's cot; the room's own words say where you are.
- **Someone found**: the picture's words say a person you have just found is here, not that they already walk beside
  you before the words that find them.

## Generator v45

Fun fixes: fewer repeats, real choices, destinies that go on, skill work, households and courtships, jobs out of reach (lean passes 19 to 24)

No issues closed (playtest tooling).

- Playtest checks score choice on every run (the share of turns offering two or more different taps that are not moves) and count folded repeats, with their longest stretches.

Closes #159, #186.

- **The household between its steps** (`HEARTH_V`, systems/household.ts): after `VISIT_DAYS` away, word comes from home
  (in the spouse's words, or about the youngest child) and the way home is offered; coming home, with word or after
  `SCENE_DAYS` away, is a small scene told by the youngest child's age. The wedding says when a child is due. News of a
  birth or a child come of age makes the way home new again, though word to visit was passed over.
- **Courtships carried through** (systems/destiny.ts): the way back to the one courted is kept (offered however often)
  and taken before talking to strangers or sightseeing, once a day. The one courted goes by `regard`: what they feel
  themselves, with a good report added but a realm's dislike of the player's deeds not taken off (in a governorate,
  which frowns on generosity, helped neighbours had turned the one courted against the player). In the playtest's
  lineage run, the wedding came at turn 427 (it never came in 1,500 turns) and a child at 1,261.

Closes #156.

- **The skill destiny keeps offering work** (`WORKED_V`, systems/destiny.ts): a way learned keeps to the job skill most
  work is given in (a hunter's trade is survival, not shooting, which only a posse pays for); with no rank yet, any
  day's work here or the next employer is offered, since a first rank makes a trade of it; in a town with no work in the
  trade, the nearest known town where it is given (`tradeTown`); out in the wild by day, the way to a town. Over six
  1,500-turn skill runs, journeyman came by a median of 312 turns (was 573) and a name in the trade in three runs (was
  two).

Closes #170, closes #172.

- **Jobs out of reach leave room for more** (systems/quests.ts, `CROWD_V`): a job found out of reach (a door with no key,
  a way something blocks) no longer fills a hand of jobs, so someone offering work still offers `accept`. A full hand of
  jobs that can be done says whose job would have to wait.
- **A carried job is pointed at from afar** (`CARRY_V`): with the thing a job wants in the pack, the way home is shown
  however far off it is, not only on the job's last day.

Closes #86.

- **A trouble below lies below** (`ROUTE_V`, systems/quests.ts): seen from the surface, a trouble on a dungeon's level is
  said to lie below, down its way in (here, or a walk off), not at the bearing of the room underground; a walk there
  comes to "the way down to X's trouble" (`arrive` on a `walkHooks` entry).

Closes #185.

- A room described in the last 30 turns is shown briefly when stepped into again: its title, who and what is here and
  the ways on, without the words about the place the player has just read (`look` still says it all).
- What you ride is said on a look and when its strength or fuel falls by a quarter; a mount too tired to go on once in a
  while; someone walking with you once in a while; the same "on your way" words only when they change.
- Tired or hurt beside something that would fight but not yet at you, the game offers a step to a quiet room next door to
  rest there (it offered nothing, and a run that only taps stood looking for a hundred turns).
- In two 1,000-turn playtest runs (skill, wealth) the lines already read fell from 4,123 to 2,863 and 5,392 to 3,933.

Closes #64, #67, #84.

- **One line in a danger** (`ONE_LINE_V`, `oneLine` in engine/next.ts): when something could kill the player, its offer
  is the only walk a turn offers (in a fight, the only tap); the other lines keep their words. In the round 18 playtests
  turns with two walks pulling different ways went from 146 to 2.
- **Every step says why** (`WHY_V`): a step offered names where it leads or why it is taken (a road, the way not walked
  longest, the stairs, the way up); bare "You could try: go east." lines went from 2,022 to 87.
- **Real choices** (`CHOICE_V`, `choices`): in a town the offer comes with up to two other kinds of next step ("Or you
  could: ..."): someone to talk to, work, a job, a lesson. Offers with a real choice went from 426 to 1,705. A journey
  given up as lost isn't offered again to break a round.

Closes #87.

- Genre lines keep to the place: a neon ad singing, frying noodles, someone singing at their work, a loudspeaker and
  ringing metal plates are said only in town, and a sea shanty or a ship's sail only in town or by the water
  (`fit.town.44`, `fit.coast.44`).
- "Come, sit by the fire" is said only where there is a fire; elsewhere the greeting stops before it.
- A genre whose own air lines all need houses or water (cyberpunk, pirates) has lines for the open country (`air.wild.<genre>`).
- What a realm outlaws reads right: "strong drink is outlawed", "weapons are outlawed", not "anything drink is outlawed".

Closes #85.

- **The middle game** (`MIDDLE_V`, `MIDDLE_TURNS` in engine/next.ts): after the opening, only things worth a look
  (writing, a box, something of use or of worth) are offered to examine; a sight is walked to first only when someone is
  there; a town where someone in now hasn't been met is offered before a sight (`next.people`); and a journey comes
  before a step toward somewhere too far for one. Tap-only play from turn 150 to 1,200 over four seeds: talks and asks
  from 523 to 868, examine taps from 435 to 201, sightseeing trips from 192 to 141.
- **Troubles out of reach** (systems/quests.ts): a trouble where something would likely kill the player as they are is
  said, not pressed, for a while (round 18 went round a goblin's lair for a hundred turns).

Closes #88, #115, #116, #119.

- **Said once in a while** (`ECHO_V`, engine/game.ts): words about a place from society and ecology (how it stands out,
  its customs, a quake, a swarm, hungry beasts in town) come again only after `ECHO_TURNS` turns or on a look; an empty
  box is said only on a look; no line is said twice in one turn; hungry beasts in a town share one line; a thing
  examined doesn't say its name twice; a dream of the past already dreamt gives way to a place not seen.
- **Taps that work** (`HELP_TAP_V`, engine/next.ts): "Type map for the rooms around you" offers `map`; `pray` isn't
  offered where the gods are too far away to hear.
- **Words that agree** (`GRAMMAR_V`, `agree` in engine/game.ts): standing stones lie, 1 Tebin sovereign, a ladder leads
  down, a raider has set up, a basket of greens, some sour berries, three glow roaches.
- **Ways named in full** (`WHY_V`): a trouble's step and a walk stopped short tap `go south`, never `go s`.
- **Mending in town in one go** (`ROUTE_V`, systems/survival.ts): badly hurt where it isn't safe, a town three or more
  rooms off is offered as `travel to` it, and the steps follow one kept route.

Closes #150.

- A fulfilled destiny is a short scene (the moment, then how the day goes on), not one line in the middle of a chore.
- It opens a road: the destiny the player's deeds have gone furthest along. The game names it with its next step and
  then points that way, as it did for the one chosen, until the player types `destiny` and chooses another; the others
  are named to choose from. `destiny` says which road it is pointing along.

Closes #61, #62, #63, #65, #66.

- **Ways that hold** (`ROUTE_V`, engine/route.ts): the way to a place is searched once and kept (`player.routes`), so a
  walk or a trouble's way no longer changes as the search window moves. In the round 18 playtests (six runs of 2,000
  turns) loops went from 229 turns to none, back-and-forth from 11 to none, and deaths from 17 to 10.
- **Walks give up**: a travel that gets no nearer twice running says so (`walk.stop.lost`) and isn't offered again that
  day.
- **No steps into harm**: offers skip a hazard, the room just fled and a room with a fight you would likely lose
  (`unsafe`, `riskHooks`); a hazard's way out goes on from where you stepped in (`player.crossing`).
- **Turning aside says why**: a trouble's step that isn't the way the place lies says what it goes round (`roundWhy`).

## Generator v44

Playtest pass 18: survival, destinies and quest fixes from round 17

Art made with what you carry (closes #109).

- **More forms**: besides songs, murals and statues, a mosaic, a carving, a mask, a weaving and a garland, each made with
  something picked up in the wild (shells, bone or driftwood, feathers, reeds, flowers).
- **What you carry goes into the work**: a thing that suits the form (a reed to play a song on, berries for a mural's
  colours, stone for a statue) is used up in it and makes it finer; `with <thing>` picks which. The square shows it:
  "a mosaic set with a spiral shell".
- **Offers that go round**: the artist is offered a form that uses something carried, and otherwise the next form in
  turn; the subject goes round the town, the season and whoever is in the square.
- **What would make the next one finer**: after a work that isn't a masterwork, a line says so (a surer hand, or
  something to work with).
- **Masterworks echo**: townsfolk speak of a masterwork in their square, now and then.

A trade you can follow, a destiny that ends well, a household you come home to (closes #105, #111, #112, #113, #118, #127).

- **The skill destiny names its trade** (#111): steps read "a name in shooting (level 8)" and "master a second trade,
  healing (level 6)", and the trade's level is told as it rises ("Your shooting rises to 7 of 8 for a name in your
  trade."). It keeps to one trade (#112): the way learned, then the trade a rank was earned in; work and lessons are
  offered in that trade, and a name is made in a trade held at a master's rank, not whichever skill has most practice.
- **A destiny fulfilled ends well** (#105): the last step is said with the fulfilment, offers toward it stop, and the
  line names the destinies still open.
- **Signs and maps in a town leave that town out** (#118), and names keep their own case in a list.
- **Word from home** (#113): a child born or come of age while you are away sends word, the way home is shown, and you
  meet them at the door; Lineage's heir counts once you have met them at home.
- **A town house you can keep** (#127): its upkeep is told the week it falls due, with the squatters' deadline, and the
  way back and `pay upkeep` are offered before it is lost.

Destinies you can follow (closes #81, #82, #83, #102, #103, #104, #108, #110, #114; #118 in part).

- **Power seeks one court** (#81): the court that would raise you, or take your name for a choosing, is named with its
  town and walked to with `travel to the court of <realm>`, kept until reached, and given up (`court.far`) after
  journeys that bring it no nearer. Standing is read as the seat sees it. Nobody who rules is summoned.
- **Steps are told on the turn** (#102): destiny steps are checked every turn, and a step line says what brought it
  and what the next step asks (a court's terms, craft as "N of 6").
- **Renown counts kinds of deed** (#82, #103): one step per kind sung, one to six, each told with its song; `destiny`
  lists the deeds sung. A law broken unawares isn't counted. A finished need is told as what it was, of the one it
  was done for (#108: "found Briis", "kept watch for Mibpe", packs/deeds/v44-forms.json), and each form is a kind of
  its own; offers point to someone in town whose need is a kind not yet sung.
- **Artistry's road** (#83, #110): craft is told whenever it rises or falls; a square with a work of yours is never
  offered again; the way leads to a teacher of making here or in a town you know, a square with no work of yours,
  something to make from what you carry, and work to pay for lessons.
- **Wealth** (#104, #114): the mount step counts only something that carries you over land or air, the destiny never
  buys a boat, and its three goals are three steps; a boat dragged over land is said on a full look only.
- **Names as written** (#118, in part): works and their songs name towns with a capital, and a grant's quote starts
  with one ("Deputy, congratulations.").

Closes #70, closes #89.

- **Warned a day ahead** (systems/quests.ts, `DEADLINE_V`): a job about to run out is warned a world day before, with
  the time left and where it lies; several at once share one line. The job list says how long each has left.
- **The job that runs out first is shown first**, however far it lies, after anything ready to hand in.

Closes #71.

- **A locked door below that stands between you and a job** (systems/dungeons.ts, `KEY_DOOR_V`): with its key, `unlock`
  is offered at the door (and the way to the door elsewhere on the level); without it, the way back to where the key
  lies, then `take` it there. With no key to be had, the jobs below wait a while instead of leading into the door.

Closes #91, closes #120.

- **One wait keeps the watch** (systems/quests.ts, `WATCH_V`): standing watch at a house is one `wait` to the end, not
  thirty; halfway, what the watch is about comes close, sees you and goes.
- **A watch ends when its count does**, and pays even if the one who asked is out.
- **No watch over a house that is itself the lair.**

Closes #90.

- **A captive whose guards are out comes away at once** (systems/quests.ts, `CAPTIVE_V`), instead of being "held by"
  creatures that aren't there while the job runs out.

Closes #92.

- **The same job twice** (systems/quests.ts, `SAME_JOB_V`): when two neighbours want the same thing done at the same
  place, taking it on for one says so to the other and doesn't take it on again or pay twice; people don't point you to it.

Closes #121, closes #122, closes #123, closes #124.

- **An answer as they go out** (systems/quests.ts, `HERE_V`): `accept` right after talking with someone reaches them even
  when the hour has just sent them out to work.
- **Thanks from afar**: a letter delivered far from its sender no longer has the sender speak; word reaches them and they
  send the pay.
- **A returning hand**: someone you took on work for greets you as such, not as a stranger.
- **Shops shut, not gone** (systems/town.ts, `OPEN_V`): a shopkeeper home for the night is said to be here but not
  trading, and `wares` isn't offered until they open.

Part of #117.

- **Names that aren't words** (engine/society.ts, `PLAIN_NAME_V`): people in places drawn from now on are never named
  with a common word ("To", "Not"), so "talk to to" can't happen.

- **Process** (no generator change): fixes describe themselves in `changes/<branch>.md` and gate at the open version;
  the tester releases a version at the start of each test pass (`npm run release`). Pull requests run Linux tests and
  the browser hash check; Windows runs after merging, and its failures are filed as issues.

Ruling is something to do (closes #107).

- **A campaign counts**: a name put forward for a choosing is offered again at court once you stand better with the
  realm, so what you do in the weeks before the count goes into it.
- **A crowning**: chosen away from court, you hear that the court waits to crown you and where, are shown the way, and
  are crowned in the hall when you come.
- **Holding court**: once a day at the seat of your realm, `hold court` hears a petition from a town of the realm (a
  well, a road toll, a roof, the street lights, a crossing); `grant the petition` pays for it from your own purse and is
  news across the realm, `refuse the petition` costs nothing.
- **Greeted by title**: people of the realm you rule greet you by your title, and someone of rank by their rank, not as a
  lost stranger.
- **The end of a term is told**: a few days before the choosing that ends it, with the way back to court to stand again.

The wealth destiny no longer walks back and forth between two employers in one town (reported by the suggestions fixer
from a playtest): too tired for the work here, the player isn't sent to the next employer, who would refuse too.

Food where you are (round 17 playtest issue #79).

- **Eat what is here**: a hungry player out of town is offered food lying in the room before anything else, then
  `gather` where something grows today, and only then a search to forage.
- **No waiting at a shut door for ever**: a shop that is shut is waited at for a few turns, then the next way to food
  is offered.
- **Plain words**: the offer says you are hungry, not starving, until you are; a forage that finds nothing says so
  every time.

Fights weighed as they are fought (round 17 playtest issues #72, #73 and #74).

- **The whole room at once**: a fight is weighed against everything in the room that fights, all striking each round,
  at the health you have now, not one creature after another from full health. A room of drones each "no match for
  you" no longer kills in a turn.
- **Never "you should win" when badly hurt**: a fight still going at a third of your health or less says it is nearly
  beaten, or that it is a risk.
- **Fleeing**: a flight goes the way you came if that is clear, else where nothing that fights waits, never into a
  room the game warns would kill you, and rather into a hazard than into something that fights. When turning to run would more likely kill you than fighting on (a free blow
  would finish you, or the foe is nearly beaten), the tap is to fight on, and says why.

The town warns before it fines (round 17 playtest issues #78, #96, #97 and #106).

- **Blades slung in town**: a weapon in hand is slung on coming into a town whose law wants blades sheathed, with a word
  and no fine, and taken in hand again on leaving. Nothing offers to wield it there. Taking it in hand again in that
  town the same day is still fined.
- **The curfew warns first**: after dark without a light, the watch says so; only someone still walking the dark
  streets a while later is fined, once a night. Resting, eating or standing still isn't fined. In the dark outdoors, the
  way offered to a town you know is to one without a curfew where there is one.
- **A way to settle**: a fine, and a trader who won't deal over one, come with a `pay fine` tap when you can pay it
  all, or the way to someone who hires by the day when you can't.

Only the fight or the way out while something is at you (round 17 playtest issue #77).

- **Mid-fight**: while something that fights is at you, the taps are only to fight on, flee, step away, or take up a
  weapon or armour. Rest, talk, disarming and drinking wait until it is over.
- **Beside one not yet at you**: rest and sleep, which it wouldn't allow, aren't offered.

What a death leaves (round 17 playtest issues #94 and #95).

- **Your grave**: standing where you fell, the grave is called yours and `take all from grave` is offered while it
  holds anything. Taking from a container now takes only what is in it (before, it took everything in the room).
- **What death took**: each skill a death lowered is said with its new level ("Your skill at making falls to 4").
- **Blessings pass**: a blessing or curse says when it will pass, so a stat it raises isn't taken for good.

Bounties that pay (round 17 playtest issue #80).

- **Any of the kind**: a bounty is met by any of the named creature killed near where it lairs, not only the one from
  that lair, and the notice says so. Fourteen drones killed for a drone bounty never paid before.
- **More than boars**: a town drawn at v44 picks the kind of creature first and then one of its lairs, so the common
  beast near a town no longer takes nearly every week.

Rest that says how you are (round 17 playtest issue #98).

- **Health after rest**: resting and sleeping end with your health, and waking still badly hurt says so instead of
  "You wake rested". The offer to mend says how hurt you are.
- **A cure for a sickness**: sick, you are offered the cure you carry, or one sold where you stand that you can pay for,
  not only rest.

Fights that name who is fighting (round 17 playtest issue #93).

- **Seen before it strikes**: a creature that comes into the room and strikes is described first, so nothing hits you
  from nowhere.
- **Another**: a second creature of the same kind, or one striking just after its fellow fell, is "another boar", not
  "the boar" that just died.
- **No blood in machines or spirits**: a drone sparks and a ghost wavers; neither bleeds.

## Generator v43

Back to the one who asked (round 17 playtests, issues #68 and #69).

- **Finished jobs lead home** (systems/quests.ts, `RETURN_V`): a lair cleared, or the thing asked for in the pack (a
  stolen heirloom, a relic from below, meat for the pot, something to mend with), points the way to the asker's home,
  and there `give <it> to <them>` or `talk to <them>` is offered. A job ready to hand in is shown before the others.
- **Nothing promised is eaten** (engine/next.ts `promisedHooks`, `spare`): hunger and thirst offers skip what a job is
  waiting for.
- **Dropped and lost things**: a letter or relic dropped where the player fell is gone back for ("which you dropped,
  lies ..."); one gone for good ends the job, saying so.
- **The way names who a letter is for**, not "the asker's trouble"; the job list says "You have ..." when you do.

## Generator v42

A death ends the turn (round 17 playtest issues #75, #76, #97 and #125).

- **Nothing after a death**: a flee or a walk under way when you die goes no further, so you no longer wake in town and
  walk straight back out; commands typed after it in the same go aren't carried out, and taps offered before it are
  dropped, so an old `accept` can't take on a job from someone else.
- **No blows on the cot**: the others in the room where you fell stop striking, and for a few turns after waking nothing
  falls on you unprovoked. The healers weigh the body you wake in, and choose a place with nothing that fights in it.
- **No fines on the cot**: nothing else happens on the turn you die, and nobody is fined while being brought back.
  What you held ready went to the grave, so a weapon you no longer carry can't break a law.
- **The picture is of where the turn ends**, set before that room's words.

## Generator v41

Tidier play (round 16: six recorded runs in one world, read by playtest reviewers).

- **Small circles broken**: going round three or four rooms is caught before any other offer, not only two.
- **Pay the fine**: a player barred from every trader by an unpaid fine is offered `pay fine` in town.
- **No new fights at low health**: attack offers wait while hp is a third or less.
- **Jobs**: guard jobs point at the house and offer `wait` there; jobs warn once before they run out and end with a
  plain line; with four jobs open, taking on another is no longer the first tap (`quest.busy`).
- **Letters**: giving one of several sealed letters gives the one meant for the person here.
- **Boats**: no pirates while a boat is dragged over land, and no `fire` offer without guns.
- **Destiny steps** show how far along the player is and the next step, and go in the journal.

## Generator v40

Smoother play (round 15: six recorded runs read by playtest reviewers).

- **Loops broken** (engine/next.ts, `noteLoop`): two offers that only walked the player back and forth between two rooms
  are set aside for the day. One run lost 1,500 turns stepping in and out of radiation; another starved walking a
  town and a lakeshore. A travel that leaves the player where they stood counts as failed.
- **Fight odds use what is left of a creature** (systems/combat.ts): no more "you should win" then "too much for you";
  badly hurt, a fight that would still likely be won is kept at; a fight that turns says so.
- **Ways out of a hazard** take up and down, and not the room just left (systems/survival.ts).
- **A quarantine guard's line** is a whole sentence (it read "A way through blocks the way west.").
- **One courtship at a time** (systems/destiny.ts): lineage goes back to the person being courted, in their town.
- **Playtests** play every destiny in one world (`PLAYTEST_SEED`), the same every round.

## Generator v39

More fights (round 14, try 5; Joseph: "We should increase encounters so there are more fights… Combat is an expected
big part of this sort of game"). In try 4 a player was in a fight on about 4% of turns.

- **Wilds** (engine/creatures.ts, `WILDS_V`, `WILDS` = 6): new regions draw creatures that fight again on a stream of
  their own, at six times their chance, never in a sanctuary. In twelve destiny runs this put a player in a fight on
  10.4% of turns, with 7.8 deaths a run (was 2).
- **Ambush**: a creature that turns on you unprovoked says so first ("The wolf comes at you!").
- **Mending somewhere safe** (systems/survival.ts, `exposed`): badly hurt beside a lair, the way to a town seen nearby is
  offered before a rest (one run rested beside a rats' nest and died to it again and again).
- **Fixes found on the way**: a fight kept at as a danger offer says its odds again; the step toward a trouble goes
  around a hazard (one run stepped back and forth into hot ground); an ordinary lair no longer makes a place stand out,
  now that lairs are common (engine/rarity.ts); and the server's adventurers eat something juicy and take the way to
  water when parched, and know a death empties the pack (engine/brain.ts).
- **Playtest runs** (`npm run playtest`, tools/playtest.ts): one run per destiny in a fixed world, recorded turn by turn
  for a reviewer, for rounds 15 to 20.
- **Goals** (systems/destiny.ts, `GOALS_39`, `STEPS_39`): with fights common, skill and renown were still fulfilled in 85%
  of runs and artistry in 10%, so skill now also asks to master a second trade (level 6; once named, lessons go to it,
  `secondTrade`), renown asks for songs of six different deeds (step `six`), and a master's hand is craft 6. Measured
  beforehand on try 5's runs: about 5%, 15% and 50% would have reached these without the lesson steer.

## Generator v38

What's dire comes first (round 14 of the destiny loop): in round 13 hunger was the biggest killer, not in fights but in
a loop (a town whose food seller was shut for the night, then a walk somewhere else that never arrived), a letter was
offered 204 times under a name the parser couldn't place, and a predator that attacked first wasn't counted as fighting.

- **Dire conditions** (engine/next.ts, `DIRE_V`, `dire`): hunger, thirst, wounds, illness and a losing fight stay first
  until well eased (hunger from 70 to below 30, `FED_AT`; thirst from 60 to below 25, `QUENCHED_AT`), and when several
  are dire the one that would kill soonest comes first (an offer's `soon`, in turns).
- **Always a step for hunger** (systems/earn.ts, `hungerElse`): when nothing here sells food now, rest until the town's
  food seller opens, walk to wild country not foraged today, or walk to another known town.
- **Illness**: carrying what cures it, taking it is offered (`need.cure`).
- **Failed offers** (`failed`): an offered walk that stopped with no way on, or an offered command refused with nothing
  done, twice within a world day, is not offered again for a while; letters are given by a name the parser can place.
- **Attacked first** (systems/combat.ts): a creature that falls on you unprovoked is angry at you, so getting away and
  the fight are offered (in-fight state on that creature only).
- **Hazards and loops**: no offer steps into a room with a hazard on it now, water in a hazard isn't aimed for, and a
  need's offer that has bounced between two rooms gives way. A starving player walks only to a town that sells food now,
  and keeps to the wild country they set out for; with nothing to be had, no rest is offered (work can pay for a meal).
- **Destinies** (systems/destiny.ts, `GOALS_V`): every goal reads as something done in the fulfilment line. Your own
  masterwork reads "Your masterwork stands here".
- **In passing** (`kit`): the best weapon carried is wielded, armour carried is worn, and outside towns useful things
  you lack are picked up (food, drink, a light, a cure, a better weapon, armour, something worth selling).
- **Water to carry** (Joseph): every newcomer wakes with a full flask, shops that keep provisions sell flasks
  (packs/provisions/v38-flask.json), and an empty flask is offered a fill at water.
- **Provisions for the road**: at a shop, a player short of drink, food or a flask is offered one they can pay for
  twice over, and a parched player is offered a drink there. Round 14's players had passed waterskins in 13 shops and
  bought none.
- **Cures**: only something `eat` accepts is offered as a cure (try 3 offered `eat bandage` hundreds of times).
- **Fights**: `flee` never runs at a locked door, or into a hazard when there's another way; beside something that
  would likely win and hasn't turned on you yet, stepping back out is offered; a walk stopped by a foe offers the way
  around first unless the odds are good.
- **Dungeon loops**: a level gone round leaves every trouble below that region for a while (two troubles on one level
  had taken turns pulling a player back down the stairs), and twelve steps below ground with nothing new counts as
  going round.

## Generator v37

Harder goals and fewer slips (round 13 of the destiny loop): in round 12 skill, renown and artistry were reached too
often, an outside review found `drink` eating food, fights rated against one of three foes, and long waits at court.

- **Harder goals** (systems/destiny.ts, `HARDER_V`): skill asks for a name in a trade (a job skill at level 8,
  `NAMED_LEVEL`); lineage for an heir come of age (a child grown); renown for songs of five different deeds
  (`SUNG_DEEDS`); artistry for a master's hand (craft 7, `HAND_LEVEL`). Power and wealth are unchanged.
- **Drink drinks** (systems/survival.ts, `SIP_V`): `drink` takes only drinks, never food; food that quenches is offered
  as `eat` when there is nothing to drink (`need.juicy`).
- **No meal under attack**: thirst and hunger offers wait while something hostile here is angry at you (`beset`).
- **Group odds** (systems/combat.ts, `PACK_V`): a fight's odds count up to four other hostile creatures in the room.
- **Destiny when ready** (engine/next.ts, `READY_V`, `readyHooks`): a destiny step that can be taken here comes before
  talk and wandering; at court after standing, work nearby is offered while the choosing is days off.
- Round 13's results (`rounds/round-13.json`, `.md`); the results page shows turn shares to one decimal.

## Generator v36

Staying alive, and every destiny in reach (round 12 of the destiny loop): a player who only taps died about eleven
times a week in round 11, mostly of thirst, hunger and hazards they walked back into, and wealth was out of reach.

- **Danger first** (engine/next.ts, `PERIL_V`): a way out of danger is offered before anything else a turn offers or
  says to try (the first-hour tips too): flee a losing fight (and not straight back; `player.fled`), the way out of a
  hazard (systems/survival.ts, `OUT_V`), a drink or the way to water once thirsty (`THIRST_AT`), and rest or sleep
  while badly hurt until two thirds well. Rooms with a creature that would likely kill you are not stepped into.
- **Ways that find their way** (engine/game.ts, `FAR_WAY_V`): `wayFor` searches the nine regions around for the way
  to a place, so a walk goes round a coast or a ridge instead of into a pocket; a way that only reaches the place
  through a hazard gives way to one that doesn't avoid it, so a walk never circles forever.
- **Hunger** (systems/earn.ts, `HUNGER_AT`): eat what you carry, buy from a keeper here, forage, walk to the nearest
  food seller in town or to the nearest town; thirst below ground leads back up first.
- **Below ground** (engine/next.ts): the way back up is searched for, and a walk round the same rooms of a level heads
  up and out; **walks** (systems/transport.ts, `PASS_V`) aren't stopped again by someone they stopped for that day.
- **A waterskin is drunk** (`DRINK_V`), not refused as no food.
- **Waking safe** (engine/life.ts, `WAKE_V`): the healers bring you back where nothing that would likely kill you waits.
- **Hiring** (systems/society.ts, `HIRE_V`): only people at work now are pointed to for work.
- **Bounties as a way to wealth** (systems/earn.ts, `HUNT_V`): a bounty you were told of is noted, `travel to` takes
  you to the quarry and, once it is dead, back to whoever pays.
- **Destinies** (systems/destiny.ts, `RENOWN_V`): renown asks for songs of four different deeds; wealth for 100 coin
  besides a home and a mount; skill, wealth and artistry walk to a teacher, an empty house or a town with work;
  destiny offers wait while thirst, hunger or tiredness need seeing to.
- The round tool records how each death came (`causes`) and a `--only` destiny for probes.

## Generator v35

Destinies made possible (the step before round 11): each of the six destinies (Power, Skill, Lineage, Wealth, Renown,
Artistry) worked out on paper against a week of play (~5,000 turns, ~35 game days), and the rules changed where one
couldn't fit.

- **Coin is coin** (engine/economy.ts, `COIN_V`): a player short of the local coin pays with the rest of their purse,
  foreign coin changed at `EXCHANGE` (`sink:exchange`, `faucet:exchange`); never between players. `worthIn` counts it.
- **One lesson a day** from each teacher (systems/town.ts, `LESSON_V`).
- **Choosings every season and royal weddings that crown the heir** in realms drawn at v35 (engine/chronicle.ts,
  `CROWN_V`): a chosen ruler's term is a season; `wed:<n>` ends reign n that day and crowns the heir with the player
  as consort.
- **Death costs more** (engine/life.ts, `DEATH_V`): besides the grave and the healer's fee, a fifth of every currency
  carried and a tenth of practice.
- **Households** (systems/household.ts): `woo`, `marry`, children born and grown in weeks, `adopt` a town's foundling,
  `heir` names who takes up your life at its end (systems/aging.ts reads it); the spouse and children are props on the
  person, seen by anyone who meets them; `marry` and `adopt` are deeds people talk about.
- **Quality** (engine/quality.ts): made things and works of art come out rough, plain, fine or a masterwork from skill
  and a roll; better things sell for more; a work of art takes the day and practises making; a masterwork in a town
  square is named (`compose a statue called <name> about <topic>`), stays on show and is a `masterwork` deed.
- **Destinies** (systems/destiny.ts, `DESTINY_V`): `destiny` lists the six and `destiny <name>` sets the player's heart
  on one; when nothing more pressing is on, the next step toward it is offered to tap (never the `destiny` verb
  itself). Steps of every destiny are marked for everyone, so changing destiny keeps what was done; reaching one
  is a journal entry and the game goes on.
- **A boat is dragged** (systems/transport.ts, `DRAG_V`): travel while aboard something that only crosses water walks
  you there instead of refusing.

## Generator v34

Fewer steps, fewer loops (sample review, round 10): Joseph's first aim, less walking for a player who only taps, and
fights offered at about even odds.

- **Journeys, not steps** (engine/next.ts, `TRAVEL_V`): a known place a few rooms off is offered as `travel to`, a
  trouble's way offers the journey first, and going round the same few rooms offers a journey out of them.
- **Loops closed**: terms turned down aren't pressed again that day; night outside with no light says a trouble's way
  without pressing it; no climbing back into a cave mouth just left; a trouble far off under other ground no longer
  sends the player down every cave, and none without a light; the way past a warning below ground when every other way
  leads back, and `disarm` for a trap spotted; one wait at an empty lair, then on.
- **Buying**: buy taps only for what the player can pay for and doesn't already carry, a light first when they have
  none, and after dark a shopkeeper who sells a light offers it with its price.
- **Fewer repeats**: the journey line isn't pressed on a player who is stepping by hand; `status` is offered once
  after a while for a player who hasn't looked; a town's "this place stands out" is said on its square only.
- **Fights about even** are offered with the words "about even, it could go either way" (systems/combat.ts, `EVEN_V`).
- **No refused journeys**: a journey is offered only where the walk can take it (places within a walk's reach, a way it
  can find, a trouble below ground by its way down); below ground, on a trouble's own level, the way leads along the level
  to it, and a ladder walked up and down is left; a walk stopped by something too strong offers the way around first.
- **The review** gains `refused-tap`: a command the game offered and then refused (10 in round 9's runs, 0 now).

## Generator v33

Always a tap (sample review, round 9): Joseph's principle that a player could play the whole game by tapping one
reasonable offer each turn.

- **A tap after every turn** (engine/next.ts, `NEXT_V`): when nothing else offers one, the game adds one reasonable next
  step: get clear of a fight you are losing, back out of the dark, take what you just examined, read what has writing,
  talk to someone you haven't, a system's next step (drink, eat, light a lamp, sleep, take on a trouble, see wares,
  pray, travel to a trouble or back to the one who asked), examine something new, head toward a person or a place,
  else a way not yet walked. Offers never repeat what was just done, stop after being passed over or shown often, and
  say their reason at most twice.
- **Ways that make sense**: no step back into a locked door, a warned trap or a hazard's ground while another way is
  open; below ground, the way to the stairs already found when a trouble lies deeper, and back out when not; a trouble
  the player fled from is left for a while (`PARK_TURNS`); a walk stopped by something ahead offers the next step on.
- **Troubles first**: the way to a trouble taken on comes before landmarks; investigate and negotiate lead back to the
  one who asked; a trouble below ground says a light is needed first, and isn't walked to without one.
- **After dark**: with no light, no climbing a tower up and down, no walk out to a sight, the lit streets kept to in a
  town and the way to a known town offered in the wild. A fight you can win offers the next blow; easy game is offered
  as a hunt. A town's rides are mentioned in its first shop, not in every one. "A arcology" reads "an arcology".
- **Pictures**: 23 creatures that were drawn as a stand-in or a borrowed shape get their own (packs/parts/v33-creatures.json).
- **The review** gains `no-tap`, a By sample table, and fairer checks: a bare tap the player took isn't a nag, a shape
  another creature no longer uses isn't shared, gulls a step from water are near water, and "more of" a town on the
  map line matches the map's settlement mark. A `tapper` bot and the
  Just tapping sample play by taps alone; heeding bots take general offers less often, take on troubles they are
  offered, go round warned traps, and don't retry a walk that stopped before its first step.

## Generator v32

What an outside read of A working life and Gods and spells caught (sample review, round 8).

- **Dead ends point on** (`wayOn` in engine/guide.ts, `WAY_ON_V`): "work" with nobody here and "talk" with nobody near
  name the nearest town, with taps to walk there; "drink" and "fill" with no water offer "where is water". In a town,
  "work" where nobody hires names who takes on hands by the day and the way (`hireWay` in systems/society.ts). An empty
  house says when its keeper is back. Taps to go name one of the four ways (`step` in engine/text.ts).
  A player earns one day's wage a day, whoever pays it (`player.workedOn`), so being sent on to another employer
  never pays twice.
- **Honest hunting** (`QUICK_V` in systems/combat.ts): easy prey that always runs is said to be quick, with what would do
  better than a blade; a creature's line keeps no trees where there are none.
- **A quieter sky** (`SKY_V`, `SKY_TURNS` in systems/survival.ts): the weather and season are said on a look, when they
  change, or once in ten turns, not on every step.
- **Words that hold** (packs/text/fit-v32.json): gulls and salt wind only by water (`fit.coast`), new growth and green
  things not on snow or dry scrub (`fit.green`), leaves turning only in autumn (`fit.autumn`). "a useful scrap", "two
  deer are there too", "pieces of driftwood" (`QUIET_V` in engine/game.ts, also in the picture in words); the
  money-changer's example names this place's money. No reading hint in the dark.
- **The review** gains five checks (`dead-end`, `easy-uncaught`, `ambient-repeat`, `out-of-season`, `retry-refused`),
  and the grammar check reads the picture in words. The worker goes where the game says someone hires and works; the
  mage prays where a god holds sway, trains with teachers and casts only spells it knows; the trader follows the way to
  a shop; only fighting bots hunt by habit, and none chase prey the game says is quick.

## Generator v31

What an outside read of Market day and Court and companions caught (sample review, round 7).

- **Merchants and shops say what they sell** (`MERCHANT_V` in systems/society.ts): "wares" and a bare "buy" near a
  merchant say what they have, how many and the price, with a tap to buy; "buy crate of charms" buys from the merchant
  rather than loading freight; a merchant's line counts what they have left. A shop's wares and the freight board offer
  the cheapest few as taps. In a town street with no shop, "sell" and "wares" say who keeps one and which way.
- **Walks go further and say why they stop** (`FAR_WALK_V` in systems/transport.ts, packs/text/fit-v31.json): a walk can
  take up to 24 steps, people in the town you set out from don't stop it, a front of weather doesn't, and every stop
  says why (a beast ahead, a town reached, the dark, someone met, or a pause for bearings).
- **Words that hold**: no warm air on a snowfield or in a frost (`fit.warm`); rain and storms over snow fall as sleet and
  blizzard; "an arcology", not "a arcology" (`TIDY_V`); no "someone was never found" (`LOST_NAME_V` in engine/lore.ts).
- **Told plainly**: stopping short of a trap and coming home are events, not tips (`TOLD_V`); an illness you have shows
  in status with what would ease it (`ILL_SHOWN_V`); a room too dark to see is as dark in its picture in words
  (`DARK_ALT_V`). When every guide step left waits on something you haven't come across (writing, a creature) for
  `GUIDE_REST` turns, the guide ends and says what is left (`GUIDE_REST_V` in engine/guide.ts).
- **The review** gains seven checks (`placeholder`, `event-as-tip`, `dark-alt`, `unseen-illness`, `junk-word`,
  `bare-again`, `promise`), and each sample's page is chosen to show what its blurb promises (`PROMISES` in
  tools/samples.ts). The trader buys from what the game offers and sells only what it carries; the courtier goes to
  court, asks about tongues and brews; bots look at their reflection when it is offered. Market day moves to a seed whose
  town has shops (`spice`).

## Generator v30

What two outside reads of whole sessions caught (sample review, round 6).

- **Words that hold here and now** (`FIT_V` in engine/game.ts, packs/text/fit-v30.json): no skylark or bees at night, no
  sun or stars under cloud, no roofs and streetlights on an empty heath, no lines about trees where there are none. A way
  down from the open country is in the room's words, and stepping out from under a weather front is said.
- **Weather fronts** (`FRONT_V` in engine/calendar.ts): neighbouring regions share their weather in blocks of 3 x 3, so
  one step no longer goes from a storm to a clear sky.
- **The picture draws what the words name** (engine/art/motifs.ts, packs/parts/v30-motifs.json): gulls, a circling bird,
  a hawk, a heron, gorse, heather, reeds, driftwood, flowers, lizards, sheep, mist, cloud shadows, a faint path and more.
  A covered sky is drawn grey, with no sun, moon or stars.
- **Play**: a stat that rises or the most health you can have is said; a creature you saw as you struck is still there
  to strike, and one that has moved off says where; walks pass easy prey and go round hazards; a tip comes at most three
  times; the way to a lit town in the dark isn't repeated every step; lines start with a capital; "the the", "There is
  berries" and "A ripe berries" are mended; the alt text names the creatures in the picture.
- **The review** (tools/review.ts, scripts/review.ts) gains checks for each thing the outside reads caught (`sky-clash`,
  `weather-jump`, `out-of-place`, `silent-change`, `grammar`, `vanished`, `stuck-walk`, `nag`, `suggest-done`,
  `hidden-exit`) and a coverage table (verbs never tried, tips and suggestions taken, people and things looked at, needs
  offered, taken and met). The same-picture check counts only views of different places. The delver goes down and asks
  the way to a dungeon; bots step up to prey just ahead instead of swinging at air.

## Generator v29

No harm out of nowhere, and fewer bot repeats (sample review, round 5).

- **Trap signs from the surface** (`SIGN2_V` in systems/society.ts, packs/text/signs-v29.json): a trap just inside a cave
  mouth shows its sign before you climb down, and the way is said in words ("down below", "to the east").
- **Walks stop short of any creature that would fight** (`WARY_WALK_V` in systems/transport.ts), not only a strong one:
  the walk says what is ahead and how it sizes up, and the player chooses.
- **A coin for the gods** (`COIN_OFFER_V` in systems/powers.ts): at a shrine, "offer coin" leaves one coin from the purse
  (`sink:offering`).
- The sample bots get away from a creature the game called too strong when it sets on them, read the version 29 signs,
  forget refusals on arriving somewhere new, don't ask status, map, talk or where-is again for the same answer, and pay
  upkeep only on a house they own. The review no longer counts a failed disarm as a fumble.

## Generator v28

Fewer turns spent only stepping, and company on the road (sample review, round 4).

- **Walking in one go** (`WALK_V`, `walkHooks` in engine/game.ts; `walk` in systems/transport.ts): on foot, `travel to`
  a place you know, or to the person or trouble the game is showing the way to, walks up to `WALK_STEPS` rooms toward it.
  Each step is an ordinary move with its hooks and dangers; the walk stops at a person, a creature, a town, anything that
  happened on the way, or when it gets dark. It finds the way round a coast or a thicket (`wayToward`, a search over
  the rooms of the region that the step shown on the way uses too), and it stops short of a creature ahead that is more than a fair match,
  saying so. The step the game offers on the way now also offers the walk.
- **Company on the road** (`FOLLOW_V`, `followHooks` in engine/game.ts; systems/quests.ts): someone walking with you (an
  escort, a rescued traveller) is drawn beside you, named in the picture's words, and carries a lantern at night.
- **Arriving** (`ARRIVE_V` in systems/quests.ts): the way to a letter's, a parcel's or terms' recipient is named for them
  ("toward Peletin", not "toward Polyxe's trouble"), and at the place, with them there, the game says what to do.
- **The dark**: outdoors at night with no light, the game offers the walk to the nearest town you know, whose streets
  are lit.
- **Smaller things**: a plural means all the things the room lists in a group ("examine boulders", "take feathers");
  taking what you already carry says so; walking out of a fight says
  so (`BREAK_V` in systems/combat.ts); a town's evening music is a whole sentence (`MUSIC_V`); a legend that forgot a
  name reads "under someone" (`NAMELESS_V` in engine/lore.ts); what systems add to a room's description is a second
  paragraph (`PARA_V`), so the place reads in a glance on a phone.
- The sample bots take the walk when offered, do what the game says on arriving, keep away from a way that leads to a
  creature the game called too strong, head for a lit town in the dark rather than pace, and only name what they have
  seen. The review counts walks, and a run of steps and walks with nothing between is still walking.

## Generator v27

Something to hunt, and fights you can follow (sample review, round 3).

- **Gentle game near towns** (`COMMONS_V`, `COMMONS` in engine/creatures.ts): new regions draw extra wary and curious
  creatures (hares, deer, crows) on a stream of their own, so there is something to hunt within a walk of any town.
  Nothing hostile is added, so a sanctuary stays safe. In round 2, six of seven samples met nothing to fight.
- **Fights you can follow** (`FIGHT_V`, `packs/text/fight-v27.json`): a blow that doesn't kill says how the creature is
  ("The deer is bleeding now."), and a wary creature does what its sizing-up said: struck at and still standing, it runs
  to a neighbouring room, and the player is told which way, so they can follow it.
- **Animals drawn as themselves** (`CREATURE_ART_V` in engine/art/kit.ts, `packs/parts/v27-creatures.json`): a hare with
  long ears, a rat with its tail, a deer with antlers and a beetle with its legs, where all four shared a shape before.
- **Smaller things**: the map's key names each site it draws ("o a cairn", not "o a site"); the way shown for someone you
  escort leads where they are going, not back home; a step shown on the way never points into a wall.
- The sample bots hunt what looks easy or fair, follow a creature that runs, take what a kill leaves, name a thing in full
  where two things share a word, use only words for what they have seen, and climb out of a dark cave. The review adds
  two checks (`creature-picture`, `fight-end`), counts dark caves it missed, and plays each sample with more bot seeds
  (`--seeds`, default 3) so a check is judged over many runs.

## Generator v26

The way stays shown, and a fight you can judge (sample review, round 2).

- **The way to someone you were sent to** (`STEP_V` in systems/quests.ts, `packs/text/aim-v26.json`): a person who
  points a newcomer to a neighbour with a trouble also offers the first step ("You could try: go e, toward Rovoo"), and
  each place on the way says "On your way: Rovoo the pedlar is close by to the north", with the next step, until they
  arrive. A trouble taken on shows the way to it, and once what you found follows you, the way home. In round 1 the
  sample player was told five times where to go and never found the person.
- **Sizing up a creature** (`SIZE_V`, `sizeUp` in systems/combat.ts): each kind of creature in view gets a line on how a
  fight would go ("The hare looks easy prey for you. It will run if you go for it."), from the same duel arithmetic a
  fight uses. It reads only the player and the creature's kind, never anything a creature remembers.
- **The guide teaches hunting** (`packs/guide/v26.json`, `when: creature`): the first time a creature is in view, a hint
  shows `attack` with that creature's name, and says to walk away if it looks too strong.
- **Smaller things**: status says "You are a wayfarer", not "You are wayfarer"; a guide example names a thing in full
  when two things here share a word ("examine the purple flower").
- The sample bot follows the way, tries a guide example as written, and talks to each person once. The review adds two
  checks (`which`, `sent-on`), and `no-purpose` blames the bot when the game did point somewhere.

## Generator v25

Something to do, and fair warning.

- **An aim for the first hour** (`AIM_V`, `needNear` in systems/quests.ts, `packs/text/aim-v25.json`): someone with
  nothing to ask of a newcomer points them to the nearest neighbour (within `POINT_RANGE` rooms) who has a trouble,
  and says where; "quests" with nothing taken on names that person too. Players used to wander a hundred turns with
  nothing to do because nobody they met happened to have a need.
- **A sign before a trap** (`SIGN_V` in systems/society.ts): underground, a room next to an unknown trap says
  "Careful: ... the way north". A player who walks in anyway is on their guard (a better chance to stop short).
- **A whole word wins** (`WHOLE_WORD_V` in engine/game.ts): "examine clock" means the clock tower, not the clockwork
  bench; it used to ask "Which clock tower?".
- The sample bot goes another way after a sign of a trap, or goes on and searches first.

## Generator v24

Nights you can see by.

- **Moonlight** (`NIGHT_V` in engine/art/daylight.ts): in places drawn at v24 or later the land at night is lit at least
  by the moon, and the night sky is deep blue, not black. A night used to draw nearly black, so a player saw the same
  dark square turn after turn.
- **Dark rooms show dim shapes** (`packs/palettes/v24-night.json`): a room too dark to see in is washed darker, but not
  to black, and the words say so: "only dim shapes. A light would help: outfitters in towns sell one."
  (`packs/text/night-v24.json`), so a player knows where to get one.
- **Lamp-lit streets**: in games at v24 a town's streets are never too dark at night. The curfew still asks for a light
  you carry (`lightHere(true)` counts only your own lights), so the town watch fines as before.

## Generator v23

The first reflection, offered until it is used.

- **A hand mirror where you wake** (`MIRROR_V` in systems/looks.ts, `packs/text/looks-v23.json`): a newcomer finds a
  small hand mirror in the room they wake in (made once, by key, `mirror:<pid>`), and the game points it out at once,
  so the choice of how they look is there from the first turn.
- **Offered until it is used**: walking away from a reflection no longer settles the look. The next mirror or still
  water opens the choice again, and a player who hasn't looked is reminded now and then (every `NUDGE_TURNS` turns near
  a reflection, every `REMIND_TURNS` elsewhere), not just three times.
- **A warning before it is settled**: the first "keep my look" says plainly that it is for good and asks again.
- **No more "hand hand mirror"** (`NAME_V` in engine/world.ts): a thing's adjective is left out when the kind's name
  already has that word, for things drawn or made at v23 or later.

## Generator v22

Things to carry, apart from what stands here.

- **A look lists two things apart** (`SCENERY_V` in engine/game.ts): "You notice ..." now names only what you can pick
  up, and "Fixed in place here: ..." names what stands in the room (a brick terrace, a gate, a boulder). A player used
  to try "take brick" and be told it won't budge, with nothing to say it was scenery. Games before v22 keep one line.
- **The guide teaches status** (`packs/guide/v22.json`): right after a newcomer picks something up, a hint shows them
  `status` (health, hunger, thirst), so they know the numbers before they matter. A guide step can now name the step it
  comes `after`, because the registry overwrites `order` with load order. Steps count only in games at their version.
- The bot reads both lines; the review's scenery check blames the bot, not the game, when the thing was listed as fixed.

## Generator v21

Colours you read are colours you see.

- **Things are drawn in the colour their name gives them** (`packs/palettes/v21-hues.json`, `HUE_V` and `hueOf` in
  engine/art/scene.ts): in places drawn at v21 or later, a blue flower has blue petals, a white feather is white, red
  berries are red, a rusty knife is rust. Scenes and close-ups carry the thing's `hue`; `thingPaint` colours the
  petals or gem where they are much of the part, otherwise the whole thing. Older places look as they did.
- The sample review's colour check reads the colour from the picture's own paint, and tells two feathers in one room
  apart by their colour.

## Generator v20

Food in every town.

- **Every shop sells something to eat and drink** (`packs/provisions`, `PROVISION_V` in systems/town.ts): in towns drawn
  at v20 or later, every shop that a genre's townsfolk keep (the forge, the tinkery, the archive, the oracle's shrine)
  always has that genre's plain food and drink for sale besides its usual stock: bread and a waterskin in the old
  kingdoms, jerky and a water bottle in the wastes, barley cakes at the shrines. A town used to sell food only
  if one of its rooms happened to draw a cook, a grower or an innkeeper, so a traveller with coin could leave a town
  hungry. They sell at the price of things made in town, and each player finds their own few each week, so one
  buyer never empties the shelf for the next. Towns drawn earlier keep the stock they had.
- **New kinds**: waterskin and barley cake (`packs/kinds/v20-provisions.json`).
- **Adventurers ask any shopkeeper for food**: the brain used to read the wares only of keepers it knew sold food; now
  it asks each shopkeeper in town once and remembers who had none, ignores a list of wares when picking up food from
  the ground, believes "you haven't got it" over the purse it saw last, and walks out of town to gather when it is
  hungry with no coin. Now that newcomers start in town (v19), the adventurer's deaths over twenty seeds are about the
  same as before (it starves out in the wild, not in town).

## Unreleased engine

- **Playtest checks** (`npm run runcheck`, tools/runcheck.ts): loops, back-and-forth walks, repeated taps, doubled
  and frequent lines, clashing advice and wrong-direction hints, written beside every playtest run (`-checks.md`).
  Playtest runs are 2,000 turns by default and record where each turn ended.

- **Destiny rounds** (`npm run destiny`, `tools/destiny.ts`, `scripts/destiny.ts`): a tap-only player chooses a
  destiny and plays a week (~5,000 turns) on seeds named for the round, many at once; the round's summary (success per
  destiny, median turn per step, where runs stall, deaths, turns by kind, the share of turns that were a tap) goes in
  `rounds/round-N.json`, with notes in `rounds/round-N.md`. The site build turns them into a results page per round and
  a chaptered "Destiny run" (the best run so far, replayed), linked from the samples index (`tools/rounds.ts`).
- **Faster long runs**: lairs, hazards, genre blends and exits are kept per room (they read only the generated world),
  and a bot run can save lazily (`storeLater` on a session's storage), so a week of play takes ~15 s, not ~80 s.

- **The sample review** (`npm run review`, `tools/review.ts`, `review/GUIDE.md`): plays the sample sessions and runs
  18 checks over them (the map and its line agree, colours in words are drawn, the bot takes what it looks at, stats
  are seen, there is danger and an aim, a reflection in the first room, no long runs of black or the same picture...),
  each finding naming whether the game, the bot or the page should change. Then Claude reads the pages as a player and
  a reviewer and writes the round in `review/rounds/` (round 1 is there), adding checks for what the machine missed.

- **The line under the map says what the map draws**: where the map draws a town, a road or a site next to you,
  "Around you" now names it ("more of Renso all round", "a road to the east") instead of the land underneath, and a
  town it names isn't named again after it. Both read one place for each cell (`cellAt` in systems/core.ts).
  Bots that follow directions now take them from a named place on that line, never from the land.

- **Symptom lines read right**: "The the dread dreams drags at you" is now "The dread dreams drag at you" (a disease's
  word may start with "the", and a plural takes "drag").

Clearer replies.

- **Harm says what it did**: any command that costs you health is followed by "Health 9 of 16", and a warning when you
  are badly hurt, so a trap or a bite is never only a sentence.
- **Replies point to the next step**: `work` with someone who pays by the job says so and points to `accept`; `use`
  or `cast` of something you don't know says so before listing what you do know; a search that finds nothing hidden
  after you have foraged says both; a second prayer in a day says it counts from tomorrow.
- **Fewer repeats**: a regional event (the gods insulted, a beast slain) is told once a visit to its region, and only
  once however many deeds started it. The guide stops after twenty hints even if some steps were never taken, and its
  examples name a thing that is really there ("examine the feather").
- **Wording**: "the the grey cough" and a lower-case "the" opening a sentence in the map's summary are fixed.

Sample players that pay attention.

- **Sample sessions heed the game** (tools/sim.ts `heeding()`, `SimOptions.heed`): the bots in the sample pages answer
  the first reflection, type what a line tells them to type, tap a suggestion now and then, look at what they notice
  and talk to who is there before they walk on, don't turn straight back the way they came, don't ask the same thing
  over and over, and stop repeating a command the game refused. A bot keeping to a heading it was given still turns
  back when told to, and a bot names a person by their name, not by the words that describe them. The courtier keeps
  to town.
- **Different times of day** (`SimOptions.startHour`, `hour` on each sample): each sample starts at its own hour, so
  the pages show morning, noon, evening and night skies. The sample window counts each step against itself, and
  favours turns with people, news and light over turns spent walking in the dark. The blurbs say what each page shows.

Tidier sample pages.

- **Sample pages** (tools/samples.ts): the same view twice in a row is shown once, with a line back to it; every turn
  has an anchor (`#t27`) and its number links to it; the index shows each session's busiest view (people, creatures,
  a town) instead of its first.

- **Adventurers step back out of a hazard**: the step back out of a hot zone or a grave chill was overruled by the
  brain's wandering, so an adventurer could walk on through a whole zone. Stepping out now always wins.

Clearer maps.

- **The text map is easier to read**: two characters a room so squares look square, a frame with north marked,
  cropped to what you have seen instead of a mostly empty grid, and a key that names only the symbols drawn, by
  their land's own name (it used to list some symbols that weren't there and leave others out). Below ground it
  shows the rooms of your level you have walked and the ways up and down, not the land above.
- **The map picture** is cropped the same way and drawn larger; you are a round pin instead of a red cross,
  settlements are little houses and sites are diamonds.
- Sample pages size each map picture to its cells.

Shorter help.

- **Help fits on a phone screen**: plain `help` now gives four short lines (look, move, carry, people), up to three
  commands that would work where you stand (as taps), and how to see more. `help <topic>` lists one group of
  commands (looking, moving, things, people, yourself, fighting, money, making, magic, the realm, other players, the
  game), and `help all` gives every command, a line per group. `help <command>` is as before.

Adventurers and watch mode.

- **Torches can be lit** (packs/actions/v13-light.json, games at v13): `light torch` with a tinderbox or a flame you
  carry. A torch from a stall used to be no light at all. Action rules from a pack now apply only in games at their
  `since` or later.
- **The adventurer looks for a light**: in town it asks each shopkeeper once what they sell and buys a lamp or a
  lantern, or a torch and a tinderbox, and lights the torch in the dark.
- **Adventurers**: a few characters the server plays in each shared world (`ALLQUERY_ADVENTURERS`, 3 by default, at
  most 12; `ALLQUERY_ADVENTURER_MS` sets their pace), with the goal-driven bot's brain, which moved to
  `engine/brain.ts` so the sims and the server share it. They play through the same calls a player's client makes,
  so they can do only what a player can; in any one region only one of them acts a round, and they rest while nobody
  has played in or watched the world for ten minutes. They keep to the Nemesis rules: they never fight a player
  (`pvp on`, duels, party invitations and trades refuse them), they read nothing other players say to them, and
  `who` names them as adventurers. Players can't take an adventurer's name.
- **Watch mode**: `GET /api/watch` lists a world's adventurers (in a fixed order, never by strength) and gives one's
  recent turns: what they typed and what the world answered. In the web client `watch` lists them, `watch <name>`
  follows one (their turns arrive every few seconds, before you have a character too) and `stop` ends it.

Live operator console.

- **A live operator console** (`/operator.html`, server/console.ts): operators sign in with a token made by
  `npm run operator -- add-operator <name>` (shown once; the server keeps only its hash) and work on running shared
  worlds without stopping the server: see who plays and where, inspect a room (from a copy, so nothing is pinned),
  read recent deltas by player or kind, reports, the gap log, the economy and the audit log; freeze, unfreeze or move
  a player while they play, run a live event in character, hide or replace player text, revert a delta, everything
  a player did or everything since a time. A change waits for the calls running on the world, appends its
  `op:<name>` deltas and brings everyone back where they stood, on one thread or on shards; each needs a reason and
  goes in the audit log.
- **Fixed: a seed could name a path.** Shared worlds were kept in a folder named by their seed as typed, so a seed
  with `..` or a slash in it could reach outside the worlds folder. A seed that isn't a plain name is now kept
  under a hash of it (`worldDir`); plain names keep their folders, so no world moves.

Account recovery.

- **Account recovery**: a new account comes with a recovery code, shown once. On another device, or after a browser
  forgot its account, `recover <code>` takes the account up with every character in it; the account gets a new token
  and a new code, and the old ones stop working. `recovery code` shows a new code at any time (and gives accounts made
  before this their first). The server keeps only a hash of each code. New calls `/api/recover` and `/api/recovery`.

Storage for big worlds.

- **Storage for big worlds** (server/worldstore.ts): a shared world is no longer one JSON file rewritten whole. It is a
  snapshot, a log that new deltas are appended to on every flush, and a small state file for the players, so a save
  costs what changed rather than the size of the world. When the log grows as long as the snapshot (or 20,000
  deltas), the two are folded into a new snapshot (written aside, synced, then renamed). Files are read and written a
  line at a time, so no world is ever one string. A crash at any point loads to the same world: a torn last line is
  ignored and the next save rewrites it whole, and a log that outlived its compaction loads without repeats. Worlds
  saved as `world.json` still load and move to the new files on their first save (the old file is kept as
  `world.json.old`). A world file that is there but can't be read is now an error, never a fresh world written over it.
  The operator console, the load test and nightly reconciliation read the new files, and reconciliation now checks
  shared worlds as well as each session's own.

Sample play sessions.

- **Sample play sessions** (`npm run samples`, `tools/samples.ts`): seven test bots play seven worlds in seven genres
  and every turn is written out as a page that reads like the web client, pictures included, so people can see what
  playing looks like before they install. Each page shows the liveliest 100 turns of its run. The site build
  publishes them beside the wiki at `/samples/` on every merge to main.
- **Fixed, from the samples**: a dungeon room's picture crashed the renderer (no ground colours for the dungeon
  biomes, so the web client could not draw any room below ground in a dungeon). They now fall back to cave colours.

Bots and the court.

- **The adventurer bot keeps itself alive**: it buys food and drink only from people who sell them (reading their wares
  and taking the cheapest that feeds or waters it), keeps two of each, fills a flask and drinks at springs before it is
  thirsty. Deaths fell from about 3.6 to 1.8 per 1000 turns over six worlds, and thirst is no longer the main cause.
  Once it has met a need it goes to court and seeks a rank. The progress limit in `tests/balance.test.ts` is now one
  death in 300 turns (was 120), and thirst may kill it at most once in 1000.
- **The way to court** (games at version 10 and later): asked away from court, `court` now says which way the seat
  lies and how far, to the heart of the seat where the court sits.

Play and balance testing.

- **A goal-driven bot** (`adventurer` in tools/sim.ts) plays the way a player climbs: it drinks and eats, steps back
  out of hazard zones, finds a town, works, learns a way, takes on needs and follows where they send it, buys a light
  and goes down into dungeons. Every run now reports the goals reached (a way learned, a need met, a foe killed, a
  hoard reached, a home, a throne and more) and the deepest level.
- **Balance report** (`npm run balance`, tools/balance.ts): what every origin, role, weapon, armour and ability is
  worth and how each origin and role fares in a fight, with limits in `tests/balance.test.ts`: origins (drawn by
  chance) within a point of each other, no role a trap, every newcomer able to beat the weakest creatures, gear priced
  in proportion. A progress limit checks a careful player gets somewhere and doesn't die too often.
- **Fixed, from the adventurer bot**: training as a netrunner crashed, because the role leans a skill (`hacking`) that
  no pack defined. The skill now exists (packs/skills/v8.json), and the pack tests check every skill an origin or
  role names.

Before beta: the content wiki, a quickstart and the full simulated play run.

- **Content wiki** (`npm run wiki`, `tools/wiki.ts`): a page for every kind of pack entry with every entry, all its
  fields, links to what it names and what names it, written from the packs into `wiki/` and checked by the tests
  (`tests/wiki.test.ts`), so it can't fall out of date. The build puts the same pages at `/wiki/` on the server,
  and every merge to main publishes them to GitHub Pages (`.github/workflows/wiki.yml`). Secret-layer facts,
  entries and tags marked secret, and moderation lists are left out.
- **README quickstart** for Windows and Linux: from cloning to playing in a browser and on a phone.
- **Fixed, from the full simulated play run** (22 bots x 6 seeds x 6000 turns, 6 crowds of 16, 300 players on 4
  shards): a curse that weakens (`wasting`) lowered the most hp without lowering hp, so a body could hold more than
  its most. Now a curse clamps the body at once, and every acting turn keeps hp and focus within their most.
- **Fixed, from a progress run** (22 bots x 2 seeds x 6000 turns, logging how far each got): an illness lasts world
  days, thousands of turns, but its symptoms landed on every acting turn, so scurvy starved a body every few dozen
  moves and bots that started in an outbreak died 50 to 116 times a run. Symptoms now land every `SYMPTOM_TURNS` (20)
  acting turns; on that seed deaths fell from about 85 a run to 22.
- **Progress in simulated play**: every in-process run reports deaths by cause, role, skill levels, milestones, coin
  earned and spent by source, quests and kills (`progressOf` in tools/sim.ts), and `npm run sim` prints it.

Stage 8: phones and scale. Nothing generated changes (no new generator version).

- **Region shards**: `ALLQUERY_SHARDS=n` (or `auto`) runs each shared world in n worker threads. Regions go to
  shards in blocks; a shard runs the commands of the players standing in its regions on its copy of the log, and
  the world's main thread accepts a shard's writes only if they still fit what was written meanwhile, then sends
  them to every other shard (engine/cluster.ts). Players walking into another shard's regions are handed over with
  their unread news; talk crosses shards.
- **Interest management**: a shard hears only of players on other shards near the player acting; `/api/sync`
  takes `near=x,y&radius=n` to give a client only what happened near it.
- **Each region's compute budget is sized to its server**: how many commands a region takes before it slows comes
  from how fast this server runs commands and how many regions are busy (`regionBudget`).
- **New packs without disconnecting anyone**: packs dropped into `<data>/packs` (or `ALLQUERY_PACKS`) load within
  30 s if they only add content above the running version; every world swaps to them in place, and every player
  keeps their place and unread news (`reloadPacks`). A pack that would change anything loaded is refused.
- **Phones**: the page installs as an app (manifest, icon, service worker, offline shell), and `clients/app` wraps
  the same page in native shells with Capacitor (`ALLQUERY_SERVER` at build points it at a server).
- **Load test**: `npm run load` runs many players across many regions against the built server on shards, and
  checks the saved world; it is the stage 8 gate (`tests/gate-stage8.test.ts`) and a CI step.

Actor tiers rebuilt to stay well clear of the Nemesis patent (rules and reasons in CLAUDE.md, "Actors and the
Nemesis patent"). Nothing generated changes.

- People no longer keep a personal record of what a player did to them, and nobody rises because of a fight.
  A person is near-player only while caught up in a world event (an open need, an illness), through `tierHooks`.
- What people say they know of you is gossip: the newest news of your deeds that reached their region, the same
  from everyone there, and nothing at all if you did it in disguise.
- Only prey that never opposes players (wary, tame or curious) counts toward hunting an area out.
- The simulation budget gives a little more to a settlement's near-player person.
- Actor tiers are on by default on the server; `ALLQUERY_ACTOR_MEMORY=off` turns them off.
- Decisions recorded: English-only play, in-world languages for flavour, no real-money sales, PvP opt-in
  everywhere, and the ways players will talk in stage 7.

## Generator v19

Towns, staged scenes and the time of day. Places first drawn at v19 change; v1 to v18 snapshots and golden hashes
still pass, so every place a player has seen looks as it did.

- **The adventurer climbs out of a dark cave when something moves close by** (engine/brain.ts): starting in town it
  finds caves sooner, and it kept walking into a spider's dark without a light and dying there.
- **The body stays within its most after every turn** (engine/game.ts): a tick that lowers the most focus, stamina or
  health (a fading power, thirst, a curse) used to leave the body above it until the next turn's tick; it is now kept
  within it at once. A bot that started in town showed it (focus 13 of 12 for one turn).
- **Newcomers start in a town** (`townStart` in engine/world.ts): a new character in a game at v19 starts on the square
  of the nearest town in the sanctuary, among people, instead of out in the hills. The sanctuary itself doesn't move.
  `startInTown: false` keeps the old start (tests and scenarios scripted from it).
- **One town, one genre**: every street of a settlement in a v19 region takes the town's genre, so a steampunk town has
  no screens with static rot and a cyberpunk plaza no sheep tracks. Its streets are described as streets
  (packs/townscapes/v19.json, three lines a genre), not as the hillside under them.
- **Towns are drawn as streets** (packs/townscapes, `street()` in engine/art/scene.ts): a row of the genre's buildings
  (roof, height, windows, walls, paving and features such as chimneys, gas lamps, neon or masts), lit windows at night,
  the square left open in the middle. The culture leans the walls, roofs and pattern.
- **Staged scenes** (packs/palettes/v19-stage.json): things, people and creatures drawn larger, in rows, with a dark
  rim and a shadow; a room too dark to see is drawn dark. A plague mark is a yellow cloth on a door in town, never a
  cross in the sky over open country.
- **The sky follows the hour** (engine/art/daylight.ts): the sky's colours, the light on the land, the sun and the moon
  move with the minute of the day, instead of four fixed looks. Scenes carry `minute` for it.

## Generator v18

Food in the wild.

- **Gathering** (`gather`, also "find food", "look for food"): out in the wild a player can look for something to eat
  once a day in each country, by biome: nuts, berries and chanterelles under trees, wild onions and apples in the
  grass, cattail roots and duck eggs in the marsh, mussels at the water's edge, lichen under snow. Most days it feeds
  you (more often with survival skill). Seven new kinds of wild food (`packs/kinds/v18-wild.json`), worth little in
  town, so gathering keeps a traveller alive without being a way to earn. Not in towns or below ground, and not in
  games before v18.
- **A find reads right**: a search or a day's gathering that turns up berries says "some berries", not "a berries".
- **Adventurers live off the land**: they gather when their food runs low away from town, gather again before giving
  up and heading home hungry, and answer "Which handful of nuts?" when they have two.

## Generator v17

A faster world clock, and needs that follow it.

- **The world clock runs three times as fast from 2026-12-16 00:00 UTC** (`HASTE_FROM_MS`, `HASTE` in
  engine/clock.ts): a world day now passes in 40 real minutes, not 2 hours, so a person who types every 15 seconds
  or so spends about ten world minutes a turn and a day is about 144 turns, not 1,440 at the bots' old pace. The
  engine still reads one clock; `worldClock` turns real time into world-clock time, the same as before the switch
  and three times as fast after it, so no world's date jumps and every duration in world time stays as it was.
  Nights, seasons, illnesses, needs' deadlines, aging and reigns all come three times sooner in real time. Who is
  online, rate limits and load stay on real time (`realClock` on a shared world); operators' times are turned into
  world-clock time (`hasten`).
- **Needs follow the clock** (packs/rhythms, games at v17): hunger, thirst and tiredness rise a point each 60, 40 and
  25 world minutes of play, at most one a turn, so time away never counts and a quick player is held to the clock.
  At ten minutes a turn that is about a meal a day, a drink every day or two and a night's sleep every day or so.
  Older games keep rising by effort.
- **The adventurer hears its thirst and tiredness**: it missed the warnings "Your mouth is dry" and "You are
  tired" and only knew from its status, and it never slept when too tired to work. It now drinks and sleeps on
  them, and searches the ground for food when it is hungry and carries none. The worker bot drinks too.
- **Simulated play takes ten world minutes a turn** (`TURN_MINUTES` in tools/sim.ts; `npm run sim -- --minutes n`
  sets it), so bots and the sample sessions play at a person's pace on the new clock.

## Generator v16

Outfitting. Nothing already generated changes (v1 to v15 snapshots and golden hashes still pass); towns drawn at v16
or later stock differently.

- **A light and something warm in every genre's towns** (packs/outfits, packs/kinds/v16-outfits.json,
  systems/town.ts): each genre names a light, a warm thing and the shops its townsfolk keep that always sell them,
  besides their usual stock: a lantern and a fur cloak at the loom and the forge, a clay lamp and a wool mantle at the
  pottery, a glowstick and a thermal jacket at the fixer's, a flashlight and a barn coat at the diner, and so on.
  Twelve new kinds, drawn with two shared pictures. Before, a light or a warm coat turned up only by chance in a
  shop's six weekly wares, and in some genres (the wild, pirates) never.
- **The adventurer dresses for the weather**: it buys something warm when it's cold, or when it has coin to spare.

## Generator v15

The pace of the cold. Nothing in the world's generation changes (v1 to v14 snapshots and golden hashes still pass); play
changes only in games at v15.

- **The body cools no faster than the clock allows** (packs/paces/v15.json, systems/survival.ts): out in snow or rain
  without shelter or something warm, cold still rises with each action, but no more than a point every 3 world
  minutes, so it takes about three world hours to reach the cold that hurts. Warming up under a roof is never paced.
- **The cold warns before it hurts**: cold hurts from 60, but its first warning came at 70. Now it warns at 30 ("Shelter,
  a town or something warm would help") and at 50, saying where warmth is: under a roof, below ground or wrapped up.
- **The adventurer looks for warmth**: when it's cold it picks up a pelt it sees, buys a cloak or furs if a seller in
  town has them, stays in town until warm, and otherwise walks back to town, asks the way to a village, or goes down
  where it can. Over six seeds and 2500 turns its deaths fell from 12 to 7, and from cold weather from 5 to none.

## Generator v14

Paces of the body. Nothing in the world's generation changes (v1 to v13 snapshots and golden hashes still pass); play
changes only in games at v14.

- **A need rises no faster than a body's pace** (packs/paces, systems/survival.ts): hunger, thirst and fatigue still
  rise with effort (a point every 8, 5 and 6 actions), but no more than one point every 18, 12 and 15 world minutes.
  However quickly someone plays, a world day holds at most about three meals of hunger and five drinks of thirst.
  Before, a quick player (or the adventurers, a command every few seconds) needed seven meals a world day and could
  earn a wage only once a day per employer, so hunger was the commonest death. The adventurer's deaths in 2500 turns
  over six seeds fell from 25 to 12, and from hunger from 12 to 2.

## Generator v13

Houses and caravans. Nothing in the world's generation changes (v1 to v12 snapshots and golden hashes still pass); play
changes only in games at v13, and shared homes need a shared world.

- **Keys to a home** (systems/homes.ts): the owner of a built home can `key <name>` another player (six keys at most)
  and `take back key from <name>`; `keys` lists who holds one. A keyholder shelters there whatever the door rules say,
  and their visits keep the home up as the owner's do, so a shared home doesn't fall to ruin while one of them keeps
  coming back. A town house is let in one name, so it takes no keys.
- **Handing a home over**: `give home to <name>`, with them standing there, makes the home theirs; the giver keeps a
  key to a built home, both journals say so, and a town house keeps the week its upkeep is paid to.
- **Freight** (systems/freight.ts, packs/freight, packs/holds): in a town whose producer is working, `load <good>`
  buys a crate of it at a little under its worth (`sink:freight`); `unload` sells it in a town that needs the good and
  doesn't make it, paid by how short the town is (most when it has none, `faucet:freight`). A town takes two crates
  of a good a day. On foot a player carries one crate; a mount or a vehicle carries its hold. `freight` shows what a
  town makes and what it would pay for.
- **A player is a link in the chain**: a delivery counts as a working source of its good in that town for the stores'
  buffer (`supplyHooks` in engine/production.ts), so prices fall and makers who were idle for want of it start again.
  Hauling to a town that had none is the `haul` deed, and the first haul goes in the journal.
- Shops don't buy crates (the `freight` tag); a crate goes to a town that needs what is in it.

## Generator v12

Armies that march. Nothing in the world's generation changes (v1 to v11 snapshots and golden hashes still pass); armies
are drawn on their own stream (`army`), only in games at v12 and only for wars between realms drawn at v12 or later.

- **An army for each side of a war** (engine/armies.ts, packs/armies, one entry per government): it musters at the
  realm's seat on the first day of the war, marches a few regions a day to the field of the next battle on its own
  front, moves between fields after each battle and marches home when peace comes. Where it is is closed form, the
  same for every reader and shard. Its size is drawn once a year and leans the battles it fights, a tenth at most
  (`battleHooks` in engine/war.ts).
- **Seen where it stands**: its region's description says where it marches; at the region's heart the column or camp
  itself, with a picture (`army:march`, `army:camp`). `armies` tells where the realm's armies are.
- **March with it**: `march` at the column falls in (it counts as help in the next battle, like `enlist`); the player
  is carried along a region at a time and stands in the battle. Walking off, or `march stop`, leaves the march.
- **Quartering**: food and drink cost half again in a region where an army is (`priceHooks`).
- The Nemesis rules hold: an army is a group actor, never fought, and nothing a player does to a creature moves or
  grows it (`tests/tiers.test.ts`).

## Generator v11

Group fights. Nothing in the world's generation changes (v1 to v10 snapshots and golden hashes still pass); play changes
only in shared worlds, for players in a party, in games at v11.

- **Side by side** (systems/group.ts, packs/tactics): a party member's strike is noted on the creature
  (`struck:<pid>`). Striking a creature that others of your party here struck in the last ten minutes finds an
  opening: +1 to the hit for each, up to +2 (`flank`, through `swingHooks` in systems/combat.ts).
- **One fight**: a creature angry at one of your party fights you too while you stand with them (`angerHooks`), so
  the danger is shared instead of falling on whoever struck first.
- **Guarding**: `guard <name>` steps in front of a party member here for six turns; a creature's attack on them comes
  to you, rolled against your own dodge and armour (`hitHooks`). `guard nobody` stops.
- **Shared kills**: everyone in the party here who fought the creature has the kill count for them: their journal, a
  cull they were asked for, and a bounty (`shareHooks`, which systems/earn.ts also reads).
- The Nemesis rules hold: all of it is in-fight state on the one creature fought (`tests/tiers.test.ts`).

## Generator v10

Peaceful roads to power: a crown can now be earned without killing whoever wears it. Regions and realms pinned at
v1 to v9 look exactly as before (their snapshots and golden hashes still pass); everything here is drawn on its own
stream (`polity`) and only in games at v10, in realms drawn at version 5 or later.

- **Honours** (systems/honours.ts, packs/honours): every government gives four ranks (a kingdom's knight, banneret,
  marcher lord and royal councillor; a free town's freeman, guild warden, alderman and magistrate; and so on for all
  eighteen). At
  court, `seek advancement` raises you one rank if you stand well enough with the realm, have served it (deeds done
  inside it, weighed by what its government values: needs met, bounties, the sick cured, battles fought, debts
  cleared) and pay the fee (`sink:honours`). A rank halves fines in its realm (`fineHooks` in systems/society.ts),
  changes how people greet you (`talkHooks` in systems/core.ts), and lets you go further. `honours` shows the ranks,
  what the next one needs and how the realm's ruler is chosen.
- **Trades** (packs/trades, `workHooks` in systems/society.ts): working for people raises you to apprentice,
  journeyman and master in that work's skill, which raises the wage by a quarter, a half or double, and counts with
  councils that choose by merit.
- **Chosen rulers** (engine/chronicle.ts): elections, councils and acclamation come round every one to four years on
  a closed-form day. A player of the second rank may `stand for election` at court in the 24 days before; what they
  bring (standing, rank and trade, by the government's weights) is written then (`stand:<k>:<pid>` on the throne), and
  `rulerAt` counts it against the sitting ruler's closed-form weight on the day. A winner rules until the next choosing
  and may stand again. The count is a pure function of the seed and the props, so it comes out the same whoever looks
  first, on any shard.
- **Royal marriage**: where the throne passes by heredity, a player of the third rank may `propose` to the heir at
  court, once a season. If the heir says yes (`wed:<n>`), then when the heir is crowned the player rules beside them as
  consort (above the law, named at court, unable to abdicate a throne that isn't theirs), unless a coup gets there
  first. The reign ends as the heir's does.
- Deeds `honoured`, `stand`, `elected` and `wed-heir`; journal steps `honour`, `trade`, `wed` and `rule`, which the
  goal-driven bots count. Nothing here reads a fight (the Nemesis rules; `tests/tiers.test.ts`).

## Generator v9

Ways to earn. Regions and realms pinned at v1 to v8 look exactly as before (their snapshots and golden hashes still
pass); everything here is drawn on its own stream (`bounty`, `forage`) and only in games at v9. Before this, wages
were the only income a newcomer could count on.

- **Bounties** (systems/earn.ts, packs/bounties): in every settlement whoever keeps the peace (the elder, a sheriff,
  a marshal, a port guard, a compliance officer, by genre) posts one bounty a week on a dangerous creature whose lair
  is within ten rooms of the square, drawn the same for every player. `bounties` reads the notice, with the way and
  distance; kill it, come back and `collect bounty` for 6 coin plus 8 per point of danger, once per player per
  bounty (`faucet:bounty`). A kill last week still counts this week; a kill before the bounty doesn't. Collecting is a
  deed (`bounty`) people talk about and a journal step. Killing writes only on the killer (Nemesis rules hold).
- **Everything worth money has a buyer** (packs/dealers, `wantHooks` in systems/town.ts): in every genre some
  shopkeepers also buy what their shop doesn't deal in, at a poorer price (a cleric takes holy and magic things, a
  fixer metal and crystals, a salvager armour). A test checks that every trophy, find, dungeon loot and forage worth
  3 or more has a buyer in its genre.
- **Found coin is money** (`cashHooks`): coins and notes found in caches or dropped by creatures pay their worth when
  sold, once per coin (`faucet:found`).
- **Foraging** (packs/forage, `findHooks` in systems/core.ts): a search outdoors that turns up no cache may find
  something of the land once a day per region: herbs and nuts in woods, salvage in ruins, wreckage on pirate shores,
  ore in the silver hills. It trains survival.
- **The adventurer bot** keeps to a home town it found, asks the way back when lost, hungry or thirsty, eats only
  what it carries, hunts posted bounties, collects them and sells what it finds.

## Generator v8

Stage 9: dungeons and many more needs. Regions and realms pinned at v1 to v7 look exactly as before (their snapshots
and golden hashes still pass); dungeons are drawn only in regions first seen at v8, and the new needs come only to
people in v8 regions of games at v8. New streams: `dungeon`, and `needs` (the order a person weighs their needs in).

- **Dungeons** (engine/dungeons.ts, packs/dungeons): about one region in six has a dungeon under it, themed by its
  genre: crypts, tombs, mines, sea grottoes, sewers, corporate vaults, foundries, derelict ships, bunkers and
  undercities. Each has two to eight levels of winding rooms reached by stairs (the world now reaches 8 rooms
  down, `Z_MIN = -8`). Deeper levels are bigger, with more lairs of worse creatures and better loot; most levels have
  a locked door with its key lying on the near side, and the deepest room holds a guarded hoard. Reaching it is a
  deed (`delve`), goes in the journal and counts toward a milestone. Caves never open into a dungeon.
- **Secrets below**: hidden caches are likelier and better in dungeons (`cacheHooks` in systems/core.ts), and traps
  grow with depth. Both still come from the secret layer.
- **Set pieces**: a rare authored room for each theme.
- **21 new needs** (packs/needs/v8.json) across every genre: finding a lost child or apprentice, escorting a
  traveller or a healer, rescuing someone held at a lair, recovering what was stolen to a lair, retrieving a relic
  or data lost on a dungeon level, investigating strange lights, a signal or a way into the deep, mending a roof, a
  machine or a circuit, curing someone who is really ill, standing watch by a home, carrying terms to a town
  (presence and trade against the other side, one try a day), and smuggling a parcel past the guards into another
  realm where it is contraband. Every one is real in the world, or the person has none: the lair, the dungeon
  level, the town, the illness. Some needs lead to the next (`then`): once the way into the deep is looked into, the
  person asks for proof from below. Some people give a thing as well as coin (`gifts`).
- **Needs are weighed in a fresh order each week** in v8 regions, so the many new kinds don't crowd out the old ones.

## Generator v7

Stage 7: a shared world. Regions and realms pinned at v1 to v6 look exactly as before (their snapshots and golden
hashes still pass); what follows changes play only in games at v7. One new stream: `starts`.

- **Accounts and shared worlds**: the server holds accounts with up to eight characters each (`/api/account`,
  `/api/character`, `/api/play`, `/api/act`, `/api/poll`, ...). Every character in a world shares one delta log and
  one clock, and sees the others in the same room. Account files hold a hash of the token, never the token.
  `GET /api/sync` gives the public delta feed (no reports, aliases, letters or secrets), so two clients can check
  they agree. The web client plays shared worlds by default (`?mode=solo` for a world of your own, `?mode=local`
  for one in the page).
- **Lawful starts spread out**: when a start is crowded, a new sanctuary opens in country nobody has seen.
- **Talk**: `say`, `shout` (a few rooms away), `emote`, `tell` and `reply` (private), `who`, `ignore`, and letters
  posted from a town that reach players who are away (`post`). All of it is moderated and rate limited, and stores
  player ids, not names.
- **Parties and guilds**: `invite`, `join`, `quit`, party and guild channels (`psay`, `gsay`), `fellows`, loot
  turns, guild ranks (`promote`, `demote`), a treasury (`tithe`, `draw`) and guild houses (`guild claim`).
- **Player trading**: `trade with`, `trade offer`, `trade accept`: both sides see the whole deal, and it moves in
  one step or not at all.
- **Newcomer claims**: a newcomer's first home is theirs alone for twelve weeks; nobody else can take what lies in
  it or take it over as a ruin.
- **Petitions** to in-world governments at a town's square: a pardon (pay off a fine), a guild charter, a hearing.
- **PvP is opt-in everywhere**: `pvp on|off`, `duel`, `yield`. Open fights need both players to have agreed and
  never happen in a sanctuary; local law still punishes them. Duels are lawful anywhere, end at the first fall,
  and nobody dies of one. The stage 7 gate checks that a newcomer at a start can't be attacked without consent.
- **Shared and per-player loot at scale**: hidden caches are found once per player; loot turns hold what a kill
  leaves for one party member for an hour.
- **Busy places slow down**: a region with many commands in a short time asks clients to wait a little (`wait`).
  Clients batch commands for automation (`inputs`, at most ten a call, within the rate limit).
- **Delta decay and litter**: things a player drops and nobody touches for fourteen world days crumble away;
  one player may leave at most forty things lying in a region (homes don't count).
- **Bulk revert**: an operator can undo everything one player did, and what others did with it, in one step
  (`npm run operator -- world <seed> revert-player <id> ...`); the log still conserves.
- **Erasure**: what players write that names them is sealed under a key of their own; deleting a character deletes
  the key, and their words read as erased everywhere.
- New hooks: `takeHooks`, `dropHooks` (core.ts), `homeGuestHooks` (building.ts), `fightHooks` (combat.ts). New bots:
  social, duellist, and a crowd runner (`simulateCrowd`, `npm run sim -- --crowd N`). New scenario: `v7-verbs.json`.

## Generator v6

Stage 6: deep systems. Regions and realms pinned at v1 to v5 look exactly as before (their snapshots and golden
hashes still pass); everything below appears only in regions and realms first seen at v6, and in games at v6.

New streams (none of the older names moved): `look`, `production`, `finance`, `war`, `raid`, `breed`, `age`,
`song` and `prophecy`.

- **Looks**: characters start generic. The game still picks an origin, which brings a race and a look; at the first
  reflection the player sees it and may keep or change any of it, told as magic. The class starts as none.
- **Production chains**: towns keep producers that make goods and need goods from nearby towns; every need has a
  second source, so breaking one link (`sabotage`) never stops a chain (the stage 6 gate). Scarcity moves prices;
  locals mend a wrecked producer in a few days, or players `repair` it sooner. `goods` shows a town's trade.
- **Machines and power networks**: water wheels, windmills, sun panels and ley stones make power by place, weather
  and daylight; lamp posts light a room and pumps give water when their network has power. `connect`,
  `disconnect`, `power`.
- **Banks, debt, taxes and black markets**: each government's charter sets a toll at its borders, a bank with
  interest, contraband and how often guards search. `account`, `deposit`, `withdraw`, `borrow`, `repay`, `fence`.
- **Wars and diplomacy**: wars rage at the front where two realms meet; battles every few days, decided by fortune
  and by players who `enlist`; a year of battles ends in a treaty that may move the border. `war`.
- **Vehicle and ship combat**: vehicles have parts (hull, mover, guns) that take lasting damage; raiders of the
  vehicle's own kind (pirates, land raiders, sky raiders, void corsairs) attack out of town. `fire`, `hull`,
  `repair hull`.
- **Taming and breeding**: tamed creatures have natures (small, large, hardy) that change how often they eat, how
  hard they fight and how fast they lose heart. Two loyal companions of a kind `breed`; the young one mixes their
  natures.
- **Summons and constructs**: `summon` a spirit wolf, a bright guardian or a thought form with power; `animate` a
  stone golem or a clockwork hound from materials, and `recharge` it where machines have power.
- **Aging and generations**: everyone ages (a year is 48 world days). Households pass to a child when a life runs
  out, keeping home, needs and opinions; elders know more of the world. A player who dies of old age is followed
  by their child, who keeps the purse, home, deposits, debts and companions. `age`.
- **Player legends**: deeds become songs that travel further than news and change in the telling each year. `songs`.
- **Prophecy**: seers tell, for a small fee, the next event the chronicle holds for their realm, always truly,
  clearly or vaguely. `prophecy`.
- New hooks: `lightHooks`, `waterHooks`, `priceHooks`, `repairHooks`, `sellHooks`, `fitHooks`, `tameHooks`,
  `partHooks`. New bots: engineer, banker, keeper. New scenario: `v6-verbs.json`.

## Generator v5

Stage 5: powers and the full mesh. Regions pinned at v1 to v4 look exactly as before (their snapshots and golden
hashes still pass), and realms keep the version they were first seen at; everything below appears only in regions
and realms first seen at v5, and in games at v5.

New streams (none of the older names moved): `pantheon`, `powers`, `shrine`, `domain:*`, `portal`, `portal:*`,
`hack`, `bend`, `lore`, `legend`, `myth`, `artwork`, `feast`, `history`, `coup`, `companion`, `recognise`, `crave`,
`mutate`, `rad-mutate`, `harvest`, `disaster`, `which`, `price`, and the secret-layer draw `artifact`.

The full mesh:

- Twelve new genres (mythology, sword and sorcery, supernatural, steampunk, weird west, pirates, cyberpunk, robots,
  space opera, utopia, solarpunk, nuclear wastes), each with towns, people, shops, things, a culture, a government,
  a faction, creatures, a death, weather, history and colours. Older regions keep their three genres.
- Forces where genres meet, with counters (iron against the fey, a faraday cage against spirits, lead against
  radiation), suppression zones and conversions between powers.

Powers:

- Power sources (mana, faith, charge, psi and more) that work where their axis is strong and fail where a
  suppression holds. Spells by role and from books, hacking terminals and machines, portals whose far end is a hash
  of their id (the same for everyone, with a way home written down when someone first steps through), wishes that
  follow fixed rules (no money, no more wishes, only what you could carry, costs from how far the thing strays from
  the place), a pantheon per world with patrons, favour, rivals and wrath, and curses that prayer, offerings or
  counters lift.

Lore:

- Named artifacts lost at a place drawn from the server key, with three clues; legends and myths told in towns;
  the first finder of a place recorded for good; rumours players plant; art players make and others can deface;
  feast days; titles from renown.

People:

- Disguises and names you go by, tongues people speak and learn, companions and pets with upkeep, loyalty and decay,
  thrones and succession (a ruler's death leaves the throne empty for three days, then the heir or a claimant takes
  it; coups change how history tells a reign), and regional events started by big deeds.

Making:

- Alchemy: brews from two reagents over a fire, found by trying and written down on recipe cards. Cures by prayer
  and by patching, quarantine of the sick, cyber limbs, mutations and blessings.
- Building: shelters and homes built from named materials, stored as one delta that names them. Homes have rules
  (open or closed), fall to ruin when the owner stays away four weeks, and can be repaired and taken.
- Farming: crops grow as a pure function of the day, soil, season, rain, watering and disasters.
- Transports: mounts and vehicles that suit the genre blend, sold in towns, with fuel or stamina, crossing water,
  rock or thorns by what they can do, and travel to known places within reach.
- Ecology: hunt out a region's prey and its predators come down to the town for a week.
- Disasters: rare seasonal events per realm from the seed (eruptions, star falls, floods, storms, quakes and more),
  with a struck place, prices that rise, crops ruined or watered, and finds left behind once.

Fixes:

- Goods bought from a travelling merchant now reach the pack (they were made straight into it, where the pack never
  lists them).
- Speaking ill of a god nobody in this world worships says so, rather than cursing the local patron by mistake.
- A travelling seeker speaks of the god of their home, where the line once showed a blank slot.

Tests: `tests/gate-stage5.test.ts` (the stage gate on three seeds), `powers`, `lore`, `people5`, `making5` and
`world5` tests, the `v5-verbs` scenario, and four new bots (mage, settler, rider, courtier).

## Generator v4

Stage 4: society, simulation and pixel art. Regions pinned at v1, v2 or v3 look exactly as before (their
snapshots and golden hashes still pass); everything below appears only in regions first seen at v4, and in
games at v4.

New streams (none of the v1, v2 or v3 names moved): `realm`, `reign`, `epidemic:*`, `traveller`, `journey`,
`rumour`, and the secret-layer draws `trap:*` and `past`.

Society:

- Realms are group actors over 4x4 regions, with a government (`packs/governments`) chosen from the genre blend
  at their seat, a culture (`packs/cultures`), a currency and laws (`packs/laws`). A law holds in a region only
  if its order axis is high enough, so frontiers have fewer laws. `laws`, fines, tariffs and curfews.
- Cultures are tag bundles: they drive people's names, greetings, customs, taboos, food in shops, and the roof,
  pattern and tint the art draws. Regions at a realm's edge can be borderlands that mix two cultures.
- Deeds carry values (`packs/deeds`, `packs/virtues`); factions (`packs/factions` plus each realm) weigh them
  their own way. `standing` shows how each one sees you.
- News travels: a deed is heard in its own town after a couple of hours and one region further every half day,
  and on the way it can distort (`packs/rumours`). `news` tells what the town has heard.
- A world clock that runs with no players: rulers, wars, peace and epidemics are closed-form functions of the
  seed and the day (`engine/chronicle.ts`), so a world left empty for years is the same as one ticked every day.
  `history` tells it. Epidemics spread along roads and end.
- Travellers (`packs/travellers`): merchants, pilgrims and messengers on journeys between settlements, resolved
  lazily and identically whoever arrives first. A per-region compute budget decides which are simulated turn by
  turn and which in coarse steps. Merchants carry finite stock; robbed caravans feed lair hoards, which remember
  where their goods came from.
- Jobs (`work`, `packs/jobs`) pay a daily wage from `faucet:wage`; houses (`home`, `pay`) cost money into
  `sink:property` and `sink:upkeep`, and lapse to squatters if upkeep isn't paid. Fines go to `sink:fines`.
- Stealth and theft (`sneak`, `steal`), traps (`packs/traps`, `disarm`, `set`), disease (`packs/diseases`) with
  cures, and the character's forgotten origin (`packs/backstories`, `remember`), revealed by dreams and clues.
- Rarity tiers for places (plain, notable, remarkable, wondrous) from what is actually there.
- The operator console reports faucets and sinks per currency and region (`operator economy`).

Pixel art:

- Part kits (`packs/parts`) and palettes (`packs/palettes`) tinted by genre, material, biome, weather and culture.
- Version 4 scenes draw weather, things, people dressed by role and genre, creatures, travellers, carvings, state
  overlays from deltas (sprung traps, owned houses, plague marks, set snares) and rarity motes, with light
  animation in the web client (off with reduced motion).
- Every zoom level: the local map, `map region`, `map realm` and `map world`, close-ups when you examine one
  thing and portraits when you examine a person. Maps show only places you have seen or been told of.
- Contact sheets of every part kit (`npm run contact`), tested for coverage of every kind, creature and state.

The advisor's intent model:

- A small naive Bayes model, trained on paraphrases written for every verb (`packs/paraphrases`), runs in the
  client and the server. Its output is forced into the grammar: the advisor only offers commands that parse and
  that would work here. It retrains on its own when a pack adds verbs or phrases. `npm run intent` shows what it
  makes of a sentence, and `npm run intent -- --check` how well it reads wording it was not trained on.

## Generator v3

Stage 3: core systems and actor tiers. Regions pinned at v1 or v2 look exactly as before (their snapshots and
golden hashes still pass); everything below appears only in regions first seen at v3, and in games at v3.

New streams (each system owns its names; none of the v1 or v2 names moved): `season`, `weather`, `danger`,
`creature:*`, `roam`, `origin`, `check`, `flee`, `lock`, `price`, `shop`, `need:*`, `notice`, `dream`, and
`setpiece:hunters-camp`, `setpiece:old-battlefield`, `setpiece:hidden-strongbox`.

The world:

- Seasons, weather by region and hour, light by the hour and season, and hazard zones (radiation, miasma, cold,
  wild magic) that hurt until you carry what protects you. Settlements are never hazards.
- Danger scaled by place: 0 in sanctuaries, rising with distance from the start and with decay and strangeness.
- Creatures (`packs/creatures`) in lairs, with behaviours (grazer, skittish, predator, territorial, trickster),
  damage types and resistances. Their positions are a pure function of the clock; a cleared lair stays cleared
  for a while (`culled:<id>` on the region), then something moves back in. Hostile creatures never enter a
  sanctuary.
- Three core set pieces at v3: a hunters' camp, an old battlefield and a hidden strongbox.

The character:

- A small stat core (body, mind, will, reflex, presence), origins and roles as tag bundles, skills that grow
  with practice (square root, capped at 8), stats capped at 6: wide growth, capped height.
- A body: health, stamina, focus, hunger, thirst, fatigue and cold. Needs rise with effort (a few hundred
  actions before thirst turns dangerous). `eat`, `drink`, `sleep` (and `rest`), `status`.
- Equipment: `wield`, `wear`, `remove`; armour and protections (warm, waterproof, sealed, warded).
- Locks and keys: `unlock`, `lock`, keys by tag, lockpicks against the lock's difficulty.
- Melee and ranged combat with damage types (`attack`, `shoot`, `flee`, `use` for abilities and medicine).
  Every roll is drawn from the seed and the turn, so a fight replays the same way.
- Death models by genre (a healer brings you back for a fee, you wake at a shrine, or your story ends with a
  mortal's vow). What you carried lies in a grave where you fell.
- Milestones unlock abilities, tags and small stat gains. Vows (hermit, mortal, pilgrim, pacifist) bind a life.
- The journal: what you did, saw and were told, as a story you can read (`journal`, `journal all`).
- Crafting by tags (`make`, `recipes`): any things that fit a recipe make its result.

People and trade:

- Money is a ledger of `pay` deltas: coin comes only from named faucets (a starting purse, a shop's weekly
  float, quest rewards) and leaves through sinks (healers' fees). No purse can go below zero.
- Item value from tags (`packs/values`); shops as actors (`packs/shops`): `wares`, `buy`, `sell`, `train`.
  Shops always buy below what they sell for. Foreign currency changes hands at a loss.
- Schedules (`packs/schedules`): a person is home at night and out at work by day; shops open only at work.
- Opinions of each player (`opinion:<player>` on the person), from what they did.
- Quests from real needs (`packs/needs`): a lost animal really strayed somewhere, a lair really is near, a
  letter really goes to a real person. `accept`, `quests`, `give`. Finishing one changes the world for
  everyone (the animal is home, the lair is cleared).
- Actor tiers: background (from the seed), detailed (the world has a record about them) and near-player
  (remembers what a player did, fades back after 30 world days). Memory and promotion are built but off unless
  `ALLQUERY_ACTOR_MEMORY=on`, until a patent lawyer has compared them with the Nemesis patent.

Checks:

- Power budget and simulated matchups in CI (`tests/power.test.ts`): bare hands, a spear, seasoned and at the
  cap against creatures of each danger; counters work; abilities and armour stay inside the budget.
- Stage 3 gate (`tests/gate-stage3.test.ts`): a quest from a real need is followed and finished and changes
  the world, a fight replays the same, buy-then-sell always loses money, contention on spawn, move and payment,
  a kill's yield is made once, and kill switches turn trade, crafting and fighting off.
- Nightly reconciliation (`npm run reconcile`, `server/reconcile.ts`) re-runs conservation over every save.
  Conservation now also knows where a spawned thing starts, so a move from the wrong place is caught.
- New bots: fighter, trader, quester, survivor; the body stays in range as a world invariant.
- Sweep: no hostile creature ever stands in a sanctuary, and no start lies in a hazard or in danger.

Engine:

- The parser knows the game's version, so a v2 game never offers v3 verbs.
- Mass nouns (`mass: true` on kinds): "some bread", "some raw hide".
- After `talk`, the next commands are tappable suggestions.

## Generator v2

Stage 2: world depth, the first genre blend and play for everyone. Regions pinned at v1 look exactly as before
(the v1 snapshots and golden hashes still pass); everything below appears only in regions first seen at v2.

- Genre axes: eight noise fields (tech, magic, divinity, decay, order, strangeness, sea, scale) on their own
  streams (`genre/axis/<name>`), blended into genres from `packs/genres` (the wild, high fantasy, post-apocalypse).
- Settlements per region (`settlement/*` streams), roads between neighbouring settlements, genre finds
  (`find:<genre>`), forces where genres meet (`force:<id>`, `packs/forces`), atmosphere lines (`genre/<room>/air`).
- A landmark index per region (settlements, landmarks, water, history) that `where is`, people and books read.
- Deep history once per world (`history/<id>/*`), each kind of event on its own stream.
- People with a role, a job, a home and a range of knowing (`packs/people`); dialogue grammar for ask about.
- Things as tags and properties: materials imply tags, states change them; verbs as rules over tags
  (`packs/actions`: burn, cut, break, light, douse, fill, empty). Books, map scraps, waystones and terminals
  are written from real facts and teach the places they name.
- In borderlands the air can carry the neighbouring genre (`genre/<room>/air-border`).
- Golden hashes in `tests/golden/v2.json`, snapshots in `tests/snapshots/v2.json` (the walk from each start plus
  the nearest settlement square and street, road, force, borderland, wandering person and air line).

Play for everyone (engine, v2 worlds):

- The did-you-mean advisor: up to three real commands that would work here, as tappable suggestions.
- A guided first hour (`packs/guide`) whose hints fade, then stop, and that points newcomers toward people.
- `where is`, player aliases (`alias peek = look`, `unalias`), `hints on|off`, help written from the rules.
- A gap log of unmatched words, unanswered questions and missing things, for designers.
- Protocol: scenes carry `alt` (the picture in words), suggestions carry `options`. The map has a summary in words.
- Web client: settings for text size, colours (high contrast, blue and orange, light), pictures as words,
  sound cues, reduced motion and tips; suggestion buttons.
- Operators: freeze and unfreeze a player, move a player, live events in character, revert since a time, the
  gap report.
- Tests: action rules, salience and perceptual difference, the stage 2 gate (a 50-room border walk, people
  answer only what they could know, a text-only player finishes the first hour), operator tools, new bots
  (guided, talker, crafter) and invariants (no unfilled slots, every picture has words, every suggestion can
  be tapped).

## Generator v1

The first generator of the TypeScript engine (stage 1). Worlds are opened by seed; every region is pinned to
the generator version that first drew it.

- Terrain, biomes, sites, landmarks, rooms, things and creatures from the core packs.
- Named random streams for every system; stream names in v1 are frozen.
- Public layer from the seed, secret layer from the server key (hidden caches found by `search`).
- Golden hashes in `tests/golden/v1.json`, observed-state snapshots in `tests/snapshots/v1.json`.

The stage-0 prototype's worlds and saves are not carried over: v1 is a clean start.
