Closes #170, closes #172.

- **Jobs out of reach leave room for more** (systems/quests.ts, `CROWD_V`): a job found out of reach (a door with no key,
  a way something blocks) no longer fills a hand of jobs, so someone offering work still offers `accept`. A full hand of
  jobs that can be done says whose job would have to wait.
- **A carried job is pointed at from afar** (`CARRY_V`): with the thing a job wants in the pack, the way home is shown
  however far off it is, not only on the job's last day.
