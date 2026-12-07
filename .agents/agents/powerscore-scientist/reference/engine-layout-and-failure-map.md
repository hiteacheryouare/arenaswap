# PowerScore Engine: Layout, Seams and Failure Map

Verified against the tree 2026-12-06. PowerScore is a standalone npm package (`packages/powerscore`); never upgrade the published `powerscore` dependency casually (see the project dependency memory).

## Layout

- `scoreGame(game, context, options)` in `packages/powerscore/src/compose.ts` runs a mode (`src/modes/{classic,blowouts,fantasy}.ts`) made of signals (`src/signals/*`) and boosts (`src/boosts/*`). `src/scorer.ts` keeps the 2.x API as wrappers (`computePowerScore`, `computeGameProgress`).
- Tunables: `src/tunables.ts` (re-exported via `src/constants.ts`). League and sport configs: `src/leagues.ts` (`leagueConfigMap`, `sportTypeConfigMap`). Clock helpers: `src/progress.ts`. Reason text: `src/reasons.ts`, `src/narrate.ts`.
- The extension reaches it through `packages/core/src/scoring.ts` (`toScoringGame` → `scoreLiveGame` → `toLegacyPowerScoreResult`). `chooseSwitchTarget`, `nextClockStall`, `retainSnapshots` and the break/hold logic live in `packages/core/src` (`switchPolicy.ts`, `playBreaks.ts`, `commercialBreaks.ts`, `snapshotHistory.ts`), not in `background.ts`.
- Mode composition: classic mode has `bucketCaps: boostBucketCaps` (moment 20, noHitter 70, context 16 in `tunables.ts`). Blowouts: `classicBlend { kind: 'floor', factor: 0.3 }`, `paysPostseason: false`, `rivals.ordinaryCeiling: 85`. Fantasy: `classicBlend { kind: 'boost', weight: 0.6 }`, `appliesTo` only when the user has an active rostered player.
- Unknown league fallback (3.x): `resolveLeagueConfig` falls back by sport (`defaultLeagueBySport`, soccer → `mls`), else `nba`; v2 always fell back to NBA. This affects npm consumers with their own league ids.

## What the tests do and don't pin

- `tests/classicParity.test.ts` sweeps ~20k games through `scoreGame` with known leagues. It pins the ENGINE only. Core's adapter (`toScoringGame` field mapping, `toLegacyPowerScoreResult`, unknown-league fallbacks, frozen-game legacy fields) is not covered: check by hand.
- `tests/pollingCoupling.test.ts` guards the poll-cadence ↔ history-window invariant (a past incident: count-capped history plus fast polls hid recent events, making excitement self-defeating). Any change to trimming or `historyWindowMs` must keep it.
- `typecheck` runs `tsc --noEmit -p tests`, so tests are typechecked.
- Replay QA lives in `packages/powerscore-tools` (see `replay-harness.md`).

## Calibration seams (where defects have actually lived)

