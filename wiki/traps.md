<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Traps

Kind `traps`: 13 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/traps/core.json` | v4 | 4 | Traps and defences: hidden things that trigger by rule when you walk in. Where they lie is in the secret layer, so a seed cannot spoil them. SEARCH finds them; DISARM makes them safe. |
| `packs/traps/v5.json` | v5 | 9 | Traps of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `genres` | list of strings |  |
| `damage` | integer |  |
| `type` | string |  |
| `notice` | integer |  |
| `chance` | number |  |
| `hidden` | string |  |
| `sprung` | string |  |
| `disarmed` | string |  |
| `line` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [bear-trap](traps.md#bear-trap) | bear trap | v5 |
| [deadfall-net](traps.md#deadfall-net) | boarding net | v5 |
| [labyrinth-blade](traps.md#labyrinth-blade) | swinging blade | v5 |
| [pit](traps.md#pit) | covered pit | v4 |
| [rune-ward](traps.md#rune-ward) | rune ward | v4 |
| [salt-circle](traps.md#salt-circle) | broken salt circle | v5 |
| [shock-plate](traps.md#shock-plate) | shock plate | v5 |
| [snake-pit](traps.md#snake-pit) | snake pit | v5 |
| [snare](traps.md#snare) | snare | v4 |
| [steam-jet](traps.md#steam-jet) | steam jet | v5 |
| [tripwire-mine](traps.md#tripwire-mine) | tripwire mine | v4 |
| [turret](traps.md#turret) | auto-turret | v5 |
| [vine-snare](traps.md#vine-snare) | vine snare | v5 |

<a id="bear-trap"></a>

### bear-trap

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: bear trap
- **genres**: [weird-west](genres.md#weird-west), [nuclear-wastes](genres.md#nuclear-wastes)
- **damage**: 6
- **type**: pierce
- **notice**: 2
- **chance**: 0.1
- **hidden**: Something metal glints under the dust.
- **sprung**: Iron jaws snap shut on your leg!
- **disarmed**: You spring the jaws with a stick.
- **line**: A sprung bear trap lies open in the dust.

<a id="deadfall-net"></a>

### deadfall-net

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: boarding net
- **genres**: [pirates](genres.md#pirates)
- **damage**: 4
- **type**: kinetic
- **notice**: 3
- **chance**: 0.08
- **hidden**: A rope runs up into the rigging above you.
- **sprung**: A weighted net drops on you and a club follows!
- **disarmed**: You cut the rope and the net falls harmlessly.
- **line**: A cut net lies in a heap.

<a id="labyrinth-blade"></a>

### labyrinth-blade

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: swinging blade
- **genres**: [mythology](genres.md#mythology)
- **damage**: 6
- **type**: kinetic
- **notice**: 3
- **chance**: 0.08
- **hidden**: A thin slot runs across the wall at neck height.
- **sprung**: A bronze blade swings out of the wall!
- **disarmed**: You jam the slot with a stone; the blade grinds and stops.
- **line**: A bronze blade hangs still from a slot in the wall.

<a id="pit"></a>

### pit

Since v4. Pack **core** (`packs/traps/core.json`).

- **word**: covered pit
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [post-apocalypse](genres.md#post-apocalypse)
- **damage**: 4
- **type**: kinetic
- **notice**: 3
- **chance**: 0.1
- **hidden**: The floor here sounds hollow.
- **sprung**: The ground gives way and you fall into a pit!
- **disarmed**: You mark the pit's edges and lay a plank across.
- **line**: A pit lies open here.

<a id="rune-ward"></a>

### rune-ward

Since v4. Pack **core** (`packs/traps/core.json`).

- **word**: rune ward
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **damage**: 5
- **type**: fire
- **notice**: 4
- **chance**: 0.08
- **hidden**: Faint scratches on the stone form a pattern.
- **sprung**: A rune flares under your foot and fire bursts up!
- **disarmed**: You scrape through the rune; its light dies.
- **line**: A burnt-out rune scars the floor.

<a id="salt-circle"></a>

### salt-circle

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: broken salt circle
- **genres**: [supernatural](genres.md#supernatural)
- **damage**: 5
- **type**: cold
- **notice**: 3
- **chance**: 0.08
- **hidden**: A circle of salt on the floor has a single gap in it.
- **sprung**: Cold hands seize you from nowhere!
- **disarmed**: You close the gap in the circle with a pinch of salt.
- **line**: A closed salt circle lies on the floor.

<a id="shock-plate"></a>

### shock-plate

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: shock plate
- **genres**: [robots](genres.md#robots), [utopia](genres.md#utopia)
- **damage**: 6
- **type**: data
- **notice**: 3
- **chance**: 0.08
- **hidden**: One floor plate is slightly brighter than the rest.
- **sprung**: Electricity arcs up through your boots!
- **disarmed**: You short the plate with a bit of metal.
- **line**: A scorched floor plate, dead now.

<a id="snake-pit"></a>

### snake-pit

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: snake pit
- **genres**: [sword-sorcery](genres.md#sword-sorcery)
- **damage**: 5
- **type**: poison
- **notice**: 2
- **chance**: 0.08
- **hidden**: The ground ahead is covered with suspiciously fresh straw.
- **sprung**: The floor gives way into a pit of hissing snakes!
- **disarmed**: You find the pit's edge and lay a plank across it.
- **line**: A plank lies over a pit of sleeping snakes.

<a id="snare"></a>

### snare

Since v4. Pack **core** (`packs/traps/core.json`).

- **word**: snare
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy)
- **damage**: 2
- **type**: kinetic
- **notice**: 2
- **chance**: 0.08
- **hidden**: A loop of cord lies half buried in the leaves.
- **sprung**: A noose whips tight around your ankle!
- **disarmed**: You cut the snare's cord.
- **line**: A sprung snare dangles here.

<a id="steam-jet"></a>

### steam-jet

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: steam jet
- **genres**: [steampunk](genres.md#steampunk)
- **damage**: 6
- **type**: fire
- **notice**: 3
- **chance**: 0.1
- **hidden**: A valve on the wall is turned the wrong way.
- **sprung**: A jet of scalding steam blasts out!
- **disarmed**: You turn the valve back and the pipe sighs.
- **line**: A valve hisses gently, safe now.

<a id="tripwire-mine"></a>

### tripwire-mine

Since v4. Pack **core** (`packs/traps/core.json`).

- **word**: tripwire mine
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **damage**: 6
- **type**: fire
- **notice**: 3
- **chance**: 0.1
- **hidden**: A thin wire glints at ankle height.
- **sprung**: Click. The mine goes off with a roar!
- **disarmed**: You pinch the wire and unscrew the old mine's fuse.
- **line**: A blackened crater marks where a mine went off.

<a id="turret"></a>

### turret

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: auto-turret
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera)
- **damage**: 7
- **type**: pierce
- **notice**: 3
- **chance**: 0.08
- **hidden**: A small lens on the ceiling tracks you.
- **sprung**: An auto-turret drops from the ceiling and fires!
- **disarmed**: You find the turret's cable and pull it.
- **line**: A dead turret dangles from the ceiling.

<a id="vine-snare"></a>

### vine-snare

Since v5. Pack **core** (`packs/traps/v5.json`).

- **word**: vine snare
- **genres**: [solarpunk](genres.md#solarpunk)
- **damage**: 3
- **type**: kinetic
- **notice**: 3
- **chance**: 0.08
- **hidden**: Vines are woven across the path in a very tidy knot.
- **sprung**: The vines whip tight around your ankles and haul you up!
- **disarmed**: You untie the knot and the vines sag.
- **line**: Untied vines hang across the path.
