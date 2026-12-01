---
name: upset-without-odds
description: 2026-11-30 built model for Upset watch without pickcenter odds: fallback-only, logit log5 with k-game shrinkage, college rank-equivalent slopes, home-advantage logits, measured odds coverage per league
metadata:
  type: project
---

Model (built 2026-11-30, numbers in `upsetTableTunables` in `packages/powerscore/src/tunables.ts`) for estimating underdog `p` when `context.pregameLine` is missing, so `upsetWatch.ts` size/phase/state curve is reused unchanged.

- **Fallback only, never blend** with odds. Market already prices injuries/rest/schedule.
- **Measured pickcenter coverage 2026-11-30** (games with spread or moneyline): NFL/NHL/CFB 25/25, FCS 9/9, NBA 7/8, NWSL/MLS/Liga MX/WNBA/UFL present, ncaab 23/25, **ncaaw 7/25**, **ncaamh 0/22**, cbase 21/25 in April but **0/25 on 1 March** (early season), csoft unverified (scoreboard returned no events on sampled dates).
- **Rate path (pro, soccer, same-conference college):** r = (W + k/2)/(GP + k); soccer W := W + D/2 (matches the existing win+half-draw p); NHL uses W/GP not points% (points% averages ~.555). L = logit(r_home) - logit(r_away) + h; p = sigma of the trailing side. k: NBA 14, WNBA 12, NFL/UFL 11, MLB 70, NHL 36, top-5 Euro soccer 20, MLS/NWSL/Liga MX 30, college conference record: hoops 10, football 6, baseball 40, softball 25, hockey 25. Min GP floors: NBA 5, NFL 4, MLB 25, NHL 12, soccer 6/10.
- **Rank path (college, at least one top-25):** L = c * (rankEq_away - rankEq_home) + h, unranked (or curatedRank > 25) = 35. c: ncaab 0.045, ncaaw 0.06, ncaaf 0.05, cbase 0.02, csoft 0.03, ncaamh 0.025. Tournament seed -> rankEq 4*seed - 2, but with its own slope (`perSeedStep` ncaab 0.035, ncaaw 0.05): the rank slope made a 5v12 a 22% underdog vs ~35% historically. Seeds only for the basketball brackets; CFP seeds skipped (auto-bid distortion, always has odds).
- **Home logit h:** NBA/WNBA 0.20, NFL 0.15, UFL 0.10, MLB 0.15, NHL 0.15, ncaab 0.40, ncaaw 0.35, ncaaf 0.25, cbase 0.25, csoft/ncaamh 0.20, Euro soccer 0.30, MLS/Liga MX 0.45, NWSL 0.30; neutralSite 0.
- **Refuse:** UCL/UEL, FIFA WC/WWC, Olympics, cross-conference college without a rank, table positions as input (use rates; positions only for copy).
- **No penalty side.** I advised against a ranked-upset bump; Ryan kept a narrow one: +3 court-storm kicker for an unranked/10+-places-lower college HOME team leading a top-10 visitor late, regular season, not neutral.
- Key insight: p error below the size curve's "full" point is free because size saturates; calibration only matters in the 0.15-0.38 band, so lean under-confident.

**Why:** Ryan's idea to make upsets detectable from poll rank and standings when odds are missing.
**How to apply:** tune the numbers from replays; the shape is Ryan's call. Related: [[powerscore3-spec-decisions]], [[powerscore-winprob-scales]].
