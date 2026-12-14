<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Counters

Kind `counters`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/counters/core.json` | v5 | 5 | Counters (version 5): what carried things do against a force. Iron against fey, faraday cages against spirits, lead against radiation. A countered creature keeps its distance; a bane weapon hits it harder. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `carried` | list of strings |  |
| `creatures` | list of strings |  |
| `creatureTags` | list of strings |  |
| `resist` | object |  |
| `shy` | boolean |  |
| `bane` | integer |  |
| `line` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cold-iron](counters.md#cold-iron) | cold iron | v5 |
| [faraday](counters.md#faraday) | a faraday mesh | v5 |
| [holy-silver](counters.md#holy-silver) | blessed silver | v5 |
| [lead](counters.md#lead) | lead | v5 |
| [salt](counters.md#salt) | salt | v5 |

<a id="cold-iron"></a>

### cold-iron

Since v5. Pack **core** (`packs/counters/core.json`).

- **word**: cold iron
- **carried**: cold-iron
- **creatures**: [wisp](creatures.md#wisp)
- **creatureTags**: fey
- **shy**: true
- **bane**: 2
- **resist**: [arcane](damage.md#arcane) 1
- **line**: The {creature} shies away from your cold iron.

<a id="faraday"></a>

### faraday

Since v5. Pack **core** (`packs/counters/core.json`).

- **word**: a faraday mesh
- **carried**: faraday
- **creatureTags**: spirit
- **shy**: true
- **resist**: [data](damage.md#data) 2
- **line**: The {creature} slides off your faraday mesh like water off oilcloth.

<a id="holy-silver"></a>

### holy-silver

Since v5. Pack **core** (`packs/counters/core.json`).

- **word**: blessed silver
- **carried**: holy
- **creatures**: [ghoul](creatures.md#ghoul), [barrow-king](creatures.md#barrow-king), [drowned-sailor](creatures.md#drowned-sailor), [restless-ghost](creatures.md#restless-ghost), [wendigo](creatures.md#wendigo), [black-dog](creatures.md#black-dog)
- **bane**: 2
- **line**: 

<a id="lead"></a>

### lead

Since v5. Pack **core** (`packs/counters/core.json`).

- **word**: lead
- **carried**: rad-proof
- **resist**: [rad](damage.md#rad) 2
- **line**: 

<a id="salt"></a>

### salt

Since v5. Pack **core** (`packs/counters/core.json`).

- **word**: salt
- **carried**: warded
- **creatureTags**: spirit
- **shy**: true
- **line**: The {creature} won't cross the salt you carry.
