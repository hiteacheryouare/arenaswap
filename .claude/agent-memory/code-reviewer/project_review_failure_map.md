---
name: project-review-failure-map
description: Where ArenaSwap bugs actually live: ESPN payload parsing, PowerScore calibration coupling, synthetic DnD tests, team-colour card seams, and the tooling that already gates style/types
metadata:
  type: project
---

Rewritten 2026-12-06. Items that were fixed are marked closed so they aren't re-raised.

**How to apply:**
- **ESPN payload parsing (`packages/sideline/src/espnSchemas.ts`, `scoreboardEvent.ts`, `apiClient.ts`) is the top seam.** ESPN varies types per sport and per endpoint (numbers vs quoted strings) and sends `null` for absent objects. A zod field that is `.optional()` but not null-tolerant turns a cosmetic quirk into a dropped event, because a failed `safeParse` discards the whole row. Always ask "does this field failing delete a live game?" Verify by running the schema against a crafted payload with the repo's own zod (takes 30 s). Zod strip mode silently deletes undeclared fields.
- **PowerScore calibration is coupled to consumers.** Signal ceilings sum past `scoreMaxTotal` (156 → capped 100). Rescaling the subtotal interacts with `sensitivityThresholds`, `standbyStreamThreshold` and the post-hoc boosts, all on the unscaled scale. Check monotonicity. See [[review-powerscore-failure-map]].
- **Poll cadence ↔ history window coupling** is a past incident (count-capped history plus fast polls hid recent events). `packages/powerscore/tests/pollingCoupling.test.ts` guards it. Poll constants live in `packages/core/src/pollCadence.ts`, exported once through `constants.ts` (the old duplicate-constant trap is closed).
- **Already enforced, never report:** oxlint, `tsc --noEmit` per package, jest via @swc/jest, `arenaswap/no-comments`, `react-hooks` rules. See [[project-ci-and-enforcement]].
- **Synthetic DnD tests give false confidence.** `leagueOrderList.cy.tsx` fires `dragstart/dragover/drop` with a hand-built `dataTransfer`, bypassing native drag initiation. That is how a Firefox-only break shipped past green tests (Firefox needs `dragstart` to call `setData`). Fixed: `leagueOrderList.tsx` now calls `setData('text/plain', leagueId)`. Cypress runs Chrome/Electron, so it can never catch this class; any browser-API finding needs a real Firefox check, which can't be driven from the sandbox: say it's unverified.
- **Walkthrough bloom overlay:** `.ps-bloom-overlay` covers its own navigation (see [[review-popup-failure-map]]); the spec now clicks the overlay on purpose, so ask Ryan before re-reporting.
- **Team-coloured card seams:** `tsc -p cypress` is part of `typecheck` (removing a prop breaks specs); the detail hero `.gd-hero-live` is a flat grid (`.game-detail-period` is a sibling of `.game-detail-center`, so `color: inherit` falls through to the body colour); direct readers of `team.color` outside `resolveTeamColorPair` (scoreConfettiHelpers, favoriteScoreFlash, seriesDots, mainView popup glow); hand-built copies of the list card in the walkthrough (`walkthroughStepTabAssign/AutoSwitch/GameDetail.tsx`); memoised chart options in `gameDetailView` key on `game`.
- **`team.color` is no longer API-only:** `apps/extension/utils/crestColors.ts` paints a crest-sampled colour inside `fetchFilteredGames` (all four background fetch paths; demo mode and the docs site not painted). `sampleCrestColor` has no jest coverage (no `OffscreenCanvas`); a failed read retries after 5 min.
- **`packages/ui` must keep `components/defaultStrings.ts` complete.** Shared components call `useT()`, falling back to `defaultStrings[key] ?? key`. The extension and the docs islands wrap in a `TranslationContext.Provider`; still check `defaultStrings` whenever a ui component gains a `t('…')` call. (The old claim that no Provider exists in `apps/docs` is closed.)
