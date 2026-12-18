# Docs Site and Shared Design System

Verified 2026-12-06. `packages/ui` is the single source for Bootstrap tokens, fonts and popup components for BOTH apps; each app keeps its own copy of the things around it, and every gap found in review sat at one of those seams.

## Tokens and styling

- No Tailwind anywhere (the docs site dropped it 2026-12-02). The docs site reads Bootstrap tokens directly: `--as-fg-body`, `--as-primary-fg` for orange text, `--as-primary-bg`/`-base` for fills and strokes. A `var(--color-*)` or a Tailwind class in a diff resolves to nothing and is a regression. Inside `.browser`, `.ps-hero-card` and `.notfound-card` (airbrush `popup-tokens`), `--as-*` reads the popup palette. A whole-token sweep (not `\bgrow\b`, where the hyphen is a word boundary and matches `flex-grow-1`) finds no leftover Tailwind classes.
- Bootstrap 6 layer traps: element resets go in reboot; declare layer order first; the font family is set on every element in the popup.
- Light/dark: theme tokens are in `packages/ui/src/_theme.scss`; `$secondary` is #3E9BD1 on dark and #2274A5 only on the light breakdown.

## Fonts

- Fonts are declared once, in `packages/ui/src/_fonts.scss` (DM Sans 400/500/600/700, DM Serif Text, Lekton 400/700, Geist 600/700, all through `as-woff2-face($family, $file, $weight)`) with a `$font-base-url` set before the import.
- They are shipped twice by hand: `apps/extension/public/fonts/` (default `/fonts`) and `apps/docs/src/fonts/` (docs passes `/src/fonts` so Vite hashes the files and applies `base` in both build and dev). As of 2026-12-06 the two folders hold the same eight files and every declared face has its file. The old "declared-but-absent and present-but-undeclared" mismatch (and `apps/docs/public/fonts`) is gone.
- Diff the `as-woff2-face` includes against BOTH folders on any font change. Don't delete a woff2 that a shared `@font-face` declares.

## Compute, don't hardcode

Any PowerScore number on the site comes from the real code: `BrowserHero`, `PopupDemo` and `DetailCharts` call the real `computePowerScore`; the settings band imports real defaults from `@arenaswap/core/constants`. A component that writes a signal ceiling or a score as a literal drifts by construction: check literals against `scoreMaxCloseness/LateGame/Momentum/LeadChanges/Comeback` in `packages/powerscore/src/constants.ts`. Site demos render the extension's own components.

## Dead code and orphans

Components orphaned by a redesign keep typechecking and keep getting edited. Check every `.tsx`/`.astro` under `apps/docs/src/components` for an actual import (grep `components/<Name>'`, not the bare word: "PowerScore" matches a dozen things) and sweep `apps/docs/src/styles/*.scss` class selectors against the markup. `packages/ui` must keep `defaultStrings.ts` complete because the docs site renders shared components through `useT()`:
- `useT()` falls back to `defaultT` = `defaultStrings[key] ?? key` (`packages/ui/src/components/defaultStrings.ts`, `i18nContext.tsx`). This path moved; there is no `packages/ui/src/defaultStrings.ts`.
- Docs React islands now wrap in a `TranslationContext.Provider` (`ScreenshotPopup`, `NotFoundCard`, `DetailCharts`, `ReplayCard`), so a missing default is less likely to ship the literal key, but check `defaultStrings` whenever a `packages/ui` component gains a `t('…')` call, and copy en.json verbatim so `{named}` placeholders line up.
- `packages/ui/tests/defaultStrings.test.ts` scans every `t(...)` in ui src and FAILS when the first argument has no quoted dotted-key literal (ternaries of literals are fine). An "index into a key table" refactor (`t(keys[i]!)`) breaks jest and drops those keys from the fallback check; run that one file whenever a ui `t()` call moves.

## Line endings

`.gitattributes` now covers `*.astro` (CRLF, like `.ts/.tsx/.scss/.json/.md`). The old note that the website is all-LF no longer applies; don't report `.astro` files as EOL slips either way, because git normalises.

## Licences page

`apps/docs/src/lib/dependencyLicences.ts` reads outside the package: every workspace manifest from a hand-kept list, plus each dependency's INSTALLED `package.json` for its version. A new workspace must be added to that list by hand. A lockfile-only bump of a non-docs dependency may restore a stale licences page from the turbo cache (docs build inputs add manifests by glob but not `package-lock.json`; unverified since #220).

## Verifying docs changes

The built site is not tracked. To prove a build-time claim, `cd apps/docs && npx astro build --outDir <scratch>` and inspect that: grep `<scratch>/**/*.html` for canonicals, `robots`, `alt` and resolved internal links; grep `<scratch>/_astro/*.{js,css}` for emitted banners, duplicate custom-property declarations and bundle contents. Check a known-new string first to confirm the output isn't stale. `apps/docs/tsconfig.json` doesn't cover `.astro`; use `tsconfig.typecheck.json`.
