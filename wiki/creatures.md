<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Creatures

Kind `creatures`: 47 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/creatures/core.json` | v3 | 21 | Creatures: things with needs (food, safety) and a behaviour. wary flees, curious watches, territorial warns then fights, predator hunts, tame does neither. Each lairs on its own stream where its biome, genre and the place's danger allow. |
| `packs/creatures/v4.json` | v4 | 3 | Lairs and bosses of generator version 4: rare strong creatures guarding treasure whose provenance comes from the world's own history. |
| `packs/creatures/v5.json` | v5 | 23 | Creatures of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `plural` | string |  |
| `genres` | list of strings |  |
| `biomes` | list of strings |  |
| `z` | integer |  |
| `chance` | number |  |
| `danger` | integer |  |
| `behaviour` | string |  |
| `hp` | integer |  |
| `attack` | integer |  |
| `damage` | string |  |
| `defence` | integer |  |
| `resist` | object |  |
| `range` | integer |  |
| `group` | list of integers |  |
| `yields` | list of strings |  |
| `tags` | list of strings |  |
| `lines` | object |  |
| `recovers` | integer |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [barrow-king](creatures.md#barrow-king) | barrow king | v4 |
| [bats](creatures.md#bats) | bat swarm | v3 |
| [bear](creatures.md#bear) | bear | v3 |
| [behemoth](creatures.md#behemoth) | behemoth | v3 |
| [black-dog](creatures.md#black-dog) | black dog | v5 |
| [blight-beetle](creatures.md#blight-beetle) | blight beetle | v5 |
| [boar](creatures.md#boar) | wild boar | v3 |
| [bog-lurker](creatures.md#bog-lurker) | bog lurker | v3 |
| [bronze-bull](creatures.md#bronze-bull) | bronze bull | v5 |
| [cave-spider](creatures.md#cave-spider) | cave spider | v3 |
| [clockwork-hound](creatures.md#clockwork-hound) | clockwork hound | v5 |
| [compliance-drone](creatures.md#compliance-drone) | compliance drone | v5 |
| [crab](creatures.md#crab) | shore crab | v3 |
| [crow](creatures.md#crow) | crow | v3 |
| [cyber-psycho](creatures.md#cyber-psycho) | cyberpsycho | v5 |
| [deer](creatures.md#deer) | deer | v3 |
| [drowned-sailor](creatures.md#drowned-sailor) | drowned sailor | v5 |
| [ghoul](creatures.md#ghoul) | feral ghoul | v3 |
| [glass-scorpion](creatures.md#glass-scorpion) | glass scorpion | v3 |
| [glow-roach](creatures.md#glow-roach) | glow roach | v5 |
| [goat](creatures.md#goat) | goat | v3 |
| [goblin](creatures.md#goblin) | goblin | v3 |
| [great-elk](creatures.md#great-elk) | great elk | v4 |
| [hare](creatures.md#hare) | hare | v3 |
| [harpy](creatures.md#harpy) | harpy | v5 |
| [mutant-brute](creatures.md#mutant-brute) | mutant brute | v5 |
| [ox](creatures.md#ox) | ox | v3 |
| [rad-rat](creatures.md#rad-rat) | rad rat | v3 |
| [raider](creatures.md#raider) | raider | v3 |
| [rattler](creatures.md#rattler) | rattlesnake | v5 |
| [restless-ghost](creatures.md#restless-ghost) | restless ghost | v5 |
| [rewilded-bear](creatures.md#rewilded-bear) | rewilded bear | v5 |
| [rogue-drone](creatures.md#rogue-drone) | rogue drone | v5 |
| [runaway-automaton](creatures.md#runaway-automaton) | runaway automaton | v5 |
| [sabre-cat](creatures.md#sabre-cat) | sabre cat | v5 |
| [scrap-crawler](creatures.md#scrap-crawler) | scrap crawler | v5 |
| [sea-serpent](creatures.md#sea-serpent) | sea serpent | v5 |
| [serpent-man](creatures.md#serpent-man) | serpent man | v5 |
| [troll](creatures.md#troll) | troll | v3 |
| [vault-horror](creatures.md#vault-horror) | vault horror | v4 |
| [void-raider](creatures.md#void-raider) | void raider | v5 |
| [war-frame](creatures.md#war-frame) | war frame | v5 |
| [wendigo](creatures.md#wendigo) | wendigo | v5 |
| [wisp](creatures.md#wisp) | will-o-wisp | v3 |
| [wolf](creatures.md#wolf) | wolf | v3 |
| [wyvern](creatures.md#wyvern) | wyvern | v3 |
| [xeno-stalker](creatures.md#xeno-stalker) | xeno stalker | v5 |

<a id="barrow-king"></a>

### barrow-king

Since v4. Pack **core** (`packs/creatures/v4.json`).

- **word**: barrow king
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild)
- **biomes**: [barrow](biomes.md#barrow)
- **z**: -1
- **chance**: 0.5
- **danger**: 3
- **behaviour**: territorial
- **hp**: 40
- **attack**: 7
- **damage**: [cold](damage.md#cold)
- **defence**: 4
- **resist**: [cold](damage.md#cold) 2, [fire](damage.md#fire) -2
- **range**: 0
- **yields**: [gold cup](kinds.md#gold-cup), [jewelled torc](kinds.md#jewelled-torc)
- **tags**: [large](tags.md#large), [humanoid](tags.md#humanoid)
- **boss**: true
- **lines**
  - **here**: A crowned figure sits on a stone chair, its eyes two cold sparks. The barrow king.
  - **attack**: The barrow king strikes with a blade of frost.
  - **flee**: The barrow king does not pursue; it only watches.
  - **dies**: The barrow king crumbles to dust, its crown rolling across the floor.
- **recovers**: 60

**Named by**: [holy-silver (counters)](counters.md#holy-silver), [crypt (dungeons)](dungeons.md#crypt), [tomb (dungeons)](dungeons.md#tomb)

<a id="bats"></a>

### bats

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: bat swarm
- **plural**: bat swarms
- **biomes**: [cave](biomes.md#cave)
- **z**: -1
- **chance**: 0.06
- **danger**: 1
- **behaviour**: territorial
- **hp**: 5
- **attack**: 2
- **damage**: [pierce](damage.md#pierce)
- **defence**: 5
- **range**: 1
- **tags**: [animal](tags.md#animal), [small](tags.md#small)
- **lines**
  - **here**: Bats hang in a rustling mass overhead.
  - **attack**: The bats swirl around you, biting.
  - **flee**: The bats stream away into the dark.
  - **dies**: The last of the bats drop.
- **recovers**: 4

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [grotto (dungeons)](dungeons.md#grotto), [mine (dungeons)](dungeons.md#mine), [sewer (dungeons)](dungeons.md#sewer), [tomb (dungeons)](dungeons.md#tomb), [undercity (dungeons)](dungeons.md#undercity)

<a id="bear"></a>

### bear

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: bear
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy)
- **biomes**: [forest](biomes.md#forest), [hills](biomes.md#hills), [crags](biomes.md#crags)
- **chance**: 0.01
- **danger**: 3
- **behaviour**: territorial
- **hp**: 26
- **attack**: 7
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 1
- **yields**: [raw meat](kinds.md#raw-meat), [pelt](kinds.md#pelt)
- **tags**: [animal](tags.md#animal), [large](tags.md#large)
- **lines**
  - **here**: A bear rises on its hind legs, huge and close, and huffs at you.
  - **attack**: The bear swipes with a paw like a club.
  - **flee**: The bear turns and shambles off.
  - **dies**: The bear sinks down and is still.
- **recovers**: 8

**Named by**: [cull-wolves (needs)](needs.md#cull-wolves)

<a id="behemoth"></a>

### behemoth

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: behemoth
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [scrub](biomes.md#scrub), [crags](biomes.md#crags)
- **chance**: 0.003
- **danger**: 5
- **behaviour**: territorial
- **hp**: 40
- **attack**: 10
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 4
- **resist**: [kinetic](damage.md#kinetic) 2, [pierce](damage.md#pierce) 2, [rad](damage.md#rad) 5
- **range**: 2
- **yields**: [behemoth plate](kinds.md#behemoth-plate)
- **tags**: [large](tags.md#large)
- **lines**
  - **here**: Something vast and scarred grazes on rubble, its hide crusted with old shrapnel.
  - **attack**: The behemoth tramples.
  - **flee**: The behemoth turns away, uninterested.
  - **dies**: The behemoth falls like a building.
- **recovers**: 14

**Named by**: [bunker (dungeons)](dungeons.md#bunker)

<a id="black-dog"></a>

### black-dog

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: black dog
- **genres**: [supernatural](genres.md#supernatural)
- **biomes**: [heath](biomes.md#heath), [hills](biomes.md#hills), [woods](biomes.md#woods), [meadow](biomes.md#meadow)
- **chance**: 0.006
- **danger**: 3
- **behaviour**: predator
- **hp**: 18
- **attack**: 6
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 3
- **yields**: [ectoplasm](kinds.md#ectoplasm)
- **tags**: [animal](tags.md#animal), [spirit](tags.md#spirit)
- **lines**
  - **here**: A huge black dog with eyes like coals watches you from the road.
  - **attack**: The black dog lunges, silent as smoke.
  - **flee**: The black dog turns and pads away into the dark.
  - **dies**: The black dog dissolves into smoke.
- **recovers**: 40

**Named by**: [holy-silver (counters)](counters.md#holy-silver), [crypt (dungeons)](dungeons.md#crypt), [mine (dungeons)](dungeons.md#mine)

<a id="blight-beetle"></a>

### blight-beetle

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: blight beetle
- **genres**: [solarpunk](genres.md#solarpunk)
- **biomes**: [meadow](biomes.md#meadow), [woods](biomes.md#woods), [heath](biomes.md#heath)
- **chance**: 0.03
- **danger**: 0
- **behaviour**: wary
- **hp**: 3
- **attack**: 0
- **damage**: [poison](damage.md#poison)
- **defence**: 4
- **range**: 1
- **yields**: [chitin shard](kinds.md#chitin-shard)
- **tags**: [animal](tags.md#animal), [small](tags.md#small), [insect](tags.md#insect)
- **lines**
  - **here**: A shiny blight beetle chews on a leaf.
  - **attack**: The beetle nips you.
  - **flee**: The beetle flies off with a buzz.
  - **dies**: The beetle crunches.
- **recovers**: 40

**Named by**: [undercity (dungeons)](dungeons.md#undercity)

<a id="boar"></a>

### boar

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: wild boar
- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [marsh](biomes.md#marsh)
- **chance**: 0.02
- **danger**: 1
- **behaviour**: territorial
- **hp**: 12
- **attack**: 3
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 2
- **range**: 1
- **yields**: [raw meat](kinds.md#raw-meat), [hide](kinds.md#hide)
- **tags**: [animal](tags.md#animal)
- **lines**
  - **here**: A wild boar snorts and paws the ground, tusks low.
  - **attack**: The boar slashes with its tusks.
  - **flee**: The boar crashes off through the undergrowth.
  - **dies**: The boar grunts once and dies.
- **recovers**: 4

**Named by**: [cull-wolves (needs)](needs.md#cull-wolves)

<a id="bog-lurker"></a>

### bog-lurker

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: bog lurker
- **biomes**: [marsh](biomes.md#marsh)
- **chance**: 0.012
- **danger**: 3
- **behaviour**: predator
- **hp**: 18
- **attack**: 6
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 1
- **yields**: [hide](kinds.md#hide)
- **tags**: [animal](tags.md#animal), [large](tags.md#large)
- **lines**
  - **here**: Something long and grey lies just under the black water, watching.
  - **attack**: The lurker surges up and drags at you.
  - **flee**: The lurker sinks back under the water.
  - **dies**: The lurker rolls over and floats.
- **recovers**: 4

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [grotto (dungeons)](dungeons.md#grotto), [mine (dungeons)](dungeons.md#mine), [undercity (dungeons)](dungeons.md#undercity)

<a id="bronze-bull"></a>

### bronze-bull

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: bronze bull
- **genres**: [mythology](genres.md#mythology)
- **biomes**: [meadow](biomes.md#meadow), [hills](biomes.md#hills), [heath](biomes.md#heath)
- **chance**: 0.004
- **danger**: 4
- **behaviour**: territorial
- **hp**: 30
- **attack**: 8
- **damage**: [fire](damage.md#fire)
- **defence**: 3
- **range**: 1
- **yields**: [scrap](kinds.md#scrap)
- **tags**: [large](tags.md#large), [machine](tags.md#machine)
- **lines**
  - **here**: A bull of bronze stands snorting fire, its hooves ringing on the stones.
  - **attack**: The bronze bull charges, breathing flame.
  - **flee**: The bronze bull turns away, steaming.
  - **dies**: The bronze bull topples with a clang and goes still.
- **recovers**: 60

**Named by**: [tomb (dungeons)](dungeons.md#tomb)

<a id="cave-spider"></a>

### cave-spider

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: cave spider
- **biomes**: [cave](biomes.md#cave)
- **z**: -1
- **chance**: 0.06
- **danger**: 2
- **behaviour**: predator
- **hp**: 9
- **attack**: 4
- **damage**: [poison](damage.md#poison)
- **defence**: 3
- **range**: 1
- **yields**: [venom sac](kinds.md#venom-sac)
- **tags**: [animal](tags.md#animal)
- **lines**
  - **here**: A pale spider the size of a dog clings to the roof, legs folded.
  - **attack**: The spider drops and bites.
  - **flee**: The spider scuttles into a crack.
  - **dies**: The spider curls up, twitching.
- **recovers**: 4

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [grotto (dungeons)](dungeons.md#grotto), [mine (dungeons)](dungeons.md#mine), [tomb (dungeons)](dungeons.md#tomb), [undercity (dungeons)](dungeons.md#undercity)

<a id="clockwork-hound"></a>

### clockwork-hound

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: clockwork hound
- **genres**: [steampunk](genres.md#steampunk)
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [woods](biomes.md#woods)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: territorial
- **hp**: 12
- **attack**: 4
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 2
- **yields**: [brass cog](kinds.md#brass-cog), [servo](kinds.md#servo)
- **tags**: [machine](tags.md#machine)
- **lines**
  - **here**: A hound of brass and springs clicks toward you, its tail ticking.
  - **attack**: The clockwork hound snaps with steel jaws.
  - **flee**: The clockwork hound winds down and backs away.
  - **dies**: The clockwork hound falls apart in a shower of springs.
- **recovers**: 40
- **resist**: [poison](damage.md#poison) 3, [data](damage.md#data) -2

**Named by**: [mine (dungeons)](dungeons.md#mine)

<a id="compliance-drone"></a>

### compliance-drone

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: compliance drone
- **genres**: [utopia](genres.md#utopia)
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
- **chance**: 0.015
- **danger**: 1
- **behaviour**: curious
- **hp**: 6
- **attack**: 2
- **damage**: [data](damage.md#data)
- **defence**: 4
- **range**: 2
- **yields**: [servo](kinds.md#servo)
- **tags**: [machine](tags.md#machine), [flying](tags.md#flying)
- **lines**
  - **here**: A white drone floats by, scanning you and humming pleasantly.
  - **attack**: The drone zaps you with a calming beam.
  - **flee**: The drone floats away, satisfied.
  - **dies**: The drone drops, its cheerful hum fading.
- **recovers**: 40
- **resist**: [poison](damage.md#poison) 3, [data](damage.md#data) -2

**Named by**: [undercity (dungeons)](dungeons.md#undercity), [vault (dungeons)](dungeons.md#vault)

<a id="crab"></a>

### crab

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: shore crab
- **biomes**: [shore](biomes.md#shore)
- **chance**: 0.04
- **danger**: 0
- **behaviour**: territorial
- **hp**: 4
- **attack**: 1
- **damage**: [pierce](damage.md#pierce)
- **defence**: 4
- **range**: 0
- **yields**: [raw meat](kinds.md#raw-meat)
- **tags**: [animal](tags.md#animal), [small](tags.md#small)
- **lines**
  - **here**: A shore crab raises its claws at you from a rock.
  - **attack**: The crab nips hard.
  - **flee**: The crab scuttles under a stone.
  - **dies**: The crab's legs curl up.
- **recovers**: 4

**Named by**: [grotto (dungeons)](dungeons.md#grotto)

<a id="crow"></a>

### crow

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: crow
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [woods](biomes.md#woods), [shore](biomes.md#shore), [snow](biomes.md#snow)
- **chance**: 0.02
- **danger**: 0
- **behaviour**: curious
- **hp**: 2
- **attack**: 0
- **damage**: [pierce](damage.md#pierce)
- **defence**: 4
- **range**: 3
- **yields**: [feather](kinds.md#feather)
- **tags**: [animal](tags.md#animal), [small](tags.md#small)
- **lines**
  - **here**: A crow hops nearby, watching you with one bright eye.
  - **attack**: The crow pecks at you.
  - **flee**: The crow flaps off, complaining.
  - **dies**: The crow drops in a scatter of black feathers.
- **recovers**: 4

<a id="cyber-psycho"></a>

### cyber-psycho

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: cyberpsycho
- **genres**: [cyberpunk](genres.md#cyberpunk)
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
- **chance**: 0.006
- **danger**: 3
- **behaviour**: predator
- **hp**: 18
- **attack**: 6
- **damage**: [pierce](damage.md#pierce)
- **defence**: 2
- **range**: 2
- **yields**: [mono-knife](kinds.md#mono-knife), [stim injector](kinds.md#stim-injector)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: Someone more chrome than flesh stands twitching in the street, blades out of their wrists.
  - **attack**: The cyberpsycho lunges in a blur of chrome.
  - **flee**: The cyberpsycho screams and runs.
  - **dies**: The cyberpsycho collapses, sparking.
- **recovers**: 40

**Named by**: [sewer (dungeons)](dungeons.md#sewer), [vault (dungeons)](dungeons.md#vault)

<a id="deer"></a>

### deer

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: deer
- **plural**: deer
- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [meadow](biomes.md#meadow)
- **chance**: 0.025
- **danger**: 0
- **behaviour**: wary
- **hp**: 8
- **attack**: 1
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 3
- **group**: 1, 2
- **yields**: [raw meat](kinds.md#raw-meat), [hide](kinds.md#hide)
- **tags**: [animal](tags.md#animal)
- **lines**
  - **here**: A deer watches you from between the trees, ready to run.
  - **attack**: The deer lashes out with its hooves.
  - **flee**: The deer springs away and is gone.
  - **dies**: The deer falls and does not rise.
- **recovers**: 4

<a id="drowned-sailor"></a>

### drowned-sailor

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: drowned sailor
- **genres**: [pirates](genres.md#pirates)
- **biomes**: [shore](biomes.md#shore), [marsh](biomes.md#marsh)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: predator
- **hp**: 12
- **attack**: 4
- **damage**: [cold](damage.md#cold)
- **defence**: 3
- **range**: 1
- **yields**: [doubloon](kinds.md#doubloon)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: A drowned sailor shambles out of the surf, weed in its hair.
  - **attack**: The drowned sailor grabs you with cold wet hands.
  - **flee**: The drowned sailor walks back into the sea.
  - **dies**: The drowned sailor falls apart like wet sand.
- **recovers**: 40
- **group**: 1, 3

**Named by**: [holy-silver (counters)](counters.md#holy-silver), [grotto (dungeons)](dungeons.md#grotto)

<a id="ghoul"></a>

### ghoul

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: feral ghoul
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [cave](biomes.md#cave)
- **chance**: 0.01
- **danger**: 3
- **behaviour**: predator
- **hp**: 18
- **attack**: 6
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 2
- **resist**: [rad](damage.md#rad) 5, [poison](damage.md#poison) 3
- **range**: 2
- **yields**: [scrap](kinds.md#scrap)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: A feral ghoul shuffles in circles, skin hanging in strips, glowing faintly.
  - **attack**: The ghoul claws at you.
  - **flee**: The ghoul staggers off.
  - **dies**: The ghoul collapses into a heap.
- **recovers**: 4

**Named by**: [holy-silver (counters)](counters.md#holy-silver), [bunker (dungeons)](dungeons.md#bunker), [cull-raiders (needs)](needs.md#cull-raiders)

<a id="glass-scorpion"></a>

### glass-scorpion

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: glass scorpion
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [scrub](biomes.md#scrub), [crags](biomes.md#crags)
- **chance**: 0.008
- **danger**: 3
- **behaviour**: territorial
- **hp**: 18
- **attack**: 6
- **damage**: [poison](damage.md#poison)
- **defence**: 4
- **resist**: [kinetic](damage.md#kinetic) 2, [fire](damage.md#fire) 2
- **range**: 1
- **yields**: [shards](kinds.md#shards), [venom sac](kinds.md#venom-sac)
- **tags**: [large](tags.md#large)
- **lines**
  - **here**: A scorpion of cloudy glass, big as a dog, clicks its claws.
  - **attack**: The glass scorpion stings.
  - **flee**: The scorpion backs off into the rocks.
  - **dies**: The scorpion shatters.
- **recovers**: 8

**Named by**: [bunker (dungeons)](dungeons.md#bunker)

<a id="glow-roach"></a>

### glow-roach

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: glow roach
- **genres**: [nuclear-wastes](genres.md#nuclear-wastes)
- **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [marsh](biomes.md#marsh), [cave](biomes.md#cave)
- **chance**: 0.03
- **danger**: 1
- **behaviour**: territorial
- **hp**: 5
- **attack**: 2
- **damage**: [rad](damage.md#rad)
- **defence**: 4
- **range**: 1
- **yields**: [chitin shard](kinds.md#chitin-shard)
- **tags**: [animal](tags.md#animal), [small](tags.md#small), [insect](tags.md#insect)
- **lines**
  - **here**: A roach the size of a cat glows green in the dark.
  - **attack**: The glow roach bites, its jaws hot.
  - **flee**: The glow roach scuttles away.
  - **dies**: The glow roach pops with a sizzle.
- **recovers**: 40
- **group**: 2, 4

**Named by**: [bunker (dungeons)](dungeons.md#bunker)

<a id="goat"></a>

### goat

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: goat
- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [heath](biomes.md#heath), [scrub](biomes.md#scrub)
- **chance**: 0
- **danger**: 0
- **behaviour**: tame
- **hp**: 6
- **attack**: 1
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 2
- **yields**: [raw meat](kinds.md#raw-meat), [hide](kinds.md#hide)
- **tags**: [animal](tags.md#animal), [livestock](tags.md#livestock)
- **lines**
  - **here**: A goat with a frayed rope round its neck eyes you.
  - **attack**: The goat butts you.
  - **flee**: The goat skips away over the rocks.
  - **dies**: The goat lies still.
- **recovers**: 999

**Named by**: [lost-goat (needs)](needs.md#lost-goat)

<a id="goblin"></a>

### goblin

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: goblin
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **biomes**: [hills](biomes.md#hills), [scrub](biomes.md#scrub), [woods](biomes.md#woods), [heath](biomes.md#heath)
- **chance**: 0.015
- **danger**: 2
- **behaviour**: territorial
- **hp**: 9
- **attack**: 3
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 2
- **group**: 1, 3
- **yields**: [crude blade](kinds.md#crude-blade), [bottle of grog](kinds.md#bottle-of-grog)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: A goblin crouches by a stolen fire, picking its teeth with a knife.
  - **attack**: The goblin stabs at you.
  - **flee**: The goblin flees, shrieking.
  - **dies**: The goblin falls with a squeal.
- **recovers**: 4

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [cull-goblins (needs)](needs.md#cull-goblins)

<a id="great-elk"></a>

### great-elk

Since v4. Pack **core** (`packs/creatures/v4.json`).

- **word**: great elk
- **genres**: [wild](genres.md#wild)
- **biomes**: [forest](biomes.md#forest), [woods](biomes.md#woods)
- **chance**: 0.002
- **danger**: 3
- **behaviour**: territorial
- **hp**: 38
- **attack**: 7
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 1
- **yields**: [pelt](kinds.md#pelt), [raw meat](kinds.md#raw-meat)
- **tags**: [animal](tags.md#animal), [large](tags.md#large)
- **boss**: true
- **lines**
  - **here**: An elk as tall as a house stands among the trees, antlers like a crown of branches. The great elk.
  - **attack**: The great elk lowers its antlers and charges.
  - **flee**: The great elk melts into the forest.
  - **dies**: The great elk falls with a sound like a tree coming down.
- **recovers**: 90

<a id="hare"></a>

### hare

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: hare
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
- **chance**: 0.03
- **danger**: 0
- **behaviour**: wary
- **hp**: 3
- **attack**: 0
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 4
- **range**: 2
- **yields**: [raw meat](kinds.md#raw-meat)
- **tags**: [animal](tags.md#animal), [small](tags.md#small)
- **lines**
  - **here**: A hare sits up in the grass, ears turning.
  - **attack**: The hare kicks out.
  - **flee**: The hare bolts away in a zigzag.
  - **dies**: The hare goes still.
- **recovers**: 4

<a id="harpy"></a>

### harpy

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: harpy
- **genres**: [mythology](genres.md#mythology)
- **biomes**: [crags](biomes.md#crags), [hills](biomes.md#hills), [shore](biomes.md#shore)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: predator
- **hp**: 10
- **attack**: 4
- **damage**: [pierce](damage.md#pierce)
- **defence**: 3
- **range**: 3
- **yields**: [feather](kinds.md#feather)
- **tags**: [humanoid](tags.md#humanoid), [flying](tags.md#flying)
- **lines**
  - **here**: A harpy perches on a rock, part woman and part vulture, screeching.
  - **attack**: The harpy dives at you, talons first.
  - **flee**: The harpy flaps off, cursing.
  - **dies**: The harpy falls in a cloud of filthy feathers.
- **recovers**: 40
- **group**: 1, 3

**Named by**: [tomb (dungeons)](dungeons.md#tomb)

<a id="mutant-brute"></a>

### mutant-brute

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: mutant brute
- **genres**: [nuclear-wastes](genres.md#nuclear-wastes)
- **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [hills](biomes.md#hills), [crags](biomes.md#crags)
- **chance**: 0.006
- **danger**: 4
- **behaviour**: territorial
- **hp**: 30
- **attack**: 8
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 1
- **yields**: [scrap](kinds.md#scrap), [rad pills](kinds.md#rad-pills)
- **tags**: [humanoid](tags.md#humanoid), [large](tags.md#large)
- **lines**
  - **here**: A hulking mutant with too many muscles swings a girder like a club.
  - **attack**: The mutant brute smashes the girder down.
  - **flee**: The mutant brute roars and lumbers away.
  - **dies**: The mutant brute crashes down like a falling wall.
- **recovers**: 60

**Named by**: [bunker (dungeons)](dungeons.md#bunker)

<a id="ox"></a>

### ox

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: ox
- **plural**: oxen
- **biomes**: [meadow](biomes.md#meadow), [hills](biomes.md#hills), [heath](biomes.md#heath)
- **chance**: 0
- **danger**: 0
- **behaviour**: tame
- **hp**: 14
- **attack**: 2
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 1
- **range**: 2
- **yields**: [raw meat](kinds.md#raw-meat), [hide](kinds.md#hide)
- **tags**: [animal](tags.md#animal), [livestock](tags.md#livestock)
- **lines**
  - **here**: A big, mild ox stands here, chewing.
  - **attack**: The ox shoves you with its head.
  - **flee**: The ox lumbers away.
  - **dies**: The ox crashes down.
- **recovers**: 999

**Named by**: [lost-ox (needs)](needs.md#lost-ox)

<a id="rad-rat"></a>

### rad-rat

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: rad rat
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [marsh](biomes.md#marsh), [meadow](biomes.md#meadow)
- **chance**: 0.03
- **danger**: 1
- **behaviour**: territorial
- **hp**: 5
- **attack**: 2
- **damage**: [poison](damage.md#poison)
- **defence**: 3
- **range**: 1
- **group**: 2, 4
- **yields**: [raw meat](kinds.md#raw-meat)
- **tags**: [animal](tags.md#animal), [small](tags.md#small)
- **lines**
  - **here**: Rats as big as cats, hairless and blotched, nose through the rubbish.
  - **attack**: A rad rat bites.
  - **flee**: The rats scatter into holes.
  - **dies**: The rats lie twitching.
- **recovers**: 4

**Named by**: [bunker (dungeons)](dungeons.md#bunker), [derelict (dungeons)](dungeons.md#derelict), [sewer (dungeons)](dungeons.md#sewer), [cull-raiders (needs)](needs.md#cull-raiders)

<a id="raider"></a>

### raider

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: raider
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [hills](biomes.md#hills), [meadow](biomes.md#meadow)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: predator
- **hp**: 12
- **attack**: 4
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 3
- **group**: 1, 3
- **yields**: [scrap](kinds.md#scrap), [ration bar](kinds.md#ration-bar)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: A raider in patched leathers watches you, pipe-gun on their shoulder.
  - **attack**: The raider swings a length of rebar.
  - **flee**: The raider runs, swearing.
  - **dies**: The raider goes down and stays down.
- **recovers**: 4

**Named by**: [bunker (dungeons)](dungeons.md#bunker), [cull-raiders (needs)](needs.md#cull-raiders)

<a id="rattler"></a>

### rattler

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: rattlesnake
- **genres**: [weird-west](genres.md#weird-west)
- **biomes**: [scrub](biomes.md#scrub), [crags](biomes.md#crags), [heath](biomes.md#heath)
- **chance**: 0.03
- **danger**: 1
- **behaviour**: territorial
- **hp**: 5
- **attack**: 2
- **damage**: [poison](damage.md#poison)
- **defence**: 5
- **range**: 1
- **yields**: [venom sac](kinds.md#venom-sac)
- **tags**: [animal](tags.md#animal), [small](tags.md#small)
- **lines**
  - **here**: A rattlesnake coils on a warm rock, rattling a warning.
  - **attack**: The rattlesnake strikes!
  - **flee**: The rattlesnake slides under a rock.
  - **dies**: The rattlesnake goes limp.
- **recovers**: 40

**Named by**: [mine (dungeons)](dungeons.md#mine)

<a id="restless-ghost"></a>

### restless-ghost

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: restless ghost
- **genres**: [supernatural](genres.md#supernatural)
- **biomes**: [woods](biomes.md#woods), [meadow](biomes.md#meadow), [heath](biomes.md#heath), [marsh](biomes.md#marsh)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: territorial
- **hp**: 9
- **attack**: 4
- **damage**: [cold](damage.md#cold)
- **defence**: 4
- **range**: 2
- **yields**: [ectoplasm](kinds.md#ectoplasm)
- **tags**: [spirit](tags.md#spirit)
- **lines**
  - **here**: A pale figure stands among the trees, looking for something it lost.
  - **attack**: The ghost passes a cold hand through your chest.
  - **flee**: The ghost fades into the air.
  - **dies**: The ghost lets out a long sigh and is gone.
- **recovers**: 40
- **resist**: [kinetic](damage.md#kinetic) 2, [pierce](damage.md#pierce) 2, [holy](damage.md#holy) -2

**Named by**: [holy-silver (counters)](counters.md#holy-silver), [crypt (dungeons)](dungeons.md#crypt)

<a id="rewilded-bear"></a>

### rewilded-bear

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: rewilded bear
- **genres**: [solarpunk](genres.md#solarpunk)
- **biomes**: [forest](biomes.md#forest), [woods](biomes.md#woods), [hills](biomes.md#hills)
- **chance**: 0.008
- **danger**: 3
- **behaviour**: territorial
- **hp**: 26
- **attack**: 7
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 1
- **yields**: [raw meat](kinds.md#raw-meat), [pelt](kinds.md#pelt)
- **tags**: [animal](tags.md#animal), [large](tags.md#large)
- **lines**
  - **here**: A great bear, wild again after centuries, digs at a log.
  - **attack**: The bear swats you with a heavy paw.
  - **flee**: The bear lumbers away.
  - **dies**: The bear falls heavily.
- **recovers**: 40

**Named by**: [undercity (dungeons)](dungeons.md#undercity)

<a id="rogue-drone"></a>

### rogue-drone

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: rogue drone
- **genres**: [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots)
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [shore](biomes.md#shore)
- **chance**: 0.015
- **danger**: 2
- **behaviour**: territorial
- **hp**: 9
- **attack**: 4
- **damage**: [pierce](damage.md#pierce)
- **defence**: 4
- **range**: 3
- **yields**: [servo](kinds.md#servo), [data chip](kinds.md#data-chip)
- **tags**: [machine](tags.md#machine), [flying](tags.md#flying)
- **lines**
  - **here**: A rogue drone hovers overhead, its red eye fixed on you.
  - **attack**: The drone opens fire!
  - **flee**: The drone zips away over the rooftops.
  - **dies**: The drone spins and crashes in a shower of sparks.
- **recovers**: 40
- **resist**: [poison](damage.md#poison) 3, [data](damage.md#data) -2
- **group**: 1, 3

**Named by**: [foundry (dungeons)](dungeons.md#foundry), [sewer (dungeons)](dungeons.md#sewer), [vault (dungeons)](dungeons.md#vault)

<a id="runaway-automaton"></a>

### runaway-automaton

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: runaway automaton
- **genres**: [steampunk](genres.md#steampunk), [robots](genres.md#robots)
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
- **chance**: 0.004
- **danger**: 4
- **behaviour**: territorial
- **hp**: 30
- **attack**: 8
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 1
- **yields**: [brass cog](kinds.md#brass-cog), [power cell](kinds.md#power-cell)
- **tags**: [machine](tags.md#machine), [large](tags.md#large)
- **lines**
  - **here**: A towering automaton stalks the fields, steam pouring from its joints.
  - **attack**: The automaton swings an iron fist.
  - **flee**: The automaton turns away, its boiler groaning.
  - **dies**: The automaton crashes down and its boiler bursts.
- **recovers**: 60
- **resist**: [poison](damage.md#poison) 3, [data](damage.md#data) -2

**Named by**: [foundry (dungeons)](dungeons.md#foundry), [mine (dungeons)](dungeons.md#mine), [undercity (dungeons)](dungeons.md#undercity), [vault (dungeons)](dungeons.md#vault)

<a id="sabre-cat"></a>

### sabre-cat

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: sabre cat
- **genres**: [sword-sorcery](genres.md#sword-sorcery)
- **biomes**: [scrub](biomes.md#scrub), [hills](biomes.md#hills), [crags](biomes.md#crags), [forest](biomes.md#forest)
- **chance**: 0.01
- **danger**: 3
- **behaviour**: predator
- **hp**: 18
- **attack**: 6
- **damage**: [pierce](damage.md#pierce)
- **defence**: 3
- **range**: 1
- **yields**: [raw meat](kinds.md#raw-meat), [pelt](kinds.md#pelt)
- **tags**: [animal](tags.md#animal), [large](tags.md#large)
- **lines**
  - **here**: A sabre-toothed cat crouches on a rock, tail lashing.
  - **attack**: The sabre cat leaps, fangs bared.
  - **flee**: The sabre cat slinks away into the rocks.
  - **dies**: The sabre cat falls, its great fangs in the dust.
- **recovers**: 40

**Named by**: [tomb (dungeons)](dungeons.md#tomb)

<a id="scrap-crawler"></a>

### scrap-crawler

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: scrap crawler
- **genres**: [robots](genres.md#robots), [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [crags](biomes.md#crags), [hills](biomes.md#hills)
- **chance**: 0.02
- **danger**: 1
- **behaviour**: territorial
- **hp**: 6
- **attack**: 3
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 4
- **range**: 1
- **yields**: [scrap](kinds.md#scrap), [servo](kinds.md#servo)
- **tags**: [machine](tags.md#machine), [small](tags.md#small)
- **lines**
  - **here**: A crawler made of scrap scuttles along, eating anything metal.
  - **attack**: The scrap crawler bites your boot.
  - **flee**: The scrap crawler scuttles under a heap.
  - **dies**: The scrap crawler falls to pieces.
- **recovers**: 40
- **resist**: [poison](damage.md#poison) 3, [data](damage.md#data) -2

**Named by**: [bunker (dungeons)](dungeons.md#bunker), [foundry (dungeons)](dungeons.md#foundry)

<a id="sea-serpent"></a>

### sea-serpent

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: sea serpent
- **genres**: [pirates](genres.md#pirates)
- **biomes**: [shore](biomes.md#shore)
- **chance**: 0.004
- **danger**: 5
- **behaviour**: territorial
- **hp**: 40
- **attack**: 10
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 4
- **range**: 2
- **yields**: [serpent scale](kinds.md#serpent-scale), [raw meat](kinds.md#raw-meat)
- **tags**: [large](tags.md#large), [serpent](tags.md#serpent)
- **lines**
  - **here**: A sea serpent rears out of the surf, taller than a mast.
  - **attack**: The sea serpent crashes down on you.
  - **flee**: The sea serpent sinks back into the deep.
  - **dies**: The sea serpent thrashes and sinks, staining the water red.
- **recovers**: 90
- **boss**: true
- **resist**: [kinetic](damage.md#kinetic) 2, [pierce](damage.md#pierce) 1, [cold](damage.md#cold) 2

**Named by**: [grotto (dungeons)](dungeons.md#grotto)

<a id="serpent-man"></a>

### serpent-man

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: serpent man
- **genres**: [sword-sorcery](genres.md#sword-sorcery)
- **biomes**: [marsh](biomes.md#marsh), [forest](biomes.md#forest), [cave](biomes.md#cave)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: territorial
- **hp**: 10
- **attack**: 4
- **damage**: [poison](damage.md#poison)
- **defence**: 3
- **range**: 2
- **yields**: [venom sac](kinds.md#venom-sac)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: A serpent man sways in the shadows, hissing in a language older than people.
  - **attack**: The serpent man strikes with a venomed blade.
  - **flee**: The serpent man slithers away.
  - **dies**: The serpent man collapses, its scales going dull.
- **recovers**: 40
- **group**: 1, 2

**Named by**: [tomb (dungeons)](dungeons.md#tomb)

<a id="troll"></a>

### troll

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: troll
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **biomes**: [crags](biomes.md#crags), [hills](biomes.md#hills)
- **chance**: 0.008
- **danger**: 4
- **behaviour**: territorial
- **hp**: 30
- **attack**: 8
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **resist**: [kinetic](damage.md#kinetic) 1, [fire](damage.md#fire) -2
- **range**: 1
- **yields**: [troll hide](kinds.md#troll-hide)
- **tags**: [large](tags.md#large)
- **lines**
  - **here**: A troll sits among the rocks like a rock itself, until it moves.
  - **attack**: The troll swings a fist like a boulder.
  - **flee**: The troll lumbers off, grumbling.
  - **dies**: The troll topples with a crash.
- **recovers**: 10

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [cull-goblins (needs)](needs.md#cull-goblins)

<a id="vault-horror"></a>

### vault-horror

Since v4. Pack **core** (`packs/creatures/v4.json`).

- **word**: vault horror
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **biomes**: [cave](biomes.md#cave)
- **z**: -1
- **chance**: 0.02
- **danger**: 4
- **behaviour**: territorial
- **hp**: 45
- **attack**: 8
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 4
- **resist**: [kinetic](damage.md#kinetic) 1
- **range**: 0
- **yields**: [pre-war chip](kinds.md#pre-war-chip), [antibiotics](kinds.md#antibiotics)
- **tags**: [large](tags.md#large)
- **boss**: true
- **lines**
  - **here**: Something huge and many-limbed is curled in the dark among broken machines. A vault horror.
  - **attack**: The vault horror lashes out with a dozen limbs.
  - **flee**: The vault horror drags itself back into the dark.
  - **dies**: The vault horror shudders and is still.
- **recovers**: 60

**Named by**: [bunker (dungeons)](dungeons.md#bunker)

<a id="void-raider"></a>

### void-raider

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: void raider
- **genres**: [space-opera](genres.md#space-opera)
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
- **chance**: 0.012
- **danger**: 2
- **behaviour**: predator
- **hp**: 12
- **attack**: 4
- **damage**: [fire](damage.md#fire)
- **defence**: 3
- **range**: 3
- **yields**: [blaster](kinds.md#blaster), [ration pack](kinds.md#ration-pack)
- **tags**: [humanoid](tags.md#humanoid)
- **lines**
  - **here**: A void raider in scavenged armour levels a blaster at you.
  - **attack**: The void raider fires a crackling bolt.
  - **flee**: The void raider retreats to their ship.
  - **dies**: The void raider falls in a smell of scorched armour.
- **recovers**: 40
- **group**: 1, 3

**Named by**: [derelict (dungeons)](dungeons.md#derelict)

<a id="war-frame"></a>

### war-frame

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: war frame
- **genres**: [robots](genres.md#robots)
- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [scrub](biomes.md#scrub)
- **chance**: 0.002
- **danger**: 5
- **behaviour**: territorial
- **hp**: 40
- **attack**: 10
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 4
- **range**: 3
- **yields**: [power cell](kinds.md#power-cell), [arc welder](kinds.md#arc-welder)
- **tags**: [machine](tags.md#machine), [large](tags.md#large)
- **lines**
  - **here**: An old war frame, three times your height, turns its guns toward you.
  - **attack**: The war frame's cannons roar.
  - **flee**: The war frame powers down and stands still.
  - **dies**: The war frame topples and its core flickers out.
- **recovers**: 90
- **resist**: [kinetic](damage.md#kinetic) 2, [pierce](damage.md#pierce) 2, [poison](damage.md#poison) 3, [data](damage.md#data) -2
- **boss**: true

**Named by**: [derelict (dungeons)](dungeons.md#derelict), [foundry (dungeons)](dungeons.md#foundry), [sewer (dungeons)](dungeons.md#sewer), [vault (dungeons)](dungeons.md#vault)

<a id="wendigo"></a>

### wendigo

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: wendigo
- **genres**: [weird-west](genres.md#weird-west), [supernatural](genres.md#supernatural)
- **biomes**: [snow](biomes.md#snow), [forest](biomes.md#forest), [crags](biomes.md#crags), [hills](biomes.md#hills)
- **chance**: 0.003
- **danger**: 5
- **behaviour**: predator
- **hp**: 40
- **attack**: 10
- **damage**: [cold](damage.md#cold)
- **defence**: 4
- **range**: 2
- **yields**: [bone](kinds.md#bone)
- **tags**: [large](tags.md#large), [spirit](tags.md#spirit)
- **lines**
  - **here**: Something tall and starved stands in the trees, antlers on a skull for a face. A wendigo.
  - **attack**: The wendigo rakes you with long frozen claws.
  - **flee**: The wendigo is gone between one breath and the next.
  - **dies**: The wendigo shrieks and falls, and the cold goes out of the air.
- **recovers**: 90
- **boss**: true
- **resist**: [cold](damage.md#cold) 5, [fire](damage.md#fire) -2

**Named by**: [holy-silver (counters)](counters.md#holy-silver), [crypt (dungeons)](dungeons.md#crypt), [mine (dungeons)](dungeons.md#mine)

<a id="wisp"></a>

### wisp

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: will-o-wisp
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **biomes**: [marsh](biomes.md#marsh), [forest](biomes.md#forest)
- **chance**: 0.02
- **danger**: 1
- **behaviour**: curious
- **hp**: 6
- **attack**: 3
- **damage**: [arcane](damage.md#arcane)
- **defence**: 6
- **resist**: [kinetic](damage.md#kinetic) 3, [pierce](damage.md#pierce) 3
- **range**: 2
- **yields**: [wisp dust](kinds.md#wisp-dust)
- **tags**: [magic](tags.md#magic)
- **lines**
  - **here**: A pale light bobs between the trees, just out of reach.
  - **attack**: The wisp flares and burns.
  - **flee**: The wisp winks out and reappears further off.
  - **dies**: The wisp gutters and goes dark.
- **recovers**: 4

**Named by**: [cold-iron (counters)](counters.md#cold-iron)

<a id="wolf"></a>

### wolf

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: wolf
- **plural**: wolves
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy)
- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [heath](biomes.md#heath), [hills](biomes.md#hills), [snow](biomes.md#snow)
- **chance**: 0.018
- **danger**: 2
- **behaviour**: predator
- **hp**: 10
- **attack**: 4
- **damage**: [kinetic](damage.md#kinetic)
- **defence**: 3
- **range**: 3
- **group**: 1, 3
- **yields**: [raw meat](kinds.md#raw-meat), [pelt](kinds.md#pelt)
- **tags**: [animal](tags.md#animal)
- **lines**
  - **here**: A wolf stands at the edge of sight, head low, watching you.
  - **attack**: The wolf darts in and bites.
  - **flee**: The wolf slinks away, limping.
  - **dies**: The wolf falls with a last snarl.
- **recovers**: 4

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [cull-goblins (needs)](needs.md#cull-goblins), [cull-wolves (needs)](needs.md#cull-wolves)

<a id="wyvern"></a>

### wyvern

Since v3. Pack **core** (`packs/creatures/core.json`).

- **word**: wyvern
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **biomes**: [crags](biomes.md#crags), [snow](biomes.md#snow)
- **chance**: 0.004
- **danger**: 5
- **behaviour**: predator
- **hp**: 40
- **attack**: 10
- **damage**: [pierce](damage.md#pierce)
- **defence**: 4
- **resist**: [pierce](damage.md#pierce) 1
- **range**: 3
- **yields**: [wyvern scale](kinds.md#wyvern-scale)
- **tags**: [large](tags.md#large), [magic](tags.md#magic)
- **lines**
  - **here**: A wyvern circles above, then drops onto a crag, wings spread.
  - **attack**: The wyvern strikes with its barbed tail.
  - **flee**: The wyvern beats into the sky and is gone.
  - **dies**: The wyvern crashes down and does not rise.
- **recovers**: 14

<a id="xeno-stalker"></a>

### xeno-stalker

Since v5. Pack **core** (`packs/creatures/v5.json`).

- **word**: xeno stalker
- **genres**: [space-opera](genres.md#space-opera)
- **biomes**: [forest](biomes.md#forest), [crags](biomes.md#crags), [cave](biomes.md#cave), [marsh](biomes.md#marsh)
- **chance**: 0.006
- **danger**: 4
- **behaviour**: predator
- **hp**: 30
- **attack**: 8
- **damage**: [poison](damage.md#poison)
- **defence**: 3
- **range**: 1
- **yields**: [xeno chitin](kinds.md#xeno-chitin), [venom sac](kinds.md#venom-sac)
- **tags**: [animal](tags.md#animal), [large](tags.md#large)
- **lines**
  - **here**: Something black and many-limbed clings to the rocks, its jaws dripping. A xeno stalker.
  - **attack**: The xeno stalker strikes with an inner jaw.
  - **flee**: The xeno stalker vanishes into a crack.
  - **dies**: The xeno stalker screams and goes still, acid hissing from its wounds.
- **recovers**: 60

**Named by**: [derelict (dungeons)](dungeons.md#derelict)
