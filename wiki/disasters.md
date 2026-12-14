<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Disasters

Kind `disasters`: 8 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/disasters/core.json` | v5 | 8 | Disasters (version 5): rare events scheduled from the seed, at most one per realm per season, each with a reach in regions and a length in days. What it leaves at the place it struck is saved; prices rise while it lasts, and ash and swarms ruin crops while floods water them. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `radius` | integer |  |
| `days` | number |  |
| `line` | string |  |
| `impact` | string |  |
| `aftermath` | list of strings |  |
| `mark` | string |  |
| `priceMult` | number |  |
| `genres` | list of strings |  |
| `crops` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [blight-swarm](disasters.md#blight-swarm) | blight swarm | v5 |
| [eruption](disasters.md#eruption) | eruption | v5 |
| [fleet-arrival](disasters.md#fleet-arrival) | fleet arrival | v5 |
| [flood](disasters.md#flood) | flood | v5 |
| [great-storm](disasters.md#great-storm) | great storm | v5 |
| [meteor-fall](disasters.md#meteor-fall) | meteor fall | v5 |
| [quake](disasters.md#quake) | earthquake | v5 |
| [wild-surge](disasters.md#wild-surge) | wild surge | v5 |

<a id="blight-swarm"></a>

### blight-swarm

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: blight swarm
- **radius**: 2
- **days**: 4
- **line**: A swarm is stripping the fields bare to the {dir}.
- **impact**: Every leaf here has been eaten to lace by the swarm.
- **aftermath**: none
- **mark**: disaster:swarm
- **priceMult**: 1.35
- **genres**: [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [solarpunk](genres.md#solarpunk)
- **crops**: ruin

<a id="eruption"></a>

### eruption

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: eruption
- **radius**: 2
- **days**: 4
- **line**: Ash drifts down out of a grey sky: a mountain to the {dir} has erupted.
- **impact**: The ground here is grey with ash and the air stinks of sulphur. The eruption was close.
- **aftermath**: volcanic glass, volcanic glass, volcanic glass
- **mark**: disaster:ash
- **priceMult**: 1.3
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [nuclear-wastes](genres.md#nuclear-wastes), [pirates](genres.md#pirates)
- **crops**: ruin

<a id="fleet-arrival"></a>

### fleet-arrival

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: fleet arrival
- **radius**: 2
- **days**: 5
- **line**: Lights hang in the sky to the {dir}: a fleet has arrived from somewhere else.
- **impact**: Landing scorches mark the ground here, and strange salvage lies about.
- **aftermath**: alien salvage, alien salvage
- **mark**: disaster:fleet
- **priceMult**: 1.4
- **genres**: [space-opera](genres.md#space-opera), [robots](genres.md#robots), [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia)

<a id="flood"></a>

### flood

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: flood
- **radius**: 1
- **days**: 3
- **line**: The streams have burst their banks: there is flooding to the {dir}.
- **impact**: Brown floodwater has swept through here and left silt and driftwood behind.
- **aftermath**: driftwood, driftwood
- **mark**: disaster:flood
- **priceMult**: 1.2
- **genres**: [wild](genres.md#wild), [pirates](genres.md#pirates), [solarpunk](genres.md#solarpunk), [supernatural](genres.md#supernatural), [weird-west](genres.md#weird-west), [high-fantasy](genres.md#high-fantasy), [steampunk](genres.md#steampunk)
- **crops**: water

<a id="great-storm"></a>

### great-storm

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: great storm
- **radius**: 2
- **days**: 2
- **line**: A great storm is blowing itself out to the {dir}.
- **impact**: Wreckage from the storm lies everywhere here.
- **aftermath**: storm wreckage, storm wreckage
- **mark**: disaster:storm
- **priceMult**: 1.15
- **genres**: [pirates](genres.md#pirates), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [cyberpunk](genres.md#cyberpunk), [wild](genres.md#wild)

<a id="meteor-fall"></a>

### meteor-fall

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: meteor fall
- **radius**: 1
- **days**: 3
- **line**: People keep looking up: a star fell to the {dir} not long ago.
- **impact**: A smoking crater has been punched into the ground here where a star fell.
- **aftermath**: star iron, star iron
- **mark**: disaster:crater
- **priceMult**: 1.1

<a id="quake"></a>

### quake

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: earthquake
- **radius**: 2
- **days**: 2
- **line**: The ground shook not long ago, worst to the {dir}.
- **impact**: The ground here is split and stones have tumbled down.
- **aftermath**: stone, stone, flint
- **mark**: disaster:quake
- **priceMult**: 1.2

<a id="wild-surge"></a>

### wild-surge

Since v5. Pack **core** (`packs/disasters/core.json`).

- **word**: wild surge
- **radius**: 1
- **days**: 2
- **line**: The air crackles: wild magic has surged to the {dir}.
- **impact**: Violet crystals have grown out of the ground where the magic surged.
- **aftermath**: aether crystal, aether crystal
- **mark**: disaster:surge
- **priceMult**: 1.1
- **genres**: [high-fantasy](genres.md#high-fantasy), [supernatural](genres.md#supernatural), [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery)
