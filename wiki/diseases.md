<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Diseases

Kind `diseases`: 15 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/diseases/core.json` | v4 | 5 | Diseases: conditions with transmission tags (air, touch, water, bite, data, belief) that spread along roads and trade routes as epidemics, then burn out. |
| `packs/diseases/v5.json` | v5 | 10 | Diseases of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `genres` | list of strings |  |
| `transmission` | list of strings |  |
| `chance` | number |  |
| `days` | integer |  |
| `reach` | integer |  |
| `severity` | integer |  |
| `symptoms` | object |  |
| `line` | string |  |
| `catch` | string |  |
| `sick` | string |  |
| `cure` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [black-lung](diseases.md#black-lung) | black lung | v5 |
| [blight-cough](diseases.md#blight-cough) | blight cough | v5 |
| [dread-dreams](diseases.md#dread-dreams) | the dread dreams | v4 |
| [glow-sickness](diseases.md#glow-sickness) | the glow sickness | v5 |
| [gods-wrath](diseases.md#gods-wrath) | the gods' wrath | v5 |
| [grey-cough](diseases.md#grey-cough) | the grey cough | v4 |
| [grey-malaise](diseases.md#grey-malaise) | the grey malaise | v5 |
| [marsh-fever](diseases.md#marsh-fever) | marsh fever | v4 |
| [neural-static](diseases.md#neural-static) | neural static | v5 |
| [night-terrors](diseases.md#night-terrors) | the night terrors | v5 |
| [red-flux](diseases.md#red-flux) | the red flux | v5 |
| [rot-plague](diseases.md#rot-plague) | the rot | v4 |
| [scurvy](diseases.md#scurvy) | scurvy | v5 |
| [static-rot](diseases.md#static-rot) | static rot | v4 |
| [xeno-spores](diseases.md#xeno-spores) | xeno spores | v5 |

<a id="black-lung"></a>

### black-lung

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: black lung
- **genres**: [steampunk](genres.md#steampunk)
- **transmission**: air
- **chance**: 0.25
- **days**: 6
- **reach**: 3
- **severity**: 1
- **symptoms**: stamina -1, fatigue 2
- **line**: Coughing echoes down every street; the smoke is thick this week.
- **catch**: Your chest fills with a black cough.
- **sick**: {name} coughs into a sooty handkerchief.
- **cure**: medicine

<a id="blight-cough"></a>

### blight-cough

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: blight cough
- **genres**: [solarpunk](genres.md#solarpunk), [wild](genres.md#wild)
- **transmission**: air
- **chance**: 0.2
- **days**: 4
- **reach**: 3
- **severity**: 1
- **symptoms**: stamina -1
- **line**: Blight is in the crops and in the people's chests.
- **catch**: A sour cough catches in your throat.
- **sick**: {name} coughs between the vegetable beds.
- **cure**: herb, medicine

<a id="dread-dreams"></a>

### dread-dreams

Since v4. Pack **core** (`packs/diseases/core.json`).

- **word**: the dread dreams
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **transmission**: belief
- **chance**: 0.15
- **days**: 4
- **reach**: 5
- **severity**: 1
- **symptoms**: fatigue 3
- **line**: Nobody sleeps well; everyone speaks of the same nightmare.
- **catch**: Now you've heard of the dreams, you know you'll have them.
- **sick**: {name} has the hollow eyes of someone who dreams badly.
- **cure**: medicine, warded

<a id="glow-sickness"></a>

### glow-sickness

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: the glow sickness
- **genres**: [nuclear-wastes](genres.md#nuclear-wastes)
- **transmission**: water, air
- **chance**: 0.3
- **days**: 6
- **reach**: 3
- **severity**: 3
- **symptoms**: hunger 2, stamina -2
- **line**: The sick lie in rows here, hair falling out.
- **catch**: Your hair comes out in your hand. The glow sickness.
- **sick**: {name} has lost most of their hair.
- **cure**: rad-proof, medicine

<a id="gods-wrath"></a>

### gods-wrath

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: the gods' wrath
- **genres**: [mythology](genres.md#mythology)
- **transmission**: belief, air
- **chance**: 0.15
- **days**: 5
- **reach**: 4
- **severity**: 2
- **symptoms**: fatigue 3, stamina -1
- **line**: A plague has come; the priests say some god is angry.
- **catch**: Your skin burns with fever. The gods' wrath has found you.
- **sick**: {name} prays feverishly.
- **cure**: holy, medicine

<a id="grey-cough"></a>

### grey-cough

Since v4. Pack **core** (`packs/diseases/core.json`).

- **word**: the grey cough
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy), [post-apocalypse](genres.md#post-apocalypse)
- **transmission**: air, touch
- **chance**: 0.3
- **days**: 4
- **reach**: 4
- **severity**: 1
- **symptoms**: fatigue 2
- **line**: A dry cough echoes from the houses.
- **catch**: Your chest tightens and you start to cough.
- **sick**: {name} coughs into a sleeve.
- **cure**: medicine

<a id="grey-malaise"></a>

### grey-malaise

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: the grey malaise
- **genres**: [utopia](genres.md#utopia)
- **transmission**: belief
- **chance**: 0.15
- **days**: 5
- **reach**: 4
- **severity**: 1
- **symptoms**: fatigue 2
- **line**: People here smile, but their eyes have gone flat and grey.
- **catch**: The colour drains out of everything. The grey malaise.
- **sick**: {name} smiles without meaning it.
- **cure**: medicine

<a id="marsh-fever"></a>

### marsh-fever

Since v4. Pack **core** (`packs/diseases/core.json`).

- **word**: marsh fever
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy)
- **transmission**: water, bite
- **chance**: 0.25
- **days**: 5
- **reach**: 3
- **severity**: 2
- **symptoms**: thirst 2, stamina -1
- **line**: Fever is going round; people shiver in doorways.
- **catch**: You feel hot and shivery. Marsh fever.
- **sick**: {name} is flushed with fever.
- **cure**: medicine

<a id="neural-static"></a>

### neural-static

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: neural static
- **genres**: [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots)
- **transmission**: data
- **chance**: 0.25
- **days**: 3
- **reach**: 5
- **severity**: 2
- **symptoms**: fatigue 3
- **line**: A virus is jumping implant to implant; people twitch in the street.
- **catch**: Your vision fills with static. Neural static.
- **sick**: {name} keeps blinking away static.
- **cure**: tech, medicine

<a id="night-terrors"></a>

### night-terrors

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: the night terrors
- **genres**: [supernatural](genres.md#supernatural)
- **transmission**: belief
- **chance**: 0.2
- **days**: 4
- **reach**: 5
- **severity**: 1
- **symptoms**: fatigue 4
- **line**: Nobody here sleeps; they all dream of the same door.
- **catch**: You know about the door now. You'll dream of it tonight.
- **sick**: {name} has the red eyes of the sleepless.
- **cure**: warded, medicine

<a id="red-flux"></a>

### red-flux

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: the red flux
- **genres**: [sword-sorcery](genres.md#sword-sorcery), [weird-west](genres.md#weird-west)
- **transmission**: water, bite
- **chance**: 0.25
- **days**: 4
- **reach**: 3
- **severity**: 2
- **symptoms**: thirst 3
- **line**: The red flux is going round; people sit doubled over.
- **catch**: Your guts twist. The red flux.
- **sick**: {name} is grey and sweating.
- **cure**: medicine

<a id="rot-plague"></a>

### rot-plague

Since v4. Pack **core** (`packs/diseases/core.json`).

- **word**: the rot
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **transmission**: touch, water
- **chance**: 0.2
- **days**: 7
- **reach**: 3
- **severity**: 3
- **symptoms**: hp -1, hunger 1
- **line**: Doors are marked with red paint: the rot is here.
- **catch**: A grey blotch spreads on your arm. The rot.
- **sick**: {name} hides grey blotches under a sleeve.
- **cure**: medicine

<a id="scurvy"></a>

### scurvy

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: scurvy
- **genres**: [pirates](genres.md#pirates)
- **transmission**: touch, water
- **chance**: 0.2
- **days**: 6
- **reach**: 2
- **severity**: 1
- **symptoms**: hunger 2, stamina -1
- **line**: Sailors here have loose teeth and bleeding gums.
- **catch**: Your gums ache and your joints throb. Scurvy.
- **sick**: {name} winces as they chew.
- **cure**: food, medicine

<a id="static-rot"></a>

### static-rot

Since v4. Pack **core** (`packs/diseases/core.json`).

- **word**: static rot
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **transmission**: data
- **chance**: 0.15
- **days**: 3
- **reach**: 5
- **severity**: 1
- **symptoms**: focus -2
- **line**: Screens flicker with the same corrupt pattern everywhere; static rot is spreading.
- **catch**: Patterns crawl at the edge of your sight. Static rot.
- **sick**: {name} keeps blinking at nothing.
- **cure**: medicine, tech

<a id="xeno-spores"></a>

### xeno-spores

Since v5. Pack **core** (`packs/diseases/v5.json`).

- **word**: xeno spores
- **genres**: [space-opera](genres.md#space-opera)
- **transmission**: air, touch
- **chance**: 0.2
- **days**: 5
- **reach**: 4
- **severity**: 2
- **symptoms**: thirst 2, stamina -1
- **line**: Alien spores drift through the domes; masks are everywhere.
- **catch**: Your lungs itch, then burn. Xeno spores.
- **sick**: {name} breathes with a wet rattle.
- **cure**: medicine, masked
