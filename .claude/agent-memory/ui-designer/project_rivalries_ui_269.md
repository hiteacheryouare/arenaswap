---
name: rivalries-ui-269
description: "#269 rivalries popup UI: Ryan's rulings (2026-12-21) on layout B, the side dropdown, the approved new pieces, and the copy rule for breakdown/reasons"
metadata:
  type: project
---

Ryan ruled on 2026-12-21 (spec in `temporary/rivalries/spec.md`, mockups in `temporary/rivalries/ui/`, built shots in `ui/built/`):
- **Layout B:** the Rivals tab lists hated teams, then "Your Rivalries" (rivalries the fan added, ones where they picked a side, and starters their favorites play in). "Cities →" and "Rivalries →" sit side by side under search.
- **Your side = Y:** a `SelectDropdown` with crests (Neither / A / B). Ryan turned down X, the star on two picker rows.
- **Approved new pieces:** the `.check` checkbox on rivalry rows, the dashed empty crest slot on New rivalry, the two buttons under search, and the fuchsia factor tone with a `bi-fire` breakdown row.
- The Rivalries page lists tracked leagues only, and every college rivalry sits in one "College" group.
- **Copy rule:** breakdown notes and switch reasons state plain facts only ("You root for Alabama.", "Close game.", the margin, the rivalry name). Never describe the boost itself ("pays in full", "fading", "kicks in").

What I chose and built:
- Custom rows get a chevron instead of a checkbox, because they have no on/off.
- Unnamed rows inside a league group drop the league line.
- The side team is listed first in "A vs B".
- Fuchsia is #b5179e, because #c026d3 failed the ΔE 11 test against purple.

**Why:** these settle the open calls from the proposal, so future rivalry polish starts from them instead of reopening them.
**How to apply:** treat the four approved pieces as part of the design system for rivalry surfaces only. Anything else new still goes to Ryan. Related: [[png-mockup-pipeline]], [[city-packs-262]]
