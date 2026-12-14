<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Sites

Kind `sites`: 11 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/sites/core.json` | v1 | 11 | Places within a room: one landmark per region, and minor sites scattered by chance. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `name` | string |  |
| `words` | list of strings |  |
| `biomes` | list of strings |  |
| `desc` | string |  |
| `chance` | number |  |
| `up` | boolean |  |
| `upBiome` | string |  |
| `down` | boolean |  |
| `downBiome` | string |  |
| `water` | boolean |  |
| `actorChance` | number |  |
| `actorRole` | string |  |
| `fixtures` | list of strings |  |
| `extras` | list of objects |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [barrow](sites.md#barrow) | barrow mound | v1 |
| [bigtree](sites.md#bigtree) | great tree | v1 |
| [cabin](sites.md#cabin) | abandoned cabin | v1 |
| [cairn](sites.md#cairn) | cairn | v1 |
| [camp](sites.md#camp) | hermit's camp | v1 |
| [cavemouth](sites.md#cavemouth) | cave mouth | v1 |
| [shrine](sites.md#shrine) | old shrine | v1 |
| [spring](sites.md#spring) | spring | v1 |
| [stones](sites.md#stones) | standing stones | v1 |
| [tower](sites.md#tower) | ruined tower | v1 |
| [well](sites.md#well) | stone well | v1 |

<a id="barrow"></a>

### barrow

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: barrow mound
- **words**: barrow, mound, tomb
- **biomes**: [heath](biomes.md#heath), [hills](biomes.md#hills), [meadow](biomes.md#meadow), [scrub](biomes.md#scrub)
- **down**: true
- **downBiome**: barrow
- **desc**: A long grassy barrow mound rises here. A dark opening leads down into it.
- **fixtures**: [carved lintel](kinds.md#carved-lintel)
- **scale**: landmark

<a id="bigtree"></a>

### bigtree

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: great tree
- **words**: tree
- **biomes**: [forest](biomes.md#forest), [woods](biomes.md#woods)
- **up**: true
- **upBiome**: canopy
- **chance**: 0.06
- **desc**: One tree here is far older and taller than the rest, with low branches you could climb.
- **scale**: minor

<a id="cabin"></a>

### cabin

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: abandoned cabin
- **words**: cabin, hut, house
- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [shore](biomes.md#shore), [marsh](biomes.md#marsh), [meadow](biomes.md#meadow)
- **desc**: An abandoned cabin leans here, its door hanging open.
- **fixtures**: [cold hearth](kinds.md#cold-hearth), [chest](kinds.md#chest)
- **extras**
  - **kind**: [satchel](kinds.md#satchel); **chance**: 0.6
- **scale**: landmark

<a id="cairn"></a>

### cairn

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: cairn
- **words**: cairn
- **biomes**: [heath](biomes.md#heath), [hills](biomes.md#hills), [crags](biomes.md#crags), [snow](biomes.md#snow)
- **chance**: 0.04
- **desc**: Someone has built a cairn of piled stones here.
- **scale**: minor

<a id="camp"></a>

### camp

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: hermit's camp
- **words**: camp, hermit, fire
- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [heath](biomes.md#heath), [shore](biomes.md#shore), [marsh](biomes.md#marsh), [scrub](biomes.md#scrub)
- **actorChance**: 1
- **actorRole**: hermit
- **desc**: A small camp has been made here around a smoking fire.
- **fixtures**: [campfire](kinds.md#campfire)
- **scale**: landmark

<a id="cavemouth"></a>

### cavemouth

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: cave mouth
- **words**: cave
- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [forest](biomes.md#forest), [snow](biomes.md#snow)
- **down**: true
- **chance**: 0.05
- **desc**: A cave mouth opens in the rock, cold air breathing out of it.
- **scale**: minor

<a id="shrine"></a>

### shrine

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: old shrine
- **words**: shrine
- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [meadow](biomes.md#meadow), [shore](biomes.md#shore), [hills](biomes.md#hills)
- **actorChance**: 0.5
- **actorRole**: pilgrim
- **desc**: A small stone shrine sits here, its roof green with moss.
- **fixtures**: [offering bowl](kinds.md#offering-bowl)
- **scale**: landmark

<a id="spring"></a>

### spring

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: spring
- **words**: spring, water
- **biomes**: [meadow](biomes.md#meadow), [woods](biomes.md#woods), [hills](biomes.md#hills), [heath](biomes.md#heath), [forest](biomes.md#forest)
- **water**: true
- **chance**: 0.03
- **desc**: A clear spring bubbles up between mossy stones.
- **scale**: minor

<a id="stones"></a>

### stones

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: standing stones
- **words**: stones, circle, ring
- **biomes**: [heath](biomes.md#heath), [hills](biomes.md#hills), [meadow](biomes.md#meadow), [crags](biomes.md#crags), [snow](biomes.md#snow)
- **desc**: A ring of standing stones, each taller than a person, stands here.
- **fixtures**: [standing stone](kinds.md#standing-stone)
- **scale**: landmark

<a id="tower"></a>

### tower

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: ruined tower
- **words**: tower, ruin, ruins
- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [heath](biomes.md#heath), [meadow](biomes.md#meadow), [scrub](biomes.md#scrub)
- **up**: true
- **upBiome**: towertop
- **desc**: A ruined tower of fitted stone rises here, its upper floors open to the sky.
- **fixtures**: [broken stair](kinds.md#broken-stair), [chest](kinds.md#chest)
- **extras**
  - **kind**: [note](kinds.md#note); **chance**: 0.5
- **scale**: landmark

<a id="well"></a>

### well

Since v1. Pack **core** (`packs/sites/core.json`).

- **name**: stone well
- **words**: well
- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
- **water**: true
- **desc**: An old stone well stands here, ringed with worn steps.
- **fixtures**: [well](kinds.md#well)
- **scale**: landmark
