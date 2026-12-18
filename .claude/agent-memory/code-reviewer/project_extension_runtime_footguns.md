---
name: project-extension-runtime-footguns
description: Recurring risk areas in the ArenaSwap MV3 background worker: session-storage growth, in-memory state, the mute ledger, prefs.enabled paths, timer chains, worker-safe imports
metadata:
  type: project
---

Rewritten 2026-12-06. Full detail lives in `.agents/agents/extension-platform-engineer/reference/mv3-worker-lifecycle.md`; this is the review checklist.

The MV3 worker is stopped ~30 s after its last event or extension API call, so every in-memory fact either has a `storage.session` mirror or is a bug. Several rounds of fixes (tab-mute ledger, closed-tab reconciliation, pending-switch re-validation) exist because of this.

**How to apply:**
- Keep-awake exists: `apps/extension/utils/keepAwake.ts` heartbeats `runtime.getPlatformInfo()` every 20 s while a league is due within 5 min and sets an `arenaswap-wake` alarm; `alarms` is in the manifest. The old finding "no `browser.alarms` anywhere" is closed.
- History: `retainSnapshots` caps at 400 snapshots per game, hydrate re-caps and calls `pruneStaleHistory` (3 days). `persistHistoryToSession()` still serialises BOTH maps in full when something changed. Check retention math before approving a window or cap increase (`storage.session` is 1 MB before Chrome 112).
- `computePowerScore` derives "now" from the newest snapshot it is handed, so stale hydrated history is scored as current.
- `mutedTabIds` is a ledger of tabs ArenaSwap muted. Anything changing which tabs are managed must go through `syncManagedTabMuteState(prefs.enabled)` or a tab is stranded muted.
- `prefs.enabled` reaches the worker by three paths: `UPDATE_PREFS`, the `GET_STATE` reload (`loadStoredUserPreferences`), and the `stateReady` load on every start. State that must clear "when switching is turned back on" and clears in one path goes stale via the others. The boss hush now clears inside the sync (`bossMode.release()` when `enabled`). `afterFetch` mutes every poll even while paused (intended for the boss hush).
- `landOnTab` re-checks `prefs.enabled` right before `tabs.update`, and `executeSwitch` passes `prefs.enabled` to the sync; the old "pause mid-flight still gets one switch" finding is fixed.
- Timer chains: `scheduleLeagueTick` (one timer per league in a Map, clear before set) is the right shape. The win-probability poller was the wrong shape and is fixed with `winProbGeneration`. For any new self-rescheduling loop check that stopping works mid-await.
- `games`, `slateShedLeagues`, `leagueLastGoodAt`, `createLiveExtras` state and `winProbHistory` are in memory only. `BackgroundStateSchema` parses the broadcast MESSAGE, not storage: don't credit a schema round-trip test (`packages/core/tests/persistedState.test.ts`) as proof something survives a restart; grep for the `storage.session.set` that would write it.
- Worker-safe colour imports: `apps/extension/utils/crestColors.ts` must import `@arenaswap/chromatic/colorMath` and `/crestColor` only; the package root and `/colorUtils` read `localStorage` at import (try/catch-guarded, so a slip costs bundle size, not a crash). Nothing enforces it. Other worker-reachable ui imports: `weatherUtils`, `useDocumentTheme`, type-only `scoringModeMeta`.
