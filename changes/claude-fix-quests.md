Closes #70, closes #89.

- **Warned a day ahead** (systems/quests.ts, `DEADLINE_V`): a job about to run out is warned a world day before, with
  the time left and where it lies; several at once share one line. The job list says how long each has left.
- **The job that runs out first is shown first**, however far it lies, after anything ready to hand in.

Closes #71.

- **A locked door below that stands between you and a job** (systems/dungeons.ts, `KEY_DOOR_V`): with its key, `unlock`
  is offered at the door (and the way to the door elsewhere on the level); without it, the way back to where the key
  lies, then `take` it there. With no key to be had, the jobs below wait a while instead of leading into the door.

Closes #91, closes #120.

- **One wait keeps the watch** (systems/quests.ts, `WATCH_V`): standing watch at a house is one `wait` to the end, not
  thirty; halfway, what the watch is about comes close, sees you and goes.
- **A watch ends when its count does**, and pays even if the one who asked is out.
- **No watch over a house that is itself the lair.**

Closes #90.

- **A captive whose guards are out comes away at once** (systems/quests.ts, `CAPTIVE_V`), instead of being "held by"
  creatures that aren't there while the job runs out.

Closes #92.

- **The same job twice** (systems/quests.ts, `SAME_JOB_V`): when two neighbours want the same thing done at the same
  place, taking it on for one says so to the other and doesn't take it on again or pay twice; people don't point you to it.

Closes #121, closes #122, closes #123, closes #124.

- **An answer as they go out** (systems/quests.ts, `HERE_V`): `accept` right after talking with someone reaches them even
  when the hour has just sent them out to work.
- **Thanks from afar**: a letter delivered far from its sender no longer has the sender speak; word reaches them and they
  send the pay.
- **A returning hand**: someone you took on work for greets you as such, not as a stranger.
- **Shops shut, not gone** (systems/town.ts, `OPEN_V`): a shopkeeper home for the night is said to be here but not
  trading, and `wares` isn't offered until they open.

Part of #117.

- **Names that aren't words** (engine/society.ts, `PLAIN_NAME_V`): people in places drawn from now on are never named
  with a common word ("To", "Not"), so "talk to to" can't happen.
