- **Process** (no generator change): fixes describe themselves in `changes/<branch>.md` and gate at the open version;
  the tester releases a version at the start of each test pass (`npm run release`). Pull requests run Linux tests and
  the browser hash check; Windows runs after merging, and its failures are filed as issues.
