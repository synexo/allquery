<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Weather

Kind `weather`: 24 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/weather/core.json` | v3 | 12 | Weather: a function of region and world time (6-hour blocks), chosen by climate and genre. dim darkens the day; exposure is what it does to someone without clothing or shelter for it. |
| `packs/weather/v5.json` | v5 | 12 | Weather of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `weight` | number |  |
| `genres` | list of strings |  |
| `temp` | list of numbers |  |
| `moist` | list of numbers |  |
| `dim` | integer |  |
| `exposure` | list of strings |  |
| `lines` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [acid-drizzle](weather.md#acid-drizzle) | acid drizzle | v5 |
| [ashfall](weather.md#ashfall) | ash fall | v3 |
| [aurora](weather.md#aurora) | wild lights | v3 |
| [calm-mist](weather.md#calm-mist) | calming mist | v5 |
| [clear](weather.md#clear) | clear | v3 |
| [cloud](weather.md#cloud) | overcast | v3 |
| [dust-storm](weather.md#dust-storm) | dust storm | v5 |
| [fog](weather.md#fog) | fog | v3 |
| [frost](weather.md#frost) | hard frost | v3 |
| [glowstorm](weather.md#glowstorm) | glow storm | v3 |
| [heat](weather.md#heat) | heat | v3 |
| [meteor-shower](weather.md#meteor-shower) | meteor shower | v5 |
| [neon-rain](weather.md#neon-rain) | neon rain | v5 |
| [omen-storm](weather.md#omen-storm) | omen storm | v5 |
| [pollen-drift](weather.md#pollen-drift) | pollen drift | v5 |
| [rain](weather.md#rain) | rain | v3 |
| [smog](weather.md#smog) | smog | v5 |
| [snow](weather.md#snow) | snow | v3 |
| [sorcerous-gale](weather.md#sorcerous-gale) | sorcerous gale | v5 |
| [spell-wind](weather.md#spell-wind) | spell wind | v3 |
| [squall](weather.md#squall) | squall | v5 |
| [static-storm](weather.md#static-storm) | static storm | v5 |
| [storm](weather.md#storm) | storm | v3 |
| [witching-fog](weather.md#witching-fog) | witching fog | v5 |

<a id="acid-drizzle"></a>

### acid-drizzle

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: acid drizzle
- **weight**: 1
- **genres**: [cyberpunk](genres.md#cyberpunk), [nuclear-wastes](genres.md#nuclear-wastes)
- **lines**: A sour drizzle stings your skin and eats at the paint.
- **exposure**: wet
- **dim**: 1

<a id="ashfall"></a>

### ashfall

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: ash fall
- **weight**: 2
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **dim**: 1
- **exposure**: wet
- **lines**: Grey ash sifts down from a sick yellow sky., Ash falls like dirty snow, and it stings.

<a id="aurora"></a>

### aurora

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: wild lights
- **weight**: 1
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **dim**: 0
- **lines**: Ribbons of coloured light ripple across the sky, humming faintly., The sky is alive with wild magic: lights that pulse like breathing.

<a id="calm-mist"></a>

### calm-mist

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: calming mist
- **weight**: 2
- **genres**: [utopia](genres.md#utopia)
- **lines**: A fine, sweet-smelling mist drifts down from the towers. You feel calmer.

<a id="clear"></a>

### clear

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: clear
- **weight**: 5
- **lines**: The sky is clear., A clean, open sky stretches overhead.

<a id="cloud"></a>

### cloud

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: overcast
- **weight**: 4
- **dim**: 0
- **lines**: Low cloud covers the sky., A grey lid of cloud sits over everything.

<a id="dust-storm"></a>

### dust-storm

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: dust storm
- **weight**: 2
- **genres**: [weird-west](genres.md#weird-west), [nuclear-wastes](genres.md#nuclear-wastes)
- **lines**: A dust storm roars across the land; you can barely see.
- **dim**: 2

<a id="fog"></a>

### fog

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: fog
- **weight**: 2
- **moist**: 0.5, 1
- **dim**: 1
- **lines**: Thick fog hides everything a few paces off., Fog lies close and white over the ground.

<a id="frost"></a>

### frost

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: hard frost
- **weight**: 2
- **temp**: -1, 0.25
- **exposure**: cold
- **lines**: A hard frost grips everything; the air hurts to breathe.

<a id="glowstorm"></a>

### glowstorm

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: glow storm
- **weight**: 1
- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **dim**: 0
- **exposure**: hot
- **lines**: The horizon glows green; static crackles on every edge of metal.

<a id="heat"></a>

### heat

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: heat
- **weight**: 2
- **temp**: 0.65, 2
- **moist**: 0, 0.45
- **exposure**: hot
- **lines**: Heat beats down without mercy., The air shimmers with heat.

<a id="meteor-shower"></a>

### meteor-shower

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: meteor shower
- **weight**: 1
- **genres**: [space-opera](genres.md#space-opera)
- **lines**: Meteors streak across the sky in silent lines of fire.

<a id="neon-rain"></a>

### neon-rain

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: neon rain
- **weight**: 3
- **genres**: [cyberpunk](genres.md#cyberpunk)
- **lines**: Rain falls through the neon in pink and blue streaks.
- **exposure**: wet

<a id="omen-storm"></a>

### omen-storm

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: omen storm
- **weight**: 1
- **genres**: [mythology](genres.md#mythology)
- **lines**: Lightning strikes the same hill three times. Everyone here knows what that means.
- **dim**: 1
- **exposure**: wet

<a id="pollen-drift"></a>

### pollen-drift

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: pollen drift
- **weight**: 2
- **genres**: [solarpunk](genres.md#solarpunk)
- **lines**: Golden pollen drifts on the warm air like slow snow.

<a id="rain"></a>

### rain

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: rain
- **weight**: 3
- **temp**: 0.25, 1.2
- **moist**: 0.35, 1
- **dim**: 1
- **exposure**: wet
- **lines**: Rain falls steadily., A cold rain is coming down.

<a id="smog"></a>

### smog

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: smog
- **weight**: 3
- **genres**: [steampunk](genres.md#steampunk)
- **lines**: Yellow smog hangs thick in the air; lamps glow like ghosts.
- **dim**: 2

<a id="snow"></a>

### snow

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: snow
- **weight**: 3
- **temp**: -1, 0.3
- **dim**: 1
- **exposure**: cold
- **lines**: Snow is falling, soft and steady., Snow drifts down out of a white sky.

<a id="sorcerous-gale"></a>

### sorcerous-gale

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: sorcerous gale
- **weight**: 1
- **genres**: [sword-sorcery](genres.md#sword-sorcery)
- **lines**: A howling wind carries green sparks and the sound of distant chanting.
- **dim**: 1
- **exposure**: cold

<a id="spell-wind"></a>

### spell-wind

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: spell wind
- **weight**: 1
- **genres**: [high-fantasy](genres.md#high-fantasy)
- **dim**: 1
- **exposure**: cold
- **lines**: A wind that smells of lightning carries whispers in no language you know.

<a id="squall"></a>

### squall

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: squall
- **weight**: 2
- **genres**: [pirates](genres.md#pirates)
- **lines**: A squall sweeps in off the sea, all spray and slashing rain.
- **exposure**: wet, cold
- **dim**: 1

<a id="static-storm"></a>

### static-storm

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: static storm
- **weight**: 1
- **genres**: [robots](genres.md#robots)
- **lines**: The air crackles with static; every machine twitches.
- **dim**: 1

<a id="storm"></a>

### storm

Since v3. Pack **core** (`packs/weather/core.json`).

- **word**: storm
- **weight**: 1
- **temp**: 0.3, 1.2
- **moist**: 0.45, 1
- **dim**: 2
- **exposure**: wet, cold
- **lines**: A storm lashes the land; thunder rolls close., Wind and rain hammer down in a raging storm.

<a id="witching-fog"></a>

### witching-fog

Since v5. Pack **core** (`packs/weather/v5.json`).

- **word**: witching fog
- **weight**: 2
- **genres**: [supernatural](genres.md#supernatural)
- **lines**: A fog comes up out of nowhere, and shapes move in it.
- **dim**: 2
