---
name: card-breathing-room
description: Game card spacing exploration (2026-12-28), Ryan chose C as the base of a dynamic layout; where the mockups, measurements and render scripts are
metadata:
  type: project
---

Ryan asked for more room on dense game cards (2026-12-28). Mockups only: `temporary/card-breathing/` (`report.md`, `shots/`, `src/`). A = spacing only, B = star beside the abbreviation, C = B plus the PowerScore row inside the tab plate. I recommended C on every card. **Ryan's ruling (2026-12-28):** he likes C but wants today's card kept as the starting point. As facts pile up, the card takes on C's changes and shows only the most important facts. The star stays under the name and moves only if needed. C's spacing is right. Team Leaders change: yes. Matchup tab change: no. The follow-up rule is `src/cardPlan.ts` (sheets 10 to 14, `SHEETS=./sheets2.mjs node render.mjs`); Ryan approved it as proposed ("build it") and it was built and committed on dev the same day: `packages/ui/src/components/cardPlan.ts`, `.game-card.is-roomy`.

**Why:** the star is the last row of the tallest column, so it touches the venue line. Spacing alone costs about 23 px per live card, while moving the star pays most of that back.
**How to apply:** change what a busy card shows in `planCard`, never per card. Transient facts must not count toward the three extras. `src/render.mjs` renders any card state in any locale at the real 281 px width, plus the detail panels from real summary data. React's `useSyncExternalStore` needs a server snapshot patched in for SSR. Measure only after `document.fonts.ready`: before that, heights read 2 px off.

Related: [[png-mockup-pipeline]], [[popup-height-budget]]
