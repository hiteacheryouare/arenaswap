---
name: rivalry-starter-269
description: 2026-12-21 starter rivalry list (#269) and the finding that college baseball/softball team IDs differ from football/hoops
metadata:
  type: project
---

Starter list is in `temporary/rivalries/starter.json` (121 entries, notes alongside). Per-league cuts live in `starter.notes.md`.

- College team IDs: ncaaf/ncaab/ncaaw/ncaamh share one ID per school; cbase and csoft use different IDs (0 name matches). Map in `starter.collegeSportIds.json`.
- Clemson softball has two identical active IDs (529, 1140).
- Soccer clubs outside the current top flight (West Ham, Wolves, Ligue 1) cannot be listed; rosters rotate.

**Why:** the brief assumed one college ID across sports; matcher must not rely on that for baseball and softball.
**How to apply:** re-run team-list checks before editing the list; flag the ID split to anyone building college rivalry matching.
