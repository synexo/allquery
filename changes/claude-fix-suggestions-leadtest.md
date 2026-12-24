Toward #301 (a test only).

- `tests/lead50.test.ts` checks that an escort whose way is parked doesn't hold up another job's way. A review of #391
  found this case at an earlier commit of that PR; the code that merged doesn't have it, and the test keeps it that way.
