---
name: extension-coverage-wiring
description: Two non-obvious traps when wiring istanbul coverage into the extension's test runners, plus how to confirm a shipped build is uninstrumented
metadata:
  type: reference
---

Two things about `apps/extension` coverage that are not visible from reading the config (verified 2026-12-06):

- **Both Cypress runners share one working directory.** `@cypress/code-coverage` reads its report and temp directories from an nyc config resolved against `process.cwd()` at module load, so component and e2e would overwrite each other's report. `apps/extension/nyc.config.cjs` is a `require()`, which is why the target comes from the `ARENASWAP_COVERAGE_TARGET` env var (`component` or `e2e`) and lands in `coverage/<target>` and `coverage/.tmp/<target>`. A plain `.nycrc.json` cannot do this.
- **`vite-plugin-istanbul` is ESM-only** (`"require": null` in its exports map) and both `cypress.config.ts` and `wxt.config.ts` load as CommonJS. It has to come in through a dynamic `await import()` inside an async function (`istanbulPlugins` in both files).

Instrumentation of the e2e build is gated on `ARENASWAP_COVERAGE_TARGET === 'e2e'` in `wxt.config.ts`. Scripts: `test:component:coverage` and `test:e2e:coverage` in `apps/extension/package.json`. Verify a shipped build is clean with `grep -rl "__coverage__" .output/chrome-mv3/` after `npm run build`: it must return nothing.
