<div align="center">

# `powerscore`

**PowerScore** turns a live game into one number from 0 to 100: how worth watching it is right now. Give it the score, the clock and whatever else your feed knows. It gives back a score and the reasons for it.

![npm](https://img.shields.io/npm/v/powerscore?color=CB3837&logo=npm&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Jest](https://img.shields.io/badge/Jest-30-C21325?logo=jest&logoColor=white)
![License](https://img.shields.io/badge/license-ISC-blue)

</div>

---

3.0 adds **modes**. The same game can be scored as *Classic* (is it close and tense?), *Blowouts* (is somebody getting run off the field?) or *Fantasy* (are my players about to do something?). It also adds **moment boosts**: a runner on third in the 9th, a two-minute drill, a red card, a pulled goalie, a no-hitter still going. Everything runs locally, with no dependencies and no network calls.

- Website: https://hiteacheryouare.github.io/arenaswap/powerscore/
- npm: https://www.npmjs.com/package/powerscore
- Source: https://github.com/hiteacheryouare/arenaswap

---

## Installation

```bash
npm install powerscore
```

---

## Quick start

```ts
import { scoreGame } from 'powerscore';

const score = scoreGame({
	id: 'game-1',
	league: 'nba',
	sportType: 'basketball',
	status: 'in',
	homeTeam: { nickname: 'Celtics', score: 98 },
	awayTeam: { nickname: 'Lakers', score: 96 },
	period: 4,
	clockSeconds: 74,
});

score.total;  // 0–100
score.reason; // "Celtics up 2 with 1:14 left"
```

`scoreGame(game, context, options)` takes three things:

| Argument | What it is |
|---|---|
| `game` | The state of the game right now. Required: `id`, `league`, `sportType`, both scores. `period` and `clockSeconds` are how it knows how late it is. |
| `context` | Everything the game itself doesn't carry: history, win probability, the pregame line, rosters. All optional. |
| `options` | How to score: which mode, switched-off signals, favorite, rivalry and postseason boosts, config overrides. All optional. |

That minimum gets you the two score-and-clock signals (Closeness and Late-Game Pressure). Status `'in'` is what the boosts check before they pay anything. Each optional field below switches more on. Leave one out and the part that needs it scores 0. Nothing throws.

| Give it | In | And these switch on |
|---|---|---|
| Score snapshots, oldest first | `context.history` | Momentum, Lead Changes, Comeback Factor. Needs at least 3 snapshots. |
| Win probability, 0–1 per poll | `context.winProbability` | The ±5 win probability modifier. Needs at least 5 values. |
| Whether the game is in a commercial break | `context.onBreak` | The break deduction. |
| `possession`, `yardsToEndZone`, `down`, `distance`, and `timeouts` on the team | `game`, `game.homeTeam` | The two-minute drill and Fantasy's football situation. |
| `isRedZone`, plus `down`, `distance` and `isGoalToGo` | `game` | The red zone boost. |
| `baseRunners`, `outs`, `topOfInning` | `game` | Runners on base, go-ahead run on base. |
| `hits` on each team | `game.homeTeam`, `game.awayTeam` | The no-hitter. |
| `series`, `rank` on each team | `game`, `game.homeTeam` | Stakes: a series on the brink, two ranked teams. |
| `context.stakes` | `context` | Stakes: a late-season race (clinch, elimination, a table line). |
| `pregameLine` | `context` | Upset watch. Use the line from *before* the game. A live line moves with the score and would erase the upset. |
| `context.standings`, `seed` on each team, `neutralSite` | `context`, `game.homeTeam`, `game` | Upset watch when there's no line: win rates from the standings, or college poll ranks and tournament seeds. |
| `redCards` | `game` | The red card boost (soccer). |
| `powerPlay`, `emptyNet` | `context` | Hockey's scoring opportunity. |
| `fantasy` | `context` | The Fantasy mode. |

Here is a fuller call: a football game in the final two minutes, trailing team with the ball.

```ts
const score = scoreGame(
	{
		id: 'game-2',
		league: 'nfl',
		sportType: 'football',
		status: 'in',
		homeTeam: { abbreviation: 'KC', nickname: 'Chiefs', score: 20, timeouts: 2 },
		awayTeam: { abbreviation: 'BUF', nickname: 'Bills', score: 17, timeouts: 1 },
		period: 4,
		clockSeconds: 95,
		possession: 'away',
		yardsToEndZone: 41,
		down: 2,
		distance: 7,
	},
	{ history, winProbability },
);

score.boosts.find(boost => boost.id === 'twoMinuteDrill');
// { id: 'twoMinuteDrill', points: 7, meta: { secondsLeft: 95, trailBy: 3 }, details: [ … ] }

score.reason; // "Bills down 3, driving from 41 yards out with 1:35 left"
```

---

## Use it with any data source

`Game` is generic over the league id. Your feed's own ids work as they are. A league the built-in table doesn't know is scored with its sport's defaults (the NBA's for basketball, the NHL's for hockey, MLB, the NFL, NCAA softball, MLS), so the right number of periods and the right clock length come for free.

If the defaults are wrong for your league, override them per call with `options.league` (period count, period length) or `options.sport` (margins, momentum thresholds, half-lives).

A Tuesday-night beer league hockey feed: three 15-minute periods, no stats beyond the score.

```ts
import { scoreGame, type Game } from 'powerscore';

interface BeerLeagueRow {
	rink: string;
	home: number;
	away: number;
	frame: number;
	minutesLeft: number;
}

const fromRink = (row: BeerLeagueRow): Game<string> => ({
	id: row.rink,
	league: 'tuesday-d-league',
	sportType: 'hockey',
	status: 'in',
	homeTeam: { score: row.home },
	awayTeam: { score: row.away },
	period: row.frame,
	clockSeconds: row.minutesLeft * 60,
});

const score = scoreGame(fromRink(row), {}, {
	league: { regularPeriods: 3, periodDurationSecs: 15 * 60 },
});
```

`sportType` is the one thing you have to get right: `'basketball' | 'football' | 'hockey' | 'baseball' | 'softball' | 'soccer'`.

The 31 built-in league ids (`allLeagueIds`) still work and carry their own tuning. See [Supported leagues](#supported-leagues).

---

## Modes

A mode answers one question about a game. Pick it with `options.mode`.

```ts
scoreGame(game, context, { mode: 'blowouts' });
```

| Mode | The question | Signals (ceiling) | Boosts it keeps |
|---|---|---|---|
| `'classic'` (default) | Is it close, late and swinging? | Closeness 42, Late-Game Pressure 38, Momentum 38, Lead Changes 18, Comeback Factor 20 | All of them (below), plus the break deduction and the win probability modifier |
| `'blowouts'` | Is somebody running away with it? | Blowout Margin 50, Sustained 30, Timing 25, Pile-On 15 | No-hitter, Upset Rout. Keeps the break deduction. |
| `'fantasy'` | Is something about to happen to my players? | Situation 50, Production 35, Exposure 15 | None. No break deduction. |

The signal ids, as they appear in `score.signals`: `closeness`, `lateGame`, `momentum`, `leadChanges`, `comeback`; `blowoutMargin`, `sustained`, `timing`, `pileOn`; `situation`, `production`, `exposure`.

Switch signals off with `options.disabledSignals`. The rest are rescaled to the mode's full range. Switch them all off and none of them are.

### Classic

The 2.x model, with the moment boosts added. Its signals are described under [Classic signal details](#classic-signal-details).

### Blowouts

Closeness turned inside out. Nothing until the game is two scores apart (the sport's second closeness margin), then climbing to full credit at a rout.

| Signal | Ceiling | What it measures |
|---|---|---|
| Blowout Margin | 50 | The margin, scaled up as the game goes on. Full credit at 30 points in basketball, 28 in football, 5 goals in hockey and soccer, 10 runs in baseball. |
| Sustained | 30 | How much of the history window the current leader has been more than two scores up. Needs 3 snapshots. |
| Timing | 25 | An early rout has more beatdown left to watch than one that is nearly over. |
| Pile-On | 15 | The leader is still extending: scoring runs counted in the leader's direction only. |

Blowouts is blended with Classic as a **floor**: `total = max(blowouts, 0.3 × classic)`. A close game keeps 30% of its Classic score, so a night with no beatdown still has something to switch to. Any real beatdown outranks the best of them.

Blowouts pays no postseason boost. A playoff blowout has settled its result, so it is no more worth switching to than a regular-season one. The mode sets `paysPostseason: false` to say so.

### Fantasy

Scores what your players are doing. It reads `context.fantasy`, one entry per rostered player.

```ts
const score = scoreGame(game, {
	history,
	fantasy: [
		{ id: 'p-1', name: 'Mahomes', side: 'home', position: 'QB' },
		{ id: 'p-2', name: 'Butker', side: 'home', position: 'K', pointEvents: [{ at: now - 40_000, points: 3 }] },
	],
}, { mode: 'fantasy' });
```

| Signal | Ceiling | What it measures |
|---|---|---|
| Situation | 50 | Where your players are in the game. Football: who has the ball, red zone, goal line, your kicker in range, your defense on the field. Baseball: at bat, on deck, pitching with runners on. Basketball and hockey: how close and late the game is. The best player counts in full, everyone else at a quarter. |
| Production | 35 | Fantasy points scored lately, fading like a lead change. Negative plays don't count. |
| Exposure | 15 | How many of your players are in the game: 5 each, up to 15. |

Fantasy is added on top of Classic as a **boost**: `total = min(100, classic + 0.6 × fantasy)`. Your players' games can only rise above their Classic score, and a game without them is plain Classic. An earlier 0.6/0.4 mix ranked a game with your player below the identical game without one, which is the opposite of the point. Change the weight with `options.classicBlend`:

```ts
scoreGame(game, context, {
	mode: 'fantasy',
	classicBlend: { kind: 'boost', weight: 0.8 },
});
```

A game with no active player in it (nobody in `context.fantasy`, or all marked `active: false`) has nothing for Fantasy to say. It is scored as Classic, and `score.modeId` says `'classic'` so you can tell. `options.classicDisabledSignals` is Classic's own switch list for that case, and for the blend.

### Classic boosts

Boosts are the smaller, moment-shaped inputs. They pay nothing while the game isn't live (`status: 'in'`) or play is frozen.

| Boost | Id | Pays for | Max |
|---|---|---|---|
| Scoring opportunity | `scoringOpportunity` | Runners on base (half for the extra-inning runner on second until the inning has an out or another runner); a football drive inside the red zone, weighted by down; a hockey power play in a tied or one- or two-goal game, or a pulled goalie in the last 4 minutes of the 3rd. | 20 |
| Go-ahead run | `goAheadRun` | Baseball and softball. The batting team has the go-ahead run on base, or failing that the tying run. Stronger late, and strongest when it's the last chance. Half for the untouched extra-inning runner. Pays nothing at 3 outs. | 10 |
| Two-minute drill | `twoMinuteDrill` | Football. The team with the ball is tied or down one score, inside the last 2 minutes (4 when trailing), weighted by field position and timeouts. Also pays, at three quarters, while a team that just scored is still down one score and about to kick off in the last 4 minutes. | 12 |
| Last shot | `lastShot` | Basketball. A game within 3 points in the final period or overtime, once less time is left than on the shot clock (24 seconds, 30 in college). Builds to full in the last 5 seconds, and a 3-point game pays three quarters. | 12 |
| Sudden death | `suddenDeath` | Playoff hockey overtime (4 an overtime, up to 12), college football overtime within one score (4, then 8, then 12 once it's two-point tries; UFL overtime starts there), a hockey shootout (10), and a penalty shootout (12 tied, 8 one apart, 4 two apart). | 12 |
| Red card | `redCard` | Soccer. A red card in a tied or one-goal game, or with the carded team up two, fading over the next 10 game minutes. | 15 |
| No-hitter | `noHitter` | Baseball and softball. One team has no hits, from the 6th inning (the 4th in softball), growing with each hitless inning. | 70 |
| Upset watch | `upsetWatch` | The pregame underdog leading, level or within one score, past halfway. Bigger the longer the odds, read from the line or, without one, from ranks and standings. 3 more for a college home team leading a top-10 visitor late. | 15 |
| Stakes | `stakes` | A playoff series on the brink, two ranked teams, a late-season race. Halved when the game isn't close. | 10 |

Boosts share caps. All of the moment boosts together can add at most **20**. The no-hitter has its own cap of **70**, because a bid lasts innings and has to lift a 6-0 game past tied ones. Upset watch and stakes together add at most **16**, so context never outranks live action.

Blowouts' Upset Rout is the underdog running the favorite off the field. It pays whenever the pregame underdog leads by more than the sport's blowout margin (its third closeness margin: 18 points in basketball, 14 in football, 3 goals, 5 runs).

---

## Build your own mode

`defineMode` checks a mode once, up front: no duplicate signal ids, positive ceilings, at least one signal.

```ts
import { defineMode, scoreGame, type PowerScoreMode } from 'powerscore';

const overtimeOnly: PowerScoreMode = defineMode({
	id: 'overtimeOnly',
	signals: [
		{
			id: 'extraTime',
			ceiling: 100,
			compute: ({ game, league }) => (
				(game.period ?? 0) > league.regularPeriods
					? { points: 100, reason: { key: 'overtime' } }
					: { points: 0 }
			),
		},
	],
	boosts: [],
	reasonPriority: ['extraTime'],
	usesBreakPenalty: false,
	usesWinProbability: false,
});

scoreGame(game, context, { mode: overtimeOnly });
```

A signal's `compute` gets the game, the context, the resolved sport and league config, the game's `progress` (0 at the start, 1 at the end of regulation and through overtime) and the `margin`. It returns `points` (clamped to the ceiling) and an optional `reason`.

A mode can also carry `boosts`, `bucketCaps`, a `classicBlend` (`{ kind: 'floor', factor }`, `{ kind: 'mix', weight }` for `total = weight × own + (1 − weight) × classic`, or `{ kind: 'boost', weight }` for `total = min(100, classic + weight × own)`), `paysPostseason` (default `true`; `false` withholds the postseason boost) and an `appliesTo(game, context)` that sends games it has nothing to say about to Classic.

`reasonPriority` lists the signals whose reasons may be read. The strongest of them speaks, and the order breaks ties. Reason keys the built-in modes know render as English in `score.reason`. A key of your own renders as itself, so translate from `score.reasons` rather than from the string.

---

## The result

`scoreGame` returns a `PowerScore`.

```ts
interface PowerScore {
	gameId: string;
	modeId: string;                 // the mode that actually scored it
	total: number;                  // 0–100, above 100 only through gameBoost
	signals: ScoredSignal[];        // { id, points, ceiling, disabled }
	signalsSubtotal: number;        // enabled signals, before rescaling
	scaledSubtotal: number;         // after rescaling for disabled signals
	signalCeiling: number;
	frozen: boolean;                // halftime, intermission or delay
	onBreak: boolean;
	breakPenalty: number;           // points removed, always ≥ 0
	winProbabilityVariance?: number; // −5 to +5, absent without enough history
	baseTotal: number;              // signals less the break deduction plus variance, before any boost
	classicTotal?: number;          // Classic's own total, when the mode blends with it
	blend?: BlendResult;            // { kind, weight, ownTotal, classicTotal, floorApplied? }, to show the arithmetic
	boosts: ScoredBoost[];          // { id, points, meta?, details? }
	reasons: ReasonFragment[];      // up to three sentences as { key, params? }, ready to translate
	reason: string;                 // the same, in English
}
```

- **`signals` and `boosts` are lists.** Every signal the mode defines is there, with its ceiling, even at 0. So is every boost the mode pays, at 0 when it isn't paying. Boost ids are listed above, plus `favoriteBoost`, `rivalryBoost`, `postseasonBoost` and `gameBoost` when you asked for them. Look one up with `signalPoints(score, 'momentum')` or `boostPoints(score, 'noHitter')`.
- **`reasons` are sentences** (`{ key: 'run', params: { team: 'Lakers', scoredFor: 12, scoredAgainst: 2 } }`) so a UI can translate them. `reason` is the same list in English, joined into sentences, for when you don't have translations. It's display text, not an API. Don't match on it. See [Reasons](#reasons) for what each sentence says.
- **`frozen`** is true at halftime, in an intermission or in a delay. Everything scores 0 until play resumes, and `reason` is empty.
- **`onBreak`** is true when a commercial break deduction applied. `breakPenalty` is how many points it took, 15 at most. Both are `false` and `0` on a frozen score.
- **`meta`** on a boost carries what a UI might want to say, such as `{ inning: 8 }` on a no-hitter.
- **`details`** on a boost says what is happening in this game that the boost pays for, or doesn't, as reason fragments for a UI to translate: `{ key: 'seriesClinch', params: { team: 'CHW' } }` on stakes, or a pulled goalie and a power play together on a hockey 6-on-4. It's absent when there's nothing to say, such as before a game starts or while play is stopped. There is no English renderer for these keys; the table below lists every one the built-in boosts send, with the sentence ArenaSwap shows for it.

| Boost | Key | Params | In English |
| --- | --- | --- | --- |
| `scoringOpportunity` | `basesEmpty` | — | Bases empty, so there's nobody to bring home. |
| `scoringOpportunity` | `runnerFirst` | — | A runner on first. |
| `scoringOpportunity` | `runnerSecond` | — | A runner on second, in scoring position. |
| `scoringOpportunity` | `runnerThird` | — | A runner on third, one base from home. |
| `scoringOpportunity` | `runnersFirstSecond` | — | Runners on first and second. |
| `scoringOpportunity` | `runnersFirstThird` | — | Runners on the corners. |
| `scoringOpportunity` | `runnersSecondThird` | — | Runners on second and third, both in scoring position. |
| `scoringOpportunity` | `basesLoaded` | — | Bases loaded. Nowhere to put anybody. |
| `scoringOpportunity` | `inningOver` | — | Three outs, so the bases are clear. |
| `scoringOpportunity` | `outsideRedZone` | — | Nobody's in the red zone. |
| `scoringOpportunity` | `redZone` | `team` | {team} is in the red zone. |
| `scoringOpportunity` | `redZoneThirdAndShort` | `team` | {team} is in the red zone, facing third and short. |
| `scoringOpportunity` | `redZoneFourthDown` | `team` | {team} is in the red zone on fourth down. This snap matters. |
| `scoringOpportunity` | `redZoneNotClose` | `team` | {team} is in the red zone, but the score's too lopsided for it to count. |
| `scoringOpportunity` | `emptyNet` | `team`, `margin`, `clock` | {team} pulled the goalie, down {margin} with {clock} left. |
| `scoringOpportunity` | `powerPlayTied` | — | A power play in a tie game. |
| `scoringOpportunity` | `powerPlayClose` | `margin` | A power play, and only {margin} in it. |
| `scoringOpportunity` | `powerPlayTeamTied` | `team` | {team} is on the power play in a tie game. |
| `scoringOpportunity` | `powerPlayTeamTrailing` | `team`, `margin` | {team} is on the power play, down {margin}. |
| `scoringOpportunity` | `powerPlayTeamLeading` | `team`, `margin` | {team} is on the power play, up {margin}. |
| `scoringOpportunity` | `noScoringPosition` | — | No runners or red zones in this sport, so this one sits out. |
| `goAheadRun` | `goAheadRun` | `team` | {team} has the go-ahead run on base. |
| `goAheadRun` | `tyingRun` | `team` | {team} has the tying run on base. |
| `goAheadRun` | `winningRun` | `team` | {team} has the winning run on base. One swing could end it. |
| `goAheadRun` | `lastChance` | — | It could be their last chance. |
| `scoringOpportunity`, `goAheadRun` | `automaticRunner` | — | That's the free runner every extra inning starts with. |
| `twoMinuteDrill` | `driveTied` | `team`, `yards`, `clock` | Tie game. {team} has the ball {yards} yards out with {clock} left. |
| `twoMinuteDrill` | `driveTrailing` | `team`, `trailBy`, `yards`, `clock` | {team} is down {trailBy}, driving from {yards} yards out with {clock} left. |
| `twoMinuteDrill` | `onsideKick` | `team`, `trailBy`, `clock` | {team} just scored and is kicking off, down {trailBy} with {clock} left. |
| `lastShot` | `lastShotTied` | `clock` | Tied with {clock} left. The next basket could win it. |
| `lastShot` | `lastShotClose` | `margin`, `clock` | A {margin}-point game with {clock} left. |
| `suddenDeath` | `playoffOvertime` | — | Playoff overtime. The next goal wins. |
| `suddenDeath` | `playoffOvertimeDeep` | `overtime` | Overtime number {overtime}. The next goal wins. |
| `suddenDeath` | `hockeyShootout` | — | A shootout decides this one. |
| `suddenDeath` | `penaltyShootout` | — | A penalty shootout decides this one. |
| `suddenDeath` | `shootoutTied` | `goals` | Tied {goals}–{goals} in the shootout. |
| `suddenDeath` | `shootoutLeading` | `team`, `scored`, `conceded` | {team} leads the shootout {scored}–{conceded}. |
| `suddenDeath` | `footballOvertime` | — | Overtime, and it's still a one-score game. |
| `suddenDeath` | `footballOvertimeDeep` | `overtime` | Overtime number {overtime}, and it's still a one-score game. |
| `suddenDeath` | `twoPointTries` | — | Overtime is down to two-point tries. |
| `redCard` | `redCard` | `team`, `players`, `minute` | {team} has been down to {players} since {minute}′. |
| `noHitter` | `noHitter` | `team`, `innings` | {team} still doesn't have a hit through {innings} innings. |
| `noHitter` | `doubleNoHitter` | `innings` | Neither team has a hit through {innings} innings. |
| `upsetWatch` | `underdogLeading` | `team`, `chance`, `margin` | Our sources gave {team} a {chance}% chance before the game. They lead by {margin}. |
| `upsetWatch` | `underdogLevel` | `team`, `chance` | Our sources gave {team} a {chance}% chance before the game. It's all square. |
| `upsetWatch` | `underdogClose` | `team`, `chance`, `margin` | Our sources gave {team} a {chance}% chance before the game. They trail by just {margin}. |
| `stakes` | `seriesClinch` | `team` | A win and {team} takes the series. |
| `stakes` | `seriesDecider` | `game` | Game {game}. Winner takes the series. |
| `stakes` | `rankedMeeting` | `rank`, `team`, `otherRank`, `other` | No. {rank} {team} vs. No. {otherRank} {other}. |
| `stakes` | `raceTitle` | `team` | {team} is in the title race. |
| `stakes` | `raceRelegation` | `team` | {team} is in a relegation fight. |
| `stakes` | `raceTopQualification` | `team` | {team} is chasing a top European spot. |
| `stakes` | `raceLine` | `team` | {team} is right on the edge of a playoff or qualifying spot. |
| `stakes` | `raceClinch` | `team` | {team} can clinch with a win. |
| `stakes` | `raceElimination` | `team` | A loss knocks {team} out of the race. |
| `stakes` | `raceHunt` | `team` | {team} is still in the playoff hunt. |
| `postseasonBoost` | `postseasonRound` | `round` | 0 is the final, 1 a semifinal, 2 a quarterfinal, 3 an earlier round |
| `postseasonBoost` | `regularSeason` | — | Regular season, so nothing extra here. |
| `postseasonBoost` | `postseasonBoostOff` | — | Your postseason boost is set to 0 in Settings. |
| `rivalryBoost` | `rivalry` | `id`, `name`? | The rivalry, by its `id` and the name you passed |
| `rivalryBoost` | `rivalrySide` | `side`, `team` | The side the fan roots for |
| `rivalryBoost` | `rivalryClose` | — | Within one score |
| `rivalryBoost` | `rivalryMargin` | `margin` | Past one score, by {margin} |

### Reasons

A reason is plain facts, at most three sentences, in this order. Each part is left out when it has nothing to say, except the score.

1. **What is happening right now**, from the strongest moment boost: a red zone, a late drive, a pulled goalie, a power play, runners on, a no-hitter, a red card. Fantasy mode's player situation goes here too. A drive or a pulled goalie gives the score and the clock itself, so the score sentence is left out.
2. **What just happened**, from the strongest of the run, comeback and lead-change signals. Where they describe the same stretch they make one sentence: a run that takes the lead is `runToLead`, and a comeback built on a run is the comeback. A comeback that leaves the game level takes the time and replaces the score sentence: "Sharks just tied it with 6:11 left".
3. **The score and the time**, always: `state`, with `score` of `tied`, `lead` (names the leader) or `up` (the sentence before already named them), and `when` of `clock`, `quarter`, `half`, `period`, `overtime`, `overtimeClock`, `overtimeNumbered`, `minute`, `extraTime`, `top`, `bottom` or `inning`. A shootout is `shootout` or `penaltyShootout` on its own.
4. **What is at stake**, only when there is room: a series clinch or decider, a title-race clinch or elimination, or an upset worth 3 points or more. Never the favorite, manual or postseason boost, and never a boost's points.
5. **The rivalry**, last and only when there is room: a game passed with a `rivalry` that has a `name`, while `rivalryBoost` is paying.

Teams are named with `TeamState.nickname` ("Lakers", "Nittany Lions", or a soccer club's short name such as "Portland"), falling back to the abbreviation.

| Part | Key | Params | In English |
| --- | --- | --- | --- |
| Right now | `redZone`, `redZoneThirdAndShort`, `redZoneFourthDown` | `team` | Chiefs in the red zone |
| | `driveTrailing` | `team`, `trailBy`, `yards`, `clock` | Bills down 3, driving from 41 yards out with 1:35 left |
| | `driveTied` | `team`, `yards`, `clock` | Tied, Bills driving from 41 yards out with 1:35 left |
| | `emptyNet` | `team`, `margin`, `clock` | Maple Leafs pulled the goalie, down 1 with 1:20 left |
| | `powerPlay`, `powerPlayTeam` | `team` on the second | Power play / Bruins on the power play |
| | `goAheadRun`, `tyingRun`, `winningRun` | `team` | Brewers have the tying run on base |
| | `runnerSecond`, `runnerThird`, `runnersFirstSecond`, `runnersFirstThird`, `runnersSecondThird`, `basesLoaded` | — | Runners on the corners |
| | `noHitter`, `doubleNoHitter` | `team`, `innings` | Yankees have no hits through 6 innings |
| | `redCard` | `team`, `players`, `minute` | Portland down to 10 since the 21st minute |
| | `fantasyHasBall`, `fantasyRedZone`, `fantasyFieldGoalRange`, `fantasyDefense`, `fantasyAtBat`, `fantasyOnDeck`, `fantasyPitching`, `fantasyInGame` | `name` | Mahomes has the ball |
| Just happened | `run`, `runToLead` | `team`, `scoredFor`, `scoredAgainst` | Lakers on a 12–2 run to take the lead |
| | `scoredStraight`, `scoredStraightToLead` | `team`, `count` | Sabres have scored 2 straight |
| | `outscoring` | `team`, `other`, `scoredFor`, `scoredAgainst`, `minutes` | Lakers outscoring Celtics 10–6 in the last 5 minutes |
| | `leadChanges` | `count`, `minutes` | 4 lead changes in the last 5 minutes |
| | `tookLead` | `team` | Bobcats just took the lead |
| | `tiedIt`, `cameBack` | `team`, `from`, plus the `state` time params | Hornets came back from 6 down in the 1st quarter |
| | `cameBackToLead`, `cutDeficit` | `team`, `from`, `to` | Rockets cut the deficit from 8 to 5 |
| | `fantasyPoints` | `name`, `points`, `minutes` | Kelce has scored 8.5 fantasy points in the last 16 minutes |
| Score | `state` | see above | Celtics up 2 with 1:14 left |
| At stake | `seriesClinch`, `raceClinch`, `raceElimination` | `team` | White Sox clinch the series with a win |
| | `seriesDecider` | `game` | Game 5, winner takes the series |
| | `upset` | `team`, `chance` | Aztecs were 25% to win before the game |
| | `fantasyRostered` | `count` | 2 of your players are in this game |
| Rivalry | `rivalry` | `id`, `name` | Rivalry game: Iron Bowl |

Basketball calls a lopsided stretch a run (12–4 or better). Everywhere else only an unanswered stretch is a streak, and in the low-scoring sports a single goal or run is left to the score sentence.

### How the total is built

The order is fixed:

1. Signals score. Disabled ones are rescaled out.
2. The break deduction comes off.
3. The win probability modifier is added (Classic only). The result is clamped to 0–100.
4. The mode's own boosts are added, within their caps, and the total is capped at 100.
5. If the mode blends with Classic (floor, mix, or boost), that happens here.
6. The favorite, rivalry and postseason boosts are added. Capped at 100 again. A mode with `paysPostseason: false` skips the postseason boost.
7. `gameBoost`, a manual per-game boost, is added last. **It is the only thing allowed past 100.**

The options that feed steps 6 and 7:

| Option | What it does |
|---|---|
| `favoriteTeamCount` and `favoriteBoostPoints` | Points per favorite team in the game. |
| `rivalry` and `rivalryBoostPoints` | Points for a rivalry game (`{ id, name?, side? }`), in full within one score (8 in American football, 9 in the UFL) or in overtime, then in a straight line down to 0 at the rout margin, `closenessMargins[2]`. With a favorite in the game, the two add up as the bigger boost plus half the smaller one, and the `rivalryBoost` row shows the rivalry's share. Leave out `rivalryBoostPoints` and there is no row. |
| `postseasonBoostPoints` and `game.postseasonRound` | Points for a title-deciding round (`0`), and a share for earlier ones: `1` semifinal 75%, `2` quarterfinal 50%, `3` anything earlier 25%. |
| `gameBoost` | A flat manual boost. |

---

## Fantasy scoring helpers

Fantasy's Production signal wants fantasy points. These turn a box-score line into them. You name the stats, they score them.

```ts
import { computeFantasyPoints } from 'powerscore';

computeFantasyPoints('football', {
	passingYards: 310,
	passingTouchdowns: 3,
	interceptionsThrown: 1,
	rushingYards: 22,
}); // 12.4 + 12 - 2 + 2.2 = 24.6
```

- **`computeFantasyPoints(sport, stats, overrides?)`** returns the total, rounded to two decimals. Unknown stats are ignored. A defense's `pointsAllowed` is scored by tier.
- **`defaultFantasyScoring`** holds the default rules for `'football'` (full PPR), `'basketball'`, `'baseball'` and `'hockey'`. Each rule is `{ points, min, max }`, so a settings screen can enforce the bounds.
- **`resolveFantasyScoring(sport, overrides?)`** returns the rules as plain numbers. Overrides are clamped to each rule's bounds, and rules that don't exist are ignored.
- **`fantasySportOf(sportType)`** maps a `sportType` to one of those four (softball counts as baseball, soccer has none).

```ts
import { defaultFantasyScoring, resolveFantasyScoring } from 'powerscore';

defaultFantasyScoring.football.receptions; // { points: 1, min: 0, max: 2 }
resolveFantasyScoring('football', { receptions: 0.5 }).receptions; // 0.5 (half PPR)
resolveFantasyScoring('football', { receptions: 5 }).receptions;   // 2, held to its bound
```

---

## Supported leagues

| Sport | Leagues |
|---|---|
| 🏀 Basketball | NBA, WNBA, NCAA Men's, NCAA Women's, Olympic Men's, Olympic Women's |
| 🏈 Football | NFL, NCAA Football, UFL |
| 🏒 Hockey | NHL, NCAA Men's Hockey, Olympic Men's, Olympic Women's |
| ⚾ Baseball | MLB, NCAA Baseball, Olympic Men's Baseball, World Baseball Classic |
| 🥎 Softball | NCAA Softball |
| ⚽ Soccer | MLS, Premier League, La Liga, Bundesliga, Serie A, Liga MX, NWSL, Champions League, Europa League, FIFA World Cup, FIFA Women's World Cup, Olympic Men's, Olympic Women's |

31 leagues in all. Each one maps to one of six sport-type configurations that tune the closeness margins, momentum thresholds, decay half-lives and late-game curves to feel natural for that sport. `allLeagueIds` and `leagueConfigMap` are exported if you need the full list at runtime. Anything else is scored with its sport's defaults. See [Use it with any data source](#use-it-with-any-data-source).

---

## Classic signal details

### Closeness

Compares the current score margin against sport-specific thresholds to pick a tier, then scales the tier by **game progress** (on a concave curve) with a small always-on flat floor: `floor + (tierCeiling − floor) × progress^0.55`. So an early close game sits near the floor, reaches most of its value by mid-game, and tops out at the buzzer. The points below are the tier **ceilings**:

| State | Basketball | Football | Hockey / Soccer | Baseball / Softball | Ceiling |
|---|---|---|---|---|---|
| Tied | — | — | — | — | 42 |
| Tight | ≤5 pts | ≤3 pts | ≤1 goal | ≤1 run | 34 |
| Close | ≤10 pts | ≤9 pts | ≤2 goals | ≤3 runs | 20 |
| Fringe | ≤18 pts | ≤14 pts | ≤3 goals | ≤5 runs | 8 |
| Out of reach | >18 pts | >14 pts | >3 goals | >5 runs | 0 |

The flat floor is 12, clamped to the tier ceiling — so fringe games stay at 8 rather than being lifted by it.

0–0 is scored separately from an ordinary tie, because early on it means nothing has happened yet. Hockey gets full tie credit for it from the 3rd period on and soccer from the 2nd half on; before that, and in every other sport, it earns the reduced `zeroZero` ceiling of 22.

### Late-Game Pressure

Clock-based sports (basketball, football, hockey, soccer) ramp **near-linearly across the entire final period** — from 3 points at the start of the period up to a closeness-gated ceiling at the buzzer, with a gentle "touch" of pressure (up to 3) carried through the prior period. There is no final-seconds spike; the tension is spread out. The ceiling is picked by how close the game is, because a 30-point game in the final minute has no tension:

| Margin | Ceiling at the buzzer |
|---|---|
| Tied, tight or close (within the `close` band) | 36 |
| Fringe | 22 |
| Out of reach | 15 |

Tied games earn an additional **overtime pre-boost** (36 → 38) ramping up through the final 60 seconds, so games heading for overtime separate from ordinary close ones. Overtime and extra innings return the reserved maximum, 38.

Baseball and softball use the same closeness-gated ramp keyed to innings instead of a clock: baseball activates in the 6th and climbs to the ceiling by the 9th, softball in the 5th climbing by the 7th.

**Soccer never says "overtime."** Extra time reads *extra time*, a penalty shootout reads *penalties*, and a level match late in the second half reads *still level late* — a draw is an ordinary league result, not a stop on the way to overtime. The pre-boost still applies, because a late deadlock is genuinely tense.

A missing clock is treated as unknown rather than 0:00. On a countdown sport, coercing it to zero used to read as the final buzzer and pay the full ceiling; now the ramp holds where the period started and no clock is quoted in the reason.

### Momentum

Measures the **swing in the score differential** between the oldest and newest snapshot in the window, then **decays on a sport-scaled half-life** so a burst spikes and then fades. A stretch where one team goes +10 and the other +2 is a swing of 8, not a 10-0 run — the reason string names both numbers for exactly that reason. What counts as a big swing is sport-aware:

| Sport | Big swing → 38 | Small swing → 20 | Half-life |
|---|---|---|---|
| Basketball | 8 | 4 | 45s |
| Football | 10 | 4 | 135s |
| Hockey | 2 | 1 | 180s |
| Soccer | 2 | 1 | 240s |
| Baseball / Softball | 3 | 1 | 150s |

### Lead Changes

Counts how many times the lead actually changed hands across the history window, then decays from the most recent change on the sport's half-life.

- 2+ lead changes → 18 pts
- 1 lead change → 12 pts

A tie is not a lead change on its own. Going behind, level, then ahead is **one** change, and going ahead, level, then ahead again is **none** — the differential skips zeros rather than treating 0 as a third sign.

Half-lives: 60s basketball, 180s football and baseball/softball, 240s hockey, 300s soccer.

### Comeback Factor

Measures the swing for the team that trailed at the oldest snapshot: the deficit it erased plus any lead it has taken since. Nothing pays if the window opened tied. Once that team leads by more than the sport's second closeness margin (10 in basketball), the game has turned into a rout and only the deficit it erased counts, less the lead. Progress-scaled like closeness (with a flat floor of 2) and then decayed like momentum.

| Sport | Big shrinkage → 20 | Moderate → 11 |
|---|---|---|
| Basketball | 6 | 3 |
| Football | 7 | 3 |
| Hockey / Soccer | 2 | 1 |
| Baseball / Softball | 2 | 1 |

### Win Probability Balance

A ±5 modifier applied on top of the five signals, from the mean absolute distance of the supplied win-probability line from 50%. A line hugging 50% earns +5; an average distance of 0.35 or more saturates the −5 penalty. Needs at least 5 finite data points, and is absent from the result entirely when fewer are supplied.

### Commercial breaks

When a game is in a commercial break, a **flat point deduction** comes off the signals subtotal so ArenaSwap doesn't switch to a game that's showing ads. Tell the engine when you spot one:

```ts
const score = scoreGame(game, { history, onBreak: true });
```

While `onBreak` is true, a flat 15 points come off the signals subtotal. With some signals disabled, the deduction scales up with the rest of the subtotal, so it's 30 with half the signal ceiling switched off. It comes off after the signals, before the win probability modifier. Classic and Blowouts pay it. Fantasy doesn't.

```ts
breakPenalty // 15 (exported from constants.ts)
```

The engine doesn't detect breaks. The caller does. ArenaSwap reads inning breaks, pitching changes and TV timeouts from its scoreboard feed and passes the result in.

---

---

## The 2.x API

Still exported, still working, marked deprecated. `computePowerScore(game, history, winProbabilityHistory)` returns the flat `PowerScoreResult` (`closeness`, `lateGame`, `momentum`, `leadChanges`, `comeback`, `total`, `reason` and friends) it always did. It is `scoreGame` in Classic with the signals only, then flattened. `normalizePowerScoreResult`, `computeScoringOpportunityBoost`, `computeWinProbVarianceScore`, `computeGameProgress` and `isPlayFrozen` are unchanged.

```ts
import { computePowerScore } from 'powerscore';

const result = computePowerScore(game, history, winProbabilityHistory);
result.total; // 0–100, the same number 2.x gave you
```

---

## Migrating from 2.x

Most scores hold. Reasons change, the stall penalty is gone, and a game coming back to take the lead now earns Comeback Factor. Upgrade, run your tests, and move to `scoreGame` when you want modes or the new boosts.

- **The stall penalty is retired, and that changes three signatures.** `computePowerScore` is now `(game, history, winProbabilityHistory)`. A 2.x call that still passes `stallCount` third fails to type-check, and in plain JavaScript it throws a `TypeError`, so drop that argument at every call site. `PowerScoreResult` and `PowerScore` lost `stalled` and `stallPenalty`, `ScoringContext` lost `stallCount`, and `PowerScoreMode.usesStallPenalty` is now `usesBreakPenalty`. Set `context.onBreak` to dock a game in a commercial break.
- **`computePowerScore` and its friends still work.** They are deprecated, not removed, and `computePowerScore` keeps 2.x's boost-free behavior. A stalled game no longer loses points, and a comeback that reaches the lead pays Comeback Factor, so those two cases score higher than they did.
- **`Game` gained optional fields and a type parameter.** `Game<League extends string = LeagueId>`, so a bare `Game` means what it meant. New fields: `possession`, `yardsToEndZone`, `outs`, `series`, `redCards`, `seasonType`, `postseasonRound`, plus `rank`, `hits`, `errors` and `timeouts` on each team.
- **Unknown leagues now fall back by sport, not to the NBA.** A league id the table doesn't know used to be scored with the NBA's configuration whatever the sport. Now a hockey game in an unknown league gets the NHL's periods and clock, and so on. If you relied on the old fallback for a non-basketball sport, scores will move, and for the better.
- **Reasons are sentences of plain facts.** `reason` reads "Lakers on a 12–2 run to take the lead. Up 7 with 2:10 left" where 2.x read "LAL outscoring BOS 12-2, just took the lead". Boosts are no longer appended with their points. Most reason keys are new; see [Reasons](#reasons). Pass `nickname` on each team to have it used in place of the abbreviation.
- **`PowerScoreMode.reasonLimit` is gone.** A mode's strongest signal gives the one "what just happened" sentence, so there is no list to cut short. A custom mode that still sets it fails to type-check as an object literal; delete the line.
- **`ScorerTunables.reasons` holds only `fallback`.** The English phrasing lives in `renderReasonEnglish`, since a sentence can't be assembled from suffixes in every language.
- **Classic through `scoreGame` includes the new boosts.** The same game can score higher there than in `computePowerScore`, by up to the boost caps. If you want the 2.x number from `scoreGame`, pass a Classic mode with `boosts: []`.

```ts
import { classicMode, scoreGame } from 'powerscore';

scoreGame(game, context, { mode: { ...classicMode, boosts: [] } });
```

---

## Migrating from 1.x

2.0.0 recalibrated the model and changed public shapes. Four things are most likely to break a 1.x consumer.

**`stallPenaltySteps` is gone.** 2.0 turned its multipliers into flat deductions, and a later release removed the stall penalty altogether. `stallCount` is no longer read, and `computePowerScore` no longer takes it. Use `onBreak` to dock a game in a commercial break.

**`ScorerTunables.scores.lateGame` was reshaped.** The single ramp ceiling became three, picked by how close the game is, and the two fields deprecated in 1.x are gone.

| 1.x | 2.0 |
|---|---|
| `otEdgeMax: 26` | `closeCeiling: 36`, `fringeCeiling: 22`, `blowoutCeiling: 15` |
| `clockBased: { critical, tense, previousPeriod }` | removed |
| `baseballInningTiers` | removed |

**The clock late-game curve types are gone.** `ExponentialLateGameCurve` and `ClockLateGameCurveConfig` were removed, and `LateGameCurveConfig` is no longer a union — it is now just `BaseballLateGameCurveConfig`. Clock sports derive their ramp from period plus clock and carry no curve config at all. `BaseballInningScoreTier` went with them, and `BaseballLateGameCurveConfig.extraInningsStartInning` is gone too, since extra innings are detected from `period > league.regularPeriods` and the field was never read.

**Everything else worth knowing.** Signal ceilings were raised across the board except lead changes (30→42 closeness, 28→38 late-game, 28→38 momentum, 14→20 comeback), so any threshold you calibrated against 1.x totals needs revisiting. `Game.period`, `Game.clockSeconds` and both `abbreviation` fields are now optional, and a missing clock is treated as unknown rather than 0:00. `SportType` gained `'softball'` and `LeagueId` went from 12 leagues to 31. `computePowerScore` gained a `winProbabilityHistory` parameter, and `PowerScoreResult` gained `winProbabilityVariance`, `scoringOpportunityBoost` and `postseasonBoost`. `signalsSubtotal` is now set by `computePowerScore` itself, holding the signals subtotal before any deduction.

Reason strings changed wording throughout. They are display text, not an API — match on them at your own risk.

---

---

## Development

```bash
# standalone (from packages/powerscore)
npm install
npm run build
npm run test:unit

# from the ArenaSwap monorepo root
npm run typecheck --workspace powerscore
npm run test:unit --workspace powerscore
npm run build --workspace powerscore
```

---

## License

ISC. See the [LICENSE](./LICENSE) file for details.

---

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hiteacheryouare/arenaswap/mega/.github/assets/latticeco-white.png">
  <img alt="Lattice &amp; Company" src="https://raw.githubusercontent.com/hiteacheryouare/arenaswap/mega/.github/assets/latticeco-black.png" width="200">
</picture>

<br />
<br />

<sub>Part of <a href="https://github.com/hiteacheryouare/arenaswap">ArenaSwap</a>, a <a href="https://github.com/latticeandcompany">Lattice &amp; Company</a> project, built and maintained by <a href="https://github.com/hiteacheryouare">Ryan Mullin</a>.</sub>

</div>
