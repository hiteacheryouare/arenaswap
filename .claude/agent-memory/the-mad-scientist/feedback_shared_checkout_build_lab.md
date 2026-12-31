---
name: feedback-shared-checkout-build-lab
description: When told to stay in the shared checkout but other agents' WIP breaks the build, verify in a throwaway HEAD+mine copy instead of waiting
metadata:
  type: feedback
---

Callers often say "work in the shared checkout, stay on dev, don't commit". On 2026-12-28 another agent's half-written feature (an import of a file that didn't exist yet, plus a stale packages/core dist) broke `npm run build:firefox` in the shared tree in the middle of the spike. What worked: `git archive HEAD | tar -x` into a sibling dir, `cp -Rc` the node_modules dirs and the packages/*/dist dirs (APFS clones, instant), copy only my files over, and apply my background.ts hunks as a filtered diff. I built and tested there and deleted it at the end.

Traps:
- A failed `wxt build` empties `.output/<target>` in the shared tree before it fails.
- `git archive` output is LF while the checkout is CRLF, so scripted string replacements need to handle both.
- Read-modify-write edits to a file another agent is editing at the same moment (background.ts) can clobber their work. Keep those edits small and atomic.

**Why:** waiting for someone else's WIP to settle is unbounded, and testing against their WIP makes results ambiguous.
**How to apply:** when the shared tree doesn't build for reasons outside my change, set up the lab copy right away and say so in the report.

Related: [[reference-firefox-bidi-extension-harness]]