- Signal ceilings deliberately sum past `scoreMaxTotal` (156 → capped 100). Anything that rescales the subtotal interacts with `sensitivityThresholds`, `standbyStreamThreshold` and the post-hoc boosts, all on the unscaled point scale. Monotonicity check: turning a signal off, or any renormalisation, must not move scores for games that signal never contributed to.
- Defects were in mode composition, not in the boost files. For any blend or floor change, score the SAME game with and without the mode's trigger and compare. History: Fantasy's old 0.6/0.4 mix plus "no rostered player → plain Classic" made a game WITH your player score below an identical one without (57 vs 67, late close NBA); `compose.ts` once paid the postseason boost in every mode though the spec drops it from Blowouts. Both are now fixed in code (`paysPostseason: false`, boost-kind blend), so re-verify rather than re-report.
- "Soccer has no overtime" keeps regressing in reason strings. Whenever a reason mentions overtime, check soccer extra time/penalties and hockey's shootout.
- README drift from `constants.ts`/API is the recurring documentation defect; any calibration or API change needs a README pass (it's the migration surface for a published major).
- Verified-correct, not worth re-flagging (2026-10): totals stay in [0, 100] except via manual `gameBoost`; `historyWindowMs` is at least 4× the longest half-life for all six sports; every league's `periodDurationSecs` matches its rules; unknown clock is `null`, not 0:00; NaN win-prob samples are filtered.

## Reason strings

- English-only by design inside the npm package: `scorerTunables.reasons` tokens and inline reasons in the package ("cutting into it", "on an 8-0 run", "best game available") are not in any locale file and not an i18n miss. The package has no i18n runtime and the reason is shown as-is.
- The extension translates the STRUCTURED `breakdown.reasons` keys through `apps/extension/utils/powerScoreReason.ts`; the English round-trip is only the fallback for scores without a breakdown. A new reason key must be mapped there AND translated in all 12 locales (PS3 once shipped 75 en-only keys, producing mixed-language lines like "Gleichstand, Mahomes has the ball").
- Locale-aware pieces that stay split on purpose (e.g. down-and-distance halves in `apiClient.ts`) DO belong in locale JSON.

## Win-probability sources

- Two sources: the scoreboard tracker `packages/core/src/scoreboardWinProbability.ts` (per-play, from `situation.lastPlay.probability` for NFL/NCAAF, persisted to `storage.session` as `scoreboardWinProbHistory`) and the summary line (`winProbHistory` in `background.ts`, in memory, skipped once `summaryStillNeeded` says so). Basketball stays on the summary because `readBoxLeadChanges` rides it.
- `computeWinProbVarianceScore` averages |p − 0.5| over the WHOLE line it's handed (min 5 points, ±5 range), so whichever source wins precedence decides the boost; a short line that starts mid-game scores a different game.
- Fixed before merge (5c28f9bd): `tracker.adopt()` takes a longer summary line only for games the tracker already holds; the gate is `winProbHistory.has(id)` plus "this poll carried a value"; pruning is skipped when `games` is empty. Re-check if either gate changes.
- Still true: `liveExtras` state (`summarySeen`, pregame line, fantasy baselines) is in memory and is NOT reset on a demo toggle while `winProbHistory`/tracker are cleared, so "already seen" flags can outlive the data they gate. Check every new skip-gate against the demo on→off path. "Has scoreboard readings" means "ever had", not "this poll had".
- No win probability exists for NHL or EPL (feed), so the variance boost is silently neutral there.

## `createLiveExtras` (core) is in-memory, per worker

Anything "first seen" (pregame line, fantasy baselines, box lead-change baseline) resets on every worker start, and anything derived from a user setting (fantasy scoring overrides) must re-baseline when the setting changes or it reads as a fresh event. Situation fetches ride `afterFetch`, which also runs on popup refresh, game-boost clicks and demo ticks, so "per poll" counters there count fetches, not polls.

## Snapshot history window

- Scoring reads `recentSnapshots(history, now − getHistoryWindowMsForGame(game))`. Per-sport windows (`sportTypeConfigMap[...].historyWindowMs`): basketball 5 min, baseball/football/softball 12 min, hockey 16 min, soccer 20 min.
- Correction to the old "there is no long-form history" rule: with `prefs.keepFinalGames` on, `retainSnapshots` also keeps a coarse whole-game sample (120 s spacing, thinned to `maxSnapshotsPerGame` = 400). Without it, history is the rolling window. The UI's `coversWholeGame` (`wrapCoverage.ts`) gates charts on that.
- Unit tests that build snapshots at fractions of a game's length fabricate data the runtime can't produce unless `keepFinalGames` is on. This trap once shipped (13 green unit tests gating three charts behind a condition that could never be true).
- History is pruned by `pruneStaleHistory` once a game's newest snapshot is older than `gameEndRetentionMs` (3 days, `apps/extension/utils/gameEndTimes.ts`), and hydrate caps each game at `maxSnapshotsPerGame`.
- `computePowerScore` derives "now" from the newest snapshot it is handed, not wall-clock.
