---
name: wp-cross-sport-tilt
description: Measured 2026-12-07 - WP coin-flip term pays basketball/football up to +5 in close late games while NHL/soccer always get 0; recordings folder is empty so replay can't run
metadata:
  type: project
---

Measured 2026-12-07 (team report for the 3.0.0 release, ships 2026-12-19). The win-probability term (`computeWinProbVarianceScore`, ±5, added to baseTotal in `compose.ts`) only exists for leagues with a WP feed. NHL and EPL/soccer have none, so they always get 0.

Close (one score) and late (progress >= 0.85) moments from the 565-game corpus in `temporary/wpVolatility/corpus`, probe `temporary/teamReport/powerscore/wpCloseLate.mjs`:
- NBA mean +4.21 (84% at >= +4), NCAAB +3.34 (62%), NFL +2.45 (43%), NCAAF +1.68 (26%), MLB +2.62 (40%). Negative <= 9%.
- Balanced switch threshold is 11 (`packages/core/src/preferences.ts`), so the tilt is ~40% of it, against hockey and soccer, in exactly the close games that decide switches. Stress test: NBA tied Q4 1s = 80 and NHL tied P3 1s = 80 before the WP term.

Also true 2026-12-07: `scripts/powerscore/recordings/2026-10-09` is empty and `packages/powerscore-tools/recordings` doesn't exist, so the replay harness has nothing to run; the 10-03/10-04 labels (`fixtures/labels`) are orphaned and were ~85% NCAAF with no regular-season NBA, NCAAB or EPL.

**Why:** the coin-flip bonus (4579176cf) was fit on WP sports only; nobody compared across sports.
**How to apply:** before tuning anything cross-sport, record and label a December multi-sport night first. Re-check whether a fix landed before re-reporting. Related: [[replay-harness]].
