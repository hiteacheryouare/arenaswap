---
name: background-test-poll-advance
description: In background.test.ts, advancing fake timers by pollIntervalMs after startup may not reach the next league poll; advance by pollMaxEagerMs to be sure a rescore happens
metadata:
  type: reference
---

Hit on 2026-12-21 writing the rivalry pair-map rebuild test (#269).

- Startup scores once. The next per-league tick is scheduled on the eager cadence (12–25 s), so `jest.advanceTimersByTime(pollIntervalMs + 2000)` can land before it. GET_STATE (without `forceRefresh`) returns `currentScores` from the last poll, so a test of "state X changed, the next score reflects it" silently reads the old score.
- Advance by `pollMaxEagerMs + 2000` and `drain(12)` before GET_STATE.
- The harness's sync `get` mock ignores the defaults it is given and returns one fixed object (now `{ prefs, ...options.storedSync }`). Any new sync item a worker test needs goes in `storedSync`. Top-level `browser.storage.onChanged` handlers are collected in `onStorageChangedHandlers`.
- Mutation-check a "rebuilds on change" test by removing the handler call; it should fail.

**Why:** the wrong advance made a correct implementation look broken (and could equally make a broken one look correct).
**How to apply:** any worker test that asserts on a second scoring pass. See [[mv3-worker-lifecycle]] in the reference folder.
