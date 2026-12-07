---
name: review-docs-site-map
description: Review checkpoints for apps/docs + packages/ui: token shadowing, the "compute don't hardcode" rule for PowerScore numbers, hand-maintained font folders, dead code, licences page
metadata:
  type: project
---

Updated 2026-12-06 (design detail lives in `.agents/agents/ui-designer/reference/docs-site-and-design-system.md`). `packages/ui` is the single source for Bootstrap tokens, fonts and popup components, but each app keeps its own copy of the things around it, and every 2.0 gap sat at one of those seams.

**How to apply:**
- No Tailwind anywhere (docs dropped it 2026-12-02). The docs site reads Bootstrap tokens (`--as-fg-body`, `--as-primary-fg`, `--as-primary-bg`/`-base`). A `var(--color-*)` or a Tailwind class in a diff resolves to nothing. Inside `.browser`, `.ps-hero-card`, `.notfound-card` (airbrush `popup-tokens`), `--as-*` reads the popup palette.
- **Compute, don't hardcode** any PowerScore number: `BrowserHero`, `PopupDemo`, `DetailCharts` call the real `computePowerScore`; `settingsBand.astro` imports real defaults from `@arenaswap/core/constants`. A literal signal ceiling or score drifts by construction; check against `scoreMax*` in `packages/powerscore/src/constants.ts`.
- **Fonts are declared once, shipped twice by hand.** `packages/ui/src/_fonts.scss` is the only `@font-face` source; files live in `apps/extension/public/fonts/` and `apps/docs/src/fonts/` (docs passes `$font-base-url: '/src/fonts'`). As of 2026-12-06 the two folders match the declared faces. Diff the `as-woff2-face` includes against BOTH on any font change.
- **Dead code collects in `apps/docs/src/components/` and its SCSS.** Check every component for a real import (grep `components/<Name>'`, not the bare word) and sweep `apps/docs/src/styles/*.scss` selectors against markup.
- `.gitattributes` covers `.astro` now (CRLF like `.ts/.tsx/.scss`); don't report `.astro` EOL slips (the old "whole site is LF" note is closed).
- **Licences page** (`apps/docs/src/lib/dependencyLicences.ts`) reads every workspace manifest from a hand-kept list plus each dependency's installed `package.json`: a new workspace must be added by hand, and a lockfile-only bump may restore a stale page from cache (docs build inputs add manifests by glob, not `package-lock.json`; unverified since #220).

Related: [[reference-review-targets]], [[project-review-false-positives]]
