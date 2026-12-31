---
name: png-mockup-pipeline
description: How to turn real-component SSR mockups into 320x560 PNGs in both themes and measure fit, with no dev server or Cypress (headless shell + --dump-dom probe)
metadata:
  type: reference
---

Worked on 2026-12-21 for #269 (`temporary/rivalries/ui/`: proposals.tsx, render.mjs, shoot.sh, measure/probe.js, gallery.mjs).

- **Render:** Vite `ssrLoadModule` on a proposals.tsx that composes real popup components (the recipe in the user's `reference_static_component_mockups` memory). Write one standalone HTML per screen and theme, with `<html data-bs-theme>`, the built `.output/chrome-mv3/assets/errorBoundary-*.css` inlined, and font urls rewritten to the `.output` fonts folder. Crests are inlined as base64 from `a.espncdn.com/combiner/i?img=/i/teamlogos/...&w=120&h=120`. Rewrite `data-crest-state="pending"` to `loaded`.
- **Tab underline:** `TeamListTabs` places it in a layout effect, so a small inline script has to set `--gd-tab-x` and `--gd-tab-width`.
- **Shoot:** `~/Library/Caches/ms-playwright/chromium_headless_shell-1234/*/chrome-headless-shell --headless --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=2 --window-size=320,560 --virtual-time-budget=3000 --screenshot=...`. Nothing needs installing.
- **Measure:** append a probe script that writes JSON into a `<pre>`, run the same shell with `--dump-dom`, and parse it. Measure text width with `Range.getClientRects()`, not `scrollWidth`: a block span reports its full column width. To check other locales, swap stand-in strings into the DOM inside the probe.
- The per-screen HTML is about 700 KB each because of the inlined CSS. Delete `pages/` afterwards, since render.mjs rebuilds it.

- **Live harness (when the screen needs clicks):** `temporary/rivalries/ui/built/harness/` mounts the real SetupView with a stubbed fetch, runs scripted steps chosen by the URL hash, and sets `body[data-ready]`. Build it through `build.cjs`: jiti loads the TS vite config, and the root is `apps/extension` so sass resolves. Then `rebuild.sh`, `shoot.sh`, `probe.sh`. Three traps: pass `--force-prefers-reduced-motion`, or a page slide never finishes under virtual time. Give each shot its own `--user-data-dir`. In zsh, write `${s}` and never `$s:s=...`, because `:s` is a substitution modifier and every shot silently comes out the same.

- **Side-by-side galleries need iframes.** A nested `data-bs-theme='light'` div does not re-theme the `--as-*` tokens, because they resolve on `:root` and the div inherits the resolved values: a "light" frame inside a dark page stays dark. Write one page per theme and show them in 320x560 iframes (`temporary/since-you-left/detail-mock-src/render.mjs`, 2026-12-28).
- **Whole detail screen:** SSR the real `GameDetailView`, then inject `DetailTabs` before `.tab-content`. Add `nav-overflow-initialized` to `.gd-tabs-overflow` and `data-bs-nav-overflow="false"` to each `.nav-item`, or the strip renders invisible.
- **Browser profiles:** use one `mktemp -d` parent per run and `trap rm -rf` it. A fresh `mktemp -d` for each shot leaves dozens of `Default` folders in `$TMPDIR`.

Related: [[popup-height-budget]]
