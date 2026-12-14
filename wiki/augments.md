<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Augments

Kind `augments`: 16 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/augments/core.json` | v5 | 16 | Changed parts of the body (version 5): cyber parts fitted at a clinic for money, mutations from radiation and mutagens, and blessings from a god who favours you. One part to a slot; each changes stats, resistances or what the body can do, and every tag here is read by a rule. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `slot` | string |  |
| `means` | string |  |
| `word` | string |  |
| `line` | string |  |
| `stats` | object |  |
| `tags` | list of strings |  |
| `resist` | object |  |
| `price` | number |  |
| `genres` | list of strings |  |
| `domains` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [blessed-eyes](augments.md#blessed-eyes) | blessed eyes | v5 |
| [cyber-arm](augments.md#cyber-arm) | a cyber arm | v5 |
| [dermal-plating](augments.md#dermal-plating) | dermal plating | v5 |
| [filter-lungs](augments.md#filter-lungs) | filter lungs | v5 |
| [gills](augments.md#gills) | gills | v5 |
| [iron-skin](augments.md#iron-skin) | iron skin | v5 |
| [lingo-chip](augments.md#lingo-chip) | a lingo chip | v5 |
| [long-arms](augments.md#long-arms) | long arms | v5 |
| [optic-implant](augments.md#optic-implant) | optic implants | v5 |
| [quick-blood](augments.md#quick-blood) | quick blood | v5 |
| [rad-hide](augments.md#rad-hide) | a rad-proof hide | v5 |
| [spined-back](augments.md#spined-back) | a spined back | v5 |
| [sprint-legs](augments.md#sprint-legs) | sprint legs | v5 |
| [strong-hands](augments.md#strong-hands) | strong hands | v5 |
| [third-eye](augments.md#third-eye) | a third eye | v5 |
| [warded-mind](augments.md#warded-mind) | a warded mind | v5 |

<a id="blessed-eyes"></a>

### blessed-eyes

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: eyes
- **means**: blessing
- **word**: blessed eyes
- **line**: Your eyes take on a faint gold. Darkness hides nothing from them.
- **tags**: [darkvision](tags.md#darkvision)
- **domains**: [sky](domains.md#sky), [night](domains.md#night), [knowledge](domains.md#knowledge)

<a id="cyber-arm"></a>

### cyber-arm

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: arm
- **means**: cyber
- **word**: a cyber arm
- **line**: Your new arm flexes with a whine of servos.
- **stats**: [body](stats.md#body) 1
- **price**: 60
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [steampunk](genres.md#steampunk)

<a id="dermal-plating"></a>

### dermal-plating

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: skin
- **means**: cyber
- **word**: dermal plating
- **line**: Plates settle under your skin. Blows will glance off.
- **resist**: [kinetic](damage.md#kinetic) 2, [pierce](damage.md#pierce) 1
- **price**: 70
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [steampunk](genres.md#steampunk)

<a id="filter-lungs"></a>

### filter-lungs

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: lungs
- **means**: cyber
- **word**: filter lungs
- **line**: You breathe through a filter now; spores and smoke stay out.
- **tags**: [masked](tags.md#masked)
- **price**: 45
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [steampunk](genres.md#steampunk)

<a id="gills"></a>

### gills

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: lungs
- **means**: mutation
- **word**: gills
- **line**: Slits open along your neck. You could breathe water now.
- **tags**: [gills](tags.md#gills)

<a id="iron-skin"></a>

### iron-skin

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: skin
- **means**: blessing
- **word**: iron skin
- **line**: Your skin hardens like worked iron.
- **resist**: [kinetic](damage.md#kinetic) 1, [holy](damage.md#holy) 1
- **domains**: [war](domains.md#war), [forge](domains.md#forge), [order](domains.md#order)

<a id="lingo-chip"></a>

### lingo-chip

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: mind
- **means**: cyber
- **word**: a lingo chip
- **line**: Every tongue around you turns into words you know.
- **tags**: [translator](tags.md#translator)
- **price**: 40
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [steampunk](genres.md#steampunk)

<a id="long-arms"></a>

### long-arms

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: arm
- **means**: mutation
- **word**: long arms
- **line**: Your arms stretch and thicken.
- **stats**: [body](stats.md#body) 1, [reflex](stats.md#reflex) -1

<a id="optic-implant"></a>

### optic-implant

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: eyes
- **means**: cyber
- **word**: optic implants
- **line**: The world sharpens; the shadows give up their shapes.
- **tags**: [darkvision](tags.md#darkvision)
- **price**: 50
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [steampunk](genres.md#steampunk)

<a id="quick-blood"></a>

### quick-blood

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: legs
- **means**: mutation
- **word**: quick blood
- **line**: Your heart races and never quite slows.
- **stats**: [reflex](stats.md#reflex) 1, [will](stats.md#will) -1

<a id="rad-hide"></a>

### rad-hide

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: skin
- **means**: mutation
- **word**: a rad-proof hide
- **line**: Your skin thickens and greys. Radiation won't touch you now.
- **tags**: [rad-proof](tags.md#rad-proof)
- **resist**: [rad](damage.md#rad) 2
- **stats**: [presence](stats.md#presence) -1

<a id="spined-back"></a>

### spined-back

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: skin
- **means**: mutation
- **word**: a spined back
- **line**: Spines break out along your back.
- **resist**: [kinetic](damage.md#kinetic) 1, [pierce](damage.md#pierce) 1
- **stats**: [presence](stats.md#presence) -1

<a id="sprint-legs"></a>

### sprint-legs

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: legs
- **means**: cyber
- **word**: sprint legs
- **line**: Your legs spring with every step.
- **stats**: [reflex](stats.md#reflex) 1
- **price**: 60
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [steampunk](genres.md#steampunk)

<a id="strong-hands"></a>

### strong-hands

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: arm
- **means**: blessing
- **word**: strong hands
- **line**: Strength flows into your hands.
- **stats**: [body](stats.md#body) 1
- **domains**: [harvest](domains.md#harvest), [wild](domains.md#wild), [sea](domains.md#sea), [wealth](domains.md#wealth), [machines](domains.md#machines)

<a id="third-eye"></a>

### third-eye

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: eyes
- **means**: mutation
- **word**: a third eye
- **line**: A third eye opens in your brow. It sees in the dark.
- **tags**: [darkvision](tags.md#darkvision)
- **stats**: [presence](stats.md#presence) -1

<a id="warded-mind"></a>

### warded-mind

Since v5. Pack **core** (`packs/augments/core.json`).

- **slot**: mind
- **means**: blessing
- **word**: a warded mind
- **line**: A calm settles behind your eyes that no dread can break.
- **tags**: [warded](tags.md#warded)
- **domains**: [healing](domains.md#healing), [death](domains.md#death), [trickery](domains.md#trickery)
