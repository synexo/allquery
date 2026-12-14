<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Producers

Kind `producers`: 27 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/producers/core-v6.json` | v6 | 27 | Producers in version 6 settlements: what each makes, what it needs (from its own settlement or one within two regions), and where it is found. A need can be met by an alternative good (alt). Fallbacks need nothing and are added only to keep every need with two sources. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [apothecary](producers.md#apothecary) | apothecary | v6 |
| [charcoal](producers.md#charcoal) | charcoal burners | v6 |
| [cistern](producers.md#cistern) | rain cisterns | v6 |
| [coppice](producers.md#coppice) | coppice | v6 |
| [fab-plant](producers.md#fab-plant) | fabrication plant | v6 |
| [farm](producers.md#farm) | farm | v6 |
| [fishery](producers.md#fishery) | fishing fleet | v6 |
| [hand-loom](producers.md#hand-loom) | hand looms | v6 |
| [herb-garden](producers.md#herb-garden) | herb gardens | v6 |
| [hydroponics](producers.md#hydroponics) | grow-vats | v6 |
| [mine](producers.md#mine) | mine | v6 |
| [peat-cut](producers.md#peat-cut) | peat cutting | v6 |
| [purifier](producers.md#purifier) | water purifier | v6 |
| [refinery](producers.md#refinery) | refinery | v6 |
| [salvage-pile](producers.md#salvage-pile) | salvage pile | v6 |
| [salvage-yard](producers.md#salvage-yard) | salvage yard | v6 |
| [scrap-heap](producers.md#scrap-heap) | scrap heap | v6 |
| [scrap-heap-metal](producers.md#scrap-heap-metal) | scrap pickers | v6 |
| [smallholding](producers.md#smallholding) | smallholdings | v6 |
| [smelter](producers.md#smelter) | smelter | v6 |
| [smithy](producers.md#smithy) | smithy | v6 |
| [tannery](producers.md#tannery) | tannery | v6 |
| [tinker-bench](producers.md#tinker-bench) | tinker's bench | v6 |
| [weavers](producers.md#weavers) | weavers | v6 |
| [well](producers.md#well) | well | v6 |
| [woodlot](producers.md#woodlot) | woodlot | v6 |
| [workshop](producers.md#workshop) | workshop | v6 |

<a id="apothecary"></a>

### apothecary

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: apothecary
- **makes**: [medicine](goods.md#medicine)
- **needs**: [water](tags.md#water)
- **weight**: 2

<a id="charcoal"></a>

### charcoal

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: charcoal burners
- **makes**: [fuel](goods.md#fuel)
- **needs**: [timber](goods.md#timber)
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [wild](genres.md#wild), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates)
- **weight**: 2

<a id="cistern"></a>

### cistern

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: rain cisterns
- **makes**: [water](goods.md#water)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="coppice"></a>

### coppice

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: coppice
- **makes**: [timber](goods.md#timber)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="fab-plant"></a>

### fab-plant

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: fabrication plant
- **makes**: [tech](goods.md#tech)
- **needs**: [metal](tags.md#metal)
- **genres**: [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [cyberpunk](genres.md#cyberpunk)
- **weight**: 2

<a id="farm"></a>

### farm

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: farm
- **makes**: [food](goods.md#food)
- **needs**: [water](tags.md#water), [tools](goods.md#tools)
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [wild](genres.md#wild), [solarpunk](genres.md#solarpunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates)
- **weight**: 4

<a id="fishery"></a>

### fishery

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: fishing fleet
- **makes**: [food](goods.md#food)
- **needs**: [timber](goods.md#timber)
- **genres**: [pirates](genres.md#pirates), [wild](genres.md#wild), [mythology](genres.md#mythology)
- **weight**: 2

<a id="hand-loom"></a>

### hand-loom

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: hand looms
- **makes**: [cloth](goods.md#cloth)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="herb-garden"></a>

### herb-garden

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: herb gardens
- **makes**: [medicine](goods.md#medicine)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="hydroponics"></a>

### hydroponics

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: grow-vats
- **makes**: [food](goods.md#food)
- **needs**: [water](tags.md#water), [tech](tags.md#tech)
- **genres**: [steampunk](genres.md#steampunk), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [nuclear-wastes](genres.md#nuclear-wastes), [solarpunk](genres.md#solarpunk)
- **weight**: 3

<a id="mine"></a>

### mine

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: mine
- **makes**: [ore](goods.md#ore)
- **needs**: [tools](goods.md#tools), [timber](goods.md#timber)
- **weight**: 2

<a id="peat-cut"></a>

### peat-cut

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: peat cutting
- **makes**: [fuel](goods.md#fuel)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="purifier"></a>

### purifier

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: water purifier
- **makes**: [water](goods.md#water)
- **needs**: [fuel](tags.md#fuel)
- **genres**: [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [steampunk](genres.md#steampunk), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia)
- **weight**: 2

<a id="refinery"></a>

### refinery

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: refinery
- **makes**: [fuel](goods.md#fuel)
- **needs**: [ore](goods.md#ore)
- **genres**: [steampunk](genres.md#steampunk), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [weird-west](genres.md#weird-west)
- **weight**: 2

<a id="salvage-pile"></a>

### salvage-pile

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: salvage pile
- **makes**: [tech](goods.md#tech)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="salvage-yard"></a>

### salvage-yard

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: salvage yard
- **makes**: [metal](goods.md#metal)
- **needs**: none
- **genres**: [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes), [robots](genres.md#robots), [cyberpunk](genres.md#cyberpunk)
- **weight**: 3

<a id="scrap-heap"></a>

### scrap-heap

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: scrap heap
- **makes**: [ore](goods.md#ore)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="scrap-heap-metal"></a>

### scrap-heap-metal

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: scrap pickers
- **makes**: [metal](goods.md#metal)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="smallholding"></a>

### smallholding

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: smallholdings
- **makes**: [food](goods.md#food)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="smelter"></a>

### smelter

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: smelter
- **makes**: [metal](goods.md#metal)
- **needs**: [ore](goods.md#ore), [fuel](tags.md#fuel)
- **weight**: 2
- **alt**
  - **fuel**: timber

<a id="smithy"></a>

### smithy

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: smithy
- **makes**: [tools](goods.md#tools)
- **needs**: [metal](tags.md#metal), [fuel](tags.md#fuel)
- **weight**: 3
- **alt**
  - **fuel**: timber

<a id="tannery"></a>

### tannery

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: tannery
- **makes**: [cloth](goods.md#cloth)
- **needs**: [water](tags.md#water)
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [wild](genres.md#wild), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates)
- **weight**: 1

<a id="tinker-bench"></a>

### tinker-bench

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: tinker's bench
- **makes**: [tools](goods.md#tools)
- **needs**: none
- **weight**: 0
- **fallback**: true

<a id="weavers"></a>

### weavers

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: weavers
- **makes**: [cloth](goods.md#cloth)
- **needs**: [food](tags.md#food)
- **weight**: 2

<a id="well"></a>

### well

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: well
- **makes**: [water](goods.md#water)
- **needs**: none
- **weight**: 3

<a id="woodlot"></a>

### woodlot

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: woodlot
- **makes**: [timber](goods.md#timber)
- **needs**: [tools](goods.md#tools)
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [wild](genres.md#wild), [solarpunk](genres.md#solarpunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [steampunk](genres.md#steampunk)
- **weight**: 3

<a id="workshop"></a>

### workshop

Since v6. Pack **core** (`packs/producers/core-v6.json`).

- **word**: workshop
- **makes**: [tech](goods.md#tech)
- **needs**: [metal](tags.md#metal), [fuel](tags.md#fuel)
- **genres**: [steampunk](genres.md#steampunk), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [weird-west](genres.md#weird-west)
- **weight**: 3
