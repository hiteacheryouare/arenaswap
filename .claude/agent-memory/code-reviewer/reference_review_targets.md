---
name: reference-review-targets
description: Verification commands for an arenaswap branch, how to read refs without touching the shared checkout, and what can't be verified from the sandbox
metadata:
  type: reference
---

Verification (npm only, never pnpm):
- `npx turbo run typecheck`: includes `wxt prepare` and a separate `tsc -p cypress` pass.
- `npx turbo run test:unit` plus the per-group Cypress tasks (`test:component:<group>`, `test:e2e:<group>`; list in `.github/workflows/ci.yml` and `apps/extension/turbo.json`). A bare `test` only gathers `test:unit` and `test:component`; `test:e2e` stays out of it.
- `npx turbo run lint`: oxlint. Test any lint claim with `npx oxlint <file>`.
- Trust turbo's cache: since 2026-12-24 every task hashes the files it reads across packages, and a cached pass is a real pass. Rerun one task with `--force` only when you suspect a timing flake in it, never the whole command.
- Cypress writes `apps/extension/cypress/screenshots/` on failure (gitignored); delete it after a review run. Run Cypress with `env -u ELECTRON_RUN_AS_NODE` when launched from an Electron host.

Reading a branch without touching the shared checkout: `git show <ref>:<path>`, `git diff origin/mega...origin/dev -- <paths>`, `git merge-tree --write-tree --messages origin/mega origin/dev` (lists conflicts without a checkout). Never switch branches in the shared checkout.

Safe partial verification when `turbo build/test/typecheck` is off-limits: `npx tsc --noEmit -p apps/docs/tsconfig.typecheck.json`, `npx tsc --noEmit -p packages/ui/tsconfig.json`, `cd packages/ui && npx jest --selectProjects unit`. `apps/docs/tsconfig.json` doesn't cover `.astro` (no `@astrojs/check`), so `.astro` frontmatter is unchecked by any tool.

The built site is not tracked. To prove a build-time claim: `npx astro build --outDir <scratch>` in `apps/docs`, then grep `<scratch>/**/*.html` for canonicals, `robots`, `alt`, resolved internal links, and `<scratch>/_astro/*.{js,css}` for emitted banners, duplicate custom properties and bundle contents. Check a known-new string first to confirm the output isn't stale.

Locale parity is easy to verify mechanically: flatten `apps/extension/locales/*.json` (CRLF/tab, nested, plural leaves look like `{"1": ..., "n": ...}`) and diff key sets against `en.json`. Treat plural objects as leaves.

**Firefox can't be driven from the agent sandbox (2026-10-09).** `cypress run --component --browser firefox` never connects and headless `firefox -screenshot` reports "Could not find profile folder". Say the Firefox check is unverified and ask Ryan to hand-test.
