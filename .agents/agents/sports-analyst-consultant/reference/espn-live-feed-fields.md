# ESPN Live Feed: Fields, Shapes and Break Signatures by Sport

Measured on live payloads and recordings (2026-09 to 2026-11). The recordings now live under `scripts/powerscore/recordings/` (one dated folder, 2026-10-09, still present) and the packages that read them are `packages/sideline` (parsers) and `packages/powerscore-tools`. Re-probe anything marked unverified before building on it.

## Endpoint behaviour

- Core `competitions/{c}/situation` is per-sport and richer than the scoreboard `situation`, and ran about one poll (~15 s) ahead of the Site scoreboard. The CDN game package lagged 20+ plays: never use CDN for live state.
- Core `situation` fields seen:
  - NHL: `powerPlay`, `emptyNet` booleans (only `false` observed so far). The scoreboard's NHL situation has `lastPlay` only.
  - WNBA: `homeTimeouts.timeoutsRemainingCurrent`, `homeFouls.{teamFoulsCurrent,foulsToGive,bonusState}` (`NONE`/`DOUBLE` seen).
  - MLB: balls/strikes/outs + `dueUp[]`. NFL: down/yardLine/distance/isRedZone/home+awayTimeouts. Tennis: `server` only.
- Core `lastPlay`: basketball carries `possessionTeam`; soccer carries `redCard`, `yellowCard`, `penaltyKick`, `ownGoal`, `addedClock`.
- Core `relevancy`: `{type, value, factors[]}` (CFB IMPORTANT 80; WNBA `NO_CONFIGURATION` 0).
- No win probability for NHL (Core probabilities 400, summary `winprobability` absent) or EPL (no key). The WP-variance boost is silently neutral for hockey and soccer.
- NHL summary plays: penalties carry `type.penaltyMinutes`, `type.penaltyType`; goals carry `strength` (Power Play / Even Strength).
- Soccer scoreboard `details[]` has redCard/penaltyKick/ownGoal flags (`penaltyKick` marks a scored penalty, too late for "awarded"), and competitor stats `shotsOnTarget`, `wonCorners`, `possessionPct`.
- Soccer Core `momentum`: one item per minute, attributed to one competitor, `probability` peaks ~0.10. Verified on a final match only; empty for NHL/NFL/MLB/WNBA/CFB.
- Tennis live: per-set games in `linescores`, `possession` = server, ~10 concurrent ATP matches; no point score, plays or probabilities, so break points are undetectable.
- Cricket: summary `linescores[]` has runs/wickets/overs/target/isBatting. Traps: "Stumps" reports `state:"in"`; domestic women's games report live with empty scores; the Site scoreboard 404s.
- MMA: round, clock, result, no live scoring. Golf web leaderboard has per-player hole/thru/position/`playoff`/`featured`.
- Unverified: NHL `powerPlay: true`, soccer penalty-awarded play type, volleyball live point updates.

## Linescores and period shapes (summary header, `header.competitions[0].competitors[].linescores`)

- Soccer linescores are `null` on the scoreboard; only `/summary` carries them. The array is positionally fixed: `[1H, 2H, ET1, ET2, PENS]`, with 2 entries at FT, 4 at AET, 5 at penalties. Index 4 is always the shootout.
- MLS Round One goes straight to penalties by rule, and ESPN still emits 5 entries with indices 2 and 3 zero-filled. A scoreless real ET (SUI-COL 0-0, WC 2026) is byte-identical, so phantom ET columns are unavoidable from linescores alone. Accepted.
- Soccer penalties do NOT sum into `score` (EGY: `score: 1`, linescores `1,0,0,0,4`). Totals come from `score`, never a row sum. `competitor.shootoutScore` (float) duplicates index 4, absent for hockey.
- Hockey's shootout entry is the awarded goal (0 or 1), not the tally, and it DOES sum into `score`. Opposite of soccer on both counts.
- Hockey playoff 2OT is also 5 entries. Disambiguate with the `status.type.shortDetail` suffix (`Final/SO` vs `Final/2OT`). Shootouts never occur in NHL playoffs. Never infer a shootout from array length.
- Summary-header linescore objects carry only `displayValue`: position is the only information.
- `status.period` is unreliable on the summary header (present for the World Cup, `None` for MLS and NHL); populated on the scoreboard. Don't key labels on it.
- Soccer status types: `28 STATUS_FULL_TIME` / `FT`, `45 STATUS_FINAL_AET` / `AET`, `47 STATUS_FINAL_PEN` / `FT-Pens`. `AET` is a result qualifier, never a column heading.
- Soccer clock: ESPN counts up continuously (0' to 90'+) across halves; the engine handles it with `clockIsFullGameElapsed: true` (`packages/powerscore/src/leagues.ts`, `getClockSecondsRemaining` in `packages/powerscore/src/progress.ts`). MLS example: 85th minute = `clockSeconds` 5100, period 2, so 5100 − 2700 = 2400 into the half, 300 s left. Injury time (> 5400) clamps to 0 s remaining, which maps all stoppage time to maximum late-game credit. Soccer `zeroZeroPenaltyPeriods` is `[1]`.
- Soccer `status.clock` freezes at 2700/5400 through stoppage time, and the displayClock prime notation ticks once a minute, so a stall detector can misfire inside a minute.

