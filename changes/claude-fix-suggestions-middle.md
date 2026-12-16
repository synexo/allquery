Closes #85.

- **The middle game** (`MIDDLE_V`, `MIDDLE_TURNS` in engine/next.ts): after the opening, only things worth a look
  (writing, a box, something of use or of worth) are offered to examine; a sight is walked to first only when someone is
  there; a town where someone in now hasn't been met is offered before a sight (`next.people`); and a journey comes
  before a step toward somewhere too far for one. Tap-only play from turn 150 to 1,200 over four seeds: talks and asks
  from 523 to 868, examine taps from 435 to 201, sightseeing trips from 192 to 141.
- **Troubles out of reach** (systems/quests.ts): a trouble where something would likely kill the player as they are is
  said, not pressed, for a while (round 18 went round a goblin's lair for a hundred turns).
