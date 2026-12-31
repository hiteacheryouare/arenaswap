---
name: firefox-window-tiling
description: Firefox 162 macOS window facts from tiled Multiview (bounds, onRemoved signals, z-order, getLastFocused ignores windowTypes, session restore of popups, covered-window capture)
metadata:
  type: reference
---

Measured 2026-12-28 in headed Firefox 162 on macOS while building the tiled-window fallback for protected (EME) Multiview (`utils/multiviewTiling.ts`, harness `temporary/firefox-multiview/exp-tiling.mjs`).

- `windows.create({ tabId, type: 'popup', left, top, width, height })` lands on exactly the bounds asked for (0 px delta on all 4 tiles) when they sit inside the screen. Moving a playing ClearKey tab into a popup keeps it playing and keeps its audio.
- Moving a popup's only tab out (`tabs.move` or `windows.create({ tabId })`) closes the popup with **no** `tabs.onRemoved`. Closing the popup itself (`windows.remove` or the user) fires `tabs.onRemoved` with `isWindowClosing: true`. That's how a user closing a tile is told apart from our own re-homing.
- `windows.update({ focused: true })` does not raise a window on macOS. Only a newly created window opens on top, so "raise the tiles" means re-homing each tab into a new popup.
- A full-screen `screencapture` while Ryan works shows his foreground app, not the test Firefox, and leaks his screen. Capture only the test browser's windows: `screencapture -x -o -l <CGWindowID>` works even for covered windows. `temporary/firefox-multiview/winshot.mjs` lists them via CGWindowListCopyWindowInfo and composites them by bounds. ClearKey video shows in that capture.
- `windows.getLastFocused({ windowTypes: ['normal'] })` ignores `windowTypes` in Firefox and returned a tile popup, so tabs "gathered" into it. Pick a normal window from `windows.getAll({ windowTypes: ['normal'] })` instead (getAll does honour it).
- `tabs.move(id, { index: 999 })` past the end of a window clamps to the last slot; it doesn't throw.
- A normal quit (`Services.startup.quit(eAttemptQuit)`) with tiles up: session restore (`browser.startup.page` 3) brings each tile back as its own window at its old bounds, with new tab and window ids. A temporary add-on reinstalled with `keepStorageOnUninstall` + `keepUuidOnUninstall` still sees its `storage.local`, so the tiles record can find them by URL.
- Muting a game tab does not silence the audio its `mozCaptureStream` relay carries (featured box RMS 0.087 with every game tab muted).
- A `<video>` whose src never answers holds the page's load event, so BiDi `browsingContext.navigate` with `wait: 'complete'` hangs. Use `wait: 'interactive'` for such fixtures.
- Demo-mode games come and go, so the protected game isn't always boxed. The harness swaps the EME tab onto a boxed game.

**Why:** these cost real runs to learn, and the screenshot one is a privacy trap.
**How to apply:** any Firefox window or tab-moving work, and any real-browser screenshot taken on Ryan's Mac.

Related: [[per-browser-build-split]], [[browser-restart-traps]]
