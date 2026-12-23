Closes #225.

- **Rank calls the guards** (`GUARDS_V` in systems/honours.ts): in a town of a realm where the player holds a rank, once a
  day there, `call the guards` drives off whatever is fighting them (each goes back to its lair for a while, and is no
  longer at them: in-fight state only); a losing fight there offers it as the danger tap (`call the guards` joins
  `FIGHT_OR_FLIGHT` in engine/next.ts).
- **Rank pays** (`RANK_PAY_V` in systems/quests.ts): each rank held in the realm a job is done for adds `RANK_PAY` of its
  pay, and the payment says so.
