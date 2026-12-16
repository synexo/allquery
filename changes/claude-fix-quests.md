Closes #70, closes #89.

- **Warned a day ahead** (systems/quests.ts, `DEADLINE_V`): a job about to run out is warned a world day before, with
  the time left and where it lies; several at once share one line. The job list says how long each has left.
- **The job that runs out first is shown first**, however far it lies, after anything ready to hand in.

Closes #71.

- **A locked door below that stands between you and a job** (systems/dungeons.ts, `KEY_DOOR_V`): with its key, `unlock`
  is offered at the door (and the way to the door elsewhere on the level); without it, the way back to where the key
  lies, then `take` it there. With no key to be had, the jobs below wait a while instead of leading into the door.
