<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Hazards

Kind `hazards`: 6 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/hazards/core.json` | v3 | 4 | Hazard zones: each a field of its own noise where its genre or biome allows. Protective tags carried or worn keep it off. |
| `packs/hazards/v5.json` | v5 | 2 | Hazards of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `genres` | list of strings |  |
| `biomes` | list of strings |  |
| `threshold` | number |  |
| `damage` | string |  |
| `amount` | integer |  |
| `every` | integer |  |
| `protect` | list of strings |  |
| `line` | string |  |
| `warn` | string |  |
| `danger` | number |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [bitter-cold](hazards.md#bitter-cold) | bitter cold | v3 |
| [bog-gas](hazards.md#bog-gas) | bog gas | v3 |
| [grave-chill](hazards.md#grave-chill) | grave chill | v5 |
| [hot-zone](hazards.md#hot-zone) | the hot zone | v5 |
| [radiation](hazards.md#radiation) | radiation | v3 |
| [wild-magic](hazards.md#wild-magic) | wild magic | v3 |

<a id="bitter-cold"></a>

### bitter-cold

Since v3. Pack **core** (`packs/hazards/core.json`).

- **word**: bitter cold
- **biomes**: [snow](biomes.md#snow), [peak](biomes.md#peak), [crags](biomes.md#crags)
- **threshold**: 0.55
- **damage**: [cold](damage.md#cold)
- **amount**: 1
- **every**: 3
- **protect**: warm
- **line**: A killing wind scours the bare ground.
- **warn**: The cold here bites to the bone.
- **danger**: 1

<a id="bog-gas"></a>

### bog-gas

Since v3. Pack **core** (`packs/hazards/core.json`).

- **word**: bog gas
- **biomes**: [marsh](biomes.md#marsh)
- **threshold**: 0.6
- **damage**: [poison](damage.md#poison)
- **amount**: 1
- **every**: 3
- **protect**: masked
- **line**: Bubbles rise through the black water, and the air smells of rot.
- **warn**: The marsh gas makes your head swim and your chest tighten.
- **danger**: 1

<a id="grave-chill"></a>

### grave-chill

Since v5. Pack **core** (`packs/hazards/v5.json`).

- **word**: grave chill
- **genres**: [supernatural](genres.md#supernatural)
- **threshold**: 0.7
- **damage**: [cold](damage.md#cold)
- **amount**: 1
- **every**: 3
- **protect**: warded
- **line**: The air here is cold as a grave, and your breath fogs.
- **warn**: A cold that isn't weather creeps into your bones.
- **danger**: 1

<a id="hot-zone"></a>

### hot-zone

Since v5. Pack **core** (`packs/hazards/v5.json`).

- **word**: the hot zone
- **genres**: [nuclear-wastes](genres.md#nuclear-wastes)
- **threshold**: 0.62
- **damage**: [rad](damage.md#rad)
- **amount**: 2
- **every**: 2
- **protect**: rad-proof, rad-hardy
- **line**: The ground here is glassed and the air hums. Nothing grows.
- **warn**: Your counter screams and your skin burns: this is a hot zone.
- **danger**: 3

<a id="radiation"></a>

### radiation

Since v3. Pack **core** (`packs/hazards/core.json`).

- **word**: radiation
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **threshold**: 0.66
- **damage**: [rad](damage.md#rad)
- **amount**: 1
- **every**: 2
- **protect**: rad-proof, rad-hardy
- **line**: The ground here is scorched glassy in places, and your skin prickles.
- **warn**: Your skin crawls and your teeth ache: this ground is hot with radiation.
- **danger**: 2

<a id="wild-magic"></a>

### wild-magic

Since v3. Pack **core** (`packs/hazards/core.json`).

- **word**: wild magic
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **threshold**: 0.7
- **damage**: [arcane](damage.md#arcane)
- **amount**: 1
- **every**: 3
- **protect**: warded, holy
- **line**: The air here tastes of copper, and your shadow moves a moment late.
- **warn**: Wild magic pulls at you; your fingers spark and burn.
- **danger**: 2
