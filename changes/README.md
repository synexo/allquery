# Changelog fragments

Each fix adds one file here, `changes/<branch>.md`, instead of editing CHANGELOG.md: a few bullet lines in the
CHANGELOG's style, and a first line naming the issues it closes. The tester folds them all into CHANGELOG.md under
one `## Generator vN` heading at the start of each test pass (`npm run release`), and deletes them.
