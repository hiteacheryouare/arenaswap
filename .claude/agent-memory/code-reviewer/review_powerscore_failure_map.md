---
name: review-powerscore-failure-map
description: Where packages/powerscore breaks: core adapter, mode blends, in-memory liveExtras, reason-key locale parity, win-probability sources, soccer "overtime" strings, README drift
metadata:
  type: project
---

Rewritten 2026-12-06 (full detail: `.agents/agents/powerscore-scientist/reference/engine-layout-and-failure-map.md`). Check these first on any scorer diff. PowerScore is a published npm package; its guards are its jest suite and the 20k-game `tests/classicParity.test.ts` sweep.

**How to apply:**
- Layout: `scoreGame` in `src/compose.ts` runs a mode (`src/modes`) of signals and boosts; `src/scorer.ts` keeps the 2.x wrappers. The extension reaches it via `packages/core/src/scoring.ts` (`toScoringGame` → `scoreLiveGame` → `toLegacyPowerScoreResult`).
- The parity sweep pins the ENGINE only (it calls `scoreGame` directly). Core's adapter field mapping, `toLegacyPowerScoreResult`, unknown-league fallbacks and frozen-game legacy fields are untested by it: check by hand.
- Reasons: the popup translates structured `breakdown.reasons` keys through `apps/extension/utils/powerScoreReason.ts`. A new reason key must be mapped there AND translated in all 12 locales (PS3 once shipped 75 en-only keys). The package's own English `reason` strings are English-only by design ([[project-powerscore-reason-strings]]).
- Mode blends are where the math goes wrong, not the boost files. For any blend or floor change, score the same game with and without the mode's trigger. (Fixed, don't re-report: Fantasy's old mix scored a game WITH your player below one without; `compose.ts` paid postseason in Blowouts, now `paysPostseason: false`.)
- `createLiveExtras` (core) is in memory per worker: "first seen" state resets on every start, and state derived from a user setting must re-baseline when the setting changes. Situation fetches ride `afterFetch`, which also runs on popup refresh, boost clicks and demo ticks, so "per poll" counters count fetches.
- Win probability has two sources (scoreboard tracker, persisted; summary line, in memory). Whichever wins precedence decides the variance boost; `tracker.adopt()` takes a longer summary line only for games the tracker holds; `liveExtras` flags aren't reset on a demo toggle while the tracker and `winProbHistory` are; "has scoreboard readings" means "ever had". Basketball stays on the summary (`readBoxLeadChanges`). No WP exists for NHL or EPL.
- Unknown league fallback (3.x): by sport (soccer → `mls`), else `nba`; v2 always used NBA.
- "Soccer has no overtime" keeps regressing in reason strings: check soccer extra time/penalties and hockey's shootout.
- README drift from `constants.ts`/API is the recurring documentation defect (the README is the migration surface for a published major).
- Popup scores pass through `normalizeScores` → `normalizeBreakdown` (core `typeGuards.ts`) via `BackgroundStateSchema`, which WHITELISTS breakdown fields. A new `ScoreBreakdown`/`LiveScore` field is silently dropped unless added there; Cypress component specs mount `breakdown` directly and never see the drop. Found 2026-12-17: `rivalry` (and `totalWithoutFavorite`) stripped on 3.0.0.
- Engine robustness (2026-12-17): a 200k-input random fuzz of `scoreGame` over all leagues/modes (NaN/Infinity clocks, missing fields, odd series/lines) produced no throw, NaN or total outside 0–100 without `gameBoost`. Hunt semantics, not range, next time. Production and the replay harness both append the current poll's snapshot AFTER scoring (history lags a poll), consistently.
- Fixed and verified, don't re-flag: unknown clock is `null`; NaN win-prob samples are filtered; tests are typechecked (`tsc --noEmit -p tests`). Verified correct: totals stay in [0, 100] except via manual `gameBoost`; `historyWindowMs` ≥ 4x the longest half-life for all six sports; every league's `periodDurationSecs` matches its rules.

See [[project-powerscore-reason-strings]], [[project-review-failure-map]], [[history-window-footgun]], [[review-powerscore-replay-harness]].
