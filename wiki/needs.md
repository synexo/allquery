<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Actor needs (quests)

Kind `needs`: 9 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/needs/core.json` | v3 | 9 | Needs: an actor's unmet goals, the seeds of quests. Each is real: a lost animal is somewhere near, a pest really lairs nearby, a letter goes to a person who exists. The reward comes from what the actor has. |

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
| [cull-goblins](needs.md#cull-goblins) | goblins | v3 |
| [cull-raiders](needs.md#cull-raiders) | raiders | v3 |
| [cull-wolves](needs.md#cull-wolves) | wolves at the flock | v3 |
| [deliver-letter](needs.md#deliver-letter) | a letter to carry | v3 |
| [lost-goat](needs.md#lost-goat) | a lost goat | v3 |
| [lost-ox](needs.md#lost-ox) | a lost ox | v3 |
| [need-hide](needs.md#need-hide) | hides | v3 |
| [need-meat](needs.md#need-meat) | meat for the pot | v3 |
| [need-medicine](needs.md#need-medicine) | medicine | v3 |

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
