<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Recipes

Kind `recipes`: 13 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/recipes/core.json` | v3 | 11 | Crafting rules: inputs by tags, a tool and a place. Any things that fit a rule make its result, so a recipe can be found by trying. Results get value and art from the same systems as everything else. |
| `packs/recipes/v4.json` | v4 | 1 | Crafting rules of generator version 4. The snare is read by the society system: set it in the wild and come back a day later. |
| `packs/recipes/v5-farming.json` | v5 | 1 | Bread from grown wheat (version 5). |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `makes` | string |  |
| `inputs` | list |  |
| `tool` | list of strings |  |
| `place` | list of strings |  |
| `skill` | integer |  |
| `text` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [bake-bread](recipes.md#bake-bread) |  | v5 |
| [bandage](recipes.md#bandage) |  | v3 |
| [club](recipes.md#club) |  | v3 |
| [cook-meat](recipes.md#cook-meat) |  | v3 |
| [cord](recipes.md#cord) |  | v3 |
| [fur-cloak](recipes.md#fur-cloak) |  | v3 |
| [jerkin](recipes.md#jerkin) |  | v3 |
| [lockpick](recipes.md#lockpick) |  | v3 |
| [salve](recipes.md#salve) |  | v3 |
| [scrap-plate](recipes.md#scrap-plate) |  | v3 |
| [snare](recipes.md#snare) |  | v4 |
| [spear](recipes.md#spear) |  | v3 |
| [torch](recipes.md#torch) |  | v3 |

<a id="bake-bread"></a>

### bake-bread

Since v5. Pack **core** (`packs/recipes/v5-farming.json`).

- **makes**: [bread](kinds.md#bread)
- **inputs**
  - **tags**: grain
- **place**: fire
- **text**: You thresh the wheat, pound it and bake flat bread on the fire.

<a id="bandage"></a>

### bandage

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [bandage](kinds.md#bandage)
- **inputs**
  - **tags**: [cloth](goods.md#cloth)
- **tool**: sharp
- **text**: You cut the cloth into clean strips and roll them.

<a id="club"></a>

### club

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [club](kinds.md#club)
- **inputs**
  - **tags**: [wood](materials.md#wood), large
- **tool**: sharp
- **text**: You trim a heavy piece of wood into a club.

<a id="cook-meat"></a>

### cook-meat

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [cooked meat](kinds.md#cooked-meat)
- **inputs**
  - **tags**: meat, raw
- **place**: fire
- **text**: You cook the meat over the fire until it spits and browns.

<a id="cord"></a>

### cord

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [cord](kinds.md#cord)
- **inputs**
  - **tags**: [plant](materials.md#plant)
  - **tags**: [plant](materials.md#plant)
- **text**: You twist the fibres into a length of cord.

<a id="fur-cloak"></a>

### fur-cloak

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [fur cloak](kinds.md#fur-cloak)
- **inputs**
  - **tags**: [pelt](kinds.md#pelt)
  - **tags**: [cord](kinds.md#cord)
- **tool**: sharp
- **text**: You cut and lace the pelt into a hooded cloak.

<a id="jerkin"></a>

### jerkin

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [leather jerkin](kinds.md#leather-jerkin)
- **inputs**
  - **tags**: [hide](kinds.md#hide)
  - **tags**: [hide](kinds.md#hide)
- **tool**: sharp
- **skill**: 1
- **text**: You cut and stitch the hides into a rough jerkin.

<a id="lockpick"></a>

### lockpick

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [lockpick](kinds.md#lockpick)
- **inputs**
  - **tags**: [metal](goods.md#metal), small
- **tool**: tool
- **skill**: 2
- **text**: You file a scrap of metal into a set of picks.

<a id="salve"></a>

### salve

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [healing salve](kinds.md#healing-salve)
- **inputs**
  - **tags**: herb
  - **tags**: [fungus](materials.md#fungus)
- **skill**: 1
- **text**: You mash the herb and the mushroom into a green salve.

<a id="scrap-plate"></a>

### scrap-plate

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [scrap plate](kinds.md#scrap-plate)
- **inputs**
  - **tags**: [metal](goods.md#metal)
  - **tags**: [metal](goods.md#metal)
- **tool**: tool
- **place**: tech
- **skill**: 1
- **text**: You bolt the scrap together into crude plate.

<a id="snare"></a>

### snare

Since v4. Pack **core** (`packs/recipes/v4.json`).

- **makes**: [snare](kinds.md#snare)
- **inputs**
  - **tags**: [cord](kinds.md#cord)
  - **tags**: [wood](materials.md#wood)
- **text**: You loop the cord and peg it to the stick. A snare, if you set it where small things run.

<a id="spear"></a>

### spear

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [spear](kinds.md#spear)
- **inputs**
  - **tags**: [wood](materials.md#wood)
  - **tags**: sharp, [stone](kinds.md#stone)
- **tool**: cord
- **text**: You bind a sharp stone to a length of wood. It will do for a spear.

<a id="torch"></a>

### torch

Since v3. Pack **core** (`packs/recipes/core.json`).

- **makes**: [torch](kinds.md#torch)
- **inputs**
  - **tags**: [wood](materials.md#wood), small
  - **tags**: [cloth](goods.md#cloth)
- **text**: You wrap the rag round the stick. It will burn a long time.
