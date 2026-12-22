Part of #222.

- **A rival at the choosing, and a pledge that costs** (`RIVAL_V` in systems/honours.ts): when a name goes forward, the
  side that holds the seat is named and how the name stands beside it (stronger, close or weaker, from the chronicle's
  `incumbentScore` and the count's luck). While it may not carry the day, `pledge` at court gives `PLEDGE_COIN` to the
  realm's people (`sink:largesse`) for a point more at the count, up to `PLEDGE_MAX`; the pledge is written into the stand,
  so `rulerAt` stays pure, and it is kept when the name goes forward again.
