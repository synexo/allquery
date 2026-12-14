<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Laws

Kind `laws`: 6 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/laws/core.json` | v4 | 6 | Laws a government may make. A law is a rule over deeds: doing its act where it is in force is a crime, punished by a fine if anyone sees. A region keeps a law only if its order is at least the law's minOrder. (The field is not called order: the pack registry keeps load order under that name.) |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `line` | string |  |
| `act` | string |  |
| `fine` | integer |  |
| `minOrder` | number |  |
| `where` | string |  |
| `rate` | number |  |
| `abilities` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [curfew](laws.md#curfew) |  | v4 |
| [no-magic](laws.md#no-magic) |  | v4 |
| [no-theft](laws.md#no-theft) |  | v4 |
| [no-violence](laws.md#no-violence) |  | v4 |
| [no-weapons](laws.md#no-weapons) |  | v4 |
| [tariff](laws.md#tariff) |  | v4 |

<a id="curfew"></a>

### curfew

Since v4. Pack **core** (`packs/laws/core.json`).

- **line**: After dark, keep to your house or carry a light.
- **act**: break-curfew
- **fine**: 3
- **minOrder**: 0.4
- **where**: settlement

**Named by**: [ai-council (governments)](governments.md#ai-council), [corporate-zone (governments)](governments.md#corporate-zone), [county (governments)](governments.md#county), [governorate (governments)](governments.md#governorate), [harmony (governments)](governments.md#harmony), [kingdom (governments)](governments.md#kingdom), [process (governments)](governments.md#process), [scrap-council (governments)](governments.md#scrap-council), [theocracy (governments)](governments.md#theocracy)

<a id="no-magic"></a>

### no-magic

Since v4. Pack **core** (`packs/laws/core.json`).

- **line**: The working of spells is forbidden.
- **act**: use-magic
- **fine**: 12
- **minOrder**: 0
- **where**: realm

**Named by**: [harmony (governments)](governments.md#harmony), [theocracy (governments)](governments.md#theocracy)

<a id="no-theft"></a>

### no-theft

Since v4. Pack **core** (`packs/laws/core.json`).

- **line**: Theft is punished by a fine or the stocks.
- **act**: steal
- **fine**: 15
- **minOrder**: -9
- **where**: realm

**Named by**: [ai-council (governments)](governments.md#ai-council), [assembly (governments)](governments.md#assembly), [brethren (governments)](governments.md#brethren), [corporate-zone (governments)](governments.md#corporate-zone), [county (governments)](governments.md#county), [free-towns (governments)](governments.md#free-towns), [governorate (governments)](governments.md#governorate), [harmony (governments)](governments.md#harmony), [jarldom (governments)](governments.md#jarldom), [kingdom (governments)](governments.md#kingdom), [moot (governments)](governments.md#moot), [polis-league (governments)](governments.md#polis-league), [process (governments)](governments.md#process), [scrap-council (governments)](governments.md#scrap-council), [shelter-command (governments)](governments.md#shelter-command), [territory (governments)](governments.md#territory), [theocracy (governments)](governments.md#theocracy), [viceroyalty (governments)](governments.md#viceroyalty), [warlord (governments)](governments.md#warlord)

<a id="no-violence"></a>

### no-violence

Since v4. Pack **core** (`packs/laws/core.json`).

- **line**: No one may raise a hand against another within the town.
- **act**: attack-person
- **fine**: 10
- **minOrder**: -9
- **where**: settlement

**Named by**: [ai-council (governments)](governments.md#ai-council), [assembly (governments)](governments.md#assembly), [corporate-zone (governments)](governments.md#corporate-zone), [county (governments)](governments.md#county), [free-towns (governments)](governments.md#free-towns), [governorate (governments)](governments.md#governorate), [harmony (governments)](governments.md#harmony), [kingdom (governments)](governments.md#kingdom), [moot (governments)](governments.md#moot), [polis-league (governments)](governments.md#polis-league), [process (governments)](governments.md#process), [scrap-council (governments)](governments.md#scrap-council), [territory (governments)](governments.md#territory), [theocracy (governments)](governments.md#theocracy), [viceroyalty (governments)](governments.md#viceroyalty)

<a id="no-weapons"></a>

### no-weapons

Since v4. Pack **core** (`packs/laws/core.json`).

- **line**: Blades and guns are to be kept sheathed and slung in town.
- **act**: bare-weapon
- **fine**: 4
- **minOrder**: 0.8
- **where**: settlement

**Named by**: [ai-council (governments)](governments.md#ai-council), [corporate-zone (governments)](governments.md#corporate-zone), [governorate (governments)](governments.md#governorate), [harmony (governments)](governments.md#harmony), [kingdom (governments)](governments.md#kingdom), [shelter-command (governments)](governments.md#shelter-command), [viceroyalty (governments)](governments.md#viceroyalty)

<a id="tariff"></a>

### tariff

Since v4. Pack **core** (`packs/laws/core.json`).

- **line**: A tax of one part in ten is due on all trade.
- **act**: evade-tax
- **fine**: 5
- **rate**: 0.1
- **minOrder**: -0.4
- **where**: settlement

**Named by**: [ai-council (governments)](governments.md#ai-council), [corporate-zone (governments)](governments.md#corporate-zone), [free-towns (governments)](governments.md#free-towns), [governorate (governments)](governments.md#governorate), [kingdom (governments)](governments.md#kingdom), [polis-league (governments)](governments.md#polis-league), [scrap-council (governments)](governments.md#scrap-council), [shelter-command (governments)](governments.md#shelter-command), [viceroyalty (governments)](governments.md#viceroyalty), [warlord (governments)](governments.md#warlord)
