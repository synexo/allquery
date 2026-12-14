<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Regional events

Kind `regionals`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/regionals/core.json` | v5 | 5 | Regional events (version 5): big deeds change the world around them for a while. Each starts from a deed, reaches the regions its news reaches within its radius, and lasts its days: an uproar where the law goes unkept, a crowning, a land freed of a great beast, the unease after a wish, the anger after blasphemy. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `deed` | string |  |
| `radius` | integer |  |
| `days` | number |  |
| `line` | string |  |
| `lawless` | boolean |  |
| `priceMult` | number |  |
| `mark` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [beast-slain](regionals.md#beast-slain) |  | v5 |
| [coronation](regionals.md#coronation) |  | v5 |
| [outrage](regionals.md#outrage) |  | v5 |
| [unrest](regionals.md#unrest) |  | v5 |
| [wish-wake](regionals.md#wish-wake) |  | v5 |

<a id="beast-slain"></a>

### beast-slain

Since v5. Pack **core** (`packs/regionals/core.json`).

- **deed**: [slay-boss](deeds.md#slay-boss)
- **radius**: 2
- **days**: 6
- **line**: Since the great beast fell, people travel freely again and goods are cheaper.
- **priceMult**: 0.95

<a id="coronation"></a>

### coronation

Since v5. Pack **core** (`packs/regionals/core.json`).

- **deed**: [claim-throne](deeds.md#claim-throne)
- **radius**: 4
- **days**: 3
- **line**: Bunting hangs everywhere for the new ruler's crowning, and traders are in a generous mood.
- **priceMult**: 0.9
- **mark**: festival

<a id="outrage"></a>

### outrage

Since v5. Pack **core** (`packs/regionals/core.json`).

- **deed**: [blaspheme](deeds.md#blaspheme)
- **radius**: 1
- **days**: 2
- **line**: People are angry since someone spoke against the gods here, and they charge strangers more.
- **priceMult**: 1.05

<a id="unrest"></a>

### unrest

Since v5. Pack **core** (`packs/regionals/core.json`).

- **deed**: [regicide](deeds.md#regicide)
- **radius**: 4
- **days**: 6
- **line**: The realm is in uproar since its ruler was slain. Nobody is keeping the law, and goods are dear.
- **lawless**: true
- **priceMult**: 1.2
- **mark**: unrest

<a id="wish-wake"></a>

### wish-wake

Since v5. Pack **core** (`packs/regionals/core.json`).

- **deed**: [wish](deeds.md#wish)
- **radius**: 2
- **days**: 2
- **line**: Strange lights hang in the air since a wish was granted nearby. People are uneasy, and prices have crept up.
- **priceMult**: 1.1
