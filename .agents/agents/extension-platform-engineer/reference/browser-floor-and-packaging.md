# Browser Floor, Browser Quirks, Packaging and Build

Verified 2026-12-06 against `apps/extension/wxt.config.ts`, `turbo.json`, `.github/workflows/`, `.oxlintrc.json`.

## Platform floor (current)

- `minimum_chrome_version: '110'` (omitted for Firefox because AMO's linter rejects the Chrome-only key) and `browser_specific_settings.gecko.strict_min_version: '121.0'` (was 115 until this was raised; the old notes saying Firefox 115 are stale). Permissions: `tabs`, `storage`, `notifications`, `alarms` plus multiview extras; `optional_host_permissions: ['<all_urls>']`, `optional_permissions: ['webNavigation']`; there is no `downloads` permission. Raising the floor is two manifest lines, not a polyfill.
- There is no `core-js`, `browserslist` or `preset-env`, and `vite.build.target` down-levels syntax, not built-ins. A new ES built-in still typechecks, lints, builds and passes Cypress (current Chrome) while throwing on the declared minimum. Check new built-ins against Chrome 110 / Firefox 121:
  - Safe: `findLastIndex` (Chrome 97 / FF 104), `toSorted` (110 / 115).
  - Verify first: anything newer. `Object.groupBy` and `Array.prototype.with` are Chrome 117+ / FF 119+ (Firefox side now inside the 121 floor, Chrome side is not).
- CSS features count too. `:has()` is Chrome 105 / Firefox 121, so it is inside both floors now. `.game-card:has(.dropdown-menu.show)` (bootstrap.scss) uses it. Don't put a required affordance behind a feature newer than the floor without an `@supports` fallback. `inert` (Chrome 102 / FF 112) is inside the floor; React 19 renders `inert={false}` as nothing.
- `storage.session` QUOTA is 1 MB before Chrome 112 and 10 MB from 112 on; with a Chrome 110 floor, growth in what `background.ts` mirrors has a real ceiling on Chrome 110–111.
- Canvas in the background (checked on PR #216 against MDN BCD): `OffscreenCanvas` is Firefox 105, `createImageBitmap` `resizeWidth`/`resizeHeight` Firefox 98, both inside the floor. `resizeQuality` is Firefox 149: on 115–148 it is silently ignored, so pixel sampling (the crest colour sampler) can give Chrome and Firefox different answers under the same calibration key. Low risk for share-of-pixels maths; name it when thresholds are tight.

## Firefox and Chrome behaviours

- Firefox won't start a drag unless `dragstart` calls `dataTransfer.setData()`. `leagueOrderList.tsx` now sets `effectAllowed` and `setData('text/plain', leagueId)` (fixed). Synthetic Cypress DnD (hand-built `dataTransfer`) bypasses native drag initiation and can never catch this class; any browser-API finding needs a real Firefox check.
- Firefox can't be driven from the agent sandbox (checked 2026-10-09: `cypress run --component --browser firefox` never connects; headless `firefox -screenshot` reports "Could not find profile folder"). Say the Firefox check is unverified and ask Ryan to hand-test.
- Popup `<a download>` blobs work in Chrome/Edge, but in Firefox a Save As dialog ("Always ask where to save files") takes focus, the popup closes, its blob URL dies and the download fails (Mozilla bug 1338981 points at `downloads.download()`; a delayed `revokeObjectURL` doesn't help). The repo's permission-free answer is an extension tab: `apps/extension/entrypoints/settingsBackup`.
- WXT's Firefox sources zip uses `sourcesRoot = apps/extension` with `dot: false`, so `.output/<anything>` and anything outside `apps/extension` never enters it.
- `npm`, never `pnpm`.

## Package boundaries (after the 2026-10 spin-outs)

- `packages/sideline` (`@arenaswap/sideline`) holds the ESPN client and every summary/standings/box-score parser. It is a SOURCE package (exports point at `.ts`, no build script) and imports core only through the `@arenaswap/core` root. Core never imports sideline. Other source packages: `packages/ui`, `packages/chromatic`.
- Resolution per environment: `wxt build` resolves `@arenaswap/core` to core's `dist` (stale-dist trap applies) but sideline to source. Jest, Cypress component, tsconfig `paths`, powerscore-tools and the film's rolldown config alias core to `src`; sideline always resolves via its `exports`. Each JS context gets one copy of core (logger, `leagueConfigMap`), verified in popup, background and film bundles.
- A package with no `build` script still appears in turbo as `<pkg>#build` with command `<NONEXISTENT>` and a hash of its files, so editing sideline source changes the extension's build/test hash.
- To prove a package move duplicated no module state: build base and head in throwaway worktrees (clone `node_modules` with `cp -Rc`, add relative symlinks under `node_modules/@arenaswap/` for workspaces the checkout's branch lacks), count a unique core string (the logger's `ArenaSwap:` prefix) per chunk, compare chunk sizes, and sum Jest totals across packages on both sides.
- Known leftovers not worth re-reporting: `matchupSpecs.ts` in sideline carries popup i18n keys (`detail.stat*`); `tsconfig.jest.json` is unreferenced in core and sideline; `tests/timeZoneEnvironment.ts` exists in both.

## Turbo and CI

- Root `turbo.json` `build.outputs` is `["dist/**"]`; `apps/extension/turbo.json` (`extends: ["//"]`) overrides outputs per target (`.output/chrome-mv3/**`, firefox, the three `zip*` tasks). The per-target scoping is deliberate (a shared `.output/**` would let a cache restore hand back another browser's build). Run `find apps packages -maxdepth 2 -name turbo.json` before reasoning about caching. Concurrency is 5 (each Cypress group is ~2 GB).
- `test`, `test:component` and the extension's `test:e2e` have no scripts: they gather per-suite tasks (`test:unit`, `test:component:<group>`, `test:e2e:<group>`) so each suite has its own cache entry. `apps/extension/tests/specGroups/specGroups.test.ts` fails when a Cypress spec imports a file outside its group's `inputs`, or a group is missing from CI. A new `cypress/support/*.ts` must be listed per group. The `ui` group deliberately has no extension source (don't make ui specs import `utils/*`).
- `.github/workflows/ci.yml` (PRs, push to `mega`, manual): `Lint, typecheck & unit tests` (`turbo run lint typecheck test:unit test:specGroups //#test:oxlint --continue`), one `Component tests (<group>)` job per Cypress group, `E2E tests` (popup, settings, tabs, site), and one `Build & zip` job that builds and zips all three browsers with `--filter=@arenaswap/extension`. Keep the total at 20 jobs or fewer: that is GitHub's concurrent-job limit for this personal-account repo, and a 21st job queues. The old workflow (one lint/typecheck, one test, one e2e job) is gone. `docs.yml` deploys the docs site as a Pages artifact on push to `mega` and never commits; `docs/` is gone from the tree, so a branch cut earlier can still hit modify/delete conflicts on `docs/**` (resolve with `git rm -r docs`, never semantically).
- Whether checks are REQUIRED for merge is unknown (not visible from the repo).
- `scripts/` is not an npm workspace (workspaces are `apps/*` and `packages/*`), so it is not linted or typechecked by CI. The PowerScore tools and films moved into workspaces (`packages/powerscore-tools`, `apps/film`); CI never runs `build:film` or a render.
- Lint vs rolldown race (unverified whether it still occurs): `lint` has no `dependsOn` in `turbo.json` and `.oxlintrc.json`/`.gitignore` have no pattern for the transient `rolldown.config.<hash>.js` that `rolldown -c` writes beside a `.ts` config in core, powerscore, powerscore-tools and apps/film. If `oxlint .` walks the folder mid-build it fails with "Failed to open file …rolldown.config.XXXX.js"; a rerun passes. One red Lint job with exactly that message is a flake, not a finding. The fix is one ignore pattern.
- oxlint (`.oxlintrc.json`): plugins `react`, `typescript`, `jsx-a11y`, `unicorn`, plus `jsPlugins: ["./scripts/oxlint/arenaswap.mjs"]` which provides `arenaswap/no-comments` (error; `allowJsDoc` in `packages/powerscore/src` and `packages/core/src`; the allowed marker is a `Quirk:` comment). `react-hooks/exhaustive-deps` IS enforced (the old claim that hooks rules are invisible to tooling was wrong, and `eslint-disable-next-line react-hooks/...` is a live suppression). Test lint claims with `npx oxlint <file>` before trusting them.
- `apps/extension` `npm test` runs jest unit projects plus Cypress component groups; `npm run typecheck` includes `wxt prepare` and a separate `tsc -p cypress` pass, so removing a component prop breaks any Cypress spec still passing it even though `wxt build` is fine.
- Dependabot: weekly grouped PR into `dev`; config is only read from `mega`.

## Git and verification

- Read a branch without touching the shared checkout: `git show <ref>:<path>`, `git diff origin/mega...origin/dev -- <paths>`, `git merge-tree --write-tree --messages origin/mega origin/dev`.
- Pure partial verification: `npx tsc --noEmit -p packages/ui/tsconfig.json`, `cd packages/ui && npx jest --selectProjects unit`, `npx tsc --noEmit -p apps/docs/tsconfig.typecheck.json`. `.astro` frontmatter is unchecked by any tool (no `@astrojs/check`).
- Cypress writes `apps/extension/cypress/screenshots/` on failure (gitignored); delete it after a review run.
