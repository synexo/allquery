<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Jobs

Kind `jobs`: 31 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/jobs/core.json` | v4 | 7 | Work people will pay for: a shift for a local, paid in local money once a day, tiring you. |
| `packs/jobs/v5.json` | v5 | 24 | Work for hire in the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `people` | list of strings |  |
| `word` | string |  |
| `line` | string |  |
| `wage` | integer |  |
| `fatigue` | integer |  |
| `skill` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cargo-loading](jobs.md#cargo-loading) | loading cargo | v5 |
| [civic-duty](jobs.md#civic-duty) | doing civic duty | v5 |
| [compliance-round](jobs.md#compliance-round) | walking a compliance round | v5 |
| [constable-round](jobs.md#constable-round) | walking the beat | v5 |
| [corp-security](jobs.md#corp-security) | pulling a security shift | v5 |
| [courier-run](jobs.md#courier-run) | running a courier job | v5 |
| [diner-shift](jobs.md#diner-shift) | working a diner shift | v5 |
| [dock-work](jobs.md#dock-work) | working the docks | v5 |
| [engine-shift](jobs.md#engine-shift) | a shift at the engines | v5 |
| [field-patrol](jobs.md#field-patrol) | patrolling the field | v5 |
| [field-work](jobs.md#field-work) | field work | v4 |
| [filter-changing](jobs.md#filter-changing) | changing filters | v5 |
| [forge-work](jobs.md#forge-work) | work at the forge | v4 |
| [garden-shift](jobs.md#garden-shift) | a shift in the gardens | v5 |
| [guard-duty](jobs.md#guard-duty) | guard duty | v4 |
| [hall-work](jobs.md#hall-work) | serving in the mead hall | v5 |
| [inn-work](jobs.md#inn-work) | work at the inn | v4 |
| [loom-work](jobs.md#loom-work) | work at the loom | v4 |
| [night-watch](jobs.md#night-watch) | riding the night watch | v5 |
| [noodle-shift](jobs.md#noodle-shift) | working the noodle bar | v5 |
| [patrol-loop](jobs.md#patrol-loop) | walking the patrol loop | v5 |
| [posse](jobs.md#posse) | riding with the posse | v5 |
| [press-ganged](jobs.md#press-ganged) | crewing a ship | v5 |
| [press-work](jobs.md#press-work) | working the press and the kiln | v5 |
| [raid-guard](jobs.md#raid-guard) | riding guard | v5 |
| [salvage-run](jobs.md#salvage-run) | a salvage run | v5 |
| [scrap-sorting](jobs.md#scrap-sorting) | scrap sorting | v4 |
| [sorting-shift](jobs.md#sorting-shift) | sorting parts | v5 |
| [stable-work](jobs.md#stable-work) | mucking out and hauling | v5 |
| [tending-sick](jobs.md#tending-sick) | tending the sick | v4 |
| [watch-duty](jobs.md#watch-duty) | standing watch | v5 |

<a id="cargo-loading"></a>

### cargo-loading

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [ship-mechanic](people.md#ship-mechanic), [spice-trader](people.md#spice-trader), [star-pilot](people.md#star-pilot)
- **word**: loading cargo
- **line**: You load crates into a freighter for {name} until the hold is full.
- **wage**: 6
- **fatigue**: 25
- **skill**: [survival](skills.md#survival)

<a id="civic-duty"></a>

### civic-duty

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [harmony-steward](people.md#harmony-steward), [dispenser](people.md#dispenser), [citizen](people.md#citizen)
- **word**: doing civic duty
- **line**: You tidy the plaza and hand out rations with {name}, smiling all the while.
- **wage**: 4
- **fatigue**: 15
- **skill**: [trade](skills.md#trade)

<a id="compliance-round"></a>

### compliance-round

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [compliance-officer](people.md#compliance-officer)
- **word**: walking a compliance round
- **line**: You walk the walkways with {name}, gently reminding people to be happy.
- **wage**: 5
- **fatigue**: 15
- **skill**: [perception](skills.md#perception)

<a id="constable-round"></a>

### constable-round

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [constable](people.md#constable)
- **word**: walking the beat
- **line**: You walk the gas-lit streets with {name}, rattling doors.
- **wage**: 5
- **fatigue**: 15
- **skill**: [perception](skills.md#perception)

<a id="corp-security"></a>

### corp-security

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [enforcer](people.md#enforcer)
- **word**: pulling a security shift
- **line**: You stand at a corp gate with {name}, scanning faces.
- **wage**: 6
- **fatigue**: 15
- **skill**: [perception](skills.md#perception)

<a id="courier-run"></a>

### courier-run

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [fixer](people.md#fixer), [courier-cy](people.md#courier-cy)
- **word**: running a courier job
- **line**: You run a sealed package across the sprawl for {name}, dodging drones.
- **wage**: 7
- **fatigue**: 25
- **skill**: [stealth](skills.md#stealth)

<a id="diner-shift"></a>

### diner-shift

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [short-order-cook](people.md#short-order-cook)
- **word**: working a diner shift
- **line**: You flip burgers and pour coffee beside {name} until the night shift comes in.
- **wage**: 4
- **fatigue**: 20
- **skill**: [trade](skills.md#trade)

<a id="dock-work"></a>

### dock-work

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [quartermaster](people.md#quartermaster), [shipwright](people.md#shipwright), [fishwife](people.md#fishwife)
- **word**: working the docks
- **line**: You haul cargo and mend nets for {name} until the tide turns.
- **wage**: 5
- **fatigue**: 25
- **skill**: [survival](skills.md#survival)

<a id="engine-shift"></a>

### engine-shift

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [engineer](people.md#engineer), [clockmaker](people.md#clockmaker)
- **word**: a shift at the engines
- **line**: You shovel coal and tighten valves for {name} until the whistle blows.
- **wage**: 5
- **fatigue**: 25
- **skill**: [craft](skills.md#craft)

<a id="field-patrol"></a>

### field-patrol

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [port-guard](people.md#port-guard), [port-master](people.md#port-master)
- **word**: patrolling the field
- **line**: You patrol the landing field with {name}, checking manifests.
- **wage**: 5
- **fatigue**: 15
- **skill**: [perception](skills.md#perception)

<a id="field-work"></a>

### field-work

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [farmer](people.md#farmer), [grower](people.md#grower), [shepherd-v2](people.md#shepherd-v2), [drover](people.md#drover)
- **word**: field work
- **line**: You spend hours in the fields beside {name}, hoeing and carrying.
- **wage**: 4
- **fatigue**: 25
- **skill**: [survival](skills.md#survival)

<a id="filter-changing"></a>

### filter-changing

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [water-seller](people.md#water-seller), [rad-doctor](people.md#rad-doctor)
- **word**: changing filters
- **line**: You change filters and scrub tanks for {name} until your hands are raw.
- **wage**: 5
- **fatigue**: 25
- **skill**: [craft](skills.md#craft)

<a id="forge-work"></a>

### forge-work

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [smith](people.md#smith)
- **word**: work at the forge
- **line**: You work the bellows and carry iron for {name} until your arms ache.
- **wage**: 6
- **fatigue**: 30
- **skill**: [craft](skills.md#craft)

<a id="garden-shift"></a>

### garden-shift

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [bee-keeper](people.md#bee-keeper), [mender](people.md#mender), [assembly-speaker](people.md#assembly-speaker)
- **word**: a shift in the gardens
- **line**: You weed beds and carry water with {name} as the sun goes over.
- **wage**: 4
- **fatigue**: 20
- **skill**: [survival](skills.md#survival)

<a id="guard-duty"></a>

### guard-duty

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [guard](people.md#guard), [reeve](people.md#reeve), [alderman](people.md#alderman), [boss](people.md#boss)
- **word**: guard duty
- **line**: You stand a watch on the wall with {name}'s people.
- **wage**: 5
- **fatigue**: 25
- **skill**: [melee](skills.md#melee)

<a id="hall-work"></a>

### hall-work

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [skald](people.md#skald)
- **word**: serving in the mead hall
- **line**: You haul mead and turn the spits for {name} until the singing stops.
- **wage**: 4
- **fatigue**: 20
- **skill**: [trade](skills.md#trade)

<a id="inn-work"></a>

### inn-work

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [innkeeper](people.md#innkeeper)
- **word**: work at the inn
- **line**: You haul casks and wash cups for {name}.
- **wage**: 4
- **fatigue**: 20
- **skill**: [trade](skills.md#trade)

<a id="loom-work"></a>

### loom-work

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [weaver](people.md#weaver)
- **word**: work at the loom
- **line**: You card wool and wind thread for {name}.
- **wage**: 4
- **fatigue**: 15
- **skill**: [craft](skills.md#craft)

<a id="night-watch"></a>

### night-watch

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [ghost-hunter](people.md#ghost-hunter), [sheriff](people.md#sheriff)
- **word**: riding the night watch
- **line**: You ride the county roads with {name}, shining a light into the trees.
- **wage**: 6
- **fatigue**: 25
- **skill**: [perception](skills.md#perception)

<a id="noodle-shift"></a>

### noodle-shift

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [noodle-cook](people.md#noodle-cook)
- **word**: working the noodle bar
- **line**: You stir broth and wash bowls for {name} through the rush.
- **wage**: 4
- **fatigue**: 20
- **skill**: [trade](skills.md#trade)

<a id="patrol-loop"></a>

### patrol-loop

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [sentry-unit](people.md#sentry-unit)
- **word**: walking the patrol loop
- **line**: You walk the depot fence with {name}, logging every gap.
- **wage**: 5
- **fatigue**: 15
- **skill**: [perception](skills.md#perception)

<a id="posse"></a>

### posse

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [marshal](people.md#marshal), [deputy](people.md#deputy)
- **word**: riding with the posse
- **line**: You ride out with {name} after a gang of rustlers.
- **wage**: 7
- **fatigue**: 30
- **skill**: [ranged](skills.md#ranged)

<a id="press-ganged"></a>

### press-ganged

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [bosun](people.md#bosun)
- **word**: crewing a ship
- **line**: You crew a ship out past the headland under {name}'s eye, and back again.
- **wage**: 7
- **fatigue**: 30
- **skill**: [survival](skills.md#survival)

<a id="press-work"></a>

### press-work

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [potter](people.md#potter)
- **word**: working the press and the kiln
- **line**: You help {name} fire pots and press oil until your arms ache.
- **wage**: 4
- **fatigue**: 20
- **skill**: [craft](skills.md#craft)

<a id="raid-guard"></a>

### raid-guard

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [sellsword](people.md#sellsword), [chieftain](people.md#chieftain)
- **word**: riding guard
- **line**: You ride the bounds with {name}, watching for raiders.
- **wage**: 6
- **fatigue**: 25
- **skill**: [melee](skills.md#melee)

<a id="salvage-run"></a>

### salvage-run

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [salvager](people.md#salvager), [shelter-warden](people.md#shelter-warden)
- **word**: a salvage run
- **line**: You dig through a hot ruin with {name}, watching the counter.
- **wage**: 7
- **fatigue**: 30
- **skill**: [survival](skills.md#survival)

<a id="scrap-sorting"></a>

### scrap-sorting

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [tinker](people.md#tinker), [scavenger](people.md#scavenger)
- **word**: scrap sorting
- **line**: You sort wire from rust in {name}'s yard.
- **wage**: 5
- **fatigue**: 20
- **skill**: [craft](skills.md#craft)

<a id="sorting-shift"></a>

### sorting-shift

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [fabricator-unit](people.md#fabricator-unit), [human-tinker](people.md#human-tinker), [repair-unit](people.md#repair-unit)
- **word**: sorting parts
- **line**: You sort parts into bins for {name}, who checks every one.
- **wage**: 4
- **fatigue**: 20
- **skill**: [craft](skills.md#craft)

<a id="stable-work"></a>

### stable-work

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [barkeep](people.md#barkeep), [prospector](people.md#prospector)
- **word**: mucking out and hauling
- **line**: You haul water and muck out stalls for {name} until sundown.
- **wage**: 4
- **fatigue**: 25
- **skill**: [survival](skills.md#survival)

<a id="tending-sick"></a>

### tending-sick

Since v4. Pack **core** (`packs/jobs/core.json`).

- **people**: [cleric](people.md#cleric), [medic](people.md#medic), [herbalist](people.md#herbalist)
- **word**: tending the sick
- **line**: You help {name} tend the sick, boiling water and changing dressings.
- **wage**: 5
- **fatigue**: 20
- **skill**: [healing](skills.md#healing)

<a id="watch-duty"></a>

### watch-duty

Since v5. Pack **core** (`packs/jobs/v5.json`).

- **people**: [hoplite](people.md#hoplite)
- **word**: standing watch
- **line**: You stand watch with {name}, shield on your arm, until the change of guard.
- **wage**: 5
- **fatigue**: 15
- **skill**: [melee](skills.md#melee)
