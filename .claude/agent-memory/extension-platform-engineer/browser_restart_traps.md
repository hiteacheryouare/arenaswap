---
name: browser-restart-traps
description: Browser restart vs MV3 worker - Firefox event page never starts post-restart without a runtime.onStartup listener; Chrome worker can beat session restore; tab ids recycle; Firefox restores mute, Chrome doesn't
metadata:
  type: project
---

Researched 2026-12-27 for #282 (restore the Tab Registry after a browser restart). Source reading only, not reproduced in a real browser yet.

- Firefox (ext-backgroundPage.js): on APP_STARTUP an event page waits for `sessionstore-windows-restored`, then starts only if it has no persisted listeners or has a `runtime.onStartup` listener. Otherwise it just primes and sleeps until an event fires. background.ts had no onStartup listener as of this date. Once started, restored windows' tabs already exist, lazy ones included.
- Chrome (chrome_process_manager_delegate.cc `OnBrowserCreated`): onStartup goes out when the first browser window object exists, before its restored tabs are inserted. The worker can query tabs mid-restore. Restored tabs fire `tabs.onCreated` (tabs_event_router.cc has no restore exclusion).
- Tab ids are per browser session counters in both browsers. After a restart an old id can belong to a different tab, so an id that still exists doesn't prove it's the same tab. Check the URL.
- Deferred restored tabs still report their real URL. Chrome: `url` = last committed, `status: 'unloaded'`, `discarded: false`. Firefox lazy tab: `url` comes from session store (about:blank only if it has none), and `discarded: true`.
- Mute: Firefox SessionStore restores `muted` + `muteReason`, so `mutedInfo.extensionId` still names us. Chrome's session code has no mute at all, so tabs come back unmuted.
- Firefox storage.session lives in a WeakMap keyed by the Extension object, so updates and reloads wipe it there too (MDN only documents restart and disable).
- Testing a restart in Firefox needs an installed build. A temporary about:debugging add-on is gone after a restart.

**Why:** none of this shows up in jest. A restart path built on Chrome intuition fails silently on Firefox.
**How to apply:** any state that must survive a restart needs a storage.local mirror, a session-storage sentinel to detect the wipe, URL-verified matching, and an onStartup listener. See [[update-time-traps]].
