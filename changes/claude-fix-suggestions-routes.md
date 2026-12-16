Closes #61, #62, #63, #65, #66.

- **Ways that hold** (`ROUTE_V`, engine/route.ts): the way to a place is searched once and kept (`player.routes`), so a
  walk or a trouble's way no longer changes as the search window moves. In the round 18 playtests (six runs of 2,000
  turns) loops went from 229 turns to none, back-and-forth from 11 to none, and deaths from 17 to 10.
- **Walks give up**: a travel that gets no nearer twice running says so (`walk.stop.lost`) and isn't offered again that
  day.
- **No steps into harm**: offers skip a hazard, the room just fled and a room with a fight you would likely lose
  (`unsafe`, `riskHooks`); a hazard's way out goes on from where you stepped in (`player.crossing`).
- **Turning aside says why**: a trouble's step that isn't the way the place lies says what it goes round (`roundWhy`).
