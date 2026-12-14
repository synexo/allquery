<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Roles

Kind `roles`: 15 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/roles/core.json` | v3 | 7 | Roles: what a character does, as a tag bundle. Everyone starts as a drifter; people whose job fits can teach a role (train with them). |
| `packs/roles/v5.json` | v5 | 8 | Roles of version 5: ways of the new genres, each taught by people of those genres. A role can teach spells (packs/spells) as well as abilities. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `genres` | list of strings |  |
| `stats` | object |  |
| `tags` | list of strings |  |
| `abilities` | list of strings |  |
| `skills` | object |  |
| `teachers` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [drifter](roles.md#drifter) | drifter | v3 |
| [exorcist](roles.md#exorcist) | exorcist | v5 |
| [fighter](roles.md#fighter) | fighter | v3 |
| [gadgeteer](roles.md#gadgeteer) | gadgeteer | v5 |
| [gunslinger](roles.md#gunslinger) | gunslinger | v5 |
| [healer](roles.md#healer) | healer | v3 |
| [hunter](roles.md#hunter) | hunter | v3 |
| [mage](roles.md#mage) | mage | v3 |
| [netrunner](roles.md#netrunner) | netrunner | v5 |
| [priest](roles.md#priest) | priest | v5 |
| [psion](roles.md#psion) | psion | v5 |
| [tinker](roles.md#tinker) | tinker | v3 |
| [trader](roles.md#trader) | trader | v3 |
| [wastelander](roles.md#wastelander) | wastelander | v5 |
| [witch](roles.md#witch) | witch | v5 |

<a id="drifter"></a>

### drifter

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: drifter
- **stats**: none
- **skills**: none
- **teachers**: none

**Named by**: [drifter-sn (people)](people.md#drifter-sn)

<a id="exorcist"></a>

### exorcist

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: exorcist
- **genres**: [supernatural](genres.md#supernatural), [weird-west](genres.md#weird-west)
- **stats**: [will](stats.md#will) 2
- **skills**: [lore](skills.md#lore) 1
- **spells**: [banish](spells.md#banish), [bless](spells.md#bless)
- **teachers**: ghost-hunter, preacher

<a id="fighter"></a>

### fighter

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: fighter
- **stats**: [body](stats.md#body) 1, [reflex](stats.md#reflex) 1
- **skills**: [melee](skills.md#melee) 2
- **abilities**: [power-strike](abilities.md#power-strike)
- **teachers**: guard, knight-errant, reeve, boss

<a id="gadgeteer"></a>

### gadgeteer

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: gadgeteer
- **genres**: [steampunk](genres.md#steampunk), [robots](genres.md#robots), [solarpunk](genres.md#solarpunk)
- **stats**: [mind](stats.md#mind) 2
- **skills**: [craft](skills.md#craft) 2
- **spells**: [arc-cutter](spells.md#arc-cutter), [flare](spells.md#flare), [overload](spells.md#overload)
- **teachers**: engineer, clockmaker, maker, repair-unit, ship-mechanic

<a id="gunslinger"></a>

### gunslinger

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: gunslinger
- **genres**: [weird-west](genres.md#weird-west), [pirates](genres.md#pirates)
- **stats**: [reflex](stats.md#reflex) 2
- **skills**: [ranged](skills.md#ranged) 2
- **abilities**: [aimed-shot](abilities.md#aimed-shot)
- **teachers**: marshal, gunsmith, bounty-hunter, buccaneer

<a id="healer"></a>

### healer

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: healer
- **stats**: [mind](stats.md#mind) 1, [presence](stats.md#presence) 1
- **skills**: [healing](skills.md#healing) 2
- **abilities**: [mend](abilities.md#mend)
- **teachers**: cleric, medic, herbalist

<a id="hunter"></a>

### hunter

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: hunter
- **stats**: [reflex](stats.md#reflex) 1, [will](stats.md#will) 1
- **skills**: [ranged](skills.md#ranged) 2, [survival](skills.md#survival) 1
- **abilities**: [aimed-shot](abilities.md#aimed-shot)
- **teachers**: shepherd-v2, drover, herbalist

<a id="mage"></a>

### mage

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: mage
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **stats**: [mind](stats.md#mind) 1, [will](stats.md#will) 1
- **skills**: [power](skills.md#power) 2, [lore](skills.md#lore) 1
- **abilities**: [fire-bolt](abilities.md#fire-bolt), [ward](abilities.md#ward)
- **teachers**: wandering-mage, cleric

<a id="netrunner"></a>

### netrunner

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: netrunner
- **genres**: [cyberpunk](genres.md#cyberpunk)
- **stats**: [mind](stats.md#mind) 1, [reflex](stats.md#reflex) 1
- **skills**: [hacking](skills.md#hacking) 2
- **spells**: [overload](spells.md#overload), [scan](spells.md#scan)
- **teachers**: netrunner, fixer

**Named by**: [netrunner (people)](people.md#netrunner)

<a id="priest"></a>

### priest

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: priest
- **genres**: [mythology](genres.md#mythology), [weird-west](genres.md#weird-west), [supernatural](genres.md#supernatural)
- **stats**: [will](stats.md#will) 1, [presence](stats.md#presence) 1
- **skills**: [healing](skills.md#healing) 1, [lore](skills.md#lore) 1
- **spells**: [mend-wounds](spells.md#mend-wounds), [bless](spells.md#bless), [holy-fire](spells.md#holy-fire)
- **teachers**: oracle, preacher, glow-priest, cleric

<a id="psion"></a>

### psion

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: psion
- **genres**: [space-opera](genres.md#space-opera), [nuclear-wastes](genres.md#nuclear-wastes)
- **stats**: [mind](stats.md#mind) 2
- **skills**: [power](skills.md#power) 2
- **spells**: [mind-spike](spells.md#mind-spike), [calm-mind](spells.md#calm-mind), [crush](spells.md#crush)
- **teachers**: star-pilot, glow-priest, oracle

<a id="tinker"></a>

### tinker

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: tinker
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **stats**: [mind](stats.md#mind) 2
- **skills**: [craft](skills.md#craft) 2, [locks](skills.md#locks) 1
- **abilities**: [static-pulse](abilities.md#static-pulse)
- **teachers**: tinker, scavenger

**Named by**: [human-tinker (people)](people.md#human-tinker), [tinker (people)](people.md#tinker)

<a id="trader"></a>

### trader

Since v3. Pack **core** (`packs/roles/core.json`).

- **word**: trader
- **stats**: [presence](stats.md#presence) 2
- **skills**: [trade](skills.md#trade) 2
- **abilities**: none
- **teachers**: pedlar, innkeeper, courier

<a id="wastelander"></a>

### wastelander

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: wastelander
- **genres**: [nuclear-wastes](genres.md#nuclear-wastes), [post-apocalypse](genres.md#post-apocalypse)
- **stats**: [body](stats.md#body) 1, [will](stats.md#will) 1
- **skills**: [survival](skills.md#survival) 2
- **spells**: [flamer](spells.md#flamer)
- **teachers**: salvager, shelter-warden, rad-doctor

<a id="witch"></a>

### witch

Since v5. Pack **core** (`packs/roles/v5.json`).

- **word**: witch
- **genres**: [supernatural](genres.md#supernatural), [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery)
- **stats**: [mind](stats.md#mind) 1, [will](stats.md#will) 1
- **skills**: [power](skills.md#power) 2, [lore](skills.md#lore) 1
- **spells**: [flame-dart](spells.md#flame-dart), [witchlight](spells.md#witchlight), [knock](spells.md#knock)
- **teachers**: witch-woman, hedge-witch, wandering-mage

**Named by**: [witch-woman (people)](people.md#witch-woman)
