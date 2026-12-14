<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Petitions heard by a realm's court (version 7)

Kind `petitions`: 3 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/petitions/core-v7.json` | v7 | 3 | What a realm's court hears from players at a town square (version 7): a pardon, a guild charter or a hearing. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `words` | list of strings |  |
| `fee` | number |  |
| `minStanding` | number |  |
| `granted` | string |  |
| `refused` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [charter](petitions.md#charter) |  | v7 |
| [hearing](petitions.md#hearing) |  | v7 |
| [pardon](petitions.md#pardon) |  | v7 |

<a id="charter"></a>

### charter

Since v7. Pack **core** (`packs/petitions/core-v7.json`).

- **words**: charter, for charter, for a charter, guild charter, found guild, found a guild
- **grants**: charter
- **fee**: 20
- **minStanding**: -5
- **granted**: A charter is sealed in the name of {title}.
- **refused**: The clerk of {name} refuses: {title} will not charter a guild for someone of your name.

<a id="hearing"></a>

### hearing

Since v7. Pack **core** (`packs/petitions/core-v7.json`).

- **words**: hearing, for a hearing, grievance, complaint, audience
- **grants**: hearing
- **minStanding**: -20
- **granted**: A clerk writes down what you say for {title}. Word will come in the ruler's own time, as it always does in {name}.
- **refused**: The clerk of {name} turns you away before you speak.

<a id="pardon"></a>

### pardon

Since v7. Pack **core** (`packs/petitions/core-v7.json`).

- **words**: pardon, for pardon, for a pardon, mercy, clemency
- **grants**: pardon
- **fee**: 0.5
- **minStanding**: 0
- **granted**: The clerk of {name} reads your plea to {title}, who grants it.
- **refused**: The clerk of {name} will not carry your plea: {title} thinks too little of you.
