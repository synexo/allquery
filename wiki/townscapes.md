<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Townscapes

Kind `townscapes`: 15 entries. [All kinds](README.md).

Townscapes (generator v16): a town's streets in each genre, keyed by genre id. In places first drawn at v16, town rooms are described by \`streets\` instead of the open country's lines, and scenes draw a street of the genre's buildings from \`art\`. Open schema: unknown fields are allowed and kept.

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/townscapes/v19.json` | v19 | 15 | Townscapes (generator v19): what the streets of a town look like in each genre, keyed by genre id. In places first drawn at v19, a town's rooms are described by these lines instead of the open country's, and the picture draws a street of the genre's buildings instead of a field. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `streets` | list of strings | Lines for a street of a town in this genre, one picked per room; they replace the open country's lines. |
| `art` | object | How the street is drawn: roof shape (peak, gable, flat, dome, sawtooth, false), building height and width ranges in pixels, windows (grid, band, arched, round, slit, none), colours, ground paving (cobbles, flags, wet, boards, dirt, grass, metal) and features drawn on or between the houses. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cyberpunk](townscapes.md#cyberpunk) |  | v19 |
| [high-fantasy](townscapes.md#high-fantasy) |  | v19 |
| [mythology](townscapes.md#mythology) |  | v19 |
| [nuclear-wastes](townscapes.md#nuclear-wastes) |  | v19 |
| [pirates](townscapes.md#pirates) |  | v19 |
| [post-apocalypse](townscapes.md#post-apocalypse) |  | v19 |
| [robots](townscapes.md#robots) |  | v19 |
| [solarpunk](townscapes.md#solarpunk) |  | v19 |
| [space-opera](townscapes.md#space-opera) |  | v19 |
| [steampunk](townscapes.md#steampunk) |  | v19 |
| [supernatural](townscapes.md#supernatural) |  | v19 |
| [sword-sorcery](townscapes.md#sword-sorcery) |  | v19 |
| [utopia](townscapes.md#utopia) |  | v19 |
| [weird-west](townscapes.md#weird-west) |  | v19 |
| [wild](townscapes.md#wild) |  | v19 |

<a id="cyberpunk"></a>

### cyberpunk

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Concrete towers close in overhead, their faces crawling with neon signs., Wet tarmac shines with the colours of a hundred signs, and cables sag between the towers., Steam rises from a grate between shuttered stalls, under a tangle of neon and wire.
- **art**
  - **roof**: flat
  - **height**: 40, 58
  - **width**: 16, 22
  - **windows**: band
  - **wall**: \#2a2e3a
  - **roof\_colour**: \#1a1c24
  - **trim**: \#ff3cac
  - **glow**: \#4ef0ff
  - **ground**: \#22242c
  - **paving**: wet
  - **features**: neon, antenna

<a id="high-fantasy"></a>

### high-fantasy

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Timber-framed houses lean over a cobbled street, their upper floors almost touching., A cobbled street winds between whitewashed walls crossed with dark beams., Painted signs hang over the doors of timber houses, and a cat dozes on a sill.
- **art**
  - **roof**: peak
  - **height**: 24, 32
  - **width**: 18, 24
  - **windows**: grid
  - **wall**: \#e0d4b0
  - **roof\_colour**: \#7a3a28
  - **trim**: \#4a3020
  - **glow**: \#ffd890
  - **ground**: \#8a8070
  - **paving**: cobbles
  - **features**: beams, sign

<a id="mythology"></a>

### mythology

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: White houses with flat roofs climb the hill in steps, their doors painted blue., A whitewashed street runs between walls bright with sun, and vines shade the doorways., Columns of a small shrine stand at the corner of a street of white houses.
- **art**
  - **roof**: flat
  - **height**: 20, 28
  - **width**: 18, 26
  - **windows**: arched
  - **wall**: \#ece6d8
  - **roof\_colour**: \#d8d0bc
  - **trim**: \#3a6ab0
  - **glow**: \#ffe4a0
  - **ground**: \#d8ccb0
  - **paving**: flags
  - **features**: columns, vines

<a id="nuclear-wastes"></a>

### nuclear-wastes

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: A concrete tunnel runs between sealed doors, lit by glowing tubes., Pipes and cables line a low tunnel, and every door has a warning stencilled on it., A ventilation fan turns slowly above a row of bunker doors.
- **art**
  - **roof**: flat
  - **height**: 22, 30
  - **width**: 20, 28
  - **windows**: slit
  - **wall**: \#5a5e50
  - **roof\_colour**: \#3a3e34
  - **trim**: \#d8c040
  - **glow**: \#9aff70
  - **ground**: \#4a4c44
  - **paving**: metal
  - **features**: hazard, pipes

<a id="pirates"></a>

### pirates

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Tarred shacks and taverns lean over a crooked alley that smells of rum and salt., Rope and nets hang drying between the shacks, and a tavern sign creaks in the wind., A crooked alley of planked houses runs down toward the masts in the harbour.
- **art**
  - **roof**: gable
  - **height**: 20, 28
  - **width**: 16, 22
  - **windows**: grid
  - **wall**: \#6a5038
  - **roof\_colour**: \#3a2a1c
  - **trim**: \#c8b070
  - **glow**: \#ffc060
  - **ground**: \#6a5e48
  - **paving**: boards
  - **features**: mast, sign

<a id="post-apocalypse"></a>

### post-apocalypse

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: A lane runs between walls of welded scrap, car doors and corrugated iron., Shacks of salvaged sheet metal lean on one another, and a cooking fire smokes in a drum., Tarps and old road signs patch the roofs of a row of scrap shacks.
- **art**
  - **roof**: sawtooth
  - **height**: 18, 26
  - **width**: 16, 24
  - **windows**: slit
  - **wall**: \#7a6048
  - **roof\_colour**: \#5a4a3c
  - **trim**: \#a85a30
  - **glow**: \#ff9a40
  - **ground**: \#6a5a48
  - **paving**: dirt
  - **features**: drum, patches

<a id="robots"></a>

### robots

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Stacked containers form a lane, with doors cut into their sides and lights blinking on every corner., Cables run between towers of containers, and a delivery drone hums past at head height., Charging points line a lane of steel containers, each blinking green or red.
- **art**
  - **roof**: flat
  - **height**: 28, 44
  - **width**: 20, 26
  - **windows**: band
  - **wall**: \#4a6a8a
  - **roof\_colour**: \#2a3a4a
  - **trim**: \#f0a020
  - **glow**: \#80ff90
  - **ground**: \#3a4048
  - **paving**: metal
  - **features**: antenna, stack

<a id="solarpunk"></a>

### solarpunk

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: A lane runs under vine-covered trellises between houses of timber and glass., Gardens spill over every wall, and solar tiles glitter on the roofs of a green lane., Rain barrels and bean rows line a lane of round-windowed timber houses.
- **art**
  - **roof**: peak
  - **height**: 22, 30
  - **width**: 18, 24
  - **windows**: round
  - **wall**: \#c8b088
  - **roof\_colour**: \#2a5a6a
  - **trim**: \#5a9a40
  - **glow**: \#fff0a0
  - **ground**: \#6a8a50
  - **paving**: grass
  - **features**: vines, solar

<a id="space-opera"></a>

### space-opera

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: A corridor of prefab domes runs toward the landing field, their hatches numbered., Prefab domes stand in a neat row, antennas turning slowly on their crowns., Landing lights blink along a walkway between white domes.
- **art**
  - **roof**: dome
  - **height**: 18, 26
  - **width**: 22, 28
  - **windows**: round
  - **wall**: \#d8dce4
  - **roof\_colour**: \#b0b8c8
  - **trim**: \#3a8ae0
  - **glow**: \#a0d8ff
  - **ground**: \#8a8c90
  - **paving**: metal
  - **features**: antenna, lights

<a id="steampunk"></a>

### steampunk

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Soot-dark brick terraces stand shoulder to shoulder over a cobbled street., Gas lamps hiss on iron posts between narrow brick houses, their railings beaded with soot., Brick houses crowd a cobbled lane, and pipes run along the walls, hissing where the joints leak.
- **art**
  - **roof**: peak
  - **height**: 26, 36
  - **width**: 18, 24
  - **windows**: grid
  - **wall**: \#7a3b2a
  - **roof\_colour**: \#3a3a44
  - **trim**: \#c8a060
  - **glow**: \#ffd27a
  - **ground**: \#5a5650
  - **paving**: cobbles
  - **features**: chimney, lamp

<a id="supernatural"></a>

### supernatural

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Clapboard houses line a quiet street, every porch light left on., A picket fence runs along a street of clapboard houses with drawn curtains., Elms shade a quiet street of porches, and a swing creaks with nobody on it.
- **art**
  - **roof**: gable
  - **height**: 24, 32
  - **width**: 18, 24
  - **windows**: grid
  - **wall**: \#b8c0b8
  - **roof\_colour**: \#3a3c44
  - **trim**: \#f0f0e8
  - **glow**: \#ffe8a0
  - **ground**: \#5a5a58
  - **paving**: flags
  - **features**: porch, fence

<a id="sword-sorcery"></a>

### sword-sorcery

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: A muddy lane runs between turf-roofed longhouses, smoke seeping through their thatch., Shields hang by the doors of timber longhouses along a muddy lane., Carved posts with dragon heads stand at the corners of a muddy lane.
- **art**
  - **roof**: peak
  - **height**: 18, 24
  - **width**: 22, 30
  - **windows**: none
  - **wall**: \#6a4a30
  - **roof\_colour**: \#5a6a38
  - **trim**: \#c8a050
  - **glow**: \#ffa040
  - **ground**: \#5a4a38
  - **paving**: dirt
  - **features**: shield, smoke

<a id="utopia"></a>

### utopia

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: A spotless walkway runs between white towers, with glass bridges overhead., Flower beds edge a white walkway, every one trimmed to the same height., White towers rise on either side of a walkway as clean as a plate.
- **art**
  - **roof**: flat
  - **height**: 44, 60
  - **width**: 14, 20
  - **windows**: band
  - **wall**: \#f4f4f0
  - **roof\_colour**: \#e0e0dc
  - **trim**: \#60c0a0
  - **glow**: \#e0fff0
  - **ground**: \#e8e8e0
  - **paving**: flags
  - **features**: bridge, vines

<a id="weird-west"></a>

### weird-west

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: False-fronted buildings line a dusty boardwalk, their signs bleached by the sun., Hitching rails stand before a row of false-fronted stores along a dusty street., A dusty boardwalk runs past the general store, the barber and the bank.
- **art**
  - **roof**: false
  - **height**: 24, 32
  - **width**: 18, 24
  - **windows**: grid
  - **wall**: \#a87a50
  - **roof\_colour**: \#7a5838
  - **trim**: \#e8d8b0
  - **glow**: \#ffc870
  - **ground**: \#c8a878
  - **paving**: boards
  - **features**: sign, rail

<a id="wild"></a>

### wild

Since v19. Pack **core-townscapes** (`packs/townscapes/v19.json`).

- **streets**: Low cottages with thatched roofs stand along a rutted lane., A lane runs between stone cottages, hens scratching at the doorsteps., Thatched cottages and a few stone barns line a grassy lane.
- **art**
  - **roof**: peak
  - **height**: 18, 24
  - **width**: 20, 26
  - **windows**: grid
  - **wall**: \#b0a890
  - **roof\_colour**: \#a08850
  - **trim**: \#5a4a38
  - **glow**: \#ffd080
  - **ground**: \#7a7050
  - **paving**: dirt
  - **features**: smoke, fence
