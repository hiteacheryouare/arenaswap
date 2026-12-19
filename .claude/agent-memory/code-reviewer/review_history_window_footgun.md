---
name: history-window-footgun
description: Scoring reads a 5-20 min rolling window of score and PowerScore history; a whole-game history exists only with keepFinalGames, as a coarse 400-sample cap
metadata:
  type: project
---

Corrected 2026-12-06 (the earlier "there is no long-form history anywhere" is no longer true).

`background.ts` trims `history` (scores) and `powerScoreHistory` per poll with `retainSnapshots(snapshots, now - getHistoryWindowMsForGame(game), prefs.keepFinalGames)` (`packages/core/src/snapshotHistory.ts`). The window is per sport (`sportTypeConfigMap[...].historyWindowMs`): basketball 5 min, baseball/football/softball 12 min, hockey 16 min, soccer 20 min. Scoring itself always uses `recentSnapshots` over that window.

- With `keepFinalGames` ON, `retainSnapshots` also keeps a coarse whole-game sample (120 s spacing) thinned to `maxSnapshotsPerGame` = 400, so charts can cover a whole game (`coversWholeGame` in `wrapCoverage.ts`).
- With it OFF, history is only the rolling window. Any code that reasons about a history SPANNING a game ("does this chart cover the whole game", "when did this game start according to history") is false in production unless that preference is on, however green its unit tests are. This trap shipped once: 13 unit tests and 3 Cypress tests gated three charts behind a condition that couldn't be true.
- Hydrate caps each game at 400 and `pruneStaleHistory` drops a game 3 days after its newest snapshot. The popup reads these already-trimmed maps from `BackgroundState`.
- Unit tests that build snapshots at fractions of a game's length fabricate data the runtime can't produce.

See [[review-powerscore-failure-map]] and [[project-extension-runtime-footguns]].
