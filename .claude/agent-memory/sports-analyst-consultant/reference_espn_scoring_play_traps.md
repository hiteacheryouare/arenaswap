---
name: espn-scoring-play-traps
description: Traps in summary scoring-play lists across leagues (NHL elapsed clock, SO tallies, olybb junk rows, ncaamh/ufl have none)
metadata:
  type: reference
---

Probed 2026-12-28 for #325; rulings in temporary/since-you-left/sports-rulings.md.

- NHL `plays[].clock` is elapsed, the scoreboard clock counts down.
- NHL shootout rows are `scoringPlay` and carry the shootout tally, not the game score.
- Olympic baseball flags pitch rows as scoring plays; scores flicker.
- `ncaamh` plays empty (0/37) and `ufl` has no list.
- Football `scoringType.name` is reliable, `type.text` is not; TD rows include the PAT/2-pt.
- Home runs: `alternativeType.abbreviation === 'HR'` across all baseball/softball.
