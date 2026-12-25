---
name: project-turbo-test-groups
description: Since 49c2573c7 every suite is its own cached turbo task; Cypress specs live in feature folders guarded by test:specGroups (12 component + 3 e2e groups as of 2026-12-06)
metadata:
  type: project
---

Commit 49c2573c7 (2026-11-03) split the suites. `test`, `test:component` and the extension's `test:e2e` are script-less umbrellas that only gather suites; `test:e2e` stays out of `test`.

- **Jest:** `test:unit` in every package. `packages/sideline` also has an offline Jest `test:e2e` project.
- **Extension Cypress:** one folder per group. Component: `detail, gameList, gameListContainment, guide, multiview, onboarding, settings, settingsControls, settingsPages, settingsSubpages, ui, walkthroughFirstHalf, walkthroughSecondHalf` (12). E2E: `popup, settings, tabs` (3). Script shape: `ARENASWAP_SPEC_GROUP=<g> cypress run --<type>`. `apps/extension/cypress.config.ts` turns the env var into the spec folder, a per-group screenshots folder and a per-group Vite `cacheDir`.
- **`test:specGroups`** (Jest project in `apps/extension/tests/specGroups/specGroups.test.ts`) traces each spec's imports and fails when a group loads a file its turbo inputs omit, a spec sits outside a folder, a script has the wrong shape, or a group is missing from its umbrella or from `.github/workflows/ci.yml`. It caught real holes on day one.
- Builds exclude test files and package-root `*.md` from inputs, so a test edit reruns only that test.

**Why:** the single `extension#test` task (266 s) reran on any extension edit and was the CI critical path.

**How to apply:** a new spec goes in a feature folder. A new folder needs a turbo task, a package.json script, an umbrella entry and a CI matrix entry, and `test:specGroups` will say which is missing. Counts above are today's: the list of folders in `cypress/component` and `cypress/e2e` is the source of truth. Open as of 2026-11: running many component groups in parallel locally caused one contention timeout (a tabs-overflow spec passed alone twice).

Related: [[reference-turbo-inputs-gotchas]], [[project-ui-safety-net]]
