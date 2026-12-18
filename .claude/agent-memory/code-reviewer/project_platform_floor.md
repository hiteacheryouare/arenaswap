---
name: project-platform-floor
description: The manifest floor is Chrome 110 / Firefox 121; new ES built-ins and CSS features must be checked against it because no tool does
metadata:
  type: project
---

Rewritten 2026-12-06 from `apps/extension/wxt.config.ts`: `minimum_chrome_version: '110'` (omitted on Firefox because AMO rejects it) and `gecko.strict_min_version: '121.0'`. The old Firefox 115 floor is gone. Do NOT open the floor as a finding; report it closed.

**Why it still needs a check:** there is no `core-js`, `browserslist` or `preset-env`, and `vite.build.target` down-levels syntax, not built-ins. A new ES built-in typechecks, lints, builds and passes Cypress (current Chrome) while throwing on the minimum.

**How to apply:**
- Safe: `findLastIndex` (Chrome 97 / FF 104), `toSorted` (110 / 115). Verify first: `Object.groupBy`, `Array.prototype.with` (Chrome 117+ / FF 119+, outside the Chrome floor).
- CSS counts: `:has()` is Chrome 105 / Firefox 121, now inside both floors (`.game-card:has(.dropdown-menu.show)` uses it). `inert` is Chrome 102 / FF 112; React 19 renders `inert={false}` as nothing.
- `storage.session` quota is 1 MB before Chrome 112 and 10 MB after, with a Chrome 110 floor: growth in mirrored state has a ceiling on 110–111.
- Canvas in the background: `OffscreenCanvas` Firefox 105, `createImageBitmap` resize options Firefox 98; `resizeQuality` is Firefox 149 and is silently ignored before that, so the crest colour sampler can differ between Chrome and Firefox under the same calibration key. Name it when thresholds are tight.
- Raising the floor is two manifest lines, not a polyfill.
