Closes #88, #115, #116, #119.

- **Said once in a while** (`ECHO_V`, engine/game.ts): words about a place from society and ecology (how it stands out,
  its customs, a quake, a swarm, hungry beasts in town) come again only after `ECHO_TURNS` turns or on a look; an empty
  box is said only on a look; no line is said twice in one turn; hungry beasts in a town share one line; a thing
  examined doesn't say its name twice; a dream of the past already dreamt gives way to a place not seen.
- **Taps that work** (`HELP_TAP_V`, engine/next.ts): "Type map for the rooms around you" offers `map`; `pray` isn't
  offered where the gods are too far away to hear.
- **Words that agree** (`GRAMMAR_V`, `agree` in engine/game.ts): standing stones lie, 1 Tebin sovereign, a ladder leads
  down, a raider has set up, a basket of greens, some sour berries, three glow roaches.
- **Ways named in full** (`WHY_V`): a trouble's step and a walk stopped short tap `go south`, never `go s`.
- **Mending in town in one go** (`ROUTE_V`, systems/survival.ts): badly hurt where it isn't safe, a town three or more
  rooms off is offered as `travel to` it, and the steps follow one kept route.
