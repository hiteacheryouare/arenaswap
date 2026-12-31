---
name: restore-hold-traps
description: Tab restore can stay pending past boot (sessionAlive unset until every league answered); private tabs only in storage.session; Firefox pinned tab moves are ignored silently; own switches also fire onActivated
metadata:
  type: project
---

Learned fixing the 3.1.0 release review (2026-12-31). Checked in Jest and against reviewers' reading of Firefox source, not in a real browser.

- `sessionAlive` unset no longer means "first worker of the session". While a remembered game's league has not answered, it stays unset and later workers retry, with a live registry and Multiview already in session storage. Anything keyed on "session was wiped" must cope with that.
- `tabMemory` on disk is current tabs merged with the held ones. A write that skips `withHeldTabs` erases tabs that are still waiting.
- Private tabs never go to `storage.local`, including inside nested state (Multiview's stored boxes carry stream URLs). The full tiles record lives in session, a redacted copy in local.
- Firefox resolves `tabs.move` even when it ignored the move (an unpinned tab ahead of pinned ones), and drops the pin when a tab changes window. Check `windowId` afterwards.
- `tabs.onActivated` fires for our own switches too, so "the fan moved" logic must record the target tab before calling `tabs.update`.

**Why:** each one failed silently, and the happy-path tests passed.
**How to apply:** any change to tab memory, restore, tiling or since-you-left bookkeeping. See [[browser-restart-traps]] and [[firefox-window-tiling]].
