# PowerScore 3 Spec Decisions, Boosts and Upset Model

`packages/powerscore/src/tunables.ts` is the authority for every number below; the figures were the 2026-10 spec and several have moved since. Verified unchanged on 2026-12-06: bucket caps (moment 20, noHitter 70, context 16), Blowouts `classicFloor` 0.3, Fantasy blend weight 0.6, `goAheadRunTunables` (goAhead 8, tyingRun 5, earlyFactor 0.5, lastChanceFactor 1.25), `upsetTunables.max` 12, `hockeyTunables.emptyNetWindowSecs` 240, `redCardTunables` (fullMinutes 2, fadeMinutes 10, siegeClosenessBump 4). Changed since the spec: `twoMinuteDrillTunables.ownTwentyFactor` is 0.4 (the review-1 note proposed 0.7). The full spec was `temporary/powerscore3/analystSpec.md` (gitignored, still present 2026-12-06), calibration notes in `temporary/powerscore3/calibrationReview1.md` and `knownIssues.md`.

## Spec decisions (2026-10)

- Buckets: moment boosts (runners, go-ahead, red zone, two-minute, empty net, power play, red card) are summed and capped at 20; no-hitter is its own bucket, max 70; upset + stakes capped at 16; postseason and favorite stay unchanged and outside the caps; total is min(100) + manual boost.
- Stakes never overlap the postseason ladder: series state only in the postseason and only for best-of-3+; rank and standings races only in the regular season. Single-elimination games get stakes 0 because the ladder already pays them.
- Go-ahead run (#161): 8 go-ahead on base / 5 tying on base, ×0.5 before `regulationStartInning`, ramp 0.75 to 1.0 to the final inning, ×1.25 for the last-chance half. Max 10; bases loaded down 2 in the bottom of the 9th = 20 with runners.
- Two-minute drill (#166): `12 * T * F * C * M` (time, field, clock control, margin). The leader in possession pays 0; NCAAF OT pays 0 (no clock); UFL one-score margin is 9.
- No-hitter (#159): ladder 10/22/38/52 from "through 5" (through 3 in softball), +5 per out in the final stage, ×0.7 while the no-hit team bats, ×0.6 softball. Applies when the no-hit team is losing.
- Red card (#162): 10/10/7/5/0 by margin and carded side, flat 2 game minutes then linear to 0 at 10. Siege rule: +4 closeness only while the shorthanded team leads by exactly one.
- Upset (#157): max 12; moneyline de-vigged first, spread via a normal sigma (NFL 13.5, NCAAF 16, NBA 12, NCAAB 11); a 1.5 puck/run line alone pays nothing.
- Hockey (#163): empty net 12/7 (3rd period, ≤ 4:00, two consecutive polls); side-free power play in the 3rd within one adjusted from 8 to 7; tied 3rd/OT power play 10.
- Blowouts (#86): margin 50 / sustained 30 / timing 25 / pile-on 15, capped at 100; classic floor 0.3. Keeps no-hitter and an ungated upset; drops stakes, postseason, moments.
- Fantasy (#85): situation 50 / production 35 / exposure 15; default blend w = 0.6; field-goal range NFL yards-to-end-zone ≤ 37, NCAAF ≤ 30.
- Review-1 recommendations (2026-10-04, in-sample hit@1 0.647 → 0.662, 0 regressions), status unknown, check `tunables.ts` before applying: drill clock control `0.85 + 0.05*TO`; go-ahead inning factor `earlyFactor + (1-earlyFactor)*ramp`; baseball/softball upset range `[0.38, 0.25]`. Held back: own-20 field factor, a 0:00 decided-game gate, `inningEnded` → bottom-of-N at 3 outs (`packages/core/src/scoring.ts`). ESPN `TO a-b` in the replay timeline is away-home.
- Sport boosts added later (not in the original spec): `lastShot`, `suddenDeath`, onside, free-runner (`packages/powerscore/src/boosts/`).

## Live-moment signal facts that constrain boosts

Field-level feed facts are in the analyst's `espn-live-feed-fields.md`. The ones that decide design: NHL and EPL have no win probability; football `down` is the least trustworthy field (confirm across two polls before reacting); MLB dueUp and atBat are mutually exclusive; soccer `status.clock` freezes at 2700/5400 through stoppage time.

## Odds-free Upset watch (built 2026-11-30)

`packages/powerscore/src/boosts/tableUnderdog.ts` with numbers in `upsetTableTunables` (`tunables.ts`; all values below verified against it 2026-12-06). It estimates the underdog's `p` when `context.pregameLine` is missing, reusing the `upsetWatch.ts` size/phase/state curve unchanged.
- Fallback only, never blended with odds (the market already prices injuries, rest and schedule).
- Pickcenter coverage measured 2026-11-30 (games with spread or moneyline): NFL/NHL/CFB 25/25, FCS 9/9, NBA 7/8, NWSL/MLS/Liga MX/WNBA/UFL present, ncaab 23/25, ncaaw 7/25, ncaamh 0/22, cbase 21/25 in April but 0/25 on 1 March, csoft unverified.
- Rate path (pro, soccer, same-conference college): r = (W + k/2)/(GP + k); soccer W := W + D/2; NHL uses W/GP, not points% (points% averages ~.555). L = logit(r_home) − logit(r_away) + h; p = sigma of the trailing side.
  - Prior games k (`priorGames`): NBA 14, WNBA 12, NFL/UFL 11, MLB 70, NHL 36, top-5 Euro soccer 20, MLS/NWSL/Liga MX 30, college conference hoops 10, football 6, baseball 40, softball 25, hockey 25.
  - Minimum games played (`minimumPlayed`): NBA 5, WNBA 5, NFL/UFL 4, MLB 25, NHL 12, soccer 6 (Euro) / 10 (MLS family), ncaab/ncaaw 3, ncaaf 2, cbase/csoft 6, ncaamh 3.
- Rank path (college with at least one top-25): L = c·(rankEq_away − rankEq_home) + h; unranked or rank > 25 counts as 35 (`unrankedAs`, `pollSize`). Slopes (`perRankStep`): ncaab 0.045, ncaaw 0.06, ncaaf 0.05, cbase 0.02, csoft 0.03, ncaamh 0.025.
- Tournament seeds: rankEq = 4·seed − 2 with their own slope (`perSeedStep`: ncaab 0.035, ncaaw 0.05); the rank slope made a 5-v-12 a 22% underdog against ~35% historically. Basketball brackets only; CFP seeds skipped (auto-bid distortion, always has odds).
- Home logits (`homeEdge`): NBA/WNBA 0.20, NFL 0.15, UFL 0.10, MLB/NHL 0.15, ncaab 0.40, ncaaw 0.35, ncaaf 0.25, cbase 0.25, csoft/ncaamh 0.20, Euro soccer 0.30, MLS/Liga MX 0.45, NWSL 0.30; neutral site 0.
- Refuse: UCL/UEL, FIFA WC/WWC, Olympics, cross-conference college without a rank, table positions as input (use rates; positions only for copy).
- No penalty side. Ryan kept one narrow bump (`courtStorm`): +3 for an unranked or 10+-places-lower college HOME team leading a top-10 visitor late, regular season, not neutral.
- Insight: error in `p` below the size curve's saturation point is free; calibration matters only in the 0.15–0.38 band, so lean under-confident. The shape is Ryan's call; tune numbers from replays.

## Rank as a separate boost (idea, not built)

`curatedRank` is a better discriminator than any bowl-tier list, but it belongs in a separate always-on matchup-quality boost, not the postseason ladder (a top-10 v top-10 November game deserves the nudge and currently gets none). Suggested: both ranked +2, both top-10 +3 to +4, one ranked 0 to +1. Traps: unranked arrives as 99, not absent; ESPN may put the TOURNAMENT SEED in `curatedRank` for bracket games (making "≤ 25" meaningless); poll data is college-only.
