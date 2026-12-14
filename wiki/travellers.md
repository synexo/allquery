<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Travellers

Kind `travellers`: 6 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/travellers/core.json` | v4 | 3 | Near-player travellers who live in settlements and make journeys between them. Coarse when nobody watches, resolved the same way whoever arrives first. |
| `packs/travellers/v5.json` | v5 | 3 | Travellers on the roads of the stage 5 genres (the older travellers keep to the older genres). |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `genres` | list of strings |  |
| `weight` | number |  |
| `carries` | string |  |
| `beast` | object |  |
| `lines` | object |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [courier](travellers.md#courier) | courier | v4 |
| [merchant](travellers.md#merchant) | merchant | v4 |
| [pilgrim](travellers.md#pilgrim) | pilgrim | v4 |
| [runner](travellers.md#runner) | runner | v5 |
| [seeker](travellers.md#seeker) | seeker | v5 |
| [trader](travellers.md#trader) | trader | v5 |

<a id="courier"></a>

### courier

Since v4. Pack **core** (`packs/travellers/core.json`).

- **word**: courier
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [post-apocalypse](genres.md#post-apocalypse)
- **weight**: 2
- **carries**: news
- **beast**
  - **high-fantasy**: a satchel of letters
  - **wild**: a satchel of letters
  - **post-apocalypse**: a dented message tube
- **lines**
  - **passing**: {name}, a {word} with {beast}, hurries {heading} toward {dest}.
  - **home**: {name}, a {word}, is waiting for letters to carry.
  - **trading**: {name}, a {word} from {from}, is handing out letters.
  - **robbed**: {name}, a {word}, has lost every letter. "Bandits, near {place}."
  - **talk**: "News from {from}, if you want it," {name} says.

<a id="merchant"></a>

### merchant

Since v4. Pack **core** (`packs/travellers/core.json`).

- **word**: merchant
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [post-apocalypse](genres.md#post-apocalypse)
- **weight**: 3
- **carries**: goods
- **beast**
  - **high-fantasy**: a mule
  - **wild**: a handcart
  - **post-apocalypse**: a rattling cart
- **lines**
  - **passing**: {name}, a {word}, passes with {beast} laden with {load}, heading {heading} to {dest}.
  - **home**: {name}, a {word}, is resting between journeys.
  - **trading**: {name}, a {word} from {from}, is selling {load} here.
  - **robbed**: {name}, a {word}, sits by the road, empty-handed. "Robbed," they say. "Near {place}."
  - **talk**: "Prices are better in {dest} this week," {name} says.

<a id="pilgrim"></a>

### pilgrim

Since v4. Pack **core** (`packs/travellers/core.json`).

- **word**: pilgrim
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild)
- **weight**: 1
- **carries**: faith
- **beast**
  - **high-fantasy**: a staff
  - **wild**: a staff
  - **post-apocalypse**: a staff
- **lines**
  - **passing**: {name}, a {word} with {beast}, walks {heading} toward {dest}, humming.
  - **home**: {name}, a {word}, is resting before the next walk.
  - **trading**: {name}, a {word} from {from}, is praying at the well.
  - **robbed**: {name}, a {word}, limps along, robbed of everything but faith.
  - **talk**: "Every road is a prayer," {name} says.

<a id="runner"></a>

### runner

Since v5. Pack **core** (`packs/travellers/v5.json`).

- **word**: runner
- **genres**: [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [solarpunk](genres.md#solarpunk), [nuclear-wastes](genres.md#nuclear-wastes)
- **weight**: 2
- **carries**: news
- **beast**
  - **mythology**: a satchel of letters
  - **sword-sorcery**: a satchel of letters
  - **supernatural**: a data slate
  - **steampunk**: a data slate
  - **weird-west**: a satchel of letters
  - **pirates**: a satchel of letters
  - **cyberpunk**: a data slate
  - **robots**: a data slate
  - **space-opera**: a data slate
  - **utopia**: a data slate
  - **solarpunk**: a satchel of letters
  - **nuclear-wastes**: a data slate
- **lines**
  - **passing**: {name}, a {word} with {beast}, hurries {heading} toward {dest}.
  - **home**: {name}, a {word}, is waiting for word to carry.
  - **trading**: {name}, a {word} from {from}, is passing on the news.
  - **robbed**: {name}, a {word}, has lost everything they carried. "Ambushed, near {place}."
  - **talk**: "Fresh word from {from}," {name} says.

<a id="seeker"></a>

### seeker

Since v5. Pack **core** (`packs/travellers/v5.json`).

- **word**: seeker
- **genres**: [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [solarpunk](genres.md#solarpunk), [nuclear-wastes](genres.md#nuclear-wastes)
- **weight**: 1
- **carries**: faith
- **beast**
  - **mythology**: a staff
  - **sword-sorcery**: a staff
  - **supernatural**: a data slate
  - **steampunk**: a data slate
  - **weird-west**: a staff
  - **pirates**: a staff
  - **cyberpunk**: a data slate
  - **robots**: a data slate
  - **space-opera**: a data slate
  - **utopia**: a data slate
  - **solarpunk**: a staff
  - **nuclear-wastes**: a data slate
- **lines**
  - **passing**: {name}, a {word} with {beast}, walks {heading} toward {dest}, looking at nothing.
  - **home**: {name}, a {word}, sits in quiet thought.
  - **trading**: {name}, a {word} from {from}, speaks of {faith} to anyone who stops.
  - **robbed**: {name}, a {word}, sits by the road with a bloody lip. "Near {place}. I forgive them."
  - **talk**: "Everything you seek is on the road to {dest}," {name} says.

<a id="trader"></a>

### trader

Since v5. Pack **core** (`packs/travellers/v5.json`).

- **word**: trader
- **genres**: [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery), [supernatural](genres.md#supernatural), [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west), [pirates](genres.md#pirates), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [space-opera](genres.md#space-opera), [utopia](genres.md#utopia), [solarpunk](genres.md#solarpunk), [nuclear-wastes](genres.md#nuclear-wastes)
- **weight**: 3
- **carries**: goods
- **beast**
  - **mythology**: a donkey
  - **sword-sorcery**: a shaggy pony
  - **supernatural**: a pickup truck
  - **steampunk**: a steam carriage
  - **weird-west**: a horse
  - **pirates**: a sea chest
  - **cyberpunk**: a hover bike
  - **robots**: a cargo drone
  - **space-opera**: a hover sled
  - **utopia**: a pod car
  - **solarpunk**: a cargo bike
  - **nuclear-wastes**: a lead-plated cart
- **lines**
  - **passing**: {name}, a {word}, passes with {beast} loaded with {load}, bound {heading} for {dest}.
  - **home**: {name}, a {word}, is mending gear between trips.
  - **trading**: {name}, a {word} from {from}, has {load} for sale.
  - **robbed**: {name}, a {word}, has nothing left. "Robbed near {place}," they say bitterly.
  - **talk**: "They're paying well for goods in {dest}," {name} says.