## Baseball timing (measured 2026-10-09 over every live MLB frame)

- `situation.dueUp` (always 3 entries) appears at `Mid`/`End` and at the start of a half before the first batter. It is absent in ~4,150 of ~4,160 frames that have a batter. `batter`/`pitcher` (so `Game.atBat`) are absent between innings. The at-bat panel and a due-up list are effectively mutually exclusive; a fixture with both is a state the runtime never produces.
- Each dueUp entry carries `athlete.team.id`, `batOrder` (wraps 8, 9, 1), `period`, `summary` ("0-0" at the top of a game).
- `Mid` → `topOfInning` false (home bats next, correct). `End` → `topOfInning` undefined (only `inningEnded: true`); away bats next there, so anything colouring "the batting team" goes neutral at End frames.
- `Mid`/`End` innings arrive as `STATUS_IN_PROGRESS` with outs 0 and empty bases, so a blind timeline shows "B5 --- 0out", not a break.
- When a PR claims when an ESPN field is present, check it against the recordings, not the issue text. Recordings are gzipped JSONL (`{"t":"scoreboard","league":...,"events":[...]}`); the newest hourly file is still being written, so catch `EOFError`.

## Commercial-break signatures (measured on recordings 2026-10-03..11)

- Parser caveat: `intermission` is computed in `packages/sideline/src/scoreboardEvent.ts:496` from the status NAME only (`HALFTIME|END_PERIOD|INTERMISSION`). MLB `Middle 5th`/`End 5th` arrive as `STATUS_IN_PROGRESS`, so they never set it. Half-inning breaks are handled separately by `packages/core/src/commercialBreaks.ts` (`inningBreak`). "End of Nth Quarter/Period" detail shows under IN_PROGRESS for several polls before END_PERIOD (NCAAF worst).
- `lastPlay` signatures (gap measured after):
  - NFL `Official Timeout` = the network TV break, p50 169 s. `Two-minute warning` p50 181 s. Team `Timeout` p50 61 s.
  - CFB logs NO TV timeouts. Infer from `Extra Point Good` (p50 184 s), FG Good (121 s), End Period (258 s).
  - NHL `Stoppage` with text `TV Timeout` p50 121 s, clustered at 13/9/5 min remaining (rule: after 6/10/14 elapsed).
  - NBA `Full Timeout` p50 169 s, peaks at 6:xx and 2:xx (mandatory under 7 and under 3). WNBA `Official Timeout` at ~4–5 min, p50 196 s. `Reset Timeout` is not a commercial.
  - MLB: postseason break p50 ~160 s in detail state (3:10 timer); mid-inning pitcher-id change p50 197 s pitch-to-pitch. ABS `- Overturned/- Confirmed` are 15–30 s, not breaks.
  - NCAA men's hockey scoreboard has no `lastPlay`, so stall is the only in-play signal there.
- Rules (2026): MLB break timer 2:15 local / 2:40 national / 3:10 postseason (same for pitching changes). NCAA softball 90 s. College baseball ~2:00 (2:30 new pitcher), unconfirmed. CFB TV format 3-4-3-4 or 4-4-4-4, 2-minute timeout since 2024. NCAA men's hoops media timeouts under 16/12/8/4; since May 2026 the clock must run between back-to-back media timeouts. FIFA WC 2026: 3:00 hydration break ~22' each half.
- Never penalise reviews or late one-possession timeouts. Re-verify ncaab/ncaaw/UFL play-type text when their seasons start (no recordings exist).

## Content-aware switching measurements (2026-10-20, from cached play-by-play wallclocks)

