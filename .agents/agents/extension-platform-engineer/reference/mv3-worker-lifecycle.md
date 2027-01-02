# MV3 Background Worker: Lifecycle, State and Timer Footguns

Verified against `apps/extension/entrypoints/background.ts` and `apps/extension/utils/keepAwake.ts` on 2026-12-06.

The MV3 service worker is stopped ~30 s after its last event or extension API call, and every `setTimeout`/`setInterval` goes with it. So every piece of in-memory state either has a `storage.session` mirror or is a bug waiting to happen.

## Keeping the worker alive (shipped)

- `apps/extension/utils/keepAwake.ts` (`createKeepAwake`): a `browser.runtime.getPlatformInfo()` heartbeat every 20 s counts as an extension API call and resets the idle timer (Chrome 110+, Firefox 121+; measured on Chrome 155 / Firefox 158). It runs only while a league is due within `keepAwakeHorizonMs` (5 min) or the worker is busy, plus an `arenaswap-wake` alarm set for the next due time, cleared when nothing is due.
- The manifest has the `alarms` permission (`wxt.config.ts`), and `background.ts` registers a no-op `browser.alarms.onAlarm` listener so the alarm wakes the worker. The old claim "no `browser.alarms` anywhere, so the 2–3 min dormant timers are unreliable" is no longer true.
- A game playing on DVR runs a 5 s beat (`dvrTimer` in `background.ts`) that also keeps the worker awake. It reads the game tab's video with `scripting.executeScript` (`utils/dvrFollower.ts`), and keeps going for 2 h after a pause so pressing play on the page is noticed. The place in the game is stored as an anchor, never as a counter, so a stopped worker loses nothing.
- Startup is not rare: `stateReady.then(...)` at the top of `defineBackground` re-runs `refreshSlate()` → `startLeaguePolling()` on every worker start, and nothing reaches the popup until the slate sweep finishes.

## State that is in memory only (a restart loses it)

- `games`, `slateShedLeagues`, `leagueLastGoodAt`, `createLiveExtras` state, the summary win-probability line (`winProbHistory`; the scoreboard tracker's history IS persisted), the poll mode tracker, `dayCache`. A restart loses them together and the startup fan-out rebuilds them, so they stay mutually consistent.
- `BackgroundStateSchema` parses the `GET_STATE`/`SCORES_UPDATED` MESSAGE, not storage. Don't credit a schema round-trip test (`packages/core/tests/persistedState.test.ts`) as proof something survives a restart; grep for the `storage.session.set` that would write it.
- Mirrored to `storage.session`: `tabRegistry`, `standbyStreamTabId`, `lastSwitchTime`, `mutedTabIds`, `bossHushed`, the multiview state, `gameBoosts`, `scoreHistory`, `powerScoreHistory`, `scoreboardWinProbHistory`.
- History lifecycle (changed since the first audit): `retainSnapshots` trims per game and caps at `maxSnapshotsPerGame` (400); hydrate re-caps per game and calls `pruneStaleHistory` (drops a game once its newest snapshot is older than `gameEndRetentionMs`, 3 days). `persistHistoryToSession()` still serialises BOTH maps in full, but only when `changedLeagueId === null`, fresh games arrived, or something was pruned. Check retention math before approving a window or cap increase: it multiplies a serialisation cost and pushes toward the `storage.session` quota (1 MB before Chrome 112, 10 MB after; floor is Chrome 110).
- Old claims now false: "history never evicted for finished games" and "hydrate has no Game so per-sport windows don't survive a restart".

## Mute ledger and `prefs.enabled`

- `mutedTabIds` is a ledger of tabs ArenaSwap muted, mirrored to session storage. Anything that changes which tabs are managed (registry, standby tab, `standbyStreamEnabled`, master toggle) must go through `syncManagedTabMuteState(prefs.enabled)` or it strands a user's tab silently muted.
- `syncManagedTabMuteState(enabled)` calls `bossMode.release()` when `enabled` is true, so the boss hush clears inside the sync (the fix for the old `bossHushed` bug where hushed + enabled:true after a restart muted the watched tab while switching ran). The boss logic lives in `apps/extension/utils/bossMode.ts` (`createBossMode`, `bossHushedKey = 'bossHushed'`).
- `prefs.enabled` still reaches the worker by three paths: the `UPDATE_PREFS` handler, the `GET_STATE` reload (`loadStoredUserPreferences`, recovery for a popup that persisted and closed before sending), and the `stateReady` load on every worker start. Any state that must clear "when the user turns switching back on" and is cleared in only one of them goes stale via the others; put such a clear inside the sync.
- `afterFetch` calls the mute sync every poll even while paused, so a "keep muted" rule re-mutes a tab the user unmuted by hand (Ryan confirmed this is intended for the boss hush).
- Mid-flight pause (fixed): `landOnTab` re-checks `prefs.enabled` right before `tabs.update`, and `executeSwitch` passes `prefs.enabled` to the sync. The old finding (a boss press during the 3–4 awaits still got one switch) no longer applies. The repro recipe if you want to re-prove it: in `backgroundSession.test.ts`, have the `tabsQuery` mock fire `onCommandHandler('boss-button')` on the 2nd `{}` query of a poll.

## Timer-chain discipline

- Recurring MV3 bug shape: a self-rescheduling `setTimeout` loop that can't be stopped mid-await. `scheduleLeagueTick` keeps one timer per league in a `Map` and clears before setting, so concurrent rescheduling can't make two chains. The win-probability poller was the wrong version (its `run()` overwrote `winProbTimer` after an `await`, orphaning a second chain when demo mode toggled mid-sweep) and is fixed with `winProbGeneration` (bump on stop/start, `if (generation !== winProbGeneration) return` after the await).
- For any new loop in the worker: make sure stopping is possible mid-await (generation counter or `stopped` flag) and compare against `scheduleLeagueTick`.
- The popup re-renders on pushed `SCORES_UPDATED` messages (SWR `mutate`), with each league on its own stagger inside a 15 s `pollIntervalMs`. A `useEffect` whose deps include an inline parent callback can restart its timer at unpredictable moments.

## Worker-safe imports

- Colour code lives in `packages/chromatic` (source package, exports map, no build). The worker graph reaches it only through `apps/extension/utils/crestColors.ts`, which imports the `/colorMath` and `/crestColor` subpaths. The package root and `/colorUtils` pull in `logoTint` + `logoSwitchColor`, which read `localStorage` at import (guarded with `globalThis.localStorage?.` in try/catch, so a slip costs bundle weight, not a crash). Nothing enforces it.
- Other worker-reachable ui imports: `weatherUtils` (holidayDecorations), `useDocumentTheme` (theme), a type-only `scoringModeMeta` (powerScoreReason).
- `team.color` is no longer API-only: `crestColors.ts` paints a crest-sampled colour into `team.color` inside `fetchFilteredGames`, which all four background fetch paths share (demo mode and the docs site are not painted). `sampleCrestColor` has no jest coverage (no `OffscreenCanvas`); a failed read retries after `retryAfterMs` (5 min).

## Multiview and hidden tabs

- Chrome never loads video in a tab that was never shown, and muted video pauses when the tab is hidden. Account for this before changing mute or Multiview logic (carried over from the project's own memory notes, not re-measured here).
