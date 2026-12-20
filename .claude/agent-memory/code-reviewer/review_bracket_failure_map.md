---
name: review-bracket-failure-map
description: Postseason bracket view (#287, packages/sideline/src/bracket*.ts + popup bracket/): where tree construction guesses, and how to prove it cheaply against the fixtures
metadata:
  type: project
---

First reviewed 2026-12-20; every finding below was fixed before commit b8cc8ef61. The tree is built in `bracketTree.resolveTree`: a
contest with a known team is placed by `fitsNode` (team ids vs each input's possible set). A contest with **no** known team is placed
only by core-API `bracketLocation` links, or as the lone open slot; otherwise it stays unplaced and the slot reads TBD with no `gameIds`.

Regression checks worth re-running on any change here:
- **TBD rows:** placing them by date used to shuffle every region's R2. Never fall back to `order` for an all-TBD contest.
- **Final Four pairing:** a played semi, then Elite 8 `winnerAdvancesTo` links, then the women's Regional 1v4 / 2v3 rule, else TBD.
  It used to pair regions alphabetically; both 2026 fixtures pair differently (men East–South / Midwest–West).
- **First Four:** its game id lives in the R1 matchup's `feederGameIds`, which `findGameSpot` reads and `openableGameId` ignores.
- **Cache:** `bracketFetch.ts` must not cache null or rejected results; live scores come from `utils/bracketLive.ts` overlaying `games`.
- Pro brackets need standings `playoffSeed` (one request; its failure fails the whole bracket).

**How to apply:** prove tree claims with a throwaway `npx jiti <script>.ts` run from `packages/sideline` that imports
`bracketSchemas.parseBracketRows` + the builder by absolute path, mutates fixture rows (blank sides to `teamId: '-1'`, no team), and prints
`gameIds`/slots. Put the script in the scratchpad, delete it after.

Related: [[review-popup-failure-map]], [[review-package-boundaries]]
