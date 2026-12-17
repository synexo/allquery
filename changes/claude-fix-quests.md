Closes #70, closes #89.

- **Warned a day ahead** (systems/quests.ts, `DEADLINE_V`): a job about to run out is warned a world day before, with
  the time left and where it lies; several at once share one line. The job list says how long each has left.
- **The job that runs out first is shown first**, however far it lies, after anything ready to hand in.
