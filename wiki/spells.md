<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Spells

Kind `spells`: 17 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/spells/core.json` | v5 | 17 | Spells (version 5): actions that cost a power source and apply a rule at range or over a room. A fireball is burn sent across a room; a hack, a prayer and a psionic push are the same kind of rule with a different source. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `words` | list of strings |  |
| `power` | string |  |
| `cost` | integer |  |
| `effect` | object |  |
| `stat` | string |  |
| `text` | string |  |
| `deed` | string |  |
| `cooldown` | integer |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [arc-cutter](spells.md#arc-cutter) | arc cutter | v5 |
| [banish](spells.md#banish) | banish | v5 |
| [bless](spells.md#bless) | bless | v5 |
| [calm-mind](spells.md#calm-mind) | calm mind | v5 |
| [crush](spells.md#crush) | crush | v5 |
| [fireball](spells.md#fireball) | fireball | v5 |
| [flame-dart](spells.md#flame-dart) | flame dart | v5 |
| [flamer](spells.md#flamer) | flamer | v5 |
| [flare](spells.md#flare) | flare | v5 |
| [frost-touch](spells.md#frost-touch) | frost touch | v5 |
| [holy-fire](spells.md#holy-fire) | holy fire | v5 |
| [knock](spells.md#knock) | knock | v5 |
| [mend-wounds](spells.md#mend-wounds) | mend wounds | v5 |
| [mind-spike](spells.md#mind-spike) | mind spike | v5 |
| [overload](spells.md#overload) | overload | v5 |
| [scan](spells.md#scan) | scan | v5 |
| [witchlight](spells.md#witchlight) | witchlight | v5 |

<a id="arc-cutter"></a>

### arc-cutter

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: arc cutter
- **words**: arc cutter, cut with the arc, arc
- **cost**: 2
- **effect**
  - **rule**: break
  - **damage**: 3
  - **type**: fire
- **stat**: [reflex](stats.md#reflex)
- **text**: A blue arc hisses out of the cutter.
- **cooldown**: 2
- **power**: [charge](sources.md#charge)

**Named by**: [gadgeteer (roles)](roles.md#gadgeteer)

<a id="banish"></a>

### banish

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: banish
- **words**: banish, exorcise, drive out
- **cost**: 4
- **effect**
  - **damage**: 6
  - **type**: holy
  - **only**: spirit
- **stat**: [will](stats.md#will)
- **text**: You speak the words of banishing.
- **cooldown**: 2
- **power**: [faith](sources.md#faith)

**Named by**: [exorcist (roles)](roles.md#exorcist)

<a id="bless"></a>

### bless

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: bless
- **words**: bless, blessing, ward me
- **cost**: 2
- **effect**
  - **grants**: warded
  - **turns**: 30
- **stat**: [will](stats.md#will)
- **text**: You ask for protection, and feel it settle on you.
- **cooldown**: 2
- **power**: [faith](sources.md#faith)

**Named by**: [exorcist (roles)](roles.md#exorcist), [priest (roles)](roles.md#priest)

<a id="calm-mind"></a>

### calm-mind

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: calm mind
- **words**: calm mind, soothe, pacify
- **cost**: 2
- **effect**: calm true
- **stat**: [mind](stats.md#mind)
- **text**: You reach out and smooth its anger flat.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [psi](sources.md#psi)

**Named by**: [psion (roles)](roles.md#psion)

<a id="crush"></a>

### crush

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: crush
- **words**: crush, telekinesis, psychic crush
- **cost**: 3
- **effect**
  - **rule**: break
- **stat**: [mind](stats.md#mind)
- **text**: You squeeze with your mind.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [psi](sources.md#psi)

**Named by**: [psion (roles)](roles.md#psion)

<a id="fireball"></a>

### fireball

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: fireball
- **words**: fireball, fire ball
- **cost**: 5
- **effect**
  - **damage**: 3
  - **type**: fire
  - **area**: true
  - **rule**: burn
- **stat**: [mind](stats.md#mind)
- **text**: You shape a ball of fire and throw it.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [mana](sources.md#mana)

<a id="flame-dart"></a>

### flame-dart

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: flame dart
- **words**: flame dart, firedart
- **cost**: 2
- **effect**
  - **damage**: 4
  - **type**: fire
- **stat**: [mind](stats.md#mind)
- **text**: A dart of fire leaps from your fingertips.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [mana](sources.md#mana)

**Named by**: [witch (roles)](roles.md#witch)

<a id="flamer"></a>

### flamer

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: flamer
- **words**: flamer, flamethrower, torch them
- **cost**: 3
- **effect**
  - **damage**: 3
  - **type**: fire
  - **area**: true
- **stat**: [reflex](stats.md#reflex)
- **text**: A tongue of burning fuel washes across the room.
- **cooldown**: 2
- **power**: [fuel](sources.md#fuel)

**Named by**: [wastelander (roles)](roles.md#wastelander)

<a id="flare"></a>

### flare

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: flare
- **words**: flare, fire a flare
- **cost**: 1
- **effect**
  - **rule**: burn
  - **grants**: light
  - **turns**: 20
- **stat**: [reflex](stats.md#reflex)
- **text**: A flare hisses and burns bright red.
- **cooldown**: 2
- **power**: [fuel](sources.md#fuel)

**Named by**: [gadgeteer (roles)](roles.md#gadgeteer)

<a id="frost-touch"></a>

### frost-touch

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: frost touch
- **words**: frost touch, frost, chill
- **cost**: 2
- **effect**
  - **damage**: 3
  - **type**: cold
- **stat**: [mind](stats.md#mind)
- **text**: Rime spreads from your hand.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [mana](sources.md#mana)

<a id="holy-fire"></a>

### holy-fire

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: holy fire
- **words**: holy fire, smite the wicked, sacred flame
- **cost**: 3
- **effect**
  - **damage**: 4
  - **type**: holy
- **stat**: [will](stats.md#will)
- **text**: Pale fire falls from above.
- **cooldown**: 2
- **power**: [faith](sources.md#faith)

**Named by**: [priest (roles)](roles.md#priest)

<a id="knock"></a>

### knock

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: knock
- **words**: knock, unlock spell, open lock
- **cost**: 3
- **effect**: unlock true
- **stat**: [mind](stats.md#mind)
- **text**: You speak a word of opening.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [mana](sources.md#mana)

**Named by**: [witch (roles)](roles.md#witch)

<a id="mend-wounds"></a>

### mend-wounds

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: mend wounds
- **words**: mend wounds, heal, healing prayer
- **cost**: 3
- **effect**: heal 5
- **stat**: [will](stats.md#will)
- **text**: You pray, and warmth closes your wounds.
- **cooldown**: 2
- **power**: [faith](sources.md#faith)

**Named by**: [priest (roles)](roles.md#priest)

<a id="mind-spike"></a>

### mind-spike

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: mind spike
- **words**: mind spike, psychic blast, psi blast
- **cost**: 2
- **effect**
  - **damage**: 4
  - **type**: arcane
- **stat**: [mind](stats.md#mind)
- **text**: You push a sharp thought into it.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [psi](sources.md#psi)

**Named by**: [psion (roles)](roles.md#psion)

<a id="overload"></a>

### overload

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: overload
- **words**: overload, zap, shock
- **cost**: 2
- **effect**
  - **damage**: 4
  - **type**: data
- **stat**: [mind](stats.md#mind)
- **text**: You dump a surge of charge into it.
- **cooldown**: 2
- **power**: [charge](sources.md#charge)

**Named by**: [gadgeteer (roles)](roles.md#gadgeteer), [netrunner (roles)](roles.md#netrunner)

<a id="scan"></a>

### scan

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: scan
- **words**: scan, sensor sweep, sweep
- **cost**: 1
- **effect**: reveal true
- **stat**: [mind](stats.md#mind)
- **text**: Your scanner sweeps the room.
- **cooldown**: 2
- **power**: [charge](sources.md#charge)

**Named by**: [netrunner (roles)](roles.md#netrunner)

<a id="witchlight"></a>

### witchlight

Since v5. Pack **core** (`packs/spells/core.json`).

- **word**: witchlight
- **words**: witchlight, light spell, glow
- **cost**: 1
- **effect**
  - **grants**: light
  - **turns**: 40
- **stat**: [mind](stats.md#mind)
- **text**: A soft light gathers in your palm and stays there.
- **cooldown**: 2
- **deed**: [use-magic](deeds.md#use-magic)
- **power**: [mana](sources.md#mana)

**Named by**: [witch (roles)](roles.md#witch)
