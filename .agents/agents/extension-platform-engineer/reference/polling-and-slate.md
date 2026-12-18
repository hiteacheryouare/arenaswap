# Polling, Slate Refresh and ESPN Request Budget

Verified 2026-12-06 against `apps/extension/entrypoints/background.ts`, `packages/core/src/{pollCadence,pollModeTracker,pollBackoff,pollIntervalComputer}.ts` and `packages/sideline/src/{apiClient,dayWindow,requestPool,endpoints}.ts`.

## Who polls what

- Non-demo polling is per league: `startLeaguePolling` → `scheduleLeagueTick` → `tickLeague`, with the next wake handed to `keepAwake` (see `mv3-worker-lifecycle.md`). The whole-slate fan-out `tick()`/`refreshScores` runs at worker startup and on a popup `forceRefresh`/`fetchState(true)` (closing settings, the refresh button, onboarding finish, `GET_STATE` with an empty list).
- `refreshSlate()` (the only caller passing `includeUpcoming: true`) runs at startup (`await refreshSlate()` before `startLeaguePolling()`) and inside the `UPDATE_PREFS` handler. It is never on a timer.
- Poll constants now live in `packages/core/src/pollCadence.ts` and are re-exported by `constants.ts` (`export * from './pollCadence'`): `pollMinEagerMs` 12 s, `pollMaxEagerMs` 25 s, `pollIntermissionMs` 40 s, `pollDormantThresholdPolls` 2, `pollDormantMinMs` 120 s, `pollLookaheadTtlMs` 6 h. The old duplicate-constant trap (the same three declared in `constants.ts` and `pollIntervalComputer.ts`) is gone.

## ESPN request budget

- Every ranged `dates=` form 400s in all 31 leagues; only a single `dates=YYYYMMDD` answers (`dayWindow.ts` quirk comment). A window is therefore a list of US-Eastern days, one request each (`buildDayWindowKeys`); the feed files by Eastern date, not UTC.
- `refreshSlate` costs about `(upcomingGamesDays + 3)` requests per league. Default `upcomingGamesDays` is 7, max 14 (`packages/core/src/preferences.ts`). The earlier "~310 at defaults" was an estimate from when the league count differed; recount before quoting it.
- Throttling lives in `packages/sideline/src/requestPool.ts`: a 16-token burst / 10-per-second sustained bucket (`espnBurstCapacity`, `espnSustainedPerSecond`) and a concurrency pool of 6 (`espnRequestPoolSize`). ESPN sheds load by recent request volume from an IP and answers 403 to whatever it drops (16 at once all 200, 24 at once lost four, the same size passed cleanly a minute later).
- Requests carry `AbortSignal.timeout` (`requestSignal()` in `endpoints.ts`), starting at `fetch()` after `takeRequestSlot`, per underlying request. A caller joining a `dayRequests` dedup entry late inherits the remaining budget. Non-today days fall back to the in-memory `dayCache` (module scope, keyed `league:day`, dies with the worker); today is never cached (TTL 0).

## Failure and mode behaviour (still open design traits, not regressions)

- `pollDormantThresholdPolls` is 2: two consecutive polls with nothing live walk a league to the dormant cadence. Any path that hands `tickLeague` a stale or empty live board, even for a minute, can park a league while games are on. Weigh "briefly stale live data" findings accordingly.
- A failed poll never changes a league's mode (`recordPollResult` runs only on success) and the mode tracker starts empty on every worker start. A league failing FROM a worker start is stuck eager for the whole outage. `computeRetryDelayMs` caps backoff at the league's normal interval (`min(normalMs, base·2^(n−1) + jitter)`), so for eager-with-nothing-live the cap is `pollMaxEagerMs` (25 s): a cold-start IP shed gets almost no backoff. Check any change to failure cadence against "failing since startup".
- A hebetudinous (asleep) schedule expires after `pollLookaheadTtlMs` (6 h) and the lookahead only runs after a success, so a long outage drifts an asleep league back to dormant.
- Any new per-league or per-day in-memory cache in `packages/core` must be checked against the worker lifetime before its comment is believed. (2026-09-15 moved team marks out of a module-scope `let` into `storage.local` for exactly this; the day cache reintroduced the pattern a commit later.)

## The Guide's wide fetch

- Its only throttle is `guideSlateAt` + `guideSlateTtlMs` (`apps/extension/utils/slateMerge.ts`), with `guideSlateHoldMs` (10 min full / 60 s after any refusal) and `guideRetryAfter` for no-write refusals; only `force` (Guide Retry/Refresh) skips them. `guideSlateAt !== 0` also gates `mergeGuideSlate`.
- The Guide page calls `GET_GUIDE_SLATE` on EVERY `SCORES_UPDATED`, and `afterFetch` broadcasts after every league tick, failed ticks included. A change that skips stamping `guideSlateAt` turns an open Guide into a refetch loop that drains the bucket the live polls share and feeds ESPN's volume-based 403s (PR #205 did exactly this once).
- Still open: no in-flight dedup, so broadcasts during one slow cold wide fetch each start another (`dayRequests` only dedups the same league-day).

## Refused leagues and slate carry

- `slateShedLeagues` tracks leagues ESPN refused. The fan-out `tick()` now carries a refused league's live games (`heldLive`, ids added to `freshGameIds`; PR #208). Still check any new `games = [...]` rebuild for the same id mask: the `UPDATE_PREFS` rebuilds (`games = [...games.filter(in), ...upcomingGames, ...]`) were noted without an id mask (a game that went live after the slate, in a league refused during that `refreshSlate`, shows twice until the league answers). Re-verify before relying on it.
- `upcomingGames` is never pruned when a game goes live (each caller filters it by fresh ids).
- `absorbFinalGames` and the poll's own live window restore today's finals and kickoffs, which makes `fetchLeagueGames` tolerate a failed TODAY on a wide window.
