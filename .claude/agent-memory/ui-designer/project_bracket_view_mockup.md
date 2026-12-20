---
name: bracket-view-mockup
description: Issue #287 bracket view: Ryan's design rulings (2026-12-20), where the mockup and the built popup code live
metadata:
  type: project
---

Built and committed to dev in b8cc8ef61 (the temporary/ mockup was deleted after approval). Code: `apps/extension/entrypoints/popup/components/bracket/`, geometry in `apps/extension/utils/bracketLayout.ts`, hero button in `packages/ui/src/components/heroBracketButton.tsx`.

Ryan's rulings, 2026-12-20 (approved "as shown"):
- The bracket is its own popup view with the usual view slide; tapping a matchup opens that game's detail.
- Apple-style draggable round window. Opens on the game's round plus the next. Widest window is every round with no scores; 3+ rounds use abbreviations.
- Hero button: the round-name line at the bottom of BOTH heroes becomes the button (the live hero's round name moves from top to bottom). The at-bat panel's dark see-through plate, not Apple's light glass. The bar also gets an icon button, shown only once the hero scrolls away.
- March Madness: region picker on the real `DetailTabs` strip; First Four shown inside the R1 slot ("TEX / XAV"). CFP header uses the NCAA logo.
- Favorites get the list star; winners bold, losers dimmed; series use SeriesDots; pro seeds come from standings.
- Bowl labels keep a leading sponsor but drop "Presented by …" and "Classic" ("Vrbo Fiesta Bowl", "Rose Bowl").
- Glyph `bi-diagram-2` turned 90° (no bracket glyph in bootstrap-icons 1.13.2).

**Why:** the round window is a new control, so Ryan asked to see it before the build.
**How to apply:** don't re-litigate these; anything new on this screen goes back to Ryan. Related: [[popup-height-budget]]
