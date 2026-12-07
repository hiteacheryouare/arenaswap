---
name: project-ui-safety-net
description: The shared UI containment kit in apps/extension/cypress/support/safetyNet - how to use it, why each rule is shaped the way it is, and the traps
metadata:
  type: project
---

Built 2026-11-04 for Ryan's UI safety-net sweep. Files (all verified to exist 2026-12-06): `containment.ts`, `containmentCommand.ts`, `mountInPopup.tsx`, `locales.tsx`, `worstCase.ts`, `timeEdges.ts`, `rareGames.ts`, `detailView.tsx`, `settingsFixture.ts`, `walkthroughContainment.tsx`.

**Use it:** `mountInPopup(node, locale)` mounts inside the real popup shell (`.popup-root > .popup-view-shell.is-opening-view > .popup-container`, 320x560); then `cy.get(popupSurface).assertContained({ exempt, bleeds, scrollers })`. `inEveryLocale(title, locale => ...)` (in `locales.tsx`) makes one `it` per shipped locale. Content lives in `worstCase.ts` (`worstCaseGames`, `worstTeams`, `worstVenues`, `worstBroadcasts`, `worstUserText`, `slateOf(n)`, `slateSizes`), Guide time edges in `timeEdges.ts`. `support/component.ts` imports `containmentCommand` once, which registers `assertContained` globally.

**Rule shapes and why (don't "simplify" these away):**
- The bound for a clipping ancestor is its CONTENT box, not its padding box. Padding-box missed the picker-arrow bug (8e0e95d1d: text 11 px under a background-image caret) and the popup-margin overhang. Deliberate bleeds (popup header's `-0.75rem`, detail hero `--gd-inset`) go in `bleeds`.
- Ellipsis only counts as truncation when the element is NOT flex/grid. The pre-fix picker button was flex + `text-truncate`: the ellipsis did nothing and the child was hard-clipped.
- `overflow-x: auto` with `overflow-y: auto` is ambiguous (`overflow-y: auto` alone computes `overflow-x: auto`), so it counts as a clip unless listed in `scrollers`.
- Cut text must have the full text in a `title` on itself or an ancestor (0394b1557 convention).
- Fonts: load every face the surface uses with its own text first; `document.fonts.check()` lies.
- `containment.ts` is cross-frame safe (nodeType and ownerDocument.defaultView checks). The docs Cypress project does not import it today.

**Traps:**
- The `#i18n` stub (`cypress/stubs/i18n.ts`) has `setStubLocale`; `locales.tsx` resets it in a root `beforeEach`. Components that call `displayLocale()` read the wxtBrowser stub and stay English.
- New support files need `cypress/support/safetyNet/**` in each component group's turbo inputs (it is in `apps/extension/turbo.json` now), or `test:specGroups` fails.
- Cypress run mode disables Vite watching, so editing shared stubs doesn't disturb other agents' running groups.

**Dedupe reds:** one cause = one red test. Per-locale tests assert on the component's own box or exempt the known-red element; a single English test asserts the popup-level promise.

**Teeth recipe (prove a containment test fails on the old bug):** detached worktree at `8e0e95d1d^` plus a clone of `node_modules`. That tree has flat `cypress/component/`, so rewrite the spec's import paths and add `import '../support/safetyNet/containmentCommand'`. Clean the worktree up afterwards.

Related: [[project-turbo-test-groups]], [[feedback-coverage-setup]], [[feedback-tests-only-report-source-bugs]]
