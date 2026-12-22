---
name: project-popup-banner-slots
description: Main-list banner cap agreed with ui-designer 2026-12-22 — 2 optional slots by precedence, status lines and errors outside the cap, no refill after ✕
metadata:
  type: project
---

Ryan asked (2026-12-22, #297 branch) for at most two non-critical banners above the game list. product-specialist and ui-designer agreed:

- **Critical, always shown, outside the cap:** load error (danger), Standby Stream and held switch (info status lines). Rule: danger/info `.popup-notice` report what is true; primary/secondary are asks.
- **Optional, max 2, in precedence order:** tab suggestions → release notes → review prompt → pro tip. The pro tip counts.
- A banner that loses is hidden for this open only and is never marked seen.
- Screen order stays as in the DOM: error, suggestions, release notes, review, Standby, held, pro tip, games. Status lines sit below the cards so one that appears live doesn't move a ✕ or link under the fan's cursor.
- Slots lock when the list settles. A slot freed by ✕ or a link click stays empty for the rest of the open. A late arrival fills only a slot that was never used, and never pushes one out.

Code: `apps/extension/utils/bannerSlots.ts` + `entrypoints/popup/useBannerSlots.ts`. A new optional banner must join `optionalBannerPrecedence`.
