Part of #222.

- **The weather spoils a rough work** (`WEATHER_V` in systems/lore.ts): a mural, painting, garland or weaving that is
  neither fine nor named, made at v47 or later (`wv` on the work), is spoiled by the first harsh weather over its region
  within `SPOIL_DAYS` of being made (`spoiledBy`, a pure function of the seed's weather). The square says so to everyone;
  word reaches the maker wherever they are (`player.works`, told once); the artistry road offers that square again.
