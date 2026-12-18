---
name: update-time-traps
description: Extension update wipes storage.session (registry + mute ledger); 2.3→3.0 manifest adds no warning permissions; matchOriginAsFallback is Chrome 119 vs a 110 floor
metadata:
  type: project
---

Found 2026-12-07 during the 3.0.0 pre-release review (release 2026-12-19, PR #160 dev→mega).

- Chrome docs: storage.session "is cleared if the extension is disabled, reloaded, updated, and when the browser restarts". `tabRegistry`, `mutedTabIds`, `standbyStreamTabId`, multiview state all live only there (background.ts hydrate ~L1437), and there is no `runtime.onInstalled`/`onUpdateAvailable` handler anywhere. So every store update leaves the non-watched managed tabs muted (the browser keeps mute state, the new worker has an empty ledger) and empties the Tab Registry mid-slate. Same on mega; it is not a 3.0 regression, but 3.0 is the update every user gets.
- Recovery that needs no ledger: `tab.mutedInfo.extensionId === browser.runtime.id` (Chrome; Firefox field exists on MDN, support unverified).
- 2.3→3.0 manifest adds `alarms`, `scripting`, `declarativeNetRequestWithHostAccess` (Chrome/Edge only), plus optional `<all_urls>`/`webNavigation`. Per the Chrome permissions list none of the required ones warn, so no disable-until-accept on update. webNavigation ("Read your browsing history") is optional, asked at runtime.
- `registerContentScripts({ matchOriginAsFallback })` in background.ts allowFrames is Chrome 119+, below the declared 110 floor; Multiview's frame script registration can throw on 110–118.

**Why:** these only show up on a real update, never in tests or a fresh install.
**How to apply:** check any new session-only state against "what does an update do to it", and test upgrades by loading the old build, muting/assigning, then updating in place.
