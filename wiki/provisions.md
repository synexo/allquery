<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Provisions

Kind `provisions`: 16 entries. [All kinds](README.md).

Provisions (generator v20), keyed by genre id: the food and the drink that the named shops in that genre's towns always have for sale, in towns drawn at v20 or later. Open schema: unknown fields are allowed and kept.

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/provisions/v20.json` | v20 | 15 | Provisions (generator v20), one entry per genre: in towns drawn at v20 or later, every shop the genre's townsfolk keep always has something to eat and something to drink for sale, besides its usual stock, so nobody with coin goes hungry in town. |
| `packs/provisions/v38-flask.json` | v38 | 1 | Provisions kept everywhere (generator v38): a flask to carry water in, sold beside the food and drink in every shop that keeps provisions, in towns drawn at v38 or later. An entry marked everywhere names no genre and no shops of its own. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `kinds` | list of strings | Kinds of thing always for sale: something to eat and something to drink, in the genre's own style |
| `shops` | list of strings | Shops (by id) in the genre's towns that always carry them: every shop its townsfolk keep. Empty only for an entry marked everywhere. |
| `everywhere` | boolean | Version 38: the kinds go to every shop that keeps provisions, in every genre (in regions drawn at the entry's since or later); the id names no genre. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cyberpunk](provisions.md#cyberpunk) |  | v20 |
| [everywhere-flask](provisions.md#everywhere-flask) |  | v38 |
| [high-fantasy](provisions.md#high-fantasy) |  | v20 |
| [mythology](provisions.md#mythology) |  | v20 |
| [nuclear-wastes](provisions.md#nuclear-wastes) |  | v20 |
| [pirates](provisions.md#pirates) |  | v20 |
| [post-apocalypse](provisions.md#post-apocalypse) |  | v20 |
| [robots](provisions.md#robots) |  | v20 |
| [solarpunk](provisions.md#solarpunk) |  | v20 |
| [space-opera](provisions.md#space-opera) |  | v20 |
| [steampunk](provisions.md#steampunk) |  | v20 |
| [supernatural](provisions.md#supernatural) |  | v20 |
| [sword-sorcery](provisions.md#sword-sorcery) |  | v20 |
| [utopia](provisions.md#utopia) |  | v20 |
| [weird-west](provisions.md#weird-west) |  | v20 |
| [wild](provisions.md#wild) |  | v20 |

<a id="cyberpunk"></a>

### cyberpunk

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [nutrient cube](kinds.md#nutrient-cube), [water bottle](kinds.md#water-bottle)
- **shops**: [chop-shop](shops.md#chop-shop), [fixer](shops.md#fixer), [noodle-bar](shops.md#noodle-bar)

<a id="everywhere-flask"></a>

### everywhere-flask

Since v38. Pack **core-provisions** (`packs/provisions/v38-flask.json`).

- **kinds**: [flask](kinds.md#flask)
- **shops**: none
- **everywhere**: true

<a id="high-fantasy"></a>

### high-fantasy

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [bread](kinds.md#bread), [waterskin](kinds.md#waterskin)
- **shops**: [forge](shops.md#forge), [loom](shops.md#loom), [inn](shops.md#inn), [infirmary](shops.md#infirmary)

<a id="mythology"></a>

### mythology

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [barley cake](kinds.md#barley-cake), [waterskin](kinds.md#waterskin)
- **shops**: [oracle-shrine](shops.md#oracle-shrine), [pottery](shops.md#pottery), [bronze-forge](shops.md#bronze-forge)

<a id="nuclear-wastes"></a>

### nuclear-wastes

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [strip of jerky](kinds.md#strip-of-jerky), [water bottle](kinds.md#water-bottle)
- **shops**: [decon](shops.md#decon), [water-seller](shops.md#water-seller), [salvage](shops.md#salvage)

<a id="pirates"></a>

### pirates

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [salted fish](kinds.md#salted-fish), [bottle of grog](kinds.md#bottle-of-grog)
- **shops**: [chandlery](shops.md#chandlery), [sickbay](shops.md#sickbay), [fish-stall](shops.md#fish-stall)

<a id="post-apocalypse"></a>

### post-apocalypse

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [strip of jerky](kinds.md#strip-of-jerky), [water bottle](kinds.md#water-bottle)
- **shops**: [tinkery](shops.md#tinkery), [infirmary](shops.md#infirmary), [stall](shops.md#stall)

<a id="robots"></a>

### robots

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [nutrient cube](kinds.md#nutrient-cube), [water bottle](kinds.md#water-bottle)
- **shops**: [repair-bay](shops.md#repair-bay), [fabricator](shops.md#fabricator), [archive](shops.md#archive)

<a id="solarpunk"></a>

### solarpunk

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [bread](kinds.md#bread), [water bottle](kinds.md#water-bottle)
- **shops**: [repair-cafe](shops.md#repair-cafe), [infirmary](shops.md#infirmary), [stall](shops.md#stall), [hives](shops.md#hives)

<a id="space-opera"></a>

### space-opera

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [nutrient cube](kinds.md#nutrient-cube), [water bottle](kinds.md#water-bottle)
- **shops**: [hangar](shops.md#hangar), [spice-market](shops.md#spice-market), [medbay](shops.md#medbay), [cantina](shops.md#cantina)

<a id="steampunk"></a>

### steampunk

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [bread](kinds.md#bread), [water bottle](kinds.md#water-bottle)
- **shops**: [engine-works](shops.md#engine-works), [clockworks](shops.md#clockworks), [surgery](shops.md#surgery), [stall](shops.md#stall)

<a id="supernatural"></a>

### supernatural

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [pie slice](kinds.md#pie-slice), [water bottle](kinds.md#water-bottle)
- **shops**: [herb-shop](shops.md#herb-shop), [gun-shop](shops.md#gun-shop), [diner](shops.md#diner)

<a id="sword-sorcery"></a>

### sword-sorcery

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [strip of jerky](kinds.md#strip-of-jerky), [waterskin](kinds.md#waterskin)
- **shops**: [mead-hall](shops.md#mead-hall), [war-hall](shops.md#war-hall), [bone-house](shops.md#bone-house), [forge](shops.md#forge)

<a id="utopia"></a>

### utopia

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [nutrient cube](kinds.md#nutrient-cube), [water bottle](kinds.md#water-bottle)
- **shops**: [wellness](shops.md#wellness), [dispensary](shops.md#dispensary), [maker-studio](shops.md#maker-studio)

<a id="weird-west"></a>

### weird-west

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [strip of jerky](kinds.md#strip-of-jerky), [waterskin](kinds.md#waterskin)
- **shops**: [saloon](shops.md#saloon), [gunsmith](shops.md#gunsmith), [sawbones](shops.md#sawbones), [assay](shops.md#assay)

<a id="wild"></a>

### wild

Since v20. Pack **core-provisions** (`packs/provisions/v20.json`).

- **kinds**: [bread](kinds.md#bread), [waterskin](kinds.md#waterskin)
- **shops**: [inn](shops.md#inn)
