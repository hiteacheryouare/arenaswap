---
name: review-firefox-multiview-map
description: Firefox Multiview (#270) relay + tiled-window fallback, the seams where it breaks, and why its background glue is invisible to Jest/Cypress
metadata:
  type: project
---

Firefox Multiview (reviewed 2026-12-28, uncommitted on dev then): the page relays each game tab's `<video>` over local WebRTC (`entrypoints/multiview/relayLinks.ts`, `entrypoints/multiviewRelay.ts`). If any box reports `'protected'` (EME), `utils/multiviewTiling.ts` moves every boxed tab into its own popup laid out like the grid.

**Where it breaks:**
- The tiles record lived only in `storage.session`, so an extension update or a browser restart strands the popups. Check where the record is persisted.
- The anchor (Multiview) tab counts as "on Multiview", so if the user clicks that window the tiles drop behind it and never come back. Every new tile window steals focus and fires `tabs.onActivated`, which resets `lastSwitchTime` for registry tabs.
- `raise()` lacks the `prefs.enabled` re-check that `landOnTab` has (boss race).
- The relay is top-frame only, and only `'protected'` falls back to tiling.
- `optional_host_permissions` is Firefox 128+, but the floor is 121 (MDN BCD).

**Test blind spot:** Jest and Cypress both define `import.meta.env.FIREFOX` as `false`, so every Firefox branch in `background.ts` and `useRelayedBoxes` is untested unless a FIREFOX=true project exists. Don't count the controller tests as coverage of the glue.

**How to apply:** for any later Firefox Multiview change, check these seams first and grep for a FIREFOX=true Jest project before crediting tests. See [[project-extension-runtime-footguns]], [[project-platform-floor]].
