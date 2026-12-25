---
name: project-ci-and-enforcement
description: What CI runs on arenaswap PRs and what tooling already enforces (oxlint incl. arenaswap/no-comments, react-hooks, spec-group inputs) so you know when "lint will catch it" is true
metadata:
  type: project
---

Rewritten 2026-12-06 after verifying `.github/workflows/ci.yml`, `.oxlintrc.json` and `turbo.json`.

**CI (`ci.yml`, on PRs and push to `mega`):** `Lint, typecheck & unit tests` (`turbo run lint typecheck test:unit test:specGroups //#test:oxlint --continue`), one `Component tests (<group>)` job per Cypress group, `E2E tests` (popup, settings, tabs, site), one `Build & zip` job for all three browsers (extension only). 20 jobs is GitHub's concurrency cap for this repo. `docs.yml` deploys the docs site as a Pages artifact on push to `mega` and never commits; `docs/` is gone from the tree, so a branch cut earlier can hit modify/delete conflicts on `docs/**` (resolve with `git rm -r docs`, never semantically). Whether checks are REQUIRED for merge is unknown.

**Why this matters:** `test:specGroups` (`apps/extension/tests/specGroups/specGroups.test.ts`) fails when a Cypress spec imports a file outside its turbo group's `inputs` (`apps/extension/turbo.json`) or a group is missing from CI. A new `cypress/support/*.ts` must be listed per group. The `ui` group deliberately has no extension source: don't let ui specs import `utils/*`.

**How to apply:**
- Turbo only covers npm workspaces (`apps/*`, `packages/*`). `scripts/` is never linted or typechecked, so treat code there as unverified. The PowerScore tools and films now ARE workspaces (`packages/powerscore-tools`, `apps/film`); CI still never runs `build:film` or a render.
- oxlint plugins: `react`, `typescript`, `jsx-a11y`, `unicorn`, plus the JS plugin `scripts/oxlint/arenaswap.mjs` (`arenaswap/no-comments`: error; only `Quirk:` comments allowed, `allowJsDoc` in `packages/powerscore/src` and `packages/core/src`). `react-hooks/exhaustive-deps` IS enforced and `// eslint-disable-next-line react-hooks/...` is a live suppression. The old finding "react-hooks is not enabled" was wrong; test lint claims with `npx oxlint <file>`. `no-empty` is NOT on.
- Style (tabs, CRLF, single quotes, camelCase) is enforced by lint/`.gitattributes`/`.github/CONTRIBUTING.md`. There is no `.agents/CODESTYLE.md`. Don't leave style comments.
- `apps/extension` `npm test` = jest unit projects plus Cypress component groups; `npm run typecheck` includes `wxt prepare` and a separate `tsc -p cypress` pass, so removing a prop breaks specs that still pass it even though `wxt build` is fine.
- **Lint vs rolldown race (unverified whether it still occurs):** `lint` has no `dependsOn`, and no ignore pattern covers the transient `rolldown.config.<hash>.js` that `rolldown -c` writes beside a `.ts` config (core, powerscore, powerscore-tools, apps/film). A Lint job failing with "Failed to open file …rolldown.config.XXXX.js" is a flake; rerun. Fix is one ignore pattern.
- WXT's Firefox sources zip uses `sourcesRoot = apps/extension` with `dot: false`, so `.output/<anything>` and anything outside `apps/extension` never enters it.
