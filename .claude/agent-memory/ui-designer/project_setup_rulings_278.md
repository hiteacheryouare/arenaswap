---
name: project-setup-rulings-278
description: "Ryan's rulings for the #278 first-open setup redesign (2026-12-26): tour layout, Settings league cards, one smart Skip/Done button, All set crests + confetti"
metadata:
  type: project
---

Ryan answered the #278 review's open questions on 2026-12-26. The review and the before/after shots are in `temporary/onboarding-review/` (REVIEW.md, `sheets/`, `after/`).

- **Layout:** setup matches the tour. Step dots go top-left (`FlowStepper className='pt-5 pb-3'`) on all three numbered steps, Welcome included. Back (solid accent) and Next (solid primary) sit side by side, pinned to the bottom. Titles are `fs-lg`, centred, on every step.
- **League step:** the same cards and switches as Settings → Leagues, from the shared `leagueToggleGroups.tsx`. No off-season line in setup ("Back in March" stays Settings-only).
- **Team step:** Back plus one smart button. It reads Skip (solid blue) until a team or city is picked, then Done (orange). Skip keeps the picks; it never throws them away. City drill-downs use the Settings-style `.setup-header`, and the bottom Back always means back to leagues.
- **All set:** shows the picked team crests in the city-row crest stack, falling back to league logos, and fires the tour's confetti (`celebrate.ts`).
- **Logo rise:** left exactly as it was, replays included, curve unchanged. Don't touch it without asking.
- **Body text:** 13px `fg-secondary small lh-md` in feature rows (`featureRow.tsx`, shared with the Standby guide), not `.setting-explainer`.
- **Buttons:** `--btn-input-gap` is now .25rem in `packages/ui`. Don't add `me-*` to icons inside `.btn`.

**Why:** Ryan wants setup to feel like the tour and Settings, not a separate older flow.

**How to apply:** follow these when touching setup, the Standby guide, or button icons. Ask before reversing any of them. Related: [[reference-cypress-review-harness]]
