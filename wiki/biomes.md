<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Biomes

Kind `biomes`: 26 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/biomes/core.json` | v1 | 16 | The terrain kinds of the first wilderness. Room text lines, typical objects and map glyphs per biome. |
| `packs/biomes/dungeons.json` | v8 | 10 | The look of dungeon rooms (generator v8), one biome per dungeon theme. |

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
| [bunker](biomes.md#bunker) |  | v8 |
| [canopy](biomes.md#canopy) |  | v1 |
| [cave](biomes.md#cave) |  | v1 |
| [crags](biomes.md#crags) |  | v1 |
| [crypt](biomes.md#crypt) |  | v8 |
| [derelict](biomes.md#derelict) |  | v8 |
| [forest](biomes.md#forest) |  | v1 |
| [foundry](biomes.md#foundry) |  | v8 |
| [grotto](biomes.md#grotto) |  | v8 |
| [heath](biomes.md#heath) |  | v1 |
| [hills](biomes.md#hills) |  | v1 |
| [lake](biomes.md#lake) |  | v1 |
| [marsh](biomes.md#marsh) |  | v1 |
| [meadow](biomes.md#meadow) |  | v1 |
| [mine](biomes.md#mine) |  | v8 |
| [peak](biomes.md#peak) |  | v1 |
| [scrub](biomes.md#scrub) |  | v1 |
| [sewer](biomes.md#sewer) |  | v8 |
| [shore](biomes.md#shore) |  | v1 |
| [snow](biomes.md#snow) |  | v1 |
| [tomb](biomes.md#tomb) |  | v8 |
| [towertop](biomes.md#towertop) |  | v1 |
| [undercity](biomes.md#undercity) |  | v8 |
| [vault](biomes.md#vault) |  | v8 |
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

**Named by**: [barrow-king (creatures)](creatures.md#barrow-king), [barrow-wight (creatures)](creatures.md#barrow-wight), [underground (forage)](forage.md#underground), [underground (gather)](gather.md#underground)

<a id="bunker"></a>

### bunker

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: bunker
- **passable**: true
- **regionWord**: Shelters
- **glyph**: b
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a concrete corridor under flickering strip lights., Bunk beds rust in rows in a dormitory., A mess hall, its tables overturned.
- **more**: A geiger counter on the wall clicks slowly., Faded posters urge calm., Water stands in puddles on the floor.
- **objects**: scrap, bottle cap, canned beans, scrap

**Named by**: [bunker (dungeons)](dungeons.md#bunker), [overseers-office (setpieces)](setpieces.md#overseers-office)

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

**Named by**: [woodland (forage)](forage.md#woodland), [woodland (gather)](gather.md#woodland)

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

**Named by**: [acid-lurker (creatures)](creatures.md#acid-lurker), [ash-husk (creatures)](creatures.md#ash-husk), [bats (creatures)](creatures.md#bats), [cave-centipede (creatures)](creatures.md#cave-centipede), [cave-scorpion (creatures)](creatures.md#cave-scorpion), [cave-spider (creatures)](creatures.md#cave-spider), [cinder-tick (creatures)](creatures.md#cinder-tick), [ghoul (creatures)](creatures.md#ghoul), [glow-roach (creatures)](creatures.md#glow-roach), [rat-swarm (creatures)](creatures.md#rat-swarm), [serpent-man (creatures)](creatures.md#serpent-man), [sump-mother (creatures)](creatures.md#sump-mother), [swift-flock (creatures)](creatures.md#swift-flock), [toad-man (creatures)](creatures.md#toad-man), [vault-horror (creatures)](creatures.md#vault-horror), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [underground (forage)](forage.md#underground), [underground (gather)](gather.md#underground), [brass lamp (kinds)](kinds.md#brass-lamp), [glowcap (kinds)](kinds.md#glowcap), [glowcap spawn (kinds)](kinds.md#glowcap-spawn), [iron key (kinds)](kinds.md#iron-key), [mana crystal (kinds)](kinds.md#mana-crystal), [puffball (kinds)](kinds.md#puffball), [strongbox (kinds)](kinds.md#strongbox)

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

**Named by**: [ash-mauler (creatures)](creatures.md#ash-mauler), [bear (creatures)](creatures.md#bear), [behemoth (creatures)](creatures.md#behemoth), [gila-lizard (creatures)](creatures.md#gila-lizard), [glass-scorpion (creatures)](creatures.md#glass-scorpion), [goat (creatures)](creatures.md#goat), [harpy (creatures)](creatures.md#harpy), [hill-ogre (creatures)](creatures.md#hill-ogre), [horned-ram (creatures)](creatures.md#horned-ram), [ice-drake (creatures)](creatures.md#ice-drake), [mutant-brute (creatures)](creatures.md#mutant-brute), [rattler (creatures)](creatures.md#rattler), [ruin-tusker (creatures)](creatures.md#ruin-tusker), [sabre-cat (creatures)](creatures.md#sabre-cat), [salt-mantis (creatures)](creatures.md#salt-mantis), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [siege-walker (creatures)](creatures.md#siege-walker), [siren (creatures)](creatures.md#siren), [troll (creatures)](creatures.md#troll), [war-frame (creatures)](creatures.md#war-frame), [wendigo (creatures)](creatures.md#wendigo), [wire-mite (creatures)](creatures.md#wire-mite), [wyvern (creatures)](creatures.md#wyvern), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [highland (forage)](forage.md#highland), [silver-hills (forage)](forage.md#silver-hills), [highland (gather)](gather.md#highland), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [robots (genres)](genres.md#robots), [space-opera (genres)](genres.md#space-opera), [sword-sorcery (genres)](genres.md#sword-sorcery), [weird-west (genres)](genres.md#weird-west), [bitter-cold (hazards)](hazards.md#bitter-cold), [acid-thistle (kinds)](kinds.md#acid-thistle), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [cairn (sites)](sites.md#cairn), [cavemouth (sites)](sites.md#cavemouth), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower)

<a id="crypt"></a>

### crypt

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: crypt
- **passable**: true
- **regionWord**: Crypts
- **glyph**: †
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a vaulted crypt; niches of bones line the walls., Stone coffins stand in rows under a low ceiling., A narrow passage runs between walls of stacked skulls.
- **more**: Dust lies thick and undisturbed., Something rattles in a niche, then is still., The air is dry and smells of old cloth.
- **objects**: bone, candle, stone, bone

**Named by**: [crypt (dungeons)](dungeons.md#crypt), [ossuary-shrine (setpieces)](setpieces.md#ossuary-shrine)

<a id="derelict"></a>

### derelict

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: derelict ship
- **passable**: true
- **regionWord**: Wreckage
- **glyph**: d
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a tilted ship corridor; the deck slopes underfoot., A cargo hold opens out, its crates torn open., A dark bridge room, its consoles dead.
- **more**: The hull groans as it settles., Loose cables sway in a draught., Frost rimes the bulkheads.
- **objects**: scrap, shards, alien salvage, scrap

**Named by**: [derelict (dungeons)](dungeons.md#derelict), [escape-pod-bay (setpieces)](setpieces.md#escape-pod-bay)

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

**Named by**: [badger (creatures)](creatures.md#badger), [bear (creatures)](creatures.md#bear), [boar (creatures)](creatures.md#boar), [deer (creatures)](creatures.md#deer), [giant-badger (creatures)](creatures.md#giant-badger), [great-elk (creatures)](creatures.md#great-elk), [hollow-walker (creatures)](creatures.md#hollow-walker), [lynx (creatures)](creatures.md#lynx), [razorback (creatures)](creatures.md#razorback), [red-stag (creatures)](creatures.md#red-stag), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [sabre-cat (creatures)](creatures.md#sabre-cat), [serpent-man (creatures)](creatures.md#serpent-man), [wendigo (creatures)](creatures.md#wendigo), [white-stag (creatures)](creatures.md#white-stag), [wisp (creatures)](creatures.md#wisp), [wolf (creatures)](creatures.md#wolf), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [woodland (forage)](forage.md#woodland), [woodland (gather)](gather.md#woodland), [sword-sorcery (genres)](genres.md#sword-sorcery), [berries (kinds)](kinds.md#berries), [glue-moss (kinds)](kinds.md#glue-moss), [puffball (kinds)](kinds.md#puffball), [wishing well (kinds)](kinds.md#wishing-well), [hunters-camp (setpieces)](setpieces.md#hunters-camp), [bigtree (sites)](sites.md#bigtree), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp), [cavemouth (sites)](sites.md#cavemouth), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring)

<a id="foundry"></a>

### foundry

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: foundry
- **passable**: true
- **regionWord**: Works
- **glyph**: f
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a foundry hall; cold crucibles hang on chains., A conveyor runs through a tunnel of machine parts., Robot arms hang still over an assembly line.
- **more**: A machine ticks as it cools., Sparks jump from a broken cable., Oil pools on the metal floor.
- **objects**: scrap, brass cog, servo, scrap

**Named by**: [foundry (dungeons)](dungeons.md#foundry), [assembly-cradle (setpieces)](setpieces.md#assembly-cradle)

<a id="grotto"></a>

### grotto

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: sea cave
- **passable**: true
- **regionWord**: Grottoes
- **glyph**: ~
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a sea cave; green water sloshes in a pool., A tunnel of wet rock echoes with the sea., Old crates and barrels are stacked in a dry hollow.
- **more**: The tide breathes in and out somewhere below., Weed hangs from the rocks., Salt crusts the walls.
- **objects**: shell, driftwood, stone, shell

**Named by**: [grotto (dungeons)](dungeons.md#grotto), [smugglers-cache-room (setpieces)](setpieces.md#smugglers-cache-room)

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

**Named by**: [barghest (creatures)](creatures.md#barghest), [black-dog (creatures)](creatures.md#black-dog), [blight-beetle (creatures)](creatures.md#blight-beetle), [brazen-ram (creatures)](creatures.md#brazen-ram), [bronze-bull (creatures)](creatures.md#bronze-bull), [cinder-tick (creatures)](creatures.md#cinder-tick), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [clockwork-lynx (creatures)](creatures.md#clockwork-lynx), [compliance-drone (creatures)](creatures.md#compliance-drone), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [dust-mole (creatures)](creatures.md#dust-mole), [ghoul (creatures)](creatures.md#ghoul), [glow-roach (creatures)](creatures.md#glow-roach), [goat (creatures)](creatures.md#goat), [goblin (creatures)](creatures.md#goblin), [grey-donkey (creatures)](creatures.md#grey-donkey), [hare (creatures)](creatures.md#hare), [hull-scavenger (creatures)](creatures.md#hull-scavenger), [kobold (creatures)](creatures.md#kobold), [magpie (creatures)](creatures.md#magpie), [mourning-shade (creatures)](creatures.md#mourning-shade), [mutant-brute (creatures)](creatures.md#mutant-brute), [ox (creatures)](creatures.md#ox), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [rattler (creatures)](creatures.md#rattler), [restless-ghost (creatures)](creatures.md#restless-ghost), [road-reaver (creatures)](creatures.md#road-reaver), [rock-cony (creatures)](creatures.md#rock-cony), [rogue-drone (creatures)](creatures.md#rogue-drone), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [spy-rotor (creatures)](creatures.md#spy-rotor), [void-raider (creatures)](creatures.md#void-raider), [wolf (creatures)](creatures.md#wolf), [yak (creatures)](creatures.md#yak), [grassland (forage)](forage.md#grassland), [grassland (gather)](gather.md#grassland), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [solarpunk (genres)](genres.md#solarpunk), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [supernatural (genres)](genres.md#supernatural), [sword-sorcery (genres)](genres.md#sword-sorcery), [utopia (genres)](genres.md#utopia), [weird-west (genres)](genres.md#weird-west), [acid-thistle (kinds)](kinds.md#acid-thistle), [berries (kinds)](kinds.md#berries), [dreamleaf (kinds)](kinds.md#dreamleaf), [dreamleaf seed (kinds)](kinds.md#dreamleaf-seed), [emberroot (kinds)](kinds.md#emberroot), [locker (kinds)](kinds.md#locker), [wheat seed (kinds)](kinds.md#wheat-seed), [hunters-camp (setpieces)](setpieces.md#hunters-camp), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [cairn (sites)](sites.md#cairn), [camp (sites)](sites.md#camp), [spring (sites)](sites.md#spring), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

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

**Named by**: [ash-mauler (creatures)](creatures.md#ash-mauler), [barghest (creatures)](creatures.md#barghest), [bear (creatures)](creatures.md#bear), [black-dog (creatures)](creatures.md#black-dog), [brazen-ram (creatures)](creatures.md#brazen-ram), [bronze-bull (creatures)](creatures.md#bronze-bull), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [clockwork-lynx (creatures)](creatures.md#clockwork-lynx), [compliance-drone (creatures)](creatures.md#compliance-drone), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [dun-cow (creatures)](creatures.md#dun-cow), [giant-badger (creatures)](creatures.md#giant-badger), [giant-hyena (creatures)](creatures.md#giant-hyena), [goat (creatures)](creatures.md#goat), [goblin (creatures)](creatures.md#goblin), [grey-donkey (creatures)](creatures.md#grey-donkey), [hare (creatures)](creatures.md#hare), [harpy (creatures)](creatures.md#harpy), [hill-ogre (creatures)](creatures.md#hill-ogre), [horned-ram (creatures)](creatures.md#horned-ram), [hull-scavenger (creatures)](creatures.md#hull-scavenger), [kobold (creatures)](creatures.md#kobold), [lynx (creatures)](creatures.md#lynx), [mutant-brute (creatures)](creatures.md#mutant-brute), [ox (creatures)](creatures.md#ox), [raider (creatures)](creatures.md#raider), [restored-bison (creatures)](creatures.md#restored-bison), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [rock-cony (creatures)](creatures.md#rock-cony), [rogue-drone (creatures)](creatures.md#rogue-drone), [rogue-enforcer (creatures)](creatures.md#rogue-enforcer), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [sabre-cat (creatures)](creatures.md#sabre-cat), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [siege-walker (creatures)](creatures.md#siege-walker), [troll (creatures)](creatures.md#troll), [void-raider (creatures)](creatures.md#void-raider), [war-frame (creatures)](creatures.md#war-frame), [wellness-orb (creatures)](creatures.md#wellness-orb), [wendigo (creatures)](creatures.md#wendigo), [wolf (creatures)](creatures.md#wolf), [yak (creatures)](creatures.md#yak), [highland (forage)](forage.md#highland), [silver-hills (forage)](forage.md#silver-hills), [highland (gather)](gather.md#highland), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [solarpunk (genres)](genres.md#solarpunk), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [supernatural (genres)](genres.md#supernatural), [sword-sorcery (genres)](genres.md#sword-sorcery), [utopia (genres)](genres.md#utopia), [weird-west (genres)](genres.md#weird-west), [emberroot (kinds)](kinds.md#emberroot), [seed potato (kinds)](kinds.md#seed-potato), [wheat seed (kinds)](kinds.md#wheat-seed), [wishing well (kinds)](kinds.md#wishing-well), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [cairn (sites)](sites.md#cairn), [cavemouth (sites)](sites.md#cavemouth), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="lake"></a>

### lake

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: deep water
- **passable**: false
- **regionWord**: Mere
- **glyph**: ~
- **tags**: [water](tags.md#water), [impassable](tags.md#impassable)

**Named by**: [waterside (forage)](forage.md#waterside), [waterside (gather)](gather.md#waterside)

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

**Named by**: [acid-lurker (creatures)](creatures.md#acid-lurker), [barnacle-deckhand (creatures)](creatures.md#barnacle-deckhand), [boar (creatures)](creatures.md#boar), [bog-lurker (creatures)](creatures.md#bog-lurker), [bog-snapper (creatures)](creatures.md#bog-snapper), [corpse-candle (creatures)](creatures.md#corpse-candle), [drowned-sailor (creatures)](creatures.md#drowned-sailor), [glow-roach (creatures)](creatures.md#glow-roach), [great-pike (creatures)](creatures.md#great-pike), [mourning-shade (creatures)](creatures.md#mourning-shade), [rad-rat (creatures)](creatures.md#rad-rat), [razorback (creatures)](creatures.md#razorback), [restless-ghost (creatures)](creatures.md#restless-ghost), [serpent-man (creatures)](creatures.md#serpent-man), [toad-man (creatures)](creatures.md#toad-man), [wisp (creatures)](creatures.md#wisp), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [wetland (forage)](forage.md#wetland), [wetland (gather)](gather.md#wetland), [pirates (genres)](genres.md#pirates), [solarpunk (genres)](genres.md#solarpunk), [bog-gas (hazards)](hazards.md#bog-gas), [cord (kinds)](kinds.md#cord), [glowcap (kinds)](kinds.md#glowcap), [glue-moss (kinds)](kinds.md#glue-moss), [herb seedling (kinds)](kinds.md#herb-seedling), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp)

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

**Named by**: [black-dog (creatures)](creatures.md#black-dog), [blight-beetle (creatures)](creatures.md#blight-beetle), [bronze-bull (creatures)](creatures.md#bronze-bull), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [compliance-drone (creatures)](creatures.md#compliance-drone), [cottontail (creatures)](creatures.md#cottontail), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [deer (creatures)](creatures.md#deer), [dun-cow (creatures)](creatures.md#dun-cow), [dust-mole (creatures)](creatures.md#dust-mole), [gall-weevil (creatures)](creatures.md#gall-weevil), [hare (creatures)](creatures.md#hare), [magpie (creatures)](creatures.md#magpie), [muntjac (creatures)](creatures.md#muntjac), [ox (creatures)](creatures.md#ox), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [restless-ghost (creatures)](creatures.md#restless-ghost), [road-reaver (creatures)](creatures.md#road-reaver), [rogue-drone (creatures)](creatures.md#rogue-drone), [rogue-enforcer (creatures)](creatures.md#rogue-enforcer), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [steam-harvester (creatures)](creatures.md#steam-harvester), [void-raider (creatures)](creatures.md#void-raider), [wellness-orb (creatures)](creatures.md#wellness-orb), [grassland (forage)](forage.md#grassland), [grassland (gather)](gather.md#grassland), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [solarpunk (genres)](genres.md#solarpunk), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [supernatural (genres)](genres.md#supernatural), [utopia (genres)](genres.md#utopia), [weird-west (genres)](genres.md#weird-west), [bean seed (kinds)](kinds.md#bean-seed), [dreamleaf (kinds)](kinds.md#dreamleaf), [dreamleaf seed (kinds)](kinds.md#dreamleaf-seed), [herb seedling (kinds)](kinds.md#herb-seedling), [seed potato (kinds)](kinds.md#seed-potato), [wheat seed (kinds)](kinds.md#wheat-seed), [wishing well (kinds)](kinds.md#wishing-well), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [cabin (sites)](sites.md#cabin), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring), [stones (sites)](sites.md#stones), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="mine"></a>

### mine

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: mine
- **passable**: true
- **regionWord**: Diggings
- **glyph**: m
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a mine gallery shored up with old timbers., Rails run along a tunnel cut through the rock., A wide chamber opens where a seam was worked out.
- **more**: Timbers creak overhead., Somewhere water drips onto rail., A broken lamp hangs from a nail.
- **objects**: stone, coal sack, scrap, stone

**Named by**: [mine (dungeons)](dungeons.md#mine), [collapsed-gallery (setpieces)](setpieces.md#collapsed-gallery)

<a id="peak"></a>

### peak

Since v1. Pack **core** (`packs/biomes/core.json`).

- **label**: sheer peak
- **passable**: false
- **regionWord**: Peaks
- **glyph**: A
- **tags**: [rock](tags.md#rock), [impassable](tags.md#impassable)

**Named by**: [highland (forage)](forage.md#highland), [highland (gather)](gather.md#highland), [bitter-cold (hazards)](hazards.md#bitter-cold), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox)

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

**Named by**: [ash-husk (creatures)](creatures.md#ash-husk), [ash-mauler (creatures)](creatures.md#ash-mauler), [behemoth (creatures)](creatures.md#behemoth), [cinder-tick (creatures)](creatures.md#cinder-tick), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [compliance-drone (creatures)](creatures.md#compliance-drone), [cottontail (creatures)](creatures.md#cottontail), [crow (creatures)](creatures.md#crow), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [dust-mole (creatures)](creatures.md#dust-mole), [ghoul (creatures)](creatures.md#ghoul), [giant-hyena (creatures)](creatures.md#giant-hyena), [gila-lizard (creatures)](creatures.md#gila-lizard), [glass-scorpion (creatures)](creatures.md#glass-scorpion), [glow-roach (creatures)](creatures.md#glow-roach), [goat (creatures)](creatures.md#goat), [goblin (creatures)](creatures.md#goblin), [grey-donkey (creatures)](creatures.md#grey-donkey), [hare (creatures)](creatures.md#hare), [hull-scavenger (creatures)](creatures.md#hull-scavenger), [kobold (creatures)](creatures.md#kobold), [magpie (creatures)](creatures.md#magpie), [mutant-brute (creatures)](creatures.md#mutant-brute), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [rattler (creatures)](creatures.md#rattler), [road-reaver (creatures)](creatures.md#road-reaver), [rock-cony (creatures)](creatures.md#rock-cony), [rogue-drone (creatures)](creatures.md#rogue-drone), [rogue-enforcer (creatures)](creatures.md#rogue-enforcer), [ruin-tusker (creatures)](creatures.md#ruin-tusker), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [sabre-cat (creatures)](creatures.md#sabre-cat), [salt-mantis (creatures)](creatures.md#salt-mantis), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [spy-rotor (creatures)](creatures.md#spy-rotor), [steam-harvester (creatures)](creatures.md#steam-harvester), [void-raider (creatures)](creatures.md#void-raider), [war-frame (creatures)](creatures.md#war-frame), [wire-mite (creatures)](creatures.md#wire-mite), [grassland (forage)](forage.md#grassland), [silver-hills (forage)](forage.md#silver-hills), [grassland (gather)](gather.md#grassland), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [nuclear-wastes (genres)](genres.md#nuclear-wastes), [post-apocalypse (genres)](genres.md#post-apocalypse), [robots (genres)](genres.md#robots), [space-opera (genres)](genres.md#space-opera), [steampunk (genres)](genres.md#steampunk), [sword-sorcery (genres)](genres.md#sword-sorcery), [weird-west (genres)](genres.md#weird-west), [acid-thistle (kinds)](kinds.md#acid-thistle), [emberroot (kinds)](kinds.md#emberroot), [locker (kinds)](kinds.md#locker), [seed potato (kinds)](kinds.md#seed-potato), [old-battlefield (setpieces)](setpieces.md#old-battlefield), [barrow (sites)](sites.md#barrow), [camp (sites)](sites.md#camp), [tower (sites)](sites.md#tower), [well (sites)](sites.md#well)

<a id="sewer"></a>

### sewer

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: sewer
- **passable**: true
- **regionWord**: Drains
- **glyph**: s
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a sewer tunnel; dark water runs in a channel., Pipes and cables crowd a narrow service walkway., A junction chamber hums with old pumps.
- **more**: Graffiti glows faintly on the wall., Something splashes in the dark., The smell is very bad.
- **objects**: scrap, bottle cap, rag, scrap

**Named by**: [sewer (dungeons)](dungeons.md#sewer), [squatters-den (setpieces)](setpieces.md#squatters-den)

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

**Named by**: [barnacle-deckhand (creatures)](creatures.md#barnacle-deckhand), [brine-wyrm (creatures)](creatures.md#brine-wyrm), [crab (creatures)](creatures.md#crab), [crow (creatures)](creatures.md#crow), [drowned-sailor (creatures)](creatures.md#drowned-sailor), [grey-gull (creatures)](creatures.md#grey-gull), [harpy (creatures)](creatures.md#harpy), [hermit-crab (creatures)](creatures.md#hermit-crab), [rock-lobster (creatures)](creatures.md#rock-lobster), [rogue-drone (creatures)](creatures.md#rogue-drone), [sea-serpent (creatures)](creatures.md#sea-serpent), [siren (creatures)](creatures.md#siren), [spy-rotor (creatures)](creatures.md#spy-rotor), [waterside (forage)](forage.md#waterside), [wreck-coast (forage)](forage.md#wreck-coast), [waterside (gather)](gather.md#waterside), [cyberpunk (genres)](genres.md#cyberpunk), [mythology (genres)](genres.md#mythology), [pirates (genres)](genres.md#pirates), [post-apocalypse (genres)](genres.md#post-apocalypse), [utopia (genres)](genres.md#utopia), [cord (kinds)](kinds.md#cord), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp), [shrine (sites)](sites.md#shrine)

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

**Named by**: [crow (creatures)](creatures.md#crow), [grey-gull (creatures)](creatures.md#grey-gull), [hollow-walker (creatures)](creatures.md#hollow-walker), [ice-drake (creatures)](creatures.md#ice-drake), [lynx (creatures)](creatures.md#lynx), [wendigo (creatures)](creatures.md#wendigo), [wolf (creatures)](creatures.md#wolf), [wyvern (creatures)](creatures.md#wyvern), [cold (forage)](forage.md#cold), [cold (gather)](gather.md#cold), [space-opera (genres)](genres.md#space-opera), [bitter-cold (hazards)](hazards.md#bitter-cold), [hidden-strongbox (setpieces)](setpieces.md#hidden-strongbox), [cairn (sites)](sites.md#cairn), [cavemouth (sites)](sites.md#cavemouth), [stones (sites)](sites.md#stones)

<a id="tomb"></a>

### tomb

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: tomb
- **passable**: true
- **regionWord**: Tombs
- **glyph**: ‡
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a painted tomb chamber; faded figures march along the walls., A corridor of carved pillars leads into the dark., Broken urns lie before a sealed alcove.
- **more**: Painted eyes seem to follow you., The floor is laid with worn tiles in a pattern., Old incense still hangs in the air.
- **objects**: stone, bone, shards, stone

**Named by**: [tomb (dungeons)](dungeons.md#tomb), [hall-of-the-dead-king (setpieces)](setpieces.md#hall-of-the-dead-king)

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

<a id="undercity"></a>

### undercity

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: undercity
- **passable**: true
- **regionWord**: Underways
- **glyph**: u
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in an old underground street; roots hang through the ceiling., Shopfronts stand empty along a buried arcade., Green light falls through a shaft onto mossy stairs.
- **more**: Moss softens every step., Water trickles along an old gutter., Bees drone somewhere above.
- **objects**: stone, flower, mushroom, stone

**Named by**: [undercity (dungeons)](dungeons.md#undercity), [buried-garden (setpieces)](setpieces.md#buried-garden)

<a id="vault"></a>

### vault

Since v8. Pack **dungeons** (`packs/biomes/dungeons.json`).

- **label**: vault
- **passable**: true
- **regionWord**: Sublevels
- **glyph**: v
- **tags**: [underground](tags.md#underground), [dark](tags.md#dark)
- **lines**: You are in a sealed corridor of white panels, half of them dark., Rows of storage racks fill a cold archive room., A security station stands empty, its screens cracked.
- **more**: A fan whirs somewhere in the walls., Emergency lights blink on and off., Your steps sound loud on the clean floor.
- **objects**: scrap, data chip, shards, scrap

**Named by**: [vault (dungeons)](dungeons.md#vault), [server-hall (setpieces)](setpieces.md#server-hall)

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

**Named by**: [badger (creatures)](creatures.md#badger), [black-dog (creatures)](creatures.md#black-dog), [blight-beetle (creatures)](creatures.md#blight-beetle), [boar (creatures)](creatures.md#boar), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [clockwork-lynx (creatures)](creatures.md#clockwork-lynx), [crow (creatures)](creatures.md#crow), [deer (creatures)](creatures.md#deer), [gall-weevil (creatures)](creatures.md#gall-weevil), [goblin (creatures)](creatures.md#goblin), [great-elk (creatures)](creatures.md#great-elk), [lynx (creatures)](creatures.md#lynx), [magpie (creatures)](creatures.md#magpie), [muntjac (creatures)](creatures.md#muntjac), [razorback (creatures)](creatures.md#razorback), [red-stag (creatures)](creatures.md#red-stag), [restless-ghost (creatures)](creatures.md#restless-ghost), [restored-bison (creatures)](creatures.md#restored-bison), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [white-stag (creatures)](creatures.md#white-stag), [wolf (creatures)](creatures.md#wolf), [woodland (forage)](forage.md#woodland), [woodland (gather)](gather.md#woodland), [solarpunk (genres)](genres.md#solarpunk), [supernatural (genres)](genres.md#supernatural), [bean seed (kinds)](kinds.md#bean-seed), [berries (kinds)](kinds.md#berries), [dreamleaf (kinds)](kinds.md#dreamleaf), [glue-moss (kinds)](kinds.md#glue-moss), [herb seedling (kinds)](kinds.md#herb-seedling), [puffball (kinds)](kinds.md#puffball), [hunters-camp (setpieces)](setpieces.md#hunters-camp), [bigtree (sites)](sites.md#bigtree), [cabin (sites)](sites.md#cabin), [camp (sites)](sites.md#camp), [shrine (sites)](sites.md#shrine), [spring (sites)](sites.md#spring)
