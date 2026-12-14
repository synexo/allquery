<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Abilities

Kind `abilities`: 8 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/abilities/core.json` | v3 | 8 | Abilities: actions with costs. A fireball and a railgun are the same kind of rule: an effect paid for with stamina or focus and a cooldown in turns. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `words` | list of strings |  |
| `effect` | object |  |
| `cost` | object |  |
| `cooldown` | integer |  |
| `stat` | string |  |
| `text` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [aimed-shot](abilities.md#aimed-shot) | aimed shot | v3 |
| [fire-bolt](abilities.md#fire-bolt) | fire bolt | v3 |
| [mend](abilities.md#mend) | mend | v3 |
| [patch-up](abilities.md#patch-up) | patch up | v3 |
| [power-strike](abilities.md#power-strike) | power strike | v3 |
| [second-wind](abilities.md#second-wind) | second wind | v3 |
| [static-pulse](abilities.md#static-pulse) | static pulse | v3 |
| [ward](abilities.md#ward) | ward | v3 |

<a id="aimed-shot"></a>

### aimed-shot

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: aimed shot
- **words**: aimed shot, aim
- **effect**
  - **damage**: 4
  - **type**: pierce
  - **ranged**: true
- **cost**
  - **resource**: stamina
  - **amount**: 3
- **cooldown**: 3
- **stat**: [reflex](stats.md#reflex)
- **text**: You breathe out, take your time, and loose.

**Named by**: [gunslinger (origins)](origins.md#gunslinger), [spacer (origins)](origins.md#spacer), [gunslinger (roles)](roles.md#gunslinger), [hunter (roles)](roles.md#hunter)

<a id="fire-bolt"></a>

### fire-bolt

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: fire bolt
- **words**: fire bolt, firebolt, fireball
- **effect**
  - **damage**: 5
  - **type**: fire
  - **ranged**: true
- **cost**
  - **resource**: focus
  - **amount**: 5
- **cooldown**: 3
- **stat**: [mind](stats.md#mind)
- **text**: Fire gathers in your hand and leaps away.

**Named by**: [mage (roles)](roles.md#mage)

<a id="mend"></a>

### mend

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: mend
- **words**: mend, heal myself, lay on hands
- **effect**: heal 5
- **cost**
  - **resource**: focus
  - **amount**: 4
- **cooldown**: 4
- **stat**: [mind](stats.md#mind)
- **text**: Warmth runs through your hurts and knits them.

**Named by**: [citizen-born (origins)](origins.md#citizen-born), [commoner (origins)](origins.md#commoner), [elf-kin (origins)](origins.md#elf-kin), [healer (roles)](roles.md#healer)

<a id="patch-up"></a>

### patch-up

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: patch up
- **words**: patch up, patch
- **effect**: heal 4
- **cost**
  - **resource**: stamina
  - **amount**: 3
- **cooldown**: 4
- **stat**: [mind](stats.md#mind)
- **text**: You strap up your worst cuts with what you have.

**Named by**: [guild-apprentice (origins)](origins.md#guild-apprentice), [vault-born (origins)](origins.md#vault-born)

<a id="power-strike"></a>

### power-strike

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: power strike
- **words**: power strike, strike, smite
- **effect**
  - **damage**: 4
  - **type**: kinetic
- **cost**
  - **resource**: stamina
  - **amount**: 4
- **cooldown**: 3
- **stat**: [body](stats.md#body)
- **text**: You put your whole weight behind a blow.

**Named by**: [monster-slayer (milestones)](milestones.md#monster-slayer), [barbarian (origins)](origins.md#barbarian), [demigod (origins)](origins.md#demigod), [oath-sworn (origins)](origins.md#oath-sworn), [fighter (roles)](roles.md#fighter)

<a id="second-wind"></a>

### second-wind

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: second wind
- **words**: second wind, catch breath
- **effect**: heal 3
- **cost**
  - **resource**: stamina
  - **amount**: 2
- **cooldown**: 6
- **stat**: [will](stats.md#will)
- **text**: You dig in and find a little more.

**Named by**: [survivor (milestones)](milestones.md#survivor), [glow-touched (origins)](origins.md#glow-touched), [hill-born (origins)](origins.md#hill-born), [mutant (origins)](origins.md#mutant), [sea-born (origins)](origins.md#sea-born), [wayfarer (origins)](origins.md#wayfarer)

<a id="static-pulse"></a>

### static-pulse

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: static pulse
- **words**: static pulse, pulse, zap
- **effect**
  - **damage**: 4
  - **type**: data
  - **ranged**: true
- **cost**
  - **resource**: focus
  - **amount**: 4
- **cooldown**: 3
- **stat**: [mind](stats.md#mind)
- **text**: You short a cell across your fingers and throw the crackle.

**Named by**: [chromed (origins)](origins.md#chromed), [synthetic (origins)](origins.md#synthetic), [tinker (roles)](roles.md#tinker)

<a id="ward"></a>

### ward

Since v3. Pack **core** (`packs/abilities/core.json`).

- **word**: ward
- **words**: ward, shield
- **effect**
  - **grants**: warded
  - **turns**: 12
- **cost**
  - **resource**: focus
  - **amount**: 3
- **cooldown**: 8
- **stat**: [will](stats.md#will)
- **text**: You draw a circle of light around yourself; the air goes still.

**Named by**: [seventh-child (origins)](origins.md#seventh-child), [mage (roles)](roles.md#mage)
