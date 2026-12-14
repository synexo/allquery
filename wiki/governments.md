<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Governments

Kind `governments`: 19 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/governments/core.json` | v4 | 7 | Group actors that rule realms: shape by genre blend, with a ruler, a currency, a seat, the values they weigh and the laws they may make. |
| `packs/governments/v5.json` | v5 | 12 | Governments of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `genres` | object |  |
| `title` | string |  |
| `ruler` | string |  |
| `rulerAlt` | string |  |
| `currency` | string |  |
| `seat` | string |  |
| `weights` | object |  |
| `laws` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [ai-council](governments.md#ai-council) | machine council | v4 |
| [assembly](governments.md#assembly) | people's assembly | v5 |
| [brethren](governments.md#brethren) | brethren of the coast | v5 |
| [corporate-zone](governments.md#corporate-zone) | corporate zone | v5 |
| [county](governments.md#county) | county | v5 |
| [free-towns](governments.md#free-towns) | league of free towns | v4 |
| [governorate](governments.md#governorate) | governorate | v5 |
| [harmony](governments.md#harmony) | harmony | v5 |
| [jarldom](governments.md#jarldom) | jarldom | v5 |
| [kingdom](governments.md#kingdom) | kingdom | v4 |
| [moot](governments.md#moot) | tribal moot | v4 |
| [polis-league](governments.md#polis-league) | league of poleis | v5 |
| [process](governments.md#process) | machine process | v5 |
| [scrap-council](governments.md#scrap-council) | scrap council | v4 |
| [shelter-command](governments.md#shelter-command) | shelter command | v5 |
| [territory](governments.md#territory) | territory | v5 |
| [theocracy](governments.md#theocracy) | holy see | v4 |
| [viceroyalty](governments.md#viceroyalty) | viceroyalty | v5 |
| [warlord](governments.md#warlord) | warlord's domain | v4 |

<a id="ai-council"></a>

### ai-council

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: machine council
- **genres**: [post-apocalypse](genres.md#post-apocalypse) 1
- **title**: the Machine Council of {name}
- **ruler**: overseer
- **rulerAlt**: overseer
- **currency**: credits
- **seat**: server hall
- **weights**: lawfulness 3, honesty 1, valour -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [curfew](laws.md#curfew), [no-weapons](laws.md#no-weapons), [tariff](laws.md#tariff)

**Named by**: [ai-council (charters)](charters.md#ai-council)

<a id="assembly"></a>

### assembly

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: people's assembly
- **genres**: [solarpunk](genres.md#solarpunk) 3
- **title**: the Commons of {name}
- **ruler**: convenor
- **rulerAlt**: convenor
- **currency**: time credits
- **seat**: assembly hall
- **weights**: generosity 3, honesty 1, greed -2
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft)

**Named by**: [assembly (charters)](charters.md#assembly)

<a id="brethren"></a>

### brethren

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: brethren of the coast
- **genres**: [pirates](genres.md#pirates) 3
- **title**: the Brethren of {name}
- **ruler**: pirate king
- **rulerAlt**: pirate queen
- **currency**: doubloons
- **seat**: flagship
- **weights**: loyalty 2, greed 1, lawfulness -1
- **laws**: [no-theft](laws.md#no-theft)

**Named by**: [brethren (charters)](charters.md#brethren)

<a id="corporate-zone"></a>

### corporate-zone

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: corporate zone
- **genres**: [cyberpunk](genres.md#cyberpunk) 3
- **title**: the {name} Corporate Zone
- **ruler**: CEO
- **rulerAlt**: CEO
- **currency**: credits
- **seat**: corporate tower
- **weights**: lawfulness 2, greed 2, mercy -2
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff), [no-weapons](laws.md#no-weapons), [curfew](laws.md#curfew)

**Named by**: [corporate-zone (charters)](charters.md#corporate-zone)

<a id="county"></a>

### county

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: county
- **genres**: [supernatural](genres.md#supernatural) 3
- **title**: {name} County
- **ruler**: mayor
- **rulerAlt**: mayor
- **currency**: dollars
- **seat**: town hall
- **weights**: honesty 1, lawfulness 1, loyalty 1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [curfew](laws.md#curfew)

**Named by**: [county (charters)](charters.md#county)

<a id="free-towns"></a>

### free-towns

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: league of free towns
- **genres**: [high-fantasy](genres.md#high-fantasy) 1, [wild](genres.md#wild) 2, [post-apocalypse](genres.md#post-apocalypse) 1
- **title**: the Free Towns of {name}
- **ruler**: speaker
- **rulerAlt**: speaker
- **currency**: marks
- **seat**: moot hall
- **weights**: generosity 1, honesty 2, greed -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff)

**Named by**: [free-towns (charters)](charters.md#free-towns)

<a id="governorate"></a>

### governorate

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: governorate
- **genres**: [steampunk](genres.md#steampunk) 3
- **title**: the Governorate of {name}
- **ruler**: Lord Governor
- **rulerAlt**: Lady Governor
- **currency**: sovereigns
- **seat**: Governor's house
- **weights**: lawfulness 3, honesty 1, generosity -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff), [curfew](laws.md#curfew), [no-weapons](laws.md#no-weapons)

**Named by**: [governorate (charters)](charters.md#governorate)

<a id="harmony"></a>

### harmony

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: harmony
- **genres**: [utopia](genres.md#utopia) 3
- **title**: the Harmony of {name}
- **ruler**: First Harmonist
- **rulerAlt**: First Harmonist
- **currency**: merit
- **seat**: Harmony Tower
- **weights**: lawfulness 3, generosity 1, honesty -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [curfew](laws.md#curfew), [no-weapons](laws.md#no-weapons), [no-magic](laws.md#no-magic)

**Named by**: [harmony (charters)](charters.md#harmony)

<a id="jarldom"></a>

### jarldom

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: jarldom
- **genres**: [sword-sorcery](genres.md#sword-sorcery) 3
- **title**: the Jarldom of {name}
- **ruler**: jarl
- **rulerAlt**: jarl
- **currency**: gold rings
- **seat**: mead hall
- **weights**: valour 3, loyalty 2, mercy -1
- **laws**: [no-theft](laws.md#no-theft)

**Named by**: [jarldom (charters)](charters.md#jarldom)

<a id="kingdom"></a>

### kingdom

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: kingdom
- **genres**: [high-fantasy](genres.md#high-fantasy) 3, [wild](genres.md#wild) 1
- **title**: the Kingdom of {name}
- **ruler**: king
- **rulerAlt**: queen
- **currency**: crowns
- **seat**: castle
- **weights**: lawfulness 2, loyalty 2, valour 1, cruelty -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff), [curfew](laws.md#curfew), [no-weapons](laws.md#no-weapons)

**Named by**: [kingdom (charters)](charters.md#kingdom)

<a id="moot"></a>

### moot

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: tribal moot
- **genres**: [wild](genres.md#wild) 3
- **title**: the Moot of {name}
- **ruler**: chieftain
- **rulerAlt**: chieftain
- **currency**: shells
- **seat**: moot stone
- **weights**: loyalty 2, generosity 2, greed -2
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft)

**Named by**: [moot (charters)](charters.md#moot)

<a id="polis-league"></a>

### polis-league

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: league of poleis
- **genres**: [mythology](genres.md#mythology) 3
- **title**: the Polis of {name}
- **ruler**: archon
- **rulerAlt**: archon
- **currency**: obols
- **seat**: acropolis
- **weights**: honesty 2, valour 2, lawfulness 1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff)

**Named by**: [polis-league (charters)](charters.md#polis-league)

<a id="process"></a>

### process

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: machine process
- **genres**: [robots](genres.md#robots) 3
- **title**: the Process of {name}
- **ruler**: Prime Process
- **rulerAlt**: Prime Process
- **currency**: compute
- **seat**: core
- **weights**: honesty 2, lawfulness 2, cruelty -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [curfew](laws.md#curfew)

**Named by**: [process (charters)](charters.md#process)

<a id="scrap-council"></a>

### scrap-council

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: scrap council
- **genres**: [post-apocalypse](genres.md#post-apocalypse) 2
- **title**: the Council of {name}
- **ruler**: chair
- **rulerAlt**: chair
- **currency**: scrip
- **seat**: council yard
- **weights**: honesty 1, generosity 1, lawfulness 1, greed -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff), [curfew](laws.md#curfew)

**Named by**: [scrap-council (charters)](charters.md#scrap-council)

<a id="shelter-command"></a>

### shelter-command

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: shelter command
- **genres**: [nuclear-wastes](genres.md#nuclear-wastes) 3
- **title**: the Shelter of {name}
- **ruler**: warden
- **rulerAlt**: warden
- **currency**: water chits
- **seat**: shelter
- **weights**: lawfulness 2, loyalty 1, mercy -1
- **laws**: [no-theft](laws.md#no-theft), [tariff](laws.md#tariff), [no-weapons](laws.md#no-weapons)

**Named by**: [shelter-command (charters)](charters.md#shelter-command)

<a id="territory"></a>

### territory

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: territory
- **genres**: [weird-west](genres.md#weird-west) 3
- **title**: the {name} Territory
- **ruler**: marshal
- **rulerAlt**: marshal
- **currency**: silver dollars
- **seat**: jailhouse
- **weights**: valour 2, lawfulness 1, mercy -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft)

**Named by**: [territory (charters)](charters.md#territory)

<a id="theocracy"></a>

### theocracy

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: holy see
- **genres**: [high-fantasy](genres.md#high-fantasy) 2
- **title**: the Holy See of {name}
- **ruler**: high priest
- **rulerAlt**: high priestess
- **currency**: blessings
- **seat**: temple
- **weights**: mercy 2, honesty 2, cruelty -2, greed -1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [no-magic](laws.md#no-magic), [curfew](laws.md#curfew)

**Named by**: [theocracy (charters)](charters.md#theocracy)

<a id="viceroyalty"></a>

### viceroyalty

Since v5. Pack **core** (`packs/governments/v5.json`).

- **word**: viceroyalty
- **genres**: [space-opera](genres.md#space-opera) 3
- **title**: the {name} Sector
- **ruler**: viceroy
- **rulerAlt**: vicereine
- **currency**: galactic credits
- **seat**: orbital palace
- **weights**: loyalty 2, lawfulness 1, valour 1
- **laws**: [no-violence](laws.md#no-violence), [no-theft](laws.md#no-theft), [tariff](laws.md#tariff), [no-weapons](laws.md#no-weapons)

**Named by**: [viceroyalty (charters)](charters.md#viceroyalty)

<a id="warlord"></a>

### warlord

Since v4. Pack **core** (`packs/governments/core.json`).

- **word**: warlord's domain
- **genres**: [post-apocalypse](genres.md#post-apocalypse) 3
- **title**: the Domain of {name}
- **ruler**: warlord
- **rulerAlt**: warlord
- **currency**: caps
- **seat**: fortress
- **weights**: valour 2, cruelty 1, mercy -1, loyalty 1
- **laws**: [no-theft](laws.md#no-theft), [tariff](laws.md#tariff)

**Named by**: [warlord (charters)](charters.md#warlord)
