<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Gather

Kind `gather`: 7 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/gather/v18.json` | v18 | 7 | Wild food (generator v18): what gathering turns up to eat out in the wild, by biome, once a day per player in each region. Nothing that keeps or sells well: food to live on away from town. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `biomes` | list of strings | Biomes where these grow or can be caught; none means any. |
| `genres` | list of strings | Genres where these turn up; none means any. |
| `finds` | list of objects | Kinds of food that gathering may turn up, each with a weight. Each must feed (nourish hunger). |
| `line` | string | Said when one is gathered; {thing} is what was found. |
| `none` | string | Said when a day's gathering here turns up nothing. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cold](gather.md#cold) |  | v18 |
| [grassland](gather.md#grassland) |  | v18 |
| [highland](gather.md#highland) |  | v18 |
| [underground](gather.md#underground) |  | v18 |
| [waterside](gather.md#waterside) |  | v18 |
| [wetland](gather.md#wetland) |  | v18 |
| [woodland](gather.md#woodland) |  | v18 |

<a id="cold"></a>

### cold

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [snow](biomes.md#snow)
- **finds**
  - **kind**: [frost lichen](kinds.md#frost-lichen); **weight**: 4
  - **kind**: [berries](kinds.md#berries); **weight**: 1
- **line**: Scraping at the snow, you gather {thing}.
- **none**: You scrape at the snow until your fingers ache, and find nothing to eat.

<a id="grassland"></a>

### grassland

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub)
- **finds**
  - **kind**: [berries](kinds.md#berries); **weight**: 3
  - **kind**: [wild onion](kinds.md#wild-onion); **weight**: 3
  - **kind**: [apple](kinds.md#apple); **weight**: 2
- **line**: In the long grass you gather {thing}.
- **none**: You walk the long grass looking for something to eat, and find nothing ripe.

<a id="highland"></a>

### highland

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [hills](biomes.md#hills), [crags](biomes.md#crags), [peak](biomes.md#peak)
- **finds**
  - **kind**: [berries](kinds.md#berries); **weight**: 2
  - **kind**: [wild onion](kinds.md#wild-onion); **weight**: 2
  - **kind**: [handful of nuts](kinds.md#handful-of-nuts); **weight**: 1
- **line**: Among the stones you gather {thing}.
- **none**: You search the thin turf between the stones and find nothing to eat.

<a id="underground"></a>

### underground

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [cave](biomes.md#cave), [barrow](biomes.md#barrow)
- **finds**
  - **kind**: [chanterelle](kinds.md#chanterelle); **weight**: 3
- **line**: In the damp dark you gather {thing}.
- **none**: You feel along the damp stone and find nothing to eat.

<a id="waterside"></a>

### waterside

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [shore](biomes.md#shore), [lake](biomes.md#lake)
- **finds**
  - **kind**: [handful of mussels](kinds.md#handful-of-mussels); **weight**: 4
  - **kind**: [duck egg](kinds.md#duck-egg); **weight**: 2
  - **kind**: [cattail root](kinds.md#cattail-root); **weight**: 1
- **line**: At the water's edge you gather {thing}.
- **none**: You comb the water's edge, but nothing there is fit to eat.

<a id="wetland"></a>

### wetland

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [marsh](biomes.md#marsh)
- **finds**
  - **kind**: [cattail root](kinds.md#cattail-root); **weight**: 4
  - **kind**: [duck egg](kinds.md#duck-egg); **weight**: 2
  - **kind**: [berries](kinds.md#berries); **weight**: 1
- **line**: Wading the reeds, you gather {thing}.
- **none**: You wade the reeds until your legs are cold, and find nothing to eat.

<a id="woodland"></a>

### woodland

Since v18. Pack **wild-food** (`packs/gather/v18.json`).

- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [canopy](biomes.md#canopy)
- **finds**
  - **kind**: [berries](kinds.md#berries); **weight**: 4
  - **kind**: [handful of nuts](kinds.md#handful-of-nuts); **weight**: 4
  - **kind**: [chanterelle](kinds.md#chanterelle); **weight**: 2
- **line**: Under the trees you gather {thing}.
- **none**: You hunt about under the trees, but the birds have been there first.
