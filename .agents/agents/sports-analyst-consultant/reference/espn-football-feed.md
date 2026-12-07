# ESPN Football Feed: Field Position, Dead-Ball States, Rulebook Geometry

Probed live 2026-09-04 (about 340 plays across NFL/NCAAF); code still agrees (`packages/ui/src/components/footballField.ts`, `isFootballSituation`, `yardLineToX`). Leagues: `nfl`, `ncaaf`, `ufl` (sportType `football`).

## Coordinate model

- `situation.yardLine` is one absolute 0–100 coordinate anchored to the HOME team: 0 = home goal line, 100 = away goal line. It does not depend on who has the ball.
- Home offense drives toward 100, away offense toward 0. `possession` is only needed for direction.
- Evidence that rules out the "relative to offense" reading: OU (home) at "UTEP 27" sends `yardLine: 73`; MIA (away) at "STAN 14" sends `14`. An away-only sample can't tell the two models apart.
- Derive geometry from `yardLine` alone. Never parse `possessionText` (at midfield the NFL sends the bare string `'50'`).
- `direction = possession === homeTeamId ? +1 : -1`; `firstDownYard = yardLine + direction * distance`. Invariant across a series (277 of 280 transitions; the 3 exceptions are pre-snap penalties). Good implementation assertion.
- Goal-to-go: `distance` equals yards to the goal line, so the expression lands exactly on 0 or 100. No clamp needed (a clamp is only belt-and-braces).
- `distance` is not bounded by 10 (seen up to 25 after a penalty).
- `yardsToEndzone` is unreliable (15.6% of NFL plays sent 0 nowhere near the goal line). Compute it from `yardLine` and possession.

## Overtime

- College OT needs no special coordinates: each possession starts at the opponent's 25 in the same home-anchored frame (verified on a 4OT game).
- ESPN puts every college OT into `period: 5`. A 4OT game never reports period 6+, so OT periods can't be counted from `status.period`.
- OT3 onward is alternating two-point plays from the 3. Those plays are NOT in the `drives` array. What the live `situation` shows during an OT3+ shootout is unverified (no FBS game reached 3OT in 2025).

## When ESPN's down/distance/yardLine lie (the gate)

Draw the diagram only when ALL hold:
```
typeof down === 'number' && down >= 1
typeof distance === 'number' && distance >= 0
possessionText is a non-empty string
shortDownDistanceText is a non-empty string
```
`down` alone is not a gate and is not consistent between leagues.

| State | What ESPN sends |
|---|---|
| NFL kickoff | `down: 0, distance: 0`, all text null |
| NCAAF kickoff | `down: 1, distance: 10`, all text null (looks like a real 1st & 10) |
| Timeout / two-minute warning | `down: 0`, `possession` absent, text null, `yardLine` stale but correct |
| After any score | `down: -1, distance: -1`, `possession` absent, `yardLine` garbage (home FG sent 35, home TD+XP sent 65 for the same spot) |
| NFL Official Timeout (play data) | `downDistanceText` can be corrupted ("1st & Goal at KC 1" published as "1st & 1 at KC 1") |
| End of Period / Game | stale down/distance, `yardsToEndzone: 0` |

Never draw at `down <= 0`. `isRedZone` also drops to `false` during timeouts with the ball still on the 16.

### Missing and lagging fields

- `possession` goes missing on the first snap after a kickoff (valid down/distance/text, no `possession` key; `lastPlay.type.text === 'Kickoff'`). Cache the last non-null `possession` per game, or infer the receiver from `possessionText` on a post-kickoff 1st & 10.
- `down` can lag a change of possession. FRES @ USC, Q2 2:24: the true state was USC 1st & 10 at FRES 38, but for ~7 seconds (two polls) the feed said `4th & 10` while `possession`, `yardLine` and `possessionText` were correct. `down` is the least trustworthy field: don't latch state, fire animations or trigger PowerScore effects on a down transition without confirming across two polls.
- The lag also runs the other way (`down` already 2 while `lastPlay` still described the fumble recovery). Assume any of `down`, `lastPlay`, `possession` can be a poll or two stale.
- ESPN play `type.text` is unreliable (a defensive recovery typed `Fumble Recovery (Own)`).
- `lastPlay.drive.start.yardLine` is `0` on a freshly started drive (text `'<HOME> 0'`), because the real start isn't filled in yet. Reject `driveStartYardLine` when exactly 0 or 100 (real drives start at 25/30/35 or recovery spots 1/99). A `gained > 0` guard doesn't catch it; the bogus value inflates the gain.
- `lastPlay.team.id` matched `possession` in every live sample (turnover: recoverer; kickoff: receiver). After a score it names the team that just scored, who are about to kick. In summary play-by-play `team` is absent on every Timeout and Kickoff play.

## League scope

- UFL play-by-play is absent from ESPN (`drives` empty on a completed 2025 game); its live `situation` shape is unverified. Re-check in the spring season.
- ESPN's CFL endpoint returns one stale 2023 event. If CFL is ever added, geometry changes: 110 yards between goal lines, 20-yard end zones, 3 downs.

## Rulebook geometry (NFL 2025 Rules Rule 1 + field-marking diagram; NCAA Rule 1-2 / 2-12)

| Marking | NFL | NCAA |
|---|---|---|
| Field | 360 x 160 ft (120 x 53.333 yd) | same |
| End zone depth | 10 yd | 10 yd |
| Line width | 4 in | 4 in |
| Goal line width | 8 in | 4 or 8 in |
| Hash row from sideline | 70 ft 9 in (23.583 yd) | 60 ft (20 yd) |
| Hash row separation | 18 ft 6 in | 40 ft (13.333 yd) |
| Hash mark | 4 in wide x 24 in long, lengthwise, every 1 yd | same |
| Numbers | bottom 12 yd off sideline, 2 yd (6 ft) tall | top 9 yd off sideline, 6 ft tall, 4 ft wide |
| Pylons | 4 at goal-line corners + 2 per end line | 4x4 in, 18 in tall, red or orange |

- Numbers only on multiples of 10; arrows on every number except the 50, on the goal-ward side. The yard line runs between the two digits.
- Number tops point toward the field centre in both codes, so one row is upside down in an overhead view.
- No yard lines or hash marks in the end zones (both books scope them to the field of play).
- NFL center logo: max 1200 sq ft and not beyond the 40-yard lines (13 yd diameter circle, 20 yd cap).
- Secondary sources that are wrong: opensourcesports.io (NCAA hashes "40 ft from sideline" confuses hash-to-sideline 60 ft with hash-to-hash 40 ft); sites saying NFL numbers are "9 feet tall" (rule says 2 yards). Use operations.nfl.com and the NCAA rules book.
- Mowing bands run sideline to sideline, across the field, in 1/5/10-yard increments (5 default; real 5-yard patterns run a single 10-yard band across midfield; "Denver 10" puts blocks on the 5s). Tennessee's checkerboard end zone is paint.
- Broadcast conventions: yellow = line to gain, blue = line of scrimmage (Sportvision "1st & Ten", debut 1998-09-27 on ESPN); some broadcasts go red on 4th down. The ball spot is a football silhouette, not a dot. ESPN's drive chart is a bar proportional to yards gained. TV scorebugs carry no field strip. No painted red-zone convention exists.

The pixel-survival table for a 289 x 75 px strip lives in the ui-designer reference `football-field-strip.md`.