Residual = wait from a random in-play moment to the next break (length-weighted), before detection lag.
- MLB (15 postseason games): PA start→result p50 67 s, p90 135, p95 157; residual p50 43, p90 112, p95 138; 4.2 pitches/PA. Regular season likely 10–15% faster.
- NBA (7 preseason): game clock live between dead balls p50 26, p90 77; residual p50 23, p90 68, p95 84. WNBA (2 Finals games) residual p50 27, p90 108 (thin).
- NHL (9 games): faceoff→whistle p50 46, p90 127; residual p50 41, p75 79, p90 135, p95 178. Stoppage lengths: icing p50 31, goalie freeze 38, goal 49, penalty 59, TV timeout 148.
- NFL play→play wallclock p50 43, p75 54; CFB p50 42, p75 57. Gaps over 150 s are Official Timeout / two-minute warning (NFL) or kickoff/punt/TD (CFB).
- Rules decided (Ryan): soccer is exempt; baseball break = plate-appearance end; single on/off toggle; caps are constants; Switch Delay applies after detection; the cap never resets when the target changes mid-hold; cancel the hold if the decision reverses.
- Shipped caps live in `packages/core/src/playBreaks.ts` and are authoritative: baseball 120 s (cbase 150, csoft 100), football 45 s, basketball 90 s, hockey 90 s; `ncaaf` and `ncaamh` are not held. The analyst's original recommendation (football 60 s, NBA/WNBA 75 s) was adjusted when built.
- Break proxies: baseball = batter id differs from hold-start batter (ignore if count carried over, e.g. pinch hitter mid-count); pitcher id change and inning Mid/End are immediate; outs/runners/score changes alone are not PA ends (CS, WP, balk). Football = any new play id; score, possession change, timeout/two-minute/end-period immediate; `lastPlay` id unchanged for ~50 s = extended stoppage; the clock is useless as a dead-ball proxy (NCAA clock stops on first downs only in the last 2:00 of each half since 2023). Basketball/hockey = clock frozen across polls = dead now; game-clock delta below wall delta minus ~6 s = a whistle happened between polls; made baskets aren't breaks except when the clock stops (last 2:00 of 4th/OT NBA/WNBA/FIBA; last 59.9 s NCAA). Clutch free throws: wait for the last FT of the trip.
- Recommended narrow target overrides: walk-off/last-out PA, final-30 s one-possession, final-2:00 one-score in scoring range or on 4th down, NCAA football OT, hockey shootout. Don't override when the leaving game is itself in such a state.
- Re-measure MLB and NBA on regular-season recordings when they exist.

## College hockey standings feed (curled 2026-11-07)

- `points` is 0.0 for every team all season; `winPercent` ignores ties; `OTWins`/`OTLosses` (capital OT, so the `otLosses` spec key never matches) are 0; `pointsFor/Against` 0; records are overall only with no conference split.
- Men's sends ties as `tiegames`, women's as `ties`. Women's is ONE national 45-team table with no conference children. NFL `winPercent` counts a tie as half, so football is fine.
- Decision: rank by our own (W + 0.5·T)/GP (the college hockey ranking-site / NPI convention), show W L T PCT, gate on the league (not a zero-detection heuristic), tiebreak by more wins, then fewer losses, then feed order (never fewer GP). Don't show derived 2-1-0 points (conferences award 3-2-1-0 on conference games only). Label the table as the overall record. Men's D-I selection tool is the NPI (replaced PairWise in 2025–26).

## Racing feasibility (audited 2026-08-03): not worth building yet

- Cadence mismatch: ~1 live event across f1/nascar-premier/nascar-secondary/nascar-truck/irl at any time, so there's nothing to switch to or from.
- Live in-race data is unverified: every sampled competition reported `liveAvailable: false`. NASCAR's `gameSource` is `basic/manual` with hard-zeroed per-competitor fields and empty `gapToLeader`; F1's is `scrubbed/full` (`behindTime`, `pitsTaken`, `lapsLead`, per-competitor `status`); IndyCar sits between. The league best suited to PowerScore (NASCAR) has the thinnest feed.
- Status schema has `period` (= lap), `clock`, and `flag` (saw `CHECKER` post-race; live values GREEN/YELLOW/RED/SC inferred, not observed). F1 events hold 5 competitions (FP1–FP3, Qualifying, Race): filter to the Race one.
- No overtake/DRS event feed. Racing breaks the two-sided `Game` shape (N-way field, gaps not scores), and a caution suppresses passing while the restart is peak excitement, which the stall logic can't express.
- If ever pursued: a separate `Race`/`RaceConfig` and scorer path, an opt-in "Race Mode", and a restart-window boost (3–5 laps after a caution) as the highest-value signal. Re-verify `liveAvailable` and live `flag` values during a real race first.

## Ranked live-moment ideas (2026-10-01; many since shipped, see powerscore-scientist references)

1. Baseball runner boost by tying/go-ahead position + outs. 2. Football one-score two-minute drill. 3. Soccer red card from `details[]`. 4. Hockey empty net / power play via Core `situation`. 5. More big soccer leagues (same schema). 6. Football 4th-and-short late. 7. Basketball last possession (Core `lastPlay.possessionTeam` + numeric clock). 8. NCAA women's volleyball, then tennis, then CFL. Soccer penalty-awarded is high value but its pre-kick play type is unverified.
