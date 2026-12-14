<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Phrases

Kind `phrases`: 28 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/text/core.json` | v1 | 7 | Reusable lines the text renderer picks from. {placeholders} are filled from real facts. |
| `packs/text/dialogue.json` | v2 | 20 | Dialogue grammar of generator version 2: what people say when asked about places, history and themselves. Slots in braces are filled from real facts. |
| `packs/text/guide-v5.json` | v5 | 1 | Guide lines added with version 5: pointing a newcomer back to writing they walked past. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `options` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [ask.unknown](phrases.md#ask-unknown) |  | v1 |
| [ask.waking](phrases.md#ask-waking) |  | v1 |
| [dlg.costume.currency](phrases.md#dlg-costume-currency) |  | v2 |
| [dlg.costume.faith](phrases.md#dlg-costume-faith) |  | v2 |
| [dlg.costume.healer](phrases.md#dlg-costume-healer) |  | v2 |
| [dlg.costume.ruler](phrases.md#dlg-costume-ruler) |  | v2 |
| [dlg.costume.threat](phrases.md#dlg-costume-threat) |  | v2 |
| [dlg.here.region](phrases.md#dlg-here-region) |  | v2 |
| [dlg.here.settlement](phrases.md#dlg-here-settlement) |  | v2 |
| [dlg.history](phrases.md#dlg-history) |  | v2 |
| [dlg.history.none](phrases.md#dlg-history-none) |  | v2 |
| [dlg.home](phrases.md#dlg-home) |  | v2 |
| [dlg.home.none](phrases.md#dlg-home-none) |  | v2 |
| [dlg.place.far](phrases.md#dlg-place-far) |  | v2 |
| [dlg.place.near](phrases.md#dlg-place-near) |  | v2 |
| [dlg.place.trade](phrases.md#dlg-place-trade) |  | v2 |
| [dlg.place.unknown](phrases.md#dlg-place-unknown) |  | v2 |
| [dlg.road](phrases.md#dlg-road) |  | v2 |
| [dlg.self](phrases.md#dlg-self) |  | v2 |
| [dlg.unknown](phrases.md#dlg-unknown) |  | v2 |
| [dlg.water.here](phrases.md#dlg-water-here) |  | v2 |
| [dlg.water.near](phrases.md#dlg-water-near) |  | v2 |
| [guide.back](phrases.md#guide-back) |  | v5 |
| [marks](phrases.md#marks) |  | v1 |
| [note.lastwords](phrases.md#note-lastwords) |  | v1 |
| [phase.dawn](phrases.md#phase-dawn) |  | v1 |
| [phase.dusk](phrases.md#phase-dusk) |  | v1 |
| [phase.night](phrases.md#phase-night) |  | v1 |

<a id="ask-unknown"></a>

### ask.unknown

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: I know nothing about {topic}., Never heard of it., Ask someone who cares about {topic}.

<a id="ask-waking"></a>

### ask.waking

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: You are not the first to wake out there with nothing. You will not be the last., Everyone here woke up somewhere. Best not to dwell on it., I do not know who you are. Does it matter?

<a id="dlg-costume-currency"></a>

### dlg.costume.currency

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: Folk here trade in {currency}., Bring {currency} if you want anything.

<a id="dlg-costume-faith"></a>

### dlg.costume.faith

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: We keep faith with {faith}., Some here pray to {faith}.

<a id="dlg-costume-healer"></a>

### dlg.costume.healer

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: If you are hurt, find a {healer}., A {healer} could see to that.

<a id="dlg-costume-ruler"></a>

### dlg.costume.ruler

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: We answer to {ruler}, more or less., {ruler}? Better not to say.

<a id="dlg-costume-threat"></a>

### dlg.costume.threat

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: Watch out for {threat}., Mind the {threat} on the roads.

<a id="dlg-here-region"></a>

### dlg.here.region

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: This is {region}., These are the lands of {region}.

<a id="dlg-here-settlement"></a>

### dlg.here.settlement

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: This is {place}, a {word}. We are known for our {trade}., You are in {place}. Folk come here for the {trade}.

<a id="dlg-history"></a>

### dlg.history

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: They say that {years} years ago {event}., My grandmother told me that {years} years ago {event}., It is written that {years} years ago {event}.

<a id="dlg-history-none"></a>

### dlg.history.none

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: Old stories? I {job}. I leave stories to others., Ask someone with more time for the past.

<a id="dlg-home"></a>

### dlg.home

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: I live in {home}., Home is {home}, for my sins.

<a id="dlg-home-none"></a>

### dlg.home.none

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: I have no home but the road., Home? Wherever I sleep tonight.

<a id="dlg-place-far"></a>

### dlg.place.far

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: I have heard that name, but it is further than I have ever walked., Somewhere past where my knowing ends.

<a id="dlg-place-near"></a>

### dlg.place.near

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: {name}? It lies {dist} to the {dir}., Go {dir}, {dist}, and you will find {name}., {name} is {dist} to the {dir}. You can't miss it.

<a id="dlg-place-trade"></a>

### dlg.place.trade

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: They are known for their {trade} there., Good {trade} there, if you are buying.

<a id="dlg-place-unknown"></a>

### dlg.place.unknown

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: I do not know of any {topic} near here., No {topic} that I know of. Not around here.

<a id="dlg-road"></a>

### dlg.road

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: The road runs {dirs} from here. Follow it and you will reach {name}., Take the road {dirs}. It goes to {name}.

<a id="dlg-self"></a>

### dlg.self

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: I am {name}. I {job}., Name's {name}. I {job}.

<a id="dlg-unknown"></a>

### dlg.unknown

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: {topic}? I would not know about that., I know nothing about {topic}., You will have to ask someone else about {topic}.

<a id="dlg-water-here"></a>

### dlg.water.here

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: You are standing at the {water}. Help yourself., Water? You're at the {water}. Drink.

<a id="dlg-water-near"></a>

### dlg.water.near

Since v2. Pack **core** (`packs/text/dialogue.json`).

- **options**: Water? The {water} is just to the {dir}., There is the {water}, just to the {dir}. Drink your fill.

<a id="guide-back"></a>

### guide.back

Since v5. Pack **core** (`packs/text/guide-v5.json`).

- **options**: There was writing on the {thing} you passed, {dist} to the {dir}. Head back that way to find it.

<a id="marks"></a>

### marks

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: a spiral, three short lines, an eye, a crescent, a branching tree, two linked rings, a hand, a wave

<a id="note-lastwords"></a>

### note.lastwords

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: {name}, I waited as long as I could.

<a id="phase-dawn"></a>

### phase.dawn

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: The sky pales towards dawn.

<a id="phase-dusk"></a>

### phase.dusk

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: The light is failing into dusk.

<a id="phase-night"></a>

### phase.night

Since v1. Pack **core** (`packs/text/core.json`).

- **options**: It is night, and the stars are out.
