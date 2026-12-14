<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Actor needs (quests)

Kind `needs`: 31 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/needs/core.json` | v3 | 9 | Needs: an actor's unmet goals, the seeds of quests. Each is real: a lost animal is somewhere near, a pest really lairs nearby, a letter goes to a person who exists. The reward comes from what the actor has. |
| `packs/needs/v8.json` | v8 | 22 | Needs of generator v8, across every genre and kind of person: the lost and the taken, escorts, stolen and lost things, strange places to look into, mending, cures, watches, talks and smuggling. Each is made real in the world or the person has none. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `jobs` | list of strings |  |
| `genres` | list of strings |  |
| `type` | string |  |
| `wants` | list of strings |  |
| `creatures` | list of strings |  |
| `chance` | number |  |
| `ask` | string |  |
| `thanks` | string |  |
| `fail` | string |  |
| `days` | integer |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [clear-the-depths](needs.md#clear-the-depths) | bringing proof from below | v8 |
| [cull-goblins](needs.md#cull-goblins) | goblins | v3 |
| [cull-raiders](needs.md#cull-raiders) | raiders | v3 |
| [cull-wolves](needs.md#cull-wolves) | wolves at the flock | v3 |
| [cure-illness](needs.md#cure-illness) | a cure | v8 |
| [deliver-letter](needs.md#deliver-letter) | a letter to carry | v3 |
| [escort-healer](needs.md#escort-healer) | a healer's journey | v8 |
| [escort-traveller](needs.md#escort-traveller) | an escort | v8 |
| [guard-home](needs.md#guard-home) | a watch over the house | v8 |
| [investigate-depths](needs.md#investigate-depths) | a way into the deep | v8 |
| [investigate-lights](needs.md#investigate-lights) | strange lights | v8 |
| [investigate-signal](needs.md#investigate-signal) | a strange signal | v8 |
| [lost-apprentice](needs.md#lost-apprentice) | a missing apprentice | v8 |
| [lost-child](needs.md#lost-child) | a lost child | v8 |
| [lost-goat](needs.md#lost-goat) | a lost goat | v3 |
| [lost-ox](needs.md#lost-ox) | a lost ox | v3 |
| [need-hide](needs.md#need-hide) | hides | v3 |
| [need-meat](needs.md#need-meat) | meat for the pot | v3 |
| [need-medicine](needs.md#need-medicine) | medicine | v3 |
| [negotiate-trade](needs.md#negotiate-trade) | terms of trade | v8 |
| [negotiate-truce](needs.md#negotiate-truce) | a truce | v8 |
| [recover-cargo](needs.md#recover-cargo) | stolen cargo | v8 |
| [recover-heirloom](needs.md#recover-heirloom) | a stolen heirloom | v8 |
| [repair-circuit](needs.md#repair-circuit) | a burned-out circuit | v8 |
| [repair-machine](needs.md#repair-machine) | a machine to fix | v8 |
| [repair-roof](needs.md#repair-roof) | a roof to mend | v8 |
| [rescue-crew](needs.md#rescue-crew) | a captured crew member | v8 |
| [rescue-taken](needs.md#rescue-taken) | someone taken | v8 |
| [retrieve-data](needs.md#retrieve-data) | data lost below | v8 |
| [retrieve-relic](needs.md#retrieve-relic) | a relic lost below | v8 |
| [smuggle-goods](needs.md#smuggle-goods) | a parcel to smuggle | v8 |

<a id="clear-the-depths"></a>

### clear-the-depths

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: bringing proof from below
- **type**: retrieve
- **chained**: true
- **items**: bone, shards, scrap, crystal
- **chance**: 1
- **days**: 8
- **ask**: Now go down into {target}, as far as level {place}, and bring me back a {item} from there as proof that it can be done.
- **thanks**: A {item} from the deep. Then people can go down there. You've done this place a service.
- **fail**: Nobody went down. The way stays shut.
- **gifts**: torch, lantern, rope, kerosene lamp

<a id="cull-goblins"></a>

### cull-goblins

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: goblins
- **jobs**: alderman, smith, knight-errant, innkeeper
- **type**: cull
- **creatures**: [goblin](creatures.md#goblin), [troll](creatures.md#troll), [wolf](creatures.md#wolf)
- **chance**: 0.35
- **ask**: There's {creature} {where}, and folk are afraid to use the road. Deal with it?
- **thanks**: The road is safe again, thanks to you. Here.
- **fail**: Nobody uses the east road now.
- **days**: 8

<a id="cull-raiders"></a>

### cull-raiders

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: raiders
- **jobs**: boss, guard
- **type**: cull
- **creatures**: [raider](creatures.md#raider), [rad-rat](creatures.md#rad-rat), [ghoul](creatures.md#ghoul)
- **chance**: 0.35
- **ask**: {creature} have set up {where}. Clear them out and the holdfast will pay.
- **thanks**: Clear? Good work. Here's your cut.
- **fail**: They hit the water tank last night.
- **days**: 6

<a id="cull-wolves"></a>

### cull-wolves

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: wolves at the flock
- **jobs**: shepherd-v2, farmer, drover, reeve
- **type**: cull
- **creatures**: [wolf](creatures.md#wolf), [boar](creatures.md#boar), [bear](creatures.md#bear)
- **chance**: 0.35
- **ask**: Something's been taking our animals: {creature}, lairing {where}. Kill it and I'll pay you.
- **thanks**: It's dead? Then we can sleep again. Take this.
- **fail**: We lost more stock. Some are talking of leaving.
- **days**: 8

<a id="cure-illness"></a>

### cure-illness

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a cure
- **type**: cure
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [solarpunk](genres.md#solarpunk)
- **chance**: 0.5
- **days**: 4
- **ask**: I'm sick, I can hardly stand. If you can find something that cures this, I'll pay what I can.
- **thanks**: It's lifting already. Thank you, thank you.
- **fail**: I got through it, no thanks to anyone.

<a id="deliver-letter"></a>

### deliver-letter

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: a letter to carry
- **jobs**: alderman, reeve, boss, innkeeper, courier
- **type**: deliver
- **chance**: 0.35
- **ask**: I need this letter carried to {target} in {place}. Will you take it? They'll know what it means.
- **thanks**: Delivered, then. Good. Here's what I promised.
- **fail**: Too late now; the news went another way.
- **days**: 8

<a id="escort-healer"></a>

### escort-healer

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a healer's journey
- **type**: escort
- **who**: healer
- **jobs**: cleric, medic, herbalist, street-doc, rad-doctor, ships-surgeon, surgeon, bone-setter, sawbones, clinician, medic-droid, hedge-witch, oracle
- **chance**: 0.12
- **days**: 5
- **ask**: A healer, {who}, is needed in {place}, and I can't spare anyone to go with them. Will you take {who} to {target}?
- **thanks**: They say {who} is already at work in {place}. Thank you.
- **fail**: {who} never reached {place}. People there went without.

<a id="escort-traveller"></a>

### escort-traveller

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: an escort
- **type**: escort
- **who**: cousin
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [solarpunk](genres.md#solarpunk)
- **chance**: 0.09
- **days**: 5
- **ask**: My cousin {who} has to get to {place}, to {target}, and the roads aren't safe. Will you see them there?
- **thanks**: Word came that {who} arrived safe. You kept your word. Take this.
- **fail**: {who} went alone in the end. I've heard nothing since.

<a id="guard-home"></a>

### guard-home

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a watch over the house
- **type**: guard
- **turns**: 30
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [solarpunk](genres.md#solarpunk)
- **chance**: 0.08
- **days**: 4
- **ask**: Something's been prowling round at night, a {creature} from the lair {where}. Stand watch by my house a while?
- **thanks**: Not a scratch on the place. Thank you. Here.
- **fail**: It came back. We lost the hens.

<a id="investigate-depths"></a>

### investigate-depths

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a way into the deep
- **type**: investigate
- **what**: dungeon
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [solarpunk](genres.md#solarpunk)
- **chance**: 0.1
- **days**: 6
- **then**: clear-the-depths
- **ask**: Folk say there's a way down into {target}, {where}. Find out if it's true, and come back and tell me.
- **thanks**: So it's real. Then something must be done about it. Here.
- **fail**: No one went to look. The stories grow.

<a id="investigate-lights"></a>

### investigate-lights

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: strange lights
- **type**: investigate
- **what**: any
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [supernatural](genres.md#supernatural), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [solarpunk](genres.md#solarpunk), [weird-west](genres.md#weird-west)
- **chance**: 0.1
- **days**: 5
- **ask**: There have been lights at night out by {target}, {where}. Go and see what's there, and tell me?
- **thanks**: So that's what it is. Better to know. Here, for your trouble.
- **fail**: Nobody went. The lights still come some nights.

<a id="investigate-signal"></a>

### investigate-signal

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a strange signal
- **type**: investigate
- **what**: any
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [steampunk](genres.md#steampunk), [utopia](genres.md#utopia), [pirates](genres.md#pirates)
- **chance**: 0.1
- **days**: 5
- **ask**: We're picking up a signal from {target}, {where}. Go out there and report what you find.
- **thanks**: Logged. That explains it. Here's your fee.
- **fail**: The signal stopped. We'll never know.

<a id="lost-apprentice"></a>

### lost-apprentice

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a missing apprentice
- **type**: lost-person
- **who**: apprentice
- **genres**: [steampunk](genres.md#steampunk), [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [pirates](genres.md#pirates), [utopia](genres.md#utopia)
- **chance**: 0.1
- **days**: 4
- **ask**: My apprentice {who} went out scavenging and never checked in. Last signal came from {where}. Bring them back?
- **thanks**: There you are, you fool. And you: thank you. Here.
- **fail**: No word from {who}. I fear the worst.
- **gifts**: ration pack, repair kit, stimpak, power cell

<a id="lost-child"></a>

### lost-child

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a lost child
- **type**: lost-person
- **who**: child
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [solarpunk](genres.md#solarpunk), [weird-west](genres.md#weird-west)
- **chance**: 0.1
- **days**: 4
- **ask**: My little one, {who}, went out to play and hasn't come back. Last seen {where}. Please find them.
- **thanks**: You brought them home! I can't thank you enough. Take this.
- **fail**: We never found them. I keep the lamp lit anyway.
- **gifts**: bread, cheese, apple, jar of honey

<a id="lost-goat"></a>

### lost-goat

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: a lost goat
- **jobs**: shepherd-v2, grower, farmer
- **type**: lost-animal
- **creatures**: [goat](creatures.md#goat)
- **chance**: 0.4
- **ask**: One of my goats is out on the hills somewhere, still dragging its rope. Lead it back to me?
- **thanks**: There she is. Take this, and thank you.
- **fail**: The goat's gone for good now.
- **days**: 6

<a id="lost-ox"></a>

### lost-ox

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: a lost ox
- **jobs**: farmer, drover
- **type**: lost-animal
- **creatures**: [ox](creatures.md#ox)
- **chance**: 0.5
- **ask**: My ox broke its tether and wandered off. It can't be far. Find it and bring it home, and I'll pay what I can.
- **thanks**: You found her! Here, take this, with my thanks.
- **fail**: The ox never came home. Wolves, most likely.
- **days**: 6

<a id="need-hide"></a>

### need-hide

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: hides
- **jobs**: weaver, tinker, smith
- **type**: fetch
- **wants**: hide
- **chance**: 0.3
- **ask**: I need a good hide for my work, and the hunters haven't been by. Bring me one?
- **thanks**: Good, thick hide. Here is your pay.
- **fail**: I found another way. Never mind.
- **days**: 8

<a id="need-meat"></a>

### need-meat

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: meat for the pot
- **jobs**: innkeeper, cleric, medic, farmer, grower
- **type**: fetch
- **wants**: meat
- **chance**: 0.35
- **ask**: We've had no meat for days. Bring me some, any kind, and I'll make it worth your while.
- **thanks**: That will feed us for a week. Thank you.
- **fail**: We went without, in the end.
- **days**: 5

<a id="need-medicine"></a>

### need-medicine

Since v3. Pack **core** (`packs/needs/core.json`).

- **word**: medicine
- **jobs**: cleric, medic, herbalist, boss, alderman
- **type**: fetch
- **wants**: medicine
- **chance**: 0.3
- **ask**: Someone here is sick, and I've nothing left to treat them with. Bring me medicine, anything that heals.
- **thanks**: This will save a life. You have my thanks, and this.
- **fail**: We lost them. There was nothing to be done.
- **days**: 4

<a id="negotiate-trade"></a>

### negotiate-trade

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: terms of trade
- **type**: negotiate
- **difficulty**: 7
- **jobs**: alderman, boss, reeve, archon, chieftain, harbourmaster, port-master, mayor, marshal, assembly-speaker, harmony-steward, overseer-unit, shelter-warden, corp-liaison, quartermaster, spice-trader, water-seller, fixer
- **chance**: 0.15
- **days**: 6
- **ask**: I need someone with a silver tongue to carry our terms to {target} in {place}. Talk them round, and come back with a yes.
- **thanks**: A bargain! You've done us all a good turn. Here.
- **fail**: No deal was made. We'll pay more for everything this season.

<a id="negotiate-truce"></a>

### negotiate-truce

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a truce
- **type**: negotiate
- **difficulty**: 9
- **jobs**: knight-errant, hoplite, guard, port-guard, sheriff, deputy, constable, enforcer, sentry-unit, compliance-officer, sellsword, bosun
- **chance**: 0.12
- **days**: 6
- **ask**: There's bad blood between us and {place}. Go and talk peace with {target}, and come back and tell me they'll keep it.
- **thanks**: Peace, then, for now. You may have saved lives.
- **fail**: The quarrel goes on.

<a id="recover-cargo"></a>

### recover-cargo

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: stolen cargo
- **type**: recover
- **items**: crate of chips, power cell, compute core, crate of scrap, doubloon, cask of rum, crate of spice
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [post-apocalypse](genres.md#post-apocalypse), [pirates](genres.md#pirates), [robots](genres.md#robots), [nuclear-wastes](genres.md#nuclear-wastes)
- **chance**: 0.1
- **days**: 6
- **ask**: Raiders hit my stash and dragged off a {item}. It's at a lair {where}. Bring it back and I'll make it worth your while.
- **thanks**: That's my {item}. Good work. Here's your cut.
- **fail**: Written off. Someone's selling it by now.

<a id="recover-heirloom"></a>

### recover-heirloom

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a stolen heirloom
- **type**: recover
- **items**: gold ring, silver dagger, pocket watch, jewelled torc, old photograph
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west)
- **chance**: 0.1
- **days**: 6
- **ask**: Something carried off my family's {item} to its lair {where}. It's all I have of my mother. Get it back?
- **thanks**: My mother's {item}. Thank you. Truly.
- **fail**: It's gone for good. I should stop looking.

<a id="repair-circuit"></a>

### repair-circuit

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a burned-out circuit
- **type**: repair
- **wants**: tech
- **genres**: [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia), [robots](genres.md#robots), [space-opera](genres.md#space-opera)
- **chance**: 0.1
- **days**: 5
- **ask**: A board in the house system burned out. Bring me anything with working tech in it and help me patch it in?
- **thanks**: Lights are back. Thanks. Take this.
- **fail**: Still dark in here.

<a id="repair-machine"></a>

### repair-machine

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a machine to fix
- **type**: repair
- **wants**: metal
- **jobs**: engineer, clockmaker, tinker, human-tinker, repair-unit, fabricator-unit, ship-mechanic, shipwright, gunsmith, smith, bronze-smith, mender, maker, salvager, netrunner
- **chance**: 0.12
- **days**: 5
- **ask**: My best machine's broken and I'm out of metal for the part. Bring me some and lend a hand?
- **thanks**: Running sweet again. Here, you've earned this.
- **fail**: It's still in pieces on the bench.
- **gifts**: repair kit, brass cog, servo, tinderbox, lockpick

<a id="repair-roof"></a>

### repair-roof

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a roof to mend
- **type**: repair
- **wants**: wood
- **jobs**: farmer, grower, innkeeper, barkeep, weaver, potter, fishwife, bee-keeper, farmer, shepherd-v2, reeve, citizen, cantina-keeper
- **chance**: 0.12
- **days**: 5
- **ask**: The roof's leaking and I've nothing to patch it with. Bring me some wood and help me mend it?
- **thanks**: Dry at last. Thank you. Have this.
- **fail**: It still leaks. We put pots down.
- **gifts**: bread, cheese, cooked meat, bowl of noodles

<a id="rescue-crew"></a>

### rescue-crew

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a captured crew member
- **type**: rescue
- **who**: crewmate
- **genres**: [space-opera](genres.md#space-opera), [cyberpunk](genres.md#cyberpunk), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [robots](genres.md#robots), [steampunk](genres.md#steampunk), [utopia](genres.md#utopia), [solarpunk](genres.md#solarpunk)
- **chance**: 0.09
- **days**: 4
- **ask**: Our crewmate {who} was taken. The tracker puts them at a nest {where}. Get them out.
- **thanks**: {who} is back with us. We owe you. Here.
- **fail**: The tracker went dead. {who} is gone.
- **gifts**: stimpak, bacta patch, power cell, ration pack

<a id="rescue-taken"></a>

### rescue-taken

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: someone taken
- **type**: rescue
- **who**: brother
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates)
- **chance**: 0.09
- **days**: 4
- **ask**: They took my brother, {who}! Dragged him off to a lair {where}. Bring him back alive, I beg you.
- **thanks**: {who}, home! I never thought I'd see him again. Take everything I can give.
- **fail**: There was nothing left of {who} to find.
- **gifts**: healing salve, silver dagger, warding charm

<a id="retrieve-data"></a>

### retrieve-data

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: data lost below
- **type**: retrieve
- **items**: data chip, pre-war chip, star chart, tech manual
- **genres**: [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates)
- **chance**: 0.12
- **days**: 8
- **ask**: The {item} we need is somewhere on level {place} of {target}. Nobody who went for it came back. You interested?
- **thanks**: That's the {item}. Clean. Good job.
- **fail**: Forget it. Someone else got there first, or nobody did.
- **gifts**: stimpak, credstick, power cell, repair kit

<a id="retrieve-relic"></a>

### retrieve-relic

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a relic lost below
- **type**: retrieve
- **items**: relic idol, holy water, warding charm, votive figurine, jade idol
- **genres**: [high-fantasy](genres.md#high-fantasy), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [wild](genres.md#wild), [solarpunk](genres.md#solarpunk)
- **chance**: 0.12
- **days**: 8
- **ask**: Our {item} was lost down in {target}, on level {place}, when the last party went in. Will you bring it up?
- **thanks**: The {item}, back where it belongs. You are braver than you look.
- **fail**: It's still down there. Maybe forever.
- **gifts**: mana crystal, holy water, warding charm

<a id="smuggle-goods"></a>

### smuggle-goods

Since v8. Pack **quests-v8** (`packs/needs/v8.json`).

- **word**: a parcel to smuggle
- **type**: smuggle
- **items**: bundle of blades, crate of charms, crate of circuits, sealed cask, crate of relics
- **jobs**: smuggler, fixer, pedlar, buccaneer, quartermaster, spice-trader, scavenger, salvager, witch-woman, dissident, courier, courier-cy, prospector, barkeep, noodle-cook, cantina-keeper
- **chance**: 0.15
- **days**: 6
- **ask**: I've a parcel for {target} in {place}. It's not allowed there, so don't get caught at the border. You'll be well paid.
- **thanks**: It got through? Then here's your money, and we never spoke.
- **fail**: The parcel never arrived. Someone's talking.
