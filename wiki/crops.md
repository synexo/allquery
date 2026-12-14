<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Crops

Kind `crops`: 7 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/crops/core.json` | v5 | 7 | Farming (version 5): what grows from each seed, in how many good days, and in what. Growth is a function of the days since planting, the season, the weather and the soil, so a field nobody visits still ripens. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `seed` | string |  |
| `yields` | string |  |
| `days` | number |  |
| `count` | list of numbers |  |
| `where` | string |  |
| `seasons` | object |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [algae](crops.md#algae) |  | v5 |
| [beans](crops.md#beans) |  | v5 |
| [dreamleaf](crops.md#dreamleaf) |  | v5 |
| [glowcap](crops.md#glowcap) |  | v5 |
| [herbs](crops.md#herbs) |  | v5 |
| [potato](crops.md#potato) |  | v5 |
| [wheat](crops.md#wheat) |  | v5 |

<a id="algae"></a>

### algae

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: algae culture
- **yields**: [algae cake](kinds.md#algae-cake)
- **days**: 2
- **count**: 2, 3
- **where**: vat
- **seasons**: none

<a id="beans"></a>

### beans

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: bean seed
- **yields**: [bean pod](kinds.md#bean-pod)
- **days**: 4
- **count**: 3, 6
- **where**: soil
- **seasons**: [spring](seasons.md#spring) 1.2, [summer](seasons.md#summer) 1, [autumn](seasons.md#autumn) 0.6, [winter](seasons.md#winter) 0.1

<a id="dreamleaf"></a>

### dreamleaf

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: dreamleaf seed
- **yields**: [dreamleaf](kinds.md#dreamleaf)
- **days**: 4
- **count**: 1, 3
- **where**: soil
- **seasons**: [spring](seasons.md#spring) 1.2, [summer](seasons.md#summer) 1, [autumn](seasons.md#autumn) 0.6, [winter](seasons.md#winter) 0.1

<a id="glowcap"></a>

### glowcap

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: glowcap spawn
- **yields**: [glowcap](kinds.md#glowcap)
- **days**: 4
- **count**: 2, 4
- **where**: dark
- **seasons**: none

<a id="herbs"></a>

### herbs

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: herb seedling
- **yields**: [healing herb](kinds.md#healing-herb)
- **days**: 3
- **count**: 1, 3
- **where**: soil
- **seasons**: [spring](seasons.md#spring) 1.2, [summer](seasons.md#summer) 1.1, [autumn](seasons.md#autumn) 0.7, [winter](seasons.md#winter) 0.2

<a id="potato"></a>

### potato

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: seed potato
- **yields**: [potato](kinds.md#potato)
- **days**: 5
- **count**: 2, 5
- **where**: soil
- **seasons**: [spring](seasons.md#spring) 1.2, [summer](seasons.md#summer) 1, [autumn](seasons.md#autumn) 0.7, [winter](seasons.md#winter) 0.2

<a id="wheat"></a>

### wheat

Since v5. Pack **core** (`packs/crops/core.json`).

- **seed**: wheat seed
- **yields**: [sheaf of wheat](kinds.md#sheaf-of-wheat)
- **days**: 6
- **count**: 2, 4
- **where**: soil
- **seasons**: [spring](seasons.md#spring) 1.2, [summer](seasons.md#summer) 1, [autumn](seasons.md#autumn) 0.6, [winter](seasons.md#winter) 0.1
