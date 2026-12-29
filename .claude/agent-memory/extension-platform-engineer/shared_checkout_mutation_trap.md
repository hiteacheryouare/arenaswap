---
name: shared-checkout-mutation-trap
description: Mutation-testing by copying a shared file aside and cp-restoring it can wipe another agent's concurrent edits; mutate a scratchpad copy instead
metadata:
  type: feedback
---

Don't mutation-test by saving `background.ts` (or any shared file) to a backup and `cp`-ing it back afterwards. On 2026-12-28, while I ran mutation rounds against the Firefox tiling suite, another agent edited `background.ts` (channel prefs, `channelPrefsOf`) in the same checkout. Any restore from an older backup would have silently reverted their work. Their edits survived only because they landed after my last restore. Whole-file read-modify-write scripts carry the same risk, though a smaller one.

**Why:** several agents share one checkout on `dev`, and nothing warns when a write clobbers someone else's change.
**How to apply:**
- Run mutations in a throwaway copy (the scratchpad tree used for the build diff), or apply and undo each mutation as a targeted string edit.
- Before building a proof tree from the working copy, diff the shared files against your own last snapshot and strip out other agents' hunks.

Related: [[per-browser-build-split]]
