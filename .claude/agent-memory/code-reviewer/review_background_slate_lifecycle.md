---
name: background-slate-lifecycle
description: refreshSlate runs on every worker start (never on a timer) and costs one ESPN request per Eastern day per league; only tickLeague polls, two empty polls walk a league quiet, guideSlateAt is the Guide's only throttle
metadata:
  type: project
---

Rewritten 2026-12-06; full detail in `.agents/agents/extension-platform-engineer/reference/polling-and-slate.md`.

Non-demo polling is per league (`startLeaguePolling` → `scheduleLeagueTick` → `tickLeague`). `refreshSlate()` (the only caller passing `includeUpcoming: true`) runs at worker startup (awaited before `startLeaguePolling()`) and in `UPDATE_PREFS`, never on a timer. Startup is not rare: the worker restarts whenever idle (keep-awake only holds it while a league is due within 5 min).

**How to apply:**
- A window is a list of Eastern days, one ESPN request each (`buildDayWindowKeys`; every ranged `dates=` 400s). `refreshSlate` costs about `(upcomingGamesDays + 3)` requests per league (default 7, max 14), paced by the 16-token / 10-per-second bucket and a pool of 6 in `packages/sideline/src/requestPool.ts`. `dayCache` is module-scope and dies with the worker; today is never cached.
- For anything that must survive across polls ask: is it populated only by `refreshSlate` (then it's a snapshot from worker start)? Does `tickLeague` re-derive it, or does it fall into the carried `otherGames`?
- **`pollDormantThresholdPolls` is 2.** Two consecutive polls with nothing live is the whole budget, so any path that hands `tickLeague` a stale or empty live board walks the league to the dormant cadence. "Briefly stale live data" is not cosmetic here.
- A failed poll never changes a league's mode, and the mode tracker starts empty on every start, so a league failing from startup stays eager. `computeRetryDelayMs` caps backoff at the league's normal interval (`pollMaxEagerMs` 25 s for eager-with-nothing-live): a cold-start IP shed gets almost no backoff. Check failure-cadence changes against "failing since startup". A hebetudinous schedule expires after 6 h and the lookahead only runs after a success.
- Request timeouts (`AbortSignal.timeout`) start at `fetch()` after `takeRequestSlot` and are per underlying request; a late joiner to a `dayRequests` dedup entry inherits the remaining budget.
- **The Guide's only throttle is `guideSlateAt` + `guideSlateTtlMs`** (`apps/extension/utils/slateMerge.ts`; `guideSlateHoldMs` 10 min full / 60 s after a refusal, `guideRetryAfter` for no-write refusals; only `force` skips them). The Guide calls `GET_GUIDE_SLATE` on every `SCORES_UPDATED`, so skipping the stamp makes a refetch loop that drains the shared bucket. Still open: no in-flight dedup across concurrent wide fetches.
- The fan-out `tick()` now carries a refused league's live games (`heldLive` + `freshGameIds`, PR #208). Still check any new `games = [...]` rebuild for the same id mask: the `UPDATE_PREFS` rebuilds were noted without one (a game that went live after the slate, in a league refused during that `refreshSlate`, could show twice, live and pre). Re-verify before reporting; `upcomingGames` is never pruned when a game goes live.
- Any new per-league or per-day in-memory cache in `packages/core` must be checked against the worker lifetime before its comment is believed.
