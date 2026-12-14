<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Biomes

Kind `biomes`: 16 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/biomes/core.json` | v1 | 16 | The terrain kinds of the first wilderness. Room text lines, typical objects and map glyphs per biome. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `label` | string |  |
| `passable` | boolean |  |
| `regionWord` | string |  |
| `glyph` | string |  |
| `water` | boolean |  |
| `thick` | boolean |  |
| `blockedText` | string |  |
| `lines` | list of strings |  |
| `more` | list of strings |  |
| `objects` | list of strings |  |
| `tags` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [barrow](biomes.md#barrow) |  | v1 |
| [canopy](biomes.md#canopy) |  | v1 |
| [cave](biomes.md#cave) |  | v1 |
| [crags](biomes.md#crags) |  | v1 |
| [forest](biomes.md#forest) |  | v1 |
| [heath](biomes.md#heath) |  | v1 |
| [hills](biomes.md#hills) |  | v1 |
| [lake](biomes.md#lake) |  | v1 |
| [marsh](biomes.md#marsh) |  | v1 |
| [meadow](biomes.md#meadow) |  | v1 |
| [peak](biomes.md#peak) |  | v1 |
| [scrub](biomes.md#scrub) |  | v1 |
| [shore](biomes.md#shore) |  | v1 |
| [snow](biomes.md#snow) |  | v1 |
| [towertop](biomes.md#towertop) |  | v1 |
| [woods](biomes.md#woods) |  | v1 |

<a id="barrow"></a>

### barrow

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: barrow passage
- **passable**: true
- **regionWord**: Barrow
- **glyph**: b
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark), [old](tags.md#old)
- **lines**: A passage lined with flat stones runs into the dark., You are inside the barrow. The air is dry and old.
- **more**: Faded marks cover the wall stones., Dust lies thick and undisturbed.
- **objects**: bone, coin, ribbon

**Named by**: [barrow-king (creatures)](creatures.md#barrow-king)

<a id="canopy"></a>

### canopy

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: treetop
- **passable**: true
- **regionWord**: 
- **glyph**: t
- **tags**: [high](tags.md#high), [trees](tags.md#trees)
- **lines**: You cling to the upper branches of a great tree, high above the ground.
- **more**: none
- **objects**: feather, pinecone

<a id="cave"></a>

### cave

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: cave
- **passable**: true
- **regionWord**: Deeps
- **glyph**: c
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a low cave that smells of wet stone., Water drips somewhere in the dark., The passage narrows, its walls glittering faintly.
- **more**: Your steps echo back from far away., The air is still and cold., Pale roots hang from the ceiling.
- **objects**: crystal, stone, bone, crystal

**Named by**: [bats (creatures)](creatures.md#bats), [cave-spider (creatures)](creatures.md#cave-spider), [ghoul (creatures)](creatures.md#ghoul), [glow-roach (creatures)](creatures.md#glow-roach), [serpent-man (creatures)](creatures.md#serpent-man), [vault-horror (creatures)](creatures.md#vault-horror), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [brass lamp (kinds)](kinds.md#brass-lamp), [glowcap (kinds)](kinds.md#glowcap), [glowcap spawn (kinds)](kinds.md#glowcap-spawn), [iron key (kinds)](kinds.md#iron-key), [mana crystal (kinds)](kinds.md#mana-crystal), [puffball (kinds)](kinds.md#puffball), [strongbox (kinds)](kinds.md#strongbox)

<a id="crags"></a>

### crags

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: rocky crags
- **passable**: true
- **regionWord**: Crags
- **glyph**: ^
- **tags**: [rock](tags.md#rock), [high](tags.md#high)
- **lines**: Grey rock breaks through thin turf., You pick your way over broken crags., Wind-bent shrubs cling to rocky ledges.
- **more**: Loose scree clatters below you., A hawk hangs on the wind., Lichen paints the rocks orange and grey.
- **objects**: stone, flint, boulder, feather, bone
- **thick**: true
- **blockedText**: A tumble of rock

**Named by**: [bear (creatures)](creatures.md#bear), [behemoth (creatures)](creatures.md#behemoth), [glass-scorpion (creatures)](creatures.md#glass-scorpion), [goat (creatures)](creatures.md#goat), [harpy (creatures)](creatures.md#harpy), [mutant-brute (creatures)](creatures.md#mutant-brute), [rattler (creatures)](creatures.md#rattler), [sabre-cat (creatures)](creatures.md#sabre-cat), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [troll (creatures)](creatures.md#troll), [war-frame (creatures)](creatures.md#war-frame), [wendigo (creatures)](creatures.md#wendigo), [wyvern (creatures)](creatures.md#wyvern), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [robots (genres)](genres.md#robots), [space-opera (genres)](genres.md#space-opera), [sword-sorcery (genres)](genres.md#sword-sorcery), [weird-west (genres)](genres.md#weird-west), [bitter-cold (hazards)](hazards.md#bitter-cold), [acid-thistle (kinds)](kinds.md#acid-thistle), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [cairn (sites)](sites.md#cairn), [cavemouth (sites)](sites.md#cavemouth), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower)

<a id="forest"></a>

### forest

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: deep forest
- **passable**: true
- **regionWord**: Forest
- **glyph**: T
- **tags**: [trees](tags.md#trees), [dense](tags.md#dense)
- **lines**: Old trees crowd close, their trunks dark with moss., The forest is dense here and the air is cool and still., Roots knot the ground between towering pines.
- **more**: Something moves quietly in the undergrowth., Very little light reaches the ground., The smell of resin is heavy in the air.
- **objects**: pinecone, mushroom, stick, mushroom, stump, log
- **thick**: true

**Named by**: [bear (creatures)](creatures.md#bear), [boar (creatures)](creatures.md#boar), [deer (creatures)](creatures.md#deer), [great-elk (creatures)](creatures.md#great-elk), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [sabre-cat (creatures)](creatures.md#sabre-cat), [serpent-man (creatures)](creatures.md#serpent-man), [wendigo (creatures)](creatures.md#wendigo), [wisp (creatures)](creatures.md#wisp), [wolf (creatures)](creatures.md#wolf), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [sword-sorcery (genres)](genres.md#sword-sorcery), [berries (kinds)](kinds.md#berries), [glue-moss (kinds)](kinds.md#glue-moss), [puffball (kinds)](kinds.md#puffball), [wishing well (kinds)](kinds.md#wishing-well), [hunters-camp (setpieces)](setpieces.md#hunters-camp), [bigtree (sites)](sites.md#bigtree), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp), [cavemouth (sites)](sites.md#cavemouth), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring)

<a id="heath"></a>

### heath

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: heath
- **passable**: true
- **regionWord**: Heath
- **glyph**: ;
- **tags**: [scrub](tags.md#scrub), [open](tags.md#open)
- **lines**: Low heather and gorse cover the ground., You are on an open heath, the soil thin and stony., Brown heather stretches away under a wide sky.
- **more**: A lone bird circles high above., The ground crunches underfoot., Wind hums through the gorse.
- **objects**: stone, bone, feather, flint, boulder

**Named by**: [black-dog (creatures)](creatures.md#black-dog), [blight-beetle (creatures)](creatures.md#blight-beetle), [bronze-bull (creatures)](creatures.md#bronze-bull), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [compliance-drone (creatures)](creatures.md#compliance-drone), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [ghoul (creatures)](creatures.md#ghoul), [glow-roach (creatures)](creatures.md#glow-roach), [goat (creatures)](creatures.md#goat), [goblin (creatures)](creatures.md#goblin), [hare (creatures)](creatures.md#hare), [mutant-brute (creatures)](creatures.md#mutant-brute), [ox (creatures)](creatures.md#ox), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [rattler (creatures)](creatures.md#rattler), [restless-ghost (creatures)](creatures.md#restless-ghost), [rogue-drone (creatures)](creatures.md#rogue-drone), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [void-raider (creatures)](creatures.md#void-raider), [wolf (creatures)](creatures.md#wolf), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [solarpunk (genres)](genres.md#solarpunk), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [supernatural (genres)](genres.md#supernatural), [sword-sorcery (genres)](genres.md#sword-sorcery), [utopia (genres)](genres.md#utopia), [weird-west (genres)](genres.md#weird-west), [acid-thistle (kinds)](kinds.md#acid-thistle), [berries (kinds)](kinds.md#berries), [dreamleaf (kinds)](kinds.md#dreamleaf), [dreamleaf seed (kinds)](kinds.md#dreamleaf-seed), [emberroot (kinds)](kinds.md#emberroot), [locker (kinds)](kinds.md#locker), [wheat seed (kinds)](kinds.md#wheat-seed), [hunters-camp (setpieces)](setpieces.md#hunters-camp), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [cairn (sites)](sites.md#cairn), [camp (sites)](sites.md#camp), [spring (sites)](sites.md#spring), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="hills"></a>

### hills

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: grassy hills
- **passable**: true
- **regionWord**: Hills
- **glyph**: n
- **tags**: [grass](tags.md#grass), [high](tags.md#high)
- **lines**: You stand on a grassy hillside with a long view., Rounded hills fold away into the distance., Sheep tracks wind across the slope.
- **more**: Cloud shadows race over the slopes., A skylark sings overhead., The turf is short and springy.
- **objects**: stone, flint, flower, bone, boulder

**Named by**: [bear (creatures)](creatures.md#bear), [black-dog (creatures)](creatures.md#black-dog), [bronze-bull (creatures)](creatures.md#bronze-bull), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [compliance-drone (creatures)](creatures.md#compliance-drone), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [goat (creatures)](creatures.md#goat), [goblin (creatures)](creatures.md#goblin), [hare (creatures)](creatures.md#hare), [harpy (creatures)](creatures.md#harpy), [mutant-brute (creatures)](creatures.md#mutant-brute), [ox (creatures)](creatures.md#ox), [raider (creatures)](creatures.md#raider), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [rogue-drone (creatures)](creatures.md#rogue-drone), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [sabre-cat (creatures)](creatures.md#sabre-cat), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [troll (creatures)](creatures.md#troll), [void-raider (creatures)](creatures.md#void-raider), [war-frame (creatures)](creatures.md#war-frame), [wendigo (creatures)](creatures.md#wendigo), [wolf (creatures)](creatures.md#wolf), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [solarpunk (genres)](genres.md#solarpunk), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [supernatural (genres)](genres.md#supernatural), [sword-sorcery (genres)](genres.md#sword-sorcery), [utopia (genres)](genres.md#utopia), [weird-west (genres)](genres.md#weird-west), [emberroot (kinds)](kinds.md#emberroot), [seed potato (kinds)](kinds.md#seed-potato), [wheat seed (kinds)](kinds.md#wheat-seed), [wishing well (kinds)](kinds.md#wishing-well), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [cairn (sites)](sites.md#cairn), [cavemouth (sites)](sites.md#cavemouth), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="lake"></a>

### lake

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: deep water
- **passable**: false
- **regionWord**: Mere
- **glyph**: ~
- **tags**: [water](tags.md#water), [impassable](tags.md#impassable)

<a id="marsh"></a>

### marsh

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: marsh
- **passable**: true
- **regionWord**: Fen
- **water**: true
- **glyph**: %
- **tags**: [water](tags.md#water), [wet](tags.md#wet)
- **lines**: Reeds rise around pools of black water., The ground is soft and sucks at your feet., Mist hangs over a marshy hollow.
- **more**: Frogs fall silent as you pass., Bubbles rise lazily from the mud., A heron watches you without moving.
- **objects**: reed, mushroom, feather, reed, stick

**Named by**: [boar (creatures)](creatures.md#boar), [bog-lurker (creatures)](creatures.md#bog-lurker), [drowned-sailor (creatures)](creatures.md#drowned-sailor), [glow-roach (creatures)](creatures.md#glow-roach), [rad-rat (creatures)](creatures.md#rad-rat), [restless-ghost (creatures)](creatures.md#restless-ghost), [serpent-man (creatures)](creatures.md#serpent-man), [wisp (creatures)](creatures.md#wisp), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [pirates (genres)](genres.md#pirates), [solarpunk (genres)](genres.md#solarpunk), [bog-gas (hazards)](hazards.md#bog-gas), [cord (kinds)](kinds.md#cord), [glowcap (kinds)](kinds.md#glowcap), [glue-moss (kinds)](kinds.md#glue-moss), [herb seedling (kinds)](kinds.md#herb-seedling), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp)

<a id="meadow"></a>

### meadow

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: meadow
- **passable**: true
- **regionWord**: Downs
- **glyph**: "
- **tags**: [grass](tags.md#grass), [open](tags.md#open)
- **lines**: Long grass moves around you in slow waves., You stand in an open meadow, the grass knee-high and full of seed heads., A wide meadow rolls away on every side.
- **more**: Crickets tick somewhere close., Small flowers dot the ground., A faint path has been pressed into the grass., The wind smells of hay.
- **objects**: flower, stone, feather, flower, bone, boulder

**Named by**: [black-dog (creatures)](creatures.md#black-dog), [blight-beetle (creatures)](creatures.md#blight-beetle), [bronze-bull (creatures)](creatures.md#bronze-bull), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [compliance-drone (creatures)](creatures.md#compliance-drone), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [deer (creatures)](creatures.md#deer), [hare (creatures)](creatures.md#hare), [ox (creatures)](creatures.md#ox), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [restless-ghost (creatures)](creatures.md#restless-ghost), [rogue-drone (creatures)](creatures.md#rogue-drone), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [void-raider (creatures)](creatures.md#void-raider), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [solarpunk (genres)](genres.md#solarpunk), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [supernatural (genres)](genres.md#supernatural), [utopia (genres)](genres.md#utopia), [weird-west (genres)](genres.md#weird-west), [bean seed (kinds)](kinds.md#bean-seed), [dreamleaf (kinds)](kinds.md#dreamleaf), [dreamleaf seed (kinds)](kinds.md#dreamleaf-seed), [herb seedling (kinds)](kinds.md#herb-seedling), [seed potato (kinds)](kinds.md#seed-potato), [wheat seed (kinds)](kinds.md#wheat-seed), [wishing well (kinds)](kinds.md#wishing-well), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [cabin (sites)](sites.md#cabin), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="peak"></a>

### peak

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: sheer peak
- **passable**: false
- **regionWord**: Peaks
- **glyph**: A
- **tags**: [rock](tags.md#rock), [impassable](tags.md#impassable)

**Named by**: [bitter-cold (hazards)](hazards.md#bitter-cold), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox)

<a id="scrub"></a>

### scrub

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: dry scrubland
- **passable**: true
- **regionWord**: Barrens
- **glyph**: :
- **tags**: [dry](tags.md#dry), [open](tags.md#open)
- **lines**: Dry scrub and pale grass cling to cracked earth., Thorny bushes grow in clumps across dusty ground., The land here is dry and the sun feels close.
- **more**: Lizards flick away from your feet., Dust rises with every step., Bleached roots twist out of the soil.
- **objects**: bone, stone, flint, stick, boulder

**Named by**: [behemoth (creatures)](creatures.md#behemoth), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [compliance-drone (creatures)](creatures.md#compliance-drone), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [ghoul (creatures)](creatures.md#ghoul), [glass-scorpion (creatures)](creatures.md#glass-scorpion), [glow-roach (creatures)](creatures.md#glow-roach), [goat (creatures)](creatures.md#goat), [goblin (creatures)](creatures.md#goblin), [hare (creatures)](creatures.md#hare), [mutant-brute (creatures)](creatures.md#mutant-brute), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [rattler (creatures)](creatures.md#rattler), [rogue-drone (creatures)](creatures.md#rogue-drone), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [sabre-cat (creatures)](creatures.md#sabre-cat), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [void-raider (creatures)](creatures.md#void-raider), [war-frame (creatures)](creatures.md#war-frame), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [sword-sorcery (genres)](genres.md#sword-sorcery), [weird-west (genres)](genres.md#weird-west), [acid-thistle (kinds)](kinds.md#acid-thistle), [emberroot (kinds)](kinds.md#emberroot), [locker (kinds)](kinds.md#locker), [seed potato (kinds)](kinds.md#seed-potato), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [camp (sites)](sites.md#camp), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="shore"></a>

### shore

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: lakeshore
- **passable**: true
- **regionWord**: Mere
- **water**: true
- **glyph**: ,
- **tags**: [water](tags.md#water), [open](tags.md#open)
- **lines**: Small waves lap at a pebbled shore., You stand at the edge of a wide, still lake., Reeds and driftwood line the water's edge.
- **more**: Gulls cry far out over the water., The water is clear and very cold., Wet stones shine along the tideline.
- **objects**: shell, driftwood, stone, reed, feather

**Named by**: [crab (creatures)](creatures.md#crab), [crow (creatures)](creatures.md#crow), [drowned-sailor (creatures)](creatures.md#drowned-sailor), [harpy (creatures)](creatures.md#harpy), [rogue-drone (creatures)](creatures.md#rogue-drone), [sea-serpent (creatures)](creatures.md#sea-serpent), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [pirates (genres)](genres.md#pirates), [post-apocalypse (genres)](genres.md#post-apocalypse), [utopia (genres)](genres.md#utopia), [cord (kinds)](kinds.md#cord), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp), [shrine (sites)](sites.md#shrine)

<a id="snow"></a>

### snow

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: snowfield
- **passable**: true
- **regionWord**: Snows
- **glyph**: \*
- **tags**: [cold](tags.md#cold), [high](tags.md#high)
- **lines**: Old snow lies in drifts between the rocks., Everything here is white and quiet., A cold wind drives powder across the snow.
- **more**: Your breath clouds in the air., Tracks of some small animal cross the snow., The snow creaks under your weight.
- **objects**: stone, bone, boulder, feather

**Named by**: [crow (creatures)](creatures.md#crow), [wendigo (creatures)](creatures.md#wendigo), [wolf (creatures)](creatures.md#wolf), [wyvern (creatures)](creatures.md#wyvern), [space-opera (genres)](genres.md#space-opera), [bitter-cold (hazards)](hazards.md#bitter-cold), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [cairn (sites)](sites.md#cairn), [cavemouth (sites)](sites.md#cavemouth), [stones (sites)](sites.md#stones)

<a id="towertop"></a>

### towertop

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: tower top
- **passable**: true
- **regionWord**: 
- **glyph**: ^
- **tags**: [high](tags.md#high), [built](tags.md#built)
- **lines**: You stand on the broken top of the tower, wind tugging at you.
- **more**: none
- **objects**: stone, feather

<a id="woods"></a>

### woods

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: open woodland
- **passable**: true
- **regionWord**: Wood
- **glyph**: t
- **tags**: [trees](tags.md#trees)
- **lines**: Birch and hazel grow in a loose, bright wood., You are among scattered trees, light falling in patches., Slender trees stand apart here, the ground soft with leaves.
- **more**: A woodpecker knocks somewhere above., Leaves turn slowly as they fall., Bracken brushes your knees.
- **objects**: stick, pinecone, mushroom, feather, stump, log
- **thick**: true

**Named by**: [black-dog (creatures)](creatures.md#black-dog), [blight-beetle (creatures)](creatures.md#blight-beetle), [boar (creatures)](creatures.md#boar), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [crow (creatures)](creatures.md#crow), [deer (creatures)](creatures.md#deer), [goblin (creatures)](creatures.md#goblin), [great-elk (creatures)](creatures.md#great-elk), [restless-ghost (creatures)](creatures.md#restless-ghost), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [wolf (creatures)](creatures.md#wolf), [solarpunk (genres)](genres.md#solarpunk), [supernatural (genres)](genres.md#supernatural), [bean seed (kinds)](kinds.md#bean-seed), [berries (kinds)](kinds.md#berries), [dreamleaf (kinds)](kinds.md#dreamleaf), [glue-moss (kinds)](kinds.md#glue-moss), [herb seedling (kinds)](kinds.md#herb-seedling), [puffball (kinds)](kinds.md#puffball), [hunters-camp (setpieces)](setpieces.md#hunters-camp), [bigtree (sites)](sites.md#bigtree), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring)
