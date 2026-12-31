---
title: PowerScore boosts and penalties
navLabel: Boosts and penalties
description: Every boost and penalty PowerScore 3 applies on top of a mode's signals, with the condition that triggers each one, its maximum, and the caps they share.
section: powerscore
order: 4
---

Signals measure how a game is going. Boosts and penalties handle the smaller, moment-shaped things the signals can't see: a runner on third in the 9th, a pulled goalie, a pregame underdog still alive. They sit on top of the signals and never replace any of them.

A boost pays nothing while the game isn't live (`status: 'in'`) or while play is frozen at halftime, an intermission, or a delay. Each one is recomputed from the current game state on every call, so there's nothing to clear when the moment passes.

Every boost a mode pays shows up in `score.boosts` as `{ id, points, meta?, details? }`, where `details` holds the reason fragments that describe it, at `0` when it isn't paying. Look one up with `boostPoints(score, 'noHitter')`.

## Which mode keeps which boosts

| Mode | Boosts |
|---|---|
| Classic | Every boost on this page, plus the win probability modifier and the commercial break deduction |
| Blowouts | No-hitter and Upset Rout, plus the commercial break deduction. No postseason boost, since a playoff blowout has settled its result. |
| Fantasy | None, and no break deduction |

The favorite, rivalry, postseason, and manual boosts at the [bottom of the page](#favorite-rivalry-postseason-and-manual-boosts) apply in every mode, except that Blowouts skips the postseason boost.

## Classic's moment boosts

| Boost | Id | Pays for | Max |
|---|---|---|---|
| [Scoring opportunity](#scoring-opportunity) | `scoringOpportunity` | Runners on base, a football drive inside the red zone, or a hockey power play or empty net | 20 |
| [Go-ahead run](#go-ahead-run) | `goAheadRun` | The go-ahead or tying run on base in baseball and softball | 10 |
| [Two-minute drill](#two-minute-drill) | `twoMinuteDrill` | A football team with the ball, tied or down one score, in the closing minutes | 12 |
| [Last shot](#last-shot) | `lastShot` | A basketball game within 3 points with less time left than on the shot clock | 12 |
| [Sudden death](#sudden-death) | `suddenDeath` | Playoff hockey overtime, college and UFL overtime, and shootouts | 12 |
| [Red card](#red-card) | `redCard` | A sending-off in a tied or one-goal soccer match | 15 |
| [No-hitter](#no-hitter) | `noHitter` | A baseball or softball game with a team still hitless | 70 |
| [Upset watch](#upset-watch) | `upsetWatch` | The pregame underdog leading or within a score | 12 |
| [Stakes](#stakes) | `stakes` | A series on the brink, two ranked teams, a late-season race | 10 |

Those maximums are per boost. The next section is why they don't all stack.

## Caps on the buckets

Boosts share caps, so a lot of small things happening at once can't push a game past what a one-score swing in the final minute would earn.

| Bucket | Cap | What's in it | Why |
|---|---|---|---|
| Moments | 20 | Scoring opportunity, go-ahead run, two-minute drill, last shot, sudden death, red card | A tied game at the buzzer scores about 80 before boosts, so a full moment lifts it to 100. A one-score final minute lands in the high 80s, and not every tight game pins at 100. |
| No-hitter | 70 | No-hitter | A bid lasts innings, not a moment, and it has to lift a 6-0 game past tied ones. |
| Context | 16 | Upset watch, stakes | They can happen together (a ranked underdog), but together they stay below a late one-score swing, so context never outranks live action. |

Inside a bucket, boosts earlier in the table above are paid first, and the cap trims whatever's left over. Upset Rout, Blowouts' version of upset watch, has no bucket.

## Scoring opportunity

A scoring threat the score itself doesn't show yet.

**Baseball and softball**, by runner count:

| Runners on base | Boost |
|---|---|
| None | 0 |
| One | 3 |
| Two | 6 |
| Three (bases loaded) | 10 |

It pays nothing at 3 outs. Runners can linger on a scoreboard for a poll after the last out, and nothing can happen with them.

**The extra-inning runner.** Where the rules start every extra inning with a runner on second (MLB in the regular season and the World Baseball Classic from the 10th, college softball from the 8th), that runner counts half until the inning does something: an out, or another runner on base.

**Football**, gated on how close the game already is. This only applies when `isRedZone` is true.

| Margin | Base value |
|---|---|
| Within the close band (football: 9 points) | 10 |
| Within the fringe band (14 points) | 5 |
| Beyond that | 0 |

The base value is then weighted by down:

| Situation | Multiplier |
|---|---|
| 4th down and goal-to-go | ×1.5 |
| 4th down (not goal-to-go) | ×1.35 |
| 3rd down, 3 yards or fewer to go | ×1.15 |
| Anything else, including a missing `down` | ×1 |

A base value of `0` stays `0` no matter the down. An unconditional boost on top of a blowout would undo what closeness and late-game pressure already scored correctly low. Goal-to-go only raises the multiplier on 4th down, since on an earlier down it describes the odds of a score rather than what decides possession.

**Hockey** pays for a [power play or an empty net](#power-play-and-empty-net).

The exported constants behind these tables are `scoringOpportunityBaseRunnerBoosts`, `scoringOpportunityRedZoneBoost`, `scoringOpportunityRedZoneFringeBoost`, `redZoneDownMultipliers`, and `thirdAndShortDistance`.

### Power play and empty net

Hockey's scoring opportunity. Both read `context`, because they come from the situation feed rather than the scoreboard. A 6-on-4 is both at once, so the two add up and the moments cap holds the sum at 20.

**Empty net** pays in the last 4 minutes of the 3rd period when the game is one or two goals apart: **12** at one goal, **7** at two. When the feed says whose net is empty, it only pays for the trailing team's. A leader's empty net means a delayed penalty, and the goalie is back in seconds. Set `context.emptyNet` only once the feed has reported it on two polls in a row, for the same reason.

**Power play** pays in tied and one- or two-goal games. Late (3rd period or later) it pays more:

| Game | Late | Earlier |
|---|---|---|
| Tied | 10 | 4 |
| One goal, the trailing team has the man advantage | 10 | 4 |
| One goal, the leading team has it | 5 | 2 |
| Two goals, the trailing team has it | 5 | 2 |
| Two goals, the leading team has it | 0 | 0 |

When the feed only says that a power play is on, not whose, the boost assumes the trailing team is as likely to have it as not and pays a little less: 7 or 3 at one goal, 3 or 2 at two.

## Go-ahead run

Baseball and softball. Needs `baseRunners`, `topOfInning`, `outs`, and `period`. Pays on top of the runner count above, and only when the batting team has the run that matters on base:

| On base | Pays |
|---|---|
| The go-ahead run: tied with anyone on, down one with two on, down two with the bases loaded | 8 |
| The tying run: down one with one on, down two with two on, down three with the bases loaded | 5 |

Only the higher row applies. The base value is then weighted by inning:

- Before the 6th inning (the 5th in softball), half. A threat in the 3rd is real, but the game has plenty of innings to answer it.
- From there to the last regulation inning, 50% rising to 100%.
- Extra innings, 100%.
- ×1.25 when it's the last chance: the home team batting in the final inning or later, where the go-ahead run is the winning run, or a trailing road team in the top of it, which may not bat again.

The maximum is 10: an 8 at full weight, times the last-chance bump. At 3 outs it pays nothing.

The untouched extra-inning runner from [Scoring opportunity](#scoring-opportunity) counts half here too.

## Two-minute drill

Football. Needs `possession`, `yardsToEndZone`, and a live `down`. Pays in the 4th quarter and overtime, and only to the team with the ball, and only when it can still tie or win with one score:

- **Tied:** the last 2 minutes.
- **Trailing by one score** (8 points, or 9 in the UFL, where a try can be worth 3): the last 4 minutes.

A team running out the clock with a lead pays nothing. Neither does an NCAA or UFL overtime, which has no game clock.

The 12 points are scaled by four things: how little time is left (full at 40 seconds), field position (full from the opponent's 35, or 30 in college, down to 40% at your own 20), timeouts left (85% with none, 100% with three, 92.5% when the feed doesn't say), and the margin (full when tied or down 1 or 2, shrinking to 70% at 8 down). Between plays, after a score, a feed sends a down that means nothing, and the boost pays 0 until the next snap.

**Kicking off.** One exception: when the team that just scored is still down one score in the last 4 minutes of the 4th quarter, the boost pays for the kickoff that's coming, at three quarters of what a drill would pay at the same clock and margin. It reads `context.history` to see who scored, and stops 5 minutes after the score.

## Last shot

Basketball. Pays in the final period or overtime when the game is within 3 points and less time is left than on the shot clock: 24 seconds, or 30 in college.

It starts at 60% of 12 the moment the game clock drops under the shot clock and builds to the full 12 with 5 seconds left. A 3-point game, where the trailing team needs a three just to tie, pays three quarters. At 0:00 it pays nothing.

## Sudden death

Overtimes where the next score can end it, and shootouts.

| Situation | Pays |
|---|---|
| Playoff hockey overtime | 4 in the first overtime, 8 in the second, 12 from the third on |
| A regular-season hockey shootout | 10 |
| A penalty shootout | 12 when it's tied, 8 one goal apart, 4 two apart, 0 beyond that |
| College football overtime, within one score | 4, then 8, then 12 from the third overtime, when it's down to two-point tries |
| UFL overtime | 12, since it starts with two-point tries |

Regular-season 3-on-3 hockey overtime and NFL overtime pay nothing. Penalty shootout goals come from `shootoutScore` on each team, and without them a penalty shootout pays a flat 10. Hockey feeds don't send shootout goals, so a hockey shootout is always 10.

## Red card

Soccer. Needs `redCards`, a list of `{ side, minute }`. A red card in a tied or one-goal match is the kind of thing a fan flips over for, and it pays most right after it happens:

| When the card came | Pays |
|---|---|
| Tied, or the carded team leads by one | 10 |
| The carded team trails by one | 7 |
| The carded team leads by two | 5 |
| Anything wider | 0 |

It pays in full for 2 game minutes, then fades to 0 by the 10th. A second card for the same team pays 1.5 times as much, which is the 15 maximum. It's rechecked against the score on every poll, so a goal that opens the game up ends the boost early.

**Ten men.** A red card also bumps [Closeness](/arenaswap/docs/powerscore/signals/#closeness) by 4 points when the team a man down is the one protecting a one-goal lead. They concede far more often than a full side does, so the game is closer than the score says. This stays on for as long as that's the situation, not just for ten minutes.

## No-hitter

Baseball and softball. Needs `hits` on each team, plus `period` and `topOfInning`. One team with no hits pays for a **no-hit bid**, which starts late and grows with each hitless inning:

- **Starts** after the 5th complete inning of a 9-inning game, and after the 3rd in softball.
- **Climbs** with every complete hitless inning: 10, 22, 38, then 52 and holding. While the pitching staff chasing the bid is on the field, it also adds points out by out, so it keeps growing inside an inning.
- **Weighs down** by 30% while that staff is in the dugout, since nothing is happening to the bid. Softball bids are scaled to 60%.

When both teams are hitless, the bigger bid pays in full and the other at half. The no-hitter has its own cap of 70, outside the moments, because a bid lasts innings and has to lift a 6-0 game past tied ones.

## Upset watch

Any sport. Reads `context.pregameLine` first, and it has to be the line from before the game. A live line moves with the score and would erase the very upset you're trying to see.

With no line, or one that doesn't say how big the favorite is, it estimates the underdog's chance itself:

- **Poll rank or seed, in college.** When either team is in the top 25, the ranks are compared, with an unranked team counted as 35th. In the men's and women's basketball tournaments, the seeds are compared instead.
- **Standings, everywhere else.** Win rates from `context.standings`, each pulled toward .500 by a set number of games for its league (14 in the NBA, 70 in MLB), so a 3-0 start doesn't read as a juggernaut. College teams compare conference records, and only inside one conference. Nothing pays until both teams have played enough: 5 games in the NBA, 25 in MLB, 6 in the big European leagues.
- The home team gets its league's home edge, except at a neutral site. Cross-league competitions (the Champions League, the Europa League, World Cups, the Olympics) get no estimate.

A betting line always wins over the estimate.

It pays when the pregame underdog is leading, tied, or within one score, once the game is past halfway. Three things set the number, up to a maximum of 12:

- **Odds.** A coin-flip game pays nothing. The longer the odds, the more it pays, and it's full for a long shot. Moneylines work in any sport, and a spread works for basketball and football. A draw in soccer counts as half an upset.
- **Time.** Nothing before halfway, half from halfway, and full once the game is late (three quarters through in basketball and football, two thirds in most other sports).
- **State.** Full when the underdog leads, 80% when it's tied (70% in soccer), and half when it trails by a score or less.

In college, an unranked or much lower-ranked home team (10 or more places below, an unranked team counting as 35th) leading a top-10 visitor late adds 3 more. Regular season and home floors only. It's the one case where upset watch pays more than 12.

### Upset Rout

Blowouts' version. The underdog isn't hanging around: it's running the favorite off the field. It pays when the pregame underdog leads by more than the sport's out-of-reach margin (18 points in basketball, 14 in football, 3 goals in hockey and soccer, 5 runs in baseball), using the same odds and time scaling as upset watch and the same maximum of 12.

## Stakes

What the result decides. The maximum is 10, and the number is scaled by how close the game is: in full inside the sport's close band, halved for a fringe-margin game or a rout still in its first half, and nothing for a rout that's already late. A decided Game 7 has nothing left to decide.

Stakes is kept apart by season so it never double-counts the postseason boost. In the postseason it reads the series. Otherwise it reads rankings and the table.

| Stakes | Needs | Pays |
|---|---|---|
| A series on the brink | `game.series`, postseason only | 10 when both teams are one win from the series in a best of 7 (9 in a best of 5, 8 in a best of 3). 4 to 7 when one team faces elimination: 7 for a 3-2 series in a best of 7, 4 for a sweep bid. |
| Two ranked teams | `rank` on each team, regular season only | 6 when the lower-ranked team is top 5. 5 when it's top 10. 4 when one team is top 10. 3 for any other pair in the top 25. |
| A late-season race | `context.stakes`, regular season only | 5 when winning clinches something or losing eliminates a team. 6 within a few points of the title or the relegation line. 4 for the top European places. 3 for any other table line or when still in the hunt. |

For a race, the team with the most at stake pays in full and the other team at half, capped at 6. Ranked and race add together, and the total is capped at 10.

## Win probability swings

Classic only. `computeWinProbVarianceScore(line, nowProgress?, sport?)` returns a modifier from `-scoreWinProbVarianceMax` to `+scoreWinProbVarianceMax` (±5). Pass `context.winProbability` to `scoreGame`, and the modifier is folded into the total on its own, measured from the game's current point in [`getTimelineProgress`](/arenaswap/docs/powerscore/api-reference/#config-and-progress).

The line is the home team's win probability, one reading per play, oldest first. Each reading is a [`WinProbabilityReading`](/arenaswap/docs/powerscore/types/#winprobabilityreading): `homeWinProbability` from 0 to 1, and `progress`, how far into the game its play came. A bare `number[]` still works, and its readings are spread evenly from the start of the game to now.

It needs 3 readings and a tenth of the game played. Before that it returns `undefined`, and the result's `winProbabilityVariance` field is left off entirely rather than set to `0`. Readings that aren't finite are dropped first.

The modifier pays the larger of two bonuses, both measured over the recent stretch of the game. Everything fades by half every `halfLife`, a tenth of regulation: about 4 minutes of college basketball, 5 of the NBA, 6 of football, or an inning of baseball.

The **coin-flip bonus** pays for a game that has stayed close. It's +5 when the win probability has sat on 50% over the last four half-lives, and falls to 0 as the average distance from 50% reaches `coinFlipZeroDistance` (0.175).

The **swing bonus** pays for a game that's been moving. It blends two measures:

| Measure | What it adds up | Full at | Share of the blend |
|---|---|---|---|
| Movement | Every play-to-play change in win probability over the last four half-lives, each capped at 0.5 | `movementFullScale` | 70% |
| Swing | The biggest gap between the current reading and any reading in the last three half-lives, faded by half every two half-lives | `swingFullScale` | `swingWeight` (30%) |

A blend at `neutralBlend` pays 0 and a full blend pays +5. A reading that jumps more than 0.15 and comes straight back within 0.05 of where it was is a corrected play, and it's ignored.

Each sport has its own scales in `winProbabilityScales`, because a basketball game logs about three times as many plays per minute as a football game, and every play adds movement:

| Sport | `movementFullScale` | `swingFullScale` | `neutralBlend` |
|---|---|---|---|
| Basketball | 1.77 | 0.27 | 0.52 |
| Football | 0.77 | 0.23 | 0.54 |
| Baseball | 0.67 | 0.29 | 0.46 |

Other sports use basketball's, from `scorerTunables.scores.winProbabilityVariance.scales`.

The swing bonus fades out as the leader's win probability climbs from `openLead` (80%) to `decidedLead` (97%), so a blip in a decided game earns nothing.

When neither bonus pays, the modifier is 0 in the first half. From `penaltyFromProgress` (halfway through regulation) it's a penalty of up to −5 that grows with how decided and how quiet the game is: nothing while the game is still open, the full −5 once a game that hasn't moved is at 97%.

A lopsided start costs nothing once the game turns. A game that sat at 98% for most of the night and then swings to a coin flip earns the bonus as soon as the swings pile up, because only the recent stretch counts.

Each sport's `neutralBlend` is the median blend of its live, undecided moments across 565 finished games (275 basketball, 193 football, 97 baseball), and its full scales are the 90th percentiles of the same moments.

The modifier is added after the break deduction, not before it, and the result is clamped to 0 to 100 before any boost is added.

## Commercial break deduction

A flat deduction comes off the signals subtotal while a game is in a commercial break, so ArenaSwap doesn't switch to a game that's showing ads. The caller passes `context.onBreak`, and the engine takes a flat 15 points off the signals subtotal while it's `true`. That's `breakPenalty`. If some signals are disabled, the deduction scales up with the rest of the subtotal: 30 with half the signal ceiling switched off.

It comes off after the signals and before the win probability modifier, and it's a deduction, not a multiplier. Classic and Blowouts pay it. Fantasy doesn't. The result's `onBreak` and `breakPenalty` say whether it applied and how much came off. Both are `false` and `0` on a frozen halftime or intermission score.

`signalsSubtotal` on the result holds the pre-deduction sum, so a breakdown can show what the break cost. `scoreGame` doesn't detect breaks itself. The caller does. ArenaSwap reads inning breaks, pitching changes and TV timeouts from its scoreboard feed and passes the answer in.

## Favorite, rivalry, postseason, and manual boosts

These four come from you, not from the game, and they work in every mode. The one exception is Blowouts, which never pays the postseason boost. Pass them in `options`:

| Option | What it does |
|---|---|
| `favoriteTeamCount` and `favoriteBoostPoints` | Points for each favorite team in the game, so a matchup of two favorites pays twice. |
| `rivalry` and `rivalryBoostPoints` | Points for a rivalry game, in full within one score (8 in American football, 9 in the UFL) or in overtime, then in a straight line down to 0 at the sport's rout margin, `closenessMargins[2]`. With a favorite in the game, the two add up as the bigger boost plus half the smaller one. |
| `postseasonBoostPoints` and `game.postseasonRound` | Points for a title-deciding round (`0`), with a share for earlier ones: `1` semifinal 75%, `2` quarterfinal 50%, `3` anything earlier 25%. |
| `gameBoost` | A flat manual boost, such as one a viewer sets on a game. |

They show up in `score.boosts` as `favoriteBoost`, `rivalryBoost`, `postseasonBoost`, and `gameBoost`, once you've asked for them. The `rivalryBoost` row holds only the rivalry's share of a combined total, and its `details` send `rivalry` (`id`, `name`), `rivalrySide` (`side`, `team`) when there's a side, and `rivalryClose` or `rivalryMargin` (`margin`). The favorite, rivalry and postseason boosts are added after the mode's own boosts and its blend, and the total is capped at 100 again. `gameBoost` is added last, and it is the only thing allowed past 100. That's deliberate: a game a viewer pins should be able to beat a perfect score.

None of them pay anything unless you give them points. The package has no default for any of them. How ArenaSwap turns a viewer's saved settings into these numbers is in [its own docs](/arenaswap/docs/extension/settings/#scoring), not this package.

## If you're still on the 2.x API

`computePowerScore` keeps its 2.x behavior: signals and win probability, with none of the moment boosts. `computeScoringOpportunityBoost(game)` still returns the scoring-opportunity number on its own, and `normalizePowerScoreResult` still clamps and passes through `favoriteBonus`, `gameBoost`, and `postseasonBoost` for a result you build by hand. All of these are deprecated but working. See [the API reference](/arenaswap/docs/powerscore/api-reference/#the-2x-api) for the full list.
