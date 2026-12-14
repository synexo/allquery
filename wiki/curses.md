<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Curses and blessings

Kind `curses`: 28 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/curses/core.json` | v5 | 28 | Curses and blessings (version 5): long-lasting marks a deity (or a wish gone wrong) leaves on someone, with what they change and how a curse can be lifted: prayer to a god who likes you, an offering of something holy, or a cure. Both fade after their days run out. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `kind` | string |  |
| `stats` | object |  |
| `resist` | object |  |
| `blocks` | list of strings |  |
| `days` | integer |  |
| `lift` | list of objects |  |
| `text` | string |  |
| `lifted` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [battle-luck](curses.md#battle-luck) | battle luck | v5 |
| [blight-touch](curses.md#blight-touch) | blight touch | v5 |
| [clear-conscience](curses.md#clear-conscience) | a clear conscience | v5 |
| [clear-signal](curses.md#clear-signal) | a clear signal | v5 |
| [cowards-mark](curses.md#cowards-mark) | a coward's mark | v5 |
| [deathless-hour](curses.md#deathless-hour) | the deathless hour | v5 |
| [drowning-dread](curses.md#drowning-dread) | drowning dread | v5 |
| [fair-wind](curses.md#fair-wind) | a fair wind | v5 |
| [forgetting](curses.md#forgetting) | forgetting | v5 |
| [golden-touch](curses.md#golden-touch) | the golden touch | v5 |
| [haunting](curses.md#haunting) | a haunting | v5 |
| [hunted-mark](curses.md#hunted-mark) | the hunted mark | v5 |
| [ill-luck](curses.md#ill-luck) | ill luck | v5 |
| [insight](curses.md#insight) | insight | v5 |
| [keen-senses](curses.md#keen-senses) | keen senses | v5 |
| [lucky-break](curses.md#lucky-break) | a lucky break | v5 |
| [night-eyes](curses.md#night-eyes) | night eyes | v5 |
| [outlaw-mark](curses.md#outlaw-mark) | an outlaw's mark | v5 |
| [plenty](curses.md#plenty) | plenty | v5 |
| [poverty](curses.md#poverty) | poverty | v5 |
| [rust-curse](curses.md#rust-curse) | the rust curse | v5 |
| [sea-calm](curses.md#sea-calm) | the sea's calm | v5 |
| [sleeplessness](curses.md#sleeplessness) | sleeplessness | v5 |
| [static-curse](curses.md#static-curse) | the static curse | v5 |
| [steady-hand](curses.md#steady-hand) | a steady hand | v5 |
| [storm-mark](curses.md#storm-mark) | the storm's mark | v5 |
| [vigour](curses.md#vigour) | vigour | v5 |
| [wasting](curses.md#wasting) | a wasting | v5 |

<a id="battle-luck"></a>

### battle-luck

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: battle luck
- **kind**: blessing
- **stats**: [reflex](stats.md#reflex) 1
- **resist**: none
- **days**: 10
- **text**: Your hands feel quick and sure.

<a id="blight-touch"></a>

### blight-touch

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: blight touch
- **kind**: curse
- **stats**: [presence](stats.md#presence) -1
- **resist**: [poison](damage.md#poison) -1
- **days**: 12
- **text**: Fruit spots and wilts in your hands.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [harvest (domains)](domains.md#harvest)

<a id="clear-conscience"></a>

### clear-conscience

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a clear conscience
- **kind**: blessing
- **stats**: [will](stats.md#will) 1
- **resist**: none
- **days**: 10
- **text**: You feel you could look anyone in the eye.

<a id="clear-signal"></a>

### clear-signal

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a clear signal
- **kind**: blessing
- **stats**: [mind](stats.md#mind) 1
- **resist**: [data](damage.md#data) 2
- **days**: 10
- **text**: Every device near you hums in tune.

<a id="cowards-mark"></a>

### cowards-mark

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a coward's mark
- **kind**: curse
- **stats**: [body](stats.md#body) -1
- **resist**: none
- **days**: 12
- **text**: Your knees go weak at the thought of a fight.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [war (domains)](domains.md#war)

<a id="deathless-hour"></a>

### deathless-hour

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the deathless hour
- **kind**: blessing
- **stats**: none
- **resist**: [cold](damage.md#cold) 1, [arcane](damage.md#arcane) 1
- **days**: 7
- **text**: Something cold watches over you.

<a id="drowning-dread"></a>

### drowning-dread

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: drowning dread
- **kind**: curse
- **stats**: [will](stats.md#will) -1
- **resist**: none
- **days**: 12
- **text**: You taste salt water that isn't there.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [sea (domains)](domains.md#sea)

<a id="fair-wind"></a>

### fair-wind

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a fair wind
- **kind**: blessing
- **stats**: [reflex](stats.md#reflex) 1
- **resist**: [cold](damage.md#cold) 1
- **days**: 10
- **text**: The wind is always at your back.

<a id="forgetting"></a>

### forgetting

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: forgetting
- **kind**: curse
- **stats**: [mind](stats.md#mind) -1
- **resist**: none
- **days**: 12
- **text**: Words slip out of your head as soon as you learn them.
- **blocks**: mana, psi
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [knowledge (domains)](domains.md#knowledge)

<a id="golden-touch"></a>

### golden-touch

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the golden touch
- **kind**: blessing
- **stats**: [presence](stats.md#presence) 1
- **resist**: none
- **days**: 10
- **text**: People smile when you walk in.

<a id="haunting"></a>

### haunting

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a haunting
- **kind**: curse
- **stats**: [will](stats.md#will) -1
- **resist**: [arcane](damage.md#arcane) -1
- **days**: 14
- **text**: Someone keeps whispering your name behind you.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [death (domains)](domains.md#death)

<a id="hunted-mark"></a>

### hunted-mark

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the hunted mark
- **kind**: curse
- **stats**: [reflex](stats.md#reflex) -1
- **resist**: none
- **days**: 12
- **text**: You keep feeling eyes on your back.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [wild (domains)](domains.md#wild)

<a id="ill-luck"></a>

### ill-luck

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: ill luck
- **kind**: curse
- **stats**: [reflex](stats.md#reflex) -1, [presence](stats.md#presence) -1
- **resist**: none
- **days**: 12
- **text**: Everything you touch seems to go a little wrong.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [trickery (domains)](domains.md#trickery)

<a id="insight"></a>

### insight

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: insight
- **kind**: blessing
- **stats**: [mind](stats.md#mind) 1
- **resist**: none
- **days**: 10
- **text**: Your thoughts run clear and quick.

<a id="keen-senses"></a>

### keen-senses

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: keen senses
- **kind**: blessing
- **stats**: [reflex](stats.md#reflex) 1
- **resist**: none
- **days**: 10
- **text**: You can hear a mouse at forty paces.

<a id="lucky-break"></a>

### lucky-break

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a lucky break
- **kind**: blessing
- **stats**: [presence](stats.md#presence) 1
- **resist**: none
- **days**: 10
- **text**: Luck seems to follow you about.

<a id="night-eyes"></a>

### night-eyes

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: night eyes
- **kind**: blessing
- **stats**: [mind](stats.md#mind) 1
- **resist**: [cold](damage.md#cold) 1
- **days**: 10
- **text**: The dark seems thinner to you.

<a id="outlaw-mark"></a>

### outlaw-mark

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: an outlaw's mark
- **kind**: curse
- **stats**: [presence](stats.md#presence) -1
- **resist**: none
- **days**: 12
- **text**: People look away when you pass.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [order (domains)](domains.md#order)

<a id="plenty"></a>

### plenty

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: plenty
- **kind**: blessing
- **stats**: [body](stats.md#body) 1
- **resist**: [poison](damage.md#poison) 1
- **days**: 10
- **text**: You feel well fed, though you haven't eaten.

<a id="poverty"></a>

### poverty

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: poverty
- **kind**: curse
- **stats**: [presence](stats.md#presence) -1
- **resist**: none
- **days**: 12
- **text**: Coins slip through holes in every pocket you have.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [wealth (domains)](domains.md#wealth)

<a id="rust-curse"></a>

### rust-curse

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the rust curse
- **kind**: curse
- **stats**: [body](stats.md#body) -1
- **resist**: none
- **days**: 12
- **text**: Metal you carry spots with rust.
- **blocks**: fuel
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [forge (domains)](domains.md#forge)

<a id="sea-calm"></a>

### sea-calm

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the sea's calm
- **kind**: blessing
- **stats**: [will](stats.md#will) 1
- **resist**: [cold](damage.md#cold) 1
- **days**: 10
- **text**: The sea goes quiet in you.

<a id="sleeplessness"></a>

### sleeplessness

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: sleeplessness
- **kind**: curse
- **stats**: [will](stats.md#will) -1
- **resist**: none
- **days**: 12
- **text**: You can't remember when you last slept well.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [night (domains)](domains.md#night)

<a id="static-curse"></a>

### static-curse

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the static curse
- **kind**: curse
- **stats**: [mind](stats.md#mind) -1
- **resist**: [data](damage.md#data) -2
- **days**: 12
- **text**: Your devices crackle and spit when you touch them.
- **blocks**: charge
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [machines (domains)](domains.md#machines)

<a id="steady-hand"></a>

### steady-hand

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a steady hand
- **kind**: blessing
- **stats**: [body](stats.md#body) 1
- **resist**: [fire](damage.md#fire) 1
- **days**: 10
- **text**: Your hands are steady as an anvil.

<a id="storm-mark"></a>

### storm-mark

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: the storm's mark
- **kind**: curse
- **stats**: [reflex](stats.md#reflex) -1
- **resist**: none
- **days**: 12
- **text**: Thunder grumbles whenever you speak.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [sky (domains)](domains.md#sky)

<a id="vigour"></a>

### vigour

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: vigour
- **kind**: blessing
- **stats**: [body](stats.md#body) 1
- **resist**: [poison](damage.md#poison) 2
- **days**: 10
- **text**: You feel strong and well.

<a id="wasting"></a>

### wasting

Since v5. Pack **core** (`packs/curses/core.json`).

- **word**: a wasting
- **kind**: curse
- **stats**: [body](stats.md#body) -1
- **resist**: [poison](damage.md#poison) -1
- **days**: 12
- **text**: You feel weaker every morning.
- **lift**
  - **by**: pray; **favour**: 2
  - **by**: offer; **tags**: [holy](tags.md#holy)
  - **by**: cure; **tags**: [holy](tags.md#holy), [cure](tags.md#cure)
- **lifted**: The curse lifts. You feel lighter.

**Named by**: [healing (domains)](domains.md#healing)
