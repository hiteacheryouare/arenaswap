# Box Score Spec: Columns, Row Order, Stat-Key Traps, Period Headings

Decided 2026-09-07; baseball/football column sets re-checked against `apps/extension/entrypoints/popup/components/boxScoreColumns.ts` 2026-12-06. Parser lives in `packages/sideline/src/boxScoreParse.ts`.

Budget is ~281 px inside the card: a truncated name column plus 5–6 short numeric columns, one team at a time via a tab switcher. The reader is watching several games and asking "who is carrying this game". A category earns its heading or it is cut. Change a column set only with a reason in fan-usefulness terms, and keep the order (fans read box scores in a habitual order; a reshuffle reads as a bug).

## Row ordering (all sports)

Structural order where ESPN gives one, production order where it doesn't.
- Baseball batting: `batOrder` ascending, substitutes after the starter in their slot. Never sort by performance. Pitching: raw array order (order of appearance).
- Basketball: starters → bench → `didNotPlay` last, shown as DNP text, not zeros.
- Football: raw array order (ESPN sorts each category by its primary stat).
- Hockey: descending by G+A, then G, then TOI (array order carries no usable information).

## Columns by sport

- Baseball/softball (key off sport, not league): `batting` then `pitching`.
  - batting: `hits-atBats, runs, RBIs, homeRuns, walks, strikeouts` (H-AB R RBI HR BB K). `hits-atBats` matches "2-for-4". AVG/OBP/SLG and `#P` cut. Default the tab to the batting team (away in the top half).
  - pitching: `fullInnings.partInnings, hits, runs, earnedRuns, walks, strikeouts` (IP H R ER BB K). PC-ST is the best 7th if a slot frees; ERA is the first to drop.
- Basketball (NBA/WNBA): one unnamed category: `minutes, points, rebounds, assists, FGM-FGA, 3PM-3PA` (MIN PTS REB AST FG 3PT). It is the condensed convention (truncating the full box gives MIN FG 3PT FT REB AST and no PTS, which is wrong). `plusMinus` cut. `totals` row as a footer.
- Football (NFL + college): `passing`, `rushing`, `receiving`, `defensive`; `interceptions` only when a row exists. Cut fumbles, returns, kicking, punting (a kicker is legible from the scoreboard).
  - passing: C/ATT, YDS, AVG, TD, INT, SACKS (taken). QBR and RTG cut (proprietary composites).
  - rushing: CAR, YDS, AVG, TD, LONG. receiving: REC, YDS, AVG, TD, LONG, TGTS. defensive: TOT, SOLO, SACKS, TFL, PD, TD (QB HTS cut). interceptions: INT, YDS, TD.
  - Row caps: passing 3, rushing 5, receiving 6, defensive 6–8 with an expander (a college defensive table is 30+ rows a side). Default the tab to the team with possession.
- Hockey (NHL): keep `forwards` and `defenses` split (merging needs a POS column that costs one of five numeric slots). Order forwards → defenses → goalies. `skaters`, when populated, replaces forwards+defenses: don't render a player twice.
  - skaters: G, A, +/-, S, PIM, TOI (if cut to five, drop TOI, not PIM: a penalty changes the game state).
  - goalies: GA, SA, SV, SV%, TOI. Render only goalies with TOI > 0 or a backup shows a fake .000.
  - Shootout columns (SOS/SOSA/SOG) are non-zero only in shootout games.
- Soccer: no per-player box score exists, so the tabbed one-team shell can't be shared. Use a two-column head-to-head team-stat table, rows in Opta/Sky/BBC order: Possession, SHOTS, ON GOAL, Corner Kicks, Saves, Offsides, Fouls, Yellow Cards, Red Cards; Penalty Goals / Penalty Kicks Taken only when non-zero. `On Target %` cut (reads 100% off one shot).

## ESPN stat keys that lie (check any new column against this)

- Hockey `SOG` in the payload = SHOOTOUT goals, not shots on goal (ESPN's own glossary says otherwise). Shots on goal is `S`; label the UI column `S`.
- Hockey `SOS` = shootout saves, `SOSA` = shootout shots against. `YTDG` = year-to-date goals (a season total in a game box; rendering it as G shows a 22-goal night). `SHFT` = shifts (not short-handed; `SHTOI`/`SHSV` are). `PN` = penalty count, `PIM` = minutes (fans quote PIM). `BS` = shots this player blocked. `HT` = hits delivered. `S` vs `SM` = shots on goal vs missed. `FW/FL/FO%` are centre-only (a winger reads 0-0): keep faceoffs out of a shared skater table.
- Football `sacks` under `passing` = sacks SUFFERED and arrives as `sacks-sackYardsLost` ("3-21"); under `defensive` = sacks RECORDED. Opposite meanings, both can be on screen. `SACKS` and `TFL` are decimals (0.5, 1.5): never render as integers.
- Baseball `#P` on a batter = pitches seen.
- Every stat value is a string.
  - The baseball IP key is `fullInnings.partInnings` with a DOT; a generic `split('-')` or a path-style getter mishandles it. "5.2" means 5 innings and 2 outs, not 5.67: never do arithmetic on it.
  - `TOI`/`MIN` arrive as `MM:SS` or a bare number. Rate stats use the leading dot (`.276`, `1.000`): don't reformat. ERA is `-` or absurd for a pitcher who allowed runs without an out.
  - `plusMinus` sometimes has an explicit `+`: normalise. `--`/empty means did-not-record, not zero. A legitimate `0`, `0-0` or `.000` is falsy-adjacent (the truthiness bug that ate a rookie's `0-0` in the pregame leaders block).
- Structure: `boxscore.players` is empty before the game and for a while after it starts (render nothing). `athlete` can arrive as a `$ref` string. Zod strip mode silently deletes undeclared fields, so declare every field you want. Soccer possession sums to ~100 across the pair, shots don't (one bar renderer can't serve both without normalising). Soccer team `Saves` ≈ opponent shots on goal − goals conceded and won't reconcile exactly. Soccer stat coverage varies by competition (present for one team, absent for the other in lower tiers).
- Reuse the 15 stat abbreviations already translated for the pregame leaders block rather than minting new keys.

## Line-score headings (supersedes OT/2OT for soccer and the hockey shootout column)

- Soccer: `1 | 2 | ET1 | ET2 | PEN`. `ET` is the dominant English token (FIFA, UEFA, lower-thirds, betting markets). `AET` is never a column heading.
- Hockey: `1 | 2 | 3 | OT | SO` regular season, `1 | 2 | 3 | OT | 2OT | 3OT` playoffs; `SO` is NHL.com's and ESPN's own heading. Label the last column from the `Final/XX` status suffix, never from array length.
- Basketball/football keep numbered-then-`OT/2OT/3OT`.
- Feed shapes behind this are in `espn-live-feed-fields.md`. Localized forms are in the translator's `sports-terminology.md`.
