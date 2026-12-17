---
name: project-settled-default-rulings
description: Ryan's past rulings on experience defaults (content-aware off, theme dark, groupByLeague off, keepFinal opt-in, multiview hot-only) and which features can't default on
metadata:
  type: project
---

Settled default rulings, gathered during the 2026-12-17 default-settings calibration. Don't relitigate them without new evidence:

- contentAwareSwitching **off for everyone**: Ryan, ef5e3227a on 2026-10-28. Waiting for a break can miss the moment ArenaSwap switched for.
- theme **Dark**: Ryan, #121 on 2026-09-25, pinned by settings.cy.ts "keeps first-run dark". Only the website follows the OS (a separate call, 2026-10-21).
- groupByLeague **off for fresh installs**, on for upgrades: 1545cf97d on 2026-10-01. One list, so the best game isn't buried under league order.
- keepFinalGames is **opt-in** by design (#115).
- multiviewGames **'hot'**: Ryan's call in the Multiview build.
- Can't default on: Standby Stream needs a user-picked tab, and that tab id is session-only. Multiview needs the optional `<all_urls>` prompt and only works on Chrome and Edge.
- finishedTabAction 'free' **unmutes** the tab, so 'keep' is the only safe default.

**Why:** these were explicit calls with reasons, and agents keep re-pitching them.
**How to apply:** check this list before recommending a default change. The 2026-12-17 review is in temporary/defaultSettings/product-specialist.md while that folder exists.

Ryan's calls on 2026-12-17, after the round 2 split (product 10/20, scientist 12/15, analyst 15/15):
- favoriteTeamBonusPoints **12**. The smallest bonus that lets an equally exciting favorite win the switch; costs ~2 pts of top-game time and keeps "stuck on a favorite 20+ behind" near 2%.
- standbyStreamThreshold **15**. The 15–20 band was ~80% close live games and only 8–10% commercial breaks, so 20 didn't buy the break coverage argued for it. The resume-margin fix is still open.
- Standby measures games **without the favorite boost** (`everyGameBelowStandby`): Ryan, 2026-12-17. At 12/15 a blown-out favorite had blocked Standby in ~2/3 of quiet moments; Standby means "nothing is exciting", not "your team isn't playing".
