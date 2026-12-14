<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Schedules

Kind `schedules`: 6 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/schedules/core.json` | v3 | 3 | Daily routines by job (generator version 3): home (in, but not working), work (in and working), field or square (out, not at home). |
| `packs/schedules/v5.json` | v5 | 3 | When the people of the stage 5 genres are at work. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `jobs` | list of strings |  |
| `night` | string |  |
| `day` | string |  |
| `dusk` | string |  |
| `dawn` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [field-folk](schedules.md#field-folk) |  | v3 |
| [keepers](schedules.md#keepers) |  | v3 |
| [keepers-v5](schedules.md#keepers-v5) |  | v5 |
| [night-folk](schedules.md#night-folk) |  | v5 |
| [traders](schedules.md#traders) |  | v3 |
| [traders-v5](schedules.md#traders-v5) |  | v5 |

<a id="field-folk"></a>

### field-folk

Since v3. Pack **core** (`packs/schedules/core.json`).

- **jobs**: farmer, shepherd-v2, drover
- **night**: home
- **dawn**: field
- **day**: field
- **dusk**: home

<a id="keepers"></a>

### keepers

Since v3. Pack **core** (`packs/schedules/core.json`).

- **jobs**: alderman, reeve, boss, guard
- **night**: home
- **dawn**: work
- **day**: work
- **dusk**: work

<a id="keepers-v5"></a>

### keepers-v5

Since v5. Pack **core** (`packs/schedules/v5.json`).

- **jobs**: archon, hoplite, chieftain, mayor, sheriff, constable, marshal, deputy, harbourmaster, bosun, corp-liaison, enforcer, overseer-unit, sentry-unit, port-master, port-guard, harmony-steward, compliance-officer, assembly-speaker, shelter-warden
- **night**: home
- **dawn**: work
- **day**: work
- **dusk**: work

<a id="night-folk"></a>

### night-folk

Since v5. Pack **core** (`packs/schedules/v5.json`).

- **jobs**: ghost-hunter, prospector
- **night**: field
- **dawn**: home
- **day**: home
- **dusk**: field

<a id="traders"></a>

### traders

Since v3. Pack **core** (`packs/schedules/core.json`).

- **jobs**: smith, weaver, innkeeper, tinker, grower, medic, cleric, pedlar, herbalist, scavenger
- **night**: home
- **dawn**: work
- **day**: work
- **dusk**: work

<a id="traders-v5"></a>

### traders-v5

Since v5. Pack **core** (`packs/schedules/v5.json`).

- **jobs**: oracle, potter, bronze-smith, rhapsode, pilgrim-myth, skald, sellsword, bone-setter, witch-woman, hedge-witch, short-order-cook, drifter-sn, engineer, clockmaker, surgeon, aeronaut, barkeep, gunsmith, sawbones, preacher, quartermaster, ships-surgeon, shipwright, fishwife, buccaneer, smuggler, street-doc, fixer, netrunner, noodle-cook, courier-cy, repair-unit, fabricator-unit, archivist-unit, human-tinker, wanderer-unit, ship-mechanic, spice-trader, medic-droid, cantina-keeper, star-pilot, bounty-hunter, clinician, dispenser, maker, dissident, citizen, mender, bee-keeper, seed-carrier, rad-doctor, water-seller, salvager, glow-priest
- **night**: home
- **dawn**: work
- **day**: work
- **dusk**: work
