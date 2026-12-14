<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Forage

Kind `forage`: 13 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/forage/v9.json` | v9 | 13 | Forage (generator v9): what a search outdoors may turn up once a day in each region, by biome and genre. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `biomes` | list of strings | Biomes where these turn up; none means any. |
| `genres` | list of strings | Genres where these turn up; none means any. |
| `finds` | list of objects | Kinds of thing a search outdoors may turn up, each with a weight. |
| `line` | string | Said when one is found; {thing} is what was found. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cold](forage.md#cold) |  | v9 |
| [fallout](forage.md#fallout) |  | v9 |
| [grassland](forage.md#grassland) |  | v9 |
| [highland](forage.md#highland) |  | v9 |
| [junk](forage.md#junk) |  | v9 |
| [ruins](forage.md#ruins) |  | v9 |
| [silver-hills](forage.md#silver-hills) |  | v9 |
| [underground](forage.md#underground) |  | v9 |
| [waterside](forage.md#waterside) |  | v9 |
| [wetland](forage.md#wetland) |  | v9 |
| [woodland](forage.md#woodland) |  | v9 |
| [works-litter](forage.md#works-litter) |  | v9 |
| [wreck-coast](forage.md#wreck-coast) |  | v9 |

<a id="cold"></a>

### cold

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [snow](biomes.md#snow)
- **finds**
  - **kind**: [crystal](kinds.md#crystal); **weight**: 2
  - **kind**: [mana crystal](kinds.md#mana-crystal); **weight**: 1
- **line**: Under the snow you find {thing}.

<a id="fallout"></a>

### fallout

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **genres**: [nuclear-wastes](genres.md#nuclear-wastes)
- **finds**
  - **kind**: [rad-salt](kinds.md#rad-salt); **weight**: 2
  - **kind**: [scrap](kinds.md#scrap); **weight**: 3
- **line**: In the ash you find {thing}.

<a id="grassland"></a>

### grassland

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub)
- **finds**
  - **kind**: [healing herb](kinds.md#healing-herb); **weight**: 3
  - **kind**: [berries](kinds.md#berries); **weight**: 3
  - **kind**: [apple](kinds.md#apple); **weight**: 2
  - **kind**: [acid-thistle](kinds.md#acid-thistle); **weight**: 1
- **line**: In the long grass you find {thing}.

<a id="highland"></a>

### highland

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [peak](biomes.md#peak)
- **finds**
  - **kind**: [crystal](kinds.md#crystal); **weight**: 3
  - **kind**: [flint](kinds.md#flint); **weight**: 2
  - **kind**: [star iron](kinds.md#star-iron); **weight**: 1
  - **kind**: [mana crystal](kinds.md#mana-crystal); **weight**: 1
- **line**: Among the stones you find {thing}.

<a id="junk"></a>

### junk

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **genres**: [robots](genres.md#robots), [cyberpunk](genres.md#cyberpunk)
- **finds**
  - **kind**: [scrap](kinds.md#scrap); **weight**: 3
  - **kind**: [data chip](kinds.md#data-chip); **weight**: 1
- **line**: In a heap of junk you find {thing}.

<a id="ruins"></a>

### ruins

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **finds**
  - **kind**: [scrap](kinds.md#scrap); **weight**: 4
  - **kind**: [canned beans](kinds.md#canned-beans); **weight**: 1
  - **kind**: [bottle cap](kinds.md#bottle-cap); **weight**: 2
- **line**: Under the rubble you find {thing}.

<a id="silver-hills"></a>

### silver-hills

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [scrub](biomes.md#scrub)
- **genres**: [weird-west](genres.md#weird-west)
- **finds**
  - **kind**: [ghost rock](kinds.md#ghost-rock); **weight**: 1
  - **kind**: [silver dollar](kinds.md#silver-dollar); **weight**: 1
- **line**: In a dry wash you find {thing}.

<a id="underground"></a>

### underground

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [cave](biomes.md#cave), [barrow](biomes.md#barrow)
- **finds**
  - **kind**: [crystal](kinds.md#crystal); **weight**: 3
  - **kind**: [flint](kinds.md#flint); **weight**: 2
  - **kind**: [star iron](kinds.md#star-iron); **weight**: 1
- **line**: In a crack in the rock you find {thing}.

<a id="waterside"></a>

### waterside

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [shore](biomes.md#shore), [lake](biomes.md#lake)
- **finds**
  - **kind**: [shell](kinds.md#shell); **weight**: 2
  - **kind**: [driftwood](kinds.md#driftwood); **weight**: 2
  - **kind**: [crystal](kinds.md#crystal); **weight**: 1
- **line**: At the water's edge you find {thing}.

<a id="wetland"></a>

### wetland

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [marsh](biomes.md#marsh)
- **finds**
  - **kind**: [glue-moss](kinds.md#glue-moss); **weight**: 3
  - **kind**: [dreamleaf](kinds.md#dreamleaf); **weight**: 2
  - **kind**: [acid-thistle](kinds.md#acid-thistle); **weight**: 2
  - **kind**: [healing herb](kinds.md#healing-herb); **weight**: 2
- **line**: In the reeds you find {thing}.

<a id="woodland"></a>

### woodland

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [canopy](biomes.md#canopy)
- **finds**
  - **kind**: [healing herb](kinds.md#healing-herb); **weight**: 4
  - **kind**: [berries](kinds.md#berries); **weight**: 4
  - **kind**: [dreamleaf](kinds.md#dreamleaf); **weight**: 2
  - **kind**: [glue-moss](kinds.md#glue-moss); **weight**: 2
  - **kind**: [jar of honey](kinds.md#jar-of-honey); **weight**: 1
- **line**: Among the roots you find {thing}.

<a id="works-litter"></a>

### works-litter

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **genres**: [steampunk](genres.md#steampunk)
- **finds**
  - **kind**: [brass cog](kinds.md#brass-cog); **weight**: 2
  - **kind**: [scrap](kinds.md#scrap); **weight**: 1
- **line**: In the cinders you find {thing}.

<a id="wreck-coast"></a>

### wreck-coast

Since v9. Pack **earn** (`packs/forage/v9.json`).

- **biomes**: [shore](biomes.md#shore)
- **genres**: [pirates](genres.md#pirates)
- **finds**
  - **kind**: [doubloon](kinds.md#doubloon); **weight**: 2
  - **kind**: [cask of rum](kinds.md#cask-of-rum); **weight**: 1
- **line**: Washed up on the sand you find {thing}.
