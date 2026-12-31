---
name: sync-prefs-budget
description: All prefs are ONE storage.sync item (8192 B per-item cap); measured 1,036 B default, ~4.2 KB worst without teams; a quota failure only logs and silently stops syncing; rivalries got their own item
metadata:
  type: project
---

Measured on 2026-12-20 for the city packs design (#262, temporary/city-packs/platform.md), re-measured on 2026-12-21 for rivalries (#269, temporary/rivalries/platform.md).

- `prefs` is a single sync item, so the cap that applies is QUOTA_BYTES_PER_ITEM, 8,192 B. Chrome, Edge and Firefox all enforce it, measured as the value's JSON plus the key's length. The 100 KB total cap does not apply.
- Defaults are 1,036 B (en-US, 2026-12-21, after teamPacks shipped). The worst case without teams is about 4.2 KB: a 2,048-character `bossDecoyUrl` plus every fantasy rule set. Team keys are about 10–15 B each.
- If `persistStoredUserPreferences` hits the sync limit, it only calls logWarn and falls back to local. Other devices then never receive the change, and nothing tells the user.
- Firefox resolves conflicts per key with the server's copy winning, and the whole prefs object is one key.
- Rivalries (#269) were sized for their own `rivalries` item: 121 starters all off + 20 renames + 10 custom, with 32-character CJK names, came to 6.5 KB. Measure user-typed text as UTF-8 bytes (CJK is 3 B per UTF-16 unit), not `.length`.

**Why:** any new field in prefs that holds a list (packs, team lists) eats this budget.
**How to apply:** when adding a list to UserPreferences, add a worst-case size test, or move the data to its own sync item using the roster pattern in profiles.ts. See [[defaults-propagation]] and [[college-team-ids]].
