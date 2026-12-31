---
name: reference-cypress-review-harness
description: How to screenshot and measure real popup components at 2x with Cypress CT without touching the repo; traps (logo path, screenshot resets animations, CDP media emulation)
metadata:
  type: reference
---

Built for the #278 setup review (2026-12-26). The harness lives in `temporary/onboarding-review/harness/`, which is gitignored.

- **No repo edits.** Write a config file outside the repo that spreads `apps/extension/cypress.config.ts`. Override `component.specPattern` and `screenshotsFolder` with absolute paths into `temporary/`. Add `before:browser:launch` with `--force-device-scale-factor=2`. Run it from `apps/extension`: `npx cypress run --component --browser chrome --config-file <abs path>`. Specs outside the app root import fine, because Vite's fs.allow is the workspace root.
- **The logo 404s in CT.** `fullLogoSrc` returns `/images/...`, but CT serves under `/__cypress/src/`. Fix it with `cy.intercept('GET', '/images/**', req => req.redirect('/__cypress/src' + pathname))` in `beforeEach`.
- **`cy.screenshot` disables CSS animations while it shoots and restarts them afterwards.** Any rect read after a screenshot can catch a replaying animation, for example the onboarding logo at its from-state of 200px. Measure before the screenshot, or wait again.
- **No reduced-motion emulation.** `Cypress.automation('remote:debugger:protocol', Emulation.setEmulatedMedia)` did not reach the AUT frame: matchMedia stayed false. Verify reduced motion from the stylesheet instead.
- **Real crests need real fetches.** For leagues the stub doesn't cover, fall through to the real `fetch`. Even so, city crests came back blank, so treat the Cities page as chrome-only evidence.
- Reuse `withLocale` / `mountPopupView` from `cypress/support/safetyNet/` and `settingsProps` from `settingsFixture.ts` for the reference screens. Main-view cards are stubbed in CT (`componentResolve.ts`), so they are poor reference shots.
- **Keep the 2x config inside the checkout** (gitignored `temporary/`). A config in the session scratchpad fails at load: `bootstrapTokenPrefix.ts` can't `require.resolve` from there (seen 2026-12-29).
- **Animation moments:** pause every animation with `doc.getAnimations()` and set `currentTime`, then `screenshot(name, { disableTimersAndAnimations: false })` so the scrubbed frame is what gets shot.

Related: [[project-onboarding-review-278]]
