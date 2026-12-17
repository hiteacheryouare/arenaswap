---
name: defaults-propagation
description: A changed pref default reaches only missing keys (every save writes the full object); hard-coded normalizer fallbacks; 'free' finished-tab action unmutes the tab
metadata:
  type: project
---

Found 2026-12-17 during the default-settings calibration (temporary/defaultSettings/).

- Every prefs write stores the whole normalized object (`prefsPayload` → `normalizeUserPreferences`), and onboarding saves, so a default is frozen into storage at a user's first save. A new default reaches only new installs, fresh profiles, and keys missing from storage. No "touched" tracking exists, so a migration can't tell untouched from chosen.
- Keys added after the last store release reach every upgrader through the default until the release that adds them ships (for 3.0 that was 2026-12-19). Check `git show origin/mega:packages/core/src/constants.ts` for which keys the store build writes.
- Missing-key fallbacks that ignore `createDefaultUserPreferences`: `groupByLeague` → true, `enabledLeagues` → all leagues, `finishedTabAction`/`theme`/`multiviewGames`/`scoringMode` hard-coded in their normalizers.
- `finishedTabAction: 'free'` drops the tab from the registry, and the next mute sync puts it in `releasedTabIds` and unmutes it, so a background postgame stream starts playing audio. Found by reading the code; not run; no test covers it.
- A device still on the old version strips new keys from the synced `prefs` item when it saves during a rollout.

**Why:** the question "will changing this default reach anyone?" comes up whenever defaults are tuned.
**How to apply:** when a default changes, also change the normalizer fallback, and ask whether the key already exists in the store build. See [[update-time-traps]].
