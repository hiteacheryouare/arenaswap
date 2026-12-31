---
name: per-browser-build-split
description: import.meta.env.FIREFOX splits; a dead-branch static import still reshuffles Chrome's shared chunks; core root import bloats content scripts; how to prove Chrome unchanged
metadata:
  type: project
---

Learned 2026-12-28 cleaning up the Firefox Multiview relay (#270).

- `import.meta.env.FIREFOX` (WXT Vite define) folds dead branches, so `background.js` and the popup stay byte-identical on Chrome. Jest needs `jsc.transform.optimizer.globals.vars` in `jest.config.cjs` (it pins the flag to false). Cypress needs the same define plus `../.wxt/types/globals.d.ts` in `cypress/tsconfig.json`.
- **Trap:** Rolldown assigns chunks from the static import graph before tree-shaking. A Firefox-only module that `app.tsx` imports statically, which imported `logWarn` from `@arenaswap/core`, moved core and zod into the shared `errorBoundary` chunk on Chrome. That made it 52 KB heavier for the Multiview, Guide and settingsBackup pages, even though none of the relay code shipped. Firefox-only page modules must not import anything at runtime that the Chrome page doesn't already import.
- In the worker, `const x = import.meta.env.FIREFOX ? createX(...) : undefined` plus `import.meta.env.FIREFOX && await x?.y()` guards, and `dep: import.meta.env.FIREFOX ? async (...) => {...} : (...) => original` for an injected dep, all fold away: Chrome `background.js` stayed byte-identical with the tiling glue in (2026-12-28). Don't wrap a shared arrow in `async` or add array entries outside a guard; those change Chrome's bytes.
- **Trap:** importing anything from the `@arenaswap/core` root into a content script drags in about 25 KB of league config tables, because core has a side-effectful top level. Keep content scripts off core at runtime.
- Proof recipe: run `git archive <base>` plus a tar of the working tree into the scratchpad, `cp -Rc` the node_modules dirs and core/powerscore `dist`, then build both with `SOURCE_DATE_EPOCH=<fixed> WXT_OUT_DIR=...`. `cmp` the manifests, `diff -rq` the outputs, and normalize chunk hashes (`-[A-Za-z0-9_-]{8}.js`). Add `minify: false` in the throwaway copies when you need a readable diff.
- Firefox 162: `mozCaptureStream()` does not silence the captured tab, and the tab still plays after the tracks are stopped. Only tested with a MediaStream-sourced fixture video, not MSE. On an EME (ClearKey) player it throws a `NotSupportedError` whose message contains "EME", and the relay reports that as `refusal: 'protected'`.

**Why:** Ryan requires Chrome/Edge to stay unchanged when Firefox-only code lands, and none of this shows up in tests.
**How to apply:** any `import.meta.env.FIREFOX` fork. Run the hash-normalized build diff before claiming Chrome is unchanged. See [[browser-restart-traps]].
