<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Goods

Kind `goods`: 10 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/goods/core-v6.json` | v6 | 10 | Goods that settlements make and need (version 6). Each good moves the prices of things with its tags where it is short or plentiful, and names the small fallback producer a settlement keeps when it would otherwise have only one source. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cloth](goods.md#cloth) | cloth | v6 |
| [food](goods.md#food) | food | v6 |
| [fuel](goods.md#fuel) | fuel | v6 |
| [medicine](goods.md#medicine) | medicine | v6 |
| [metal](goods.md#metal) | metal | v6 |
| [ore](goods.md#ore) | ore | v6 |
| [tech](goods.md#tech) | parts | v6 |
| [timber](goods.md#timber) | timber | v6 |
| [tools](goods.md#tools) | tools | v6 |
| [water](goods.md#water) | clean water | v6 |

<a id="cloth"></a>

### cloth

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: cloth
- **tags**: [cloth](tags.md#cloth), [leather](tags.md#leather), [warm](tags.md#warm)
- **fallback**: hand-loom

**Named by**: [hand-loom (producers)](producers.md#hand-loom), [tannery (producers)](producers.md#tannery), [weavers (producers)](producers.md#weavers), [bandage (recipes)](recipes.md#bandage), [torch (recipes)](recipes.md#torch)

<a id="food"></a>

### food

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: food
- **tags**: [food](tags.md#food)
- **fallback**: smallholding

**Named by**: [farm (producers)](producers.md#farm), [fishery (producers)](producers.md#fishery), [hydroponics (producers)](producers.md#hydroponics), [smallholding (producers)](producers.md#smallholding)

<a id="fuel"></a>

### fuel

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: fuel
- **tags**: [fuel](tags.md#fuel), [light-source](tags.md#light-source)
- **fallback**: peat-cut

**Named by**: [charcoal (producers)](producers.md#charcoal), [peat-cut (producers)](producers.md#peat-cut), [refinery (producers)](producers.md#refinery)

<a id="medicine"></a>

### medicine

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: medicine
- **tags**: [medicine](tags.md#medicine), [herb](tags.md#herb)
- **fallback**: herb-garden

**Named by**: [apothecary (producers)](producers.md#apothecary), [herb-garden (producers)](producers.md#herb-garden)

<a id="metal"></a>

### metal

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: metal
- **tags**: [metal](tags.md#metal)
- **fallback**: scrap-heap-metal

**Named by**: [salvage-yard (producers)](producers.md#salvage-yard), [scrap-heap-metal (producers)](producers.md#scrap-heap-metal), [smelter (producers)](producers.md#smelter), [lockpick (recipes)](recipes.md#lockpick), [scrap-plate (recipes)](recipes.md#scrap-plate)

<a id="ore"></a>

### ore

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: ore
- **tags**: [mineral](tags.md#mineral), [stone](tags.md#stone)
- **fallback**: scrap-heap

**Named by**: [mine (producers)](producers.md#mine), [refinery (producers)](producers.md#refinery), [scrap-heap (producers)](producers.md#scrap-heap), [smelter (producers)](producers.md#smelter)

<a id="tech"></a>

### tech

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: parts
- **tags**: [tech](tags.md#tech)
- **fallback**: salvage-pile

**Named by**: [fab-plant (producers)](producers.md#fab-plant), [salvage-pile (producers)](producers.md#salvage-pile), [workshop (producers)](producers.md#workshop)

<a id="timber"></a>

### timber

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: timber
- **tags**: [wood](tags.md#wood)
- **fallback**: coppice

**Named by**: [charcoal (producers)](producers.md#charcoal), [coppice (producers)](producers.md#coppice), [fishery (producers)](producers.md#fishery), [mine (producers)](producers.md#mine), [woodlot (producers)](producers.md#woodlot)

<a id="tools"></a>

### tools

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: tools
- **tags**: [tool](tags.md#tool), [weapon](tags.md#weapon)
- **fallback**: tinker-bench

**Named by**: [farm (producers)](producers.md#farm), [mine (producers)](producers.md#mine), [smithy (producers)](producers.md#smithy), [tinker-bench (producers)](producers.md#tinker-bench), [woodlot (producers)](producers.md#woodlot)

<a id="water"></a>

### water

Since v6. Pack **core** (`packs/goods/core-v6.json`).

- **word**: clean water
- **tags**: [drink](tags.md#drink)
- **fallback**: cistern

**Named by**: [cistern (producers)](producers.md#cistern), [purifier (producers)](producers.md#purifier), [well (producers)](producers.md#well)
