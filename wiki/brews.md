<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Brews

Kind `brews`: 10 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/brews/core.json` | v5 | 10 | Alchemy (version 5): a brew is a rule over properties, not ingredients. Any ingredients whose properties together cover a brew's needs make it, so recipes are found by trying; properties left over become side effects. Each brew is named by the world it is made in. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `needs` | list of strings |  |
| `makes` | object |  |
| `effect` | object |  |
| `text` | string |  |
| `addictive` | boolean |  |
| `feel` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [acid](brews.md#acid) |  | v5 |
| [fire](brews.md#fire) |  | v5 |
| [flash](brews.md#flash) |  | v5 |
| [glow](brews.md#glow) |  | v5 |
| [mutagen](brews.md#mutagen) |  | v5 |
| [purge](brews.md#purge) |  | v5 |
| [remedy](brews.md#remedy) |  | v5 |
| [salve](brews.md#salve) |  | v5 |
| [sleep](brews.md#sleep) |  | v5 |
| [tonic](brews.md#tonic) |  | v5 |

<a id="acid"></a>

### acid

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: corrosive, volatile
- **makes**
  - **potion**: aqua regia
  - **herbal**: rot-sap
  - **drug**: acid shot
  - **chem**: acid jar
  - **nanite**: disassembler swarm
  - **gene**: dissolving gel
- **effect**
  - **throw**: melt
- **text**: Poured on a lock, it eats the lock away. Thrown, it burns.

**Named by**: [acid jar (kinds)](kinds.md#acid-jar), [acid shot (kinds)](kinds.md#acid-shot), [aqua regia (kinds)](kinds.md#aqua-regia), [disassembler swarm (kinds)](kinds.md#disassembler-swarm), [dissolving gel (kinds)](kinds.md#dissolving-gel), [rot-sap (kinds)](kinds.md#rot-sap)

<a id="fire"></a>

### fire

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: volatile, warming
- **makes**
  - **potion**: dragonfire flask
  - **herbal**: pitch bomb
  - **drug**: firebomb
  - **chem**: napalm jar
  - **nanite**: thermite swarm
  - **gene**: plasma vial
- **effect**
  - **throw**: burn
  - **damage**: 7
- **text**: Thrown, it bursts into flame.

**Named by**: [dragonfire flask (kinds)](kinds.md#dragonfire-flask), [firebomb (kinds)](kinds.md#firebomb), [napalm jar (kinds)](kinds.md#napalm-jar), [pitch bomb (kinds)](kinds.md#pitch-bomb), [plasma vial (kinds)](kinds.md#plasma-vial), [thermite swarm (kinds)](kinds.md#thermite-swarm)

<a id="flash"></a>

### flash

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: volatile, luminous
- **makes**
  - **potion**: flash potion
  - **herbal**: flare pod
  - **drug**: flashbang
  - **chem**: flash chem
  - **nanite**: strobe swarm
  - **gene**: dazzle vial
- **effect**
  - **throw**: flee
- **text**: Thrown, it bursts in a blinding flash that drives a creature off.

**Named by**: [dazzle vial (kinds)](kinds.md#dazzle-vial), [flare pod (kinds)](kinds.md#flare-pod), [flash chem (kinds)](kinds.md#flash-chem), [flash potion (kinds)](kinds.md#flash-potion), [flashbang (kinds)](kinds.md#flashbang), [strobe swarm (kinds)](kinds.md#strobe-swarm)

<a id="glow"></a>

### glow

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: luminous, calming
- **makes**
  - **potion**: blessed draught
  - **herbal**: moonmilk
  - **drug**: glow shot
  - **chem**: glow chem
  - **nanite**: lumen nanites
  - **gene**: clarity tonic
- **effect**: light 60, cure true
- **text**: Drunk, it lets you see in the dark and wards off dreads and curses of the mind.
- **feel**: Your eyes fill with a soft light.

**Named by**: [blessed draught (kinds)](kinds.md#blessed-draught), [clarity tonic (kinds)](kinds.md#clarity-tonic), [glow chem (kinds)](kinds.md#glow-chem), [glow shot (kinds)](kinds.md#glow-shot), [lumen nanites (kinds)](kinds.md#lumen-nanites), [moonmilk (kinds)](kinds.md#moonmilk)

<a id="mutagen"></a>

### mutagen

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: corrosive, luminous
- **makes**
  - **potion**: potion of change
  - **herbal**: wildroot brew
  - **drug**: splice
  - **chem**: mutagen chem
  - **nanite**: rewrite swarm
  - **gene**: gene splice
- **effect**: mutate true
- **text**: Drunk, it changes the body. Nobody knows quite how.
- **feel**: Your body twists.

**Named by**: [gene splice (kinds)](kinds.md#gene-splice), [mutagen chem (kinds)](kinds.md#mutagen-chem), [potion of change (kinds)](kinds.md#potion-of-change), [rewrite swarm (kinds)](kinds.md#rewrite-swarm), [splice (kinds)](kinds.md#splice), [wildroot brew (kinds)](kinds.md#wildroot-brew)

<a id="purge"></a>

### purge

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: corrosive, calming
- **makes**
  - **potion**: purging potion
  - **herbal**: bitterroot draught
  - **drug**: detox shot
  - **chem**: rad-away
  - **nanite**: flush nanites
  - **gene**: cleanse tonic
- **effect**: cure true, purge true
- **text**: Drunk, it flushes out poisons, radiation sickness and any craving.
- **feel**: You retch, and feel clean.

**Named by**: [bitterroot draught (kinds)](kinds.md#bitterroot-draught), [cleanse tonic (kinds)](kinds.md#cleanse-tonic), [detox shot (kinds)](kinds.md#detox-shot), [flush nanites (kinds)](kinds.md#flush-nanites), [purging potion (kinds)](kinds.md#purging-potion), [rad-away (kinds)](kinds.md#rad-away)

<a id="remedy"></a>

### remedy

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: calming, binding
- **makes**
  - **potion**: potion of health
  - **herbal**: fever tea
  - **drug**: antiviral shot
  - **chem**: cure-all chem
  - **nanite**: immune nanites
  - **gene**: gene cure
- **effect**: cure true
- **text**: It drives out most sickness.
- **feel**: Warmth spreads through you.

**Named by**: [antiviral shot (kinds)](kinds.md#antiviral-shot), [cure-all chem (kinds)](kinds.md#cure-all-chem), [fever tea (kinds)](kinds.md#fever-tea), [gene cure (kinds)](kinds.md#gene-cure), [immune nanites (kinds)](kinds.md#immune-nanites), [potion of health (kinds)](kinds.md#potion-of-health)

<a id="salve"></a>

### salve

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: warming, binding
- **makes**
  - **potion**: mending salve
  - **herbal**: poultice
  - **drug**: patch-up spray
  - **chem**: stim paste
  - **nanite**: med-nanites
  - **gene**: regen tonic
- **effect**: heal 8
- **text**: It knits cuts and bruises: drink or eat it when hurt.
- **feel**: You feel your hurts close.

**Named by**: [med-nanites (kinds)](kinds.md#med-nanites), [mending salve (kinds)](kinds.md#mending-salve), [patch-up spray (kinds)](kinds.md#patch-up-spray), [poultice (kinds)](kinds.md#poultice), [regen tonic (kinds)](kinds.md#regen-tonic), [stim paste (kinds)](kinds.md#stim-paste)

<a id="sleep"></a>

### sleep

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: calming, volatile
- **makes**
  - **potion**: sleeping draught
  - **herbal**: dreamsmoke
  - **drug**: knockout gas
  - **chem**: sleep chem
  - **nanite**: sedative swarm
  - **gene**: calm mist
- **effect**
  - **throw**: sleep
- **text**: Thrown, its fumes put a creature to sleep.

**Named by**: [calm mist (kinds)](kinds.md#calm-mist), [dreamsmoke (kinds)](kinds.md#dreamsmoke), [knockout gas (kinds)](kinds.md#knockout-gas), [sedative swarm (kinds)](kinds.md#sedative-swarm), [sleep chem (kinds)](kinds.md#sleep-chem), [sleeping draught (kinds)](kinds.md#sleeping-draught)

<a id="tonic"></a>

### tonic

Since v5. Pack **core** (`packs/brews/core.json`).

- **needs**: warming, luminous
- **makes**
  - **potion**: vigour potion
  - **herbal**: bitter tonic
  - **drug**: speed
  - **chem**: jet chem
  - **nanite**: overclock swarm
  - **gene**: vigour tonic
- **effect**: stamina true, focus 4
- **text**: Drunk, it brings back your strength at once. People come to need it.
- **addictive**: true
- **feel**: Your tiredness drops away.

**Named by**: [bitter tonic (kinds)](kinds.md#bitter-tonic), [jet chem (kinds)](kinds.md#jet-chem), [overclock swarm (kinds)](kinds.md#overclock-swarm), [speed (kinds)](kinds.md#speed), [vigour potion (kinds)](kinds.md#vigour-potion), [vigour tonic (kinds)](kinds.md#vigour-tonic)
