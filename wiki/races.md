<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Races

Kind `races`: 12 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/races/core-v6.json` | v6 | 12 | Races (version 6): what a character is. The game draws one from the origin and the start; the first reflection lets the player keep it or change it. Each gives one resistance and one weakness of the same size, so none is simply better, and its own skins for the portrait. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [automaton](races.md#automaton) | automaton | v6 |
| [changeling](races.md#changeling) | changeling | v6 |
| [dwarf](races.md#dwarf) | dwarf | v6 |
| [elf](races.md#elf) | elf | v6 |
| [god-born](races.md#god-born) | god-born | v6 |
| [human](races.md#human) | human | v6 |
| [mutant](races.md#mutant) | mutant | v6 |
| [orc](races.md#orc) | orc | v6 |
| [sea-folk](races.md#sea-folk) | sea-folk | v6 |
| [star-folk](races.md#star-folk) | star-folk | v6 |
| [sylvan](races.md#sylvan) | sylvan | v6 |
| [synthetic](races.md#synthetic) | synthetic | v6 |

<a id="automaton"></a>

### automaton

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: automaton
- **adj**: clockwork
- **weight**: 1
- **genres**: [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west)
- **origins**: none
- **resist**: [fire](damage.md#fire) 1, [cold](damage.md#cold) -1
- **skins**
  - **word**: brass; **hex**: \#c8a050
  - **word**: copper; **hex**: \#b87040
  - **word**: iron; **hex**: \#7a7a80
- **story**: Springs and gears under riveted plate. Heat is your element; frost seizes your joints.

<a id="changeling"></a>

### changeling

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: changeling
- **adj**: fey
- **weight**: 1
- **genres**: [supernatural](genres.md#supernatural), [high-fantasy](genres.md#high-fantasy)
- **origins**: none
- **resist**: [arcane](damage.md#arcane) 1, [kinetic](damage.md#kinetic) -1
- **skins**
  - **word**: ash-pale; **hex**: \#e4dcd4
  - **word**: violet-tinged; **hex**: \#c0a8c8
  - **word**: fair; **hex**: \#e0b48a
- **story**: Something left in a cradle long ago. Spells half pass you by; plain blows hurt.

<a id="dwarf"></a>

### dwarf

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: dwarf
- **adj**: dwarven
- **weight**: 2
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [wild](genres.md#wild), [steampunk](genres.md#steampunk)
- **origins**: none
- **resist**: [poison](damage.md#poison) 1, [arcane](damage.md#arcane) -1
- **skins**
  - **word**: ruddy; **hex**: \#d09070
  - **word**: fair; **hex**: \#e0b48a
  - **word**: stone-grey; **hex**: \#9a8e86
  - **word**: brown; **hex**: \#a87450
- **story**: Short, dense and stubborn. Poison barely touches you; magic finds you easy.

<a id="elf"></a>

### elf

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: elf
- **adj**: elven
- **weight**: 2
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [mythology](genres.md#mythology)
- **origins**: [elf-kin](origins.md#elf-kin)
- **resist**: [arcane](damage.md#arcane) 1, [poison](damage.md#poison) -1
- **skins**
  - **word**: moon-pale; **hex**: \#f4dcc4
  - **word**: fair; **hex**: \#e0b48a
  - **word**: bark-brown; **hex**: \#8a6040
- **story**: Long-lived and fine-boned, with pointed ears. Magic slides off you a little; poison bites harder.

<a id="god-born"></a>

### god-born

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: god-born
- **adj**: god-born
- **weight**: 2
- **genres**: [mythology](genres.md#mythology)
- **origins**: [demigod](origins.md#demigod)
- **resist**: [holy](damage.md#holy) 1, [arcane](damage.md#arcane) -1
- **skins**
  - **word**: golden; **hex**: \#e8c070
  - **word**: bronze; **hex**: \#b08050
  - **word**: marble; **hex**: \#ece4da
- **story**: A god's blood runs in you. Holy fire knows you; other magic does not.

<a id="human"></a>

### human

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: human
- **adj**: human
- **weight**: 6
- **origins**: none
- **resist**: none
- **skins**
  - **word**: pale; **hex**: \#f0c8a0
  - **word**: fair; **hex**: \#e0b48a
  - **word**: olive; **hex**: \#c8946a
  - **word**: brown; **hex**: \#a87450
  - **word**: dark; **hex**: \#6a4430
- **story**: Plain flesh and blood, as most people are.

<a id="mutant"></a>

### mutant

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: mutant
- **adj**: mutant
- **weight**: 2
- **genres**: [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes)
- **origins**: [mutant](origins.md#mutant), [glow-touched](origins.md#glow-touched)
- **resist**: [rad](damage.md#rad) 1, [cold](damage.md#cold) -1
- **skins**
  - **word**: blotched; **hex**: \#b0a070
  - **word**: glow-green; **hex**: \#90c070
  - **word**: scaled; **hex**: \#8a9a7a
  - **word**: pale; **hex**: \#f0c8a0
- **story**: The fallout changed your line. Radiation sits lightly on you; cold cuts deep.

<a id="orc"></a>

### orc

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: orc
- **adj**: orcish
- **weight**: 1
- **genres**: [sword-sorcery](genres.md#sword-sorcery), [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild)
- **origins**: none
- **resist**: [kinetic](damage.md#kinetic) 1, [holy](damage.md#holy) -1
- **skins**
  - **word**: grey-green; **hex**: \#7a8a60
  - **word**: olive; **hex**: \#8a8a50
  - **word**: ash; **hex**: \#6a6a60
- **story**: Thick-skinned and tusked. Blows glance off you; holy light burns.

<a id="sea-folk"></a>

### sea-folk

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: sea-folk
- **adj**: sea-born
- **weight**: 1
- **genres**: [pirates](genres.md#pirates)
- **origins**: none
- **resist**: [cold](damage.md#cold) 1, [fire](damage.md#fire) -1
- **skins**
  - **word**: sea-green; **hex**: \#7aa89a
  - **word**: pearl; **hex**: \#e8e4dc
  - **word**: sand-brown; **hex**: \#b08a60
- **story**: Gills behind the ears and webbing between the fingers. Cold water is home; fire is not.

<a id="star-folk"></a>

### star-folk

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: star-folk
- **adj**: star-born
- **weight**: 1
- **genres**: [space-opera](genres.md#space-opera)
- **origins**: none
- **resist**: [cold](damage.md#cold) 1, [kinetic](damage.md#kinetic) -1
- **skins**
  - **word**: blue; **hex**: \#7a9ac8
  - **word**: silver; **hex**: \#c8ccd8
  - **word**: violet; **hex**: \#9a7ab0
- **story**: Your people came from another sun. The void's cold is nothing to you; you bruise easily.

<a id="sylvan"></a>

### sylvan

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: sylvan
- **adj**: sylvan
- **weight**: 1
- **genres**: [solarpunk](genres.md#solarpunk), [wild](genres.md#wild)
- **origins**: none
- **resist**: [poison](damage.md#poison) 1, [fire](damage.md#fire) -1
- **skins**
  - **word**: leaf-green; **hex**: \#8ab070
  - **word**: bark-brown; **hex**: \#8a6040
  - **word**: moss; **hex**: \#7a9060
- **story**: Half grown, half born, with sap in your veins. Poisons pass through you; fire does not.

<a id="synthetic"></a>

### synthetic

Since v6. Pack **core** (`packs/races/core-v6.json`).

- **word**: synthetic
- **adj**: synthetic
- **weight**: 2
- **genres**: [robots](genres.md#robots), [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia)
- **origins**: [synthetic](origins.md#synthetic)
- **resist**: [rad](damage.md#rad) 1, [data](damage.md#data) -1
- **skins**
  - **word**: chrome; **hex**: \#c0c8d0
  - **word**: white shell; **hex**: \#e8eef0
  - **word**: matte black; **hex**: \#3a3e44
  - **word**: skin-sheathed; **hex**: \#e0b48a
- **story**: Built, not born. Radiation hardly scratches you; a hostile signal gets inside.
