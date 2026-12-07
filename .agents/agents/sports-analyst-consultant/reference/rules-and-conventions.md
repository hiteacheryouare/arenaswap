# Sport Rules and Conventions

## Disrupted games (researched 2026-11-08; facts, not decisions)

Parser side: `packages/sideline/src/disruption.ts`. Default to "resume from the exact point" everywhere except EPL/Bundesliga full replays. Never assume a shortened final in soccer without a competition rule.
- MLB: OBR 7.01(c): official after 5 innings (4.5 if home leads). Since 2020 a non-official called game is suspended, not wiped; tied official games suspend too (rule since 2007). Resume before the next game between the clubs at that park, else at the opponent's park; called if there's no standings impact. Last tie: CHC-PIT 2016-09-29. Danny Jansen played for both sides of TOR@BOS (suspended 2024-06-26, resumed 2024-08-26). Doubleheaders are 9 innings since 2022 (7-inning only 2020–21). 2022 had 42 rainouts; April 2025 a record 28 postponements.
- MLS: suspended matches resume from the stoppage minute with the same players (FCD-STL 2023, CLT-CLB). 2015 policy: abandoned after 76' stands; the current cutoff is unverified.
- UEFA: suspended matches are completed from the stoppage (PSG-Basaksehir Dec 2020 resumed from 14' next day); Nations League 2026/27 has a "Completion of suspended matches" article.
- EPL replays abandoned matches from 0-0 (Luton-Bournemouth Dec 2023, replayed Mar 2024). DFB awards 2-0 (Bochum-Union Dec 2024). Liga MX/UEFA/FIFA award 3-0 (Querétaro-Atlas 2022).
- Lightning: 30 minutes after the last strike within ~8 miles, with the clock reset on each strike (NFL, NCAA, MLS, FIFA CWC 2025).

## Matchup order: follow the league, not the locale

Code: `isHomeFirst` in `packages/core/src/leagues.ts` returns true for all soccer and the four Olympic leagues `olybkm`, `olybkw`, `olymih`, `olywih`; everything else is away-left. Used by the cards, the poster hero and the Guide (`vs` instead of `@` when home-first).
- Away-left: NFL, NBA, WNBA, NHL, MLB, NCAA, KBO. Sources: WTOP 2014 "Why do we list the home team last?" (the order comes from baseball's batting order), Wikipedia "Home ice", the KBO 2024 schedule release (잠실 (한화-LG) = LG at home).
- Home-left: all soccer including MLS (MLSsoccer.com 2017 "Home Team listed first"), NWSL, Liga MX (TUDN "TOL 5-1 ATL"), FIBA (Team A is first-named and home) and EuroLeague. NPB listings are home-first too (npb.jp lists 巨人 vs 中日 at 東京ドーム).
- Synergy Sports (May 2026) chose the score-bug side by the sport's ruleset, not region: NBA rules guest-left, FIBA rules home-left.
- Japan and Korea use opposite orders for the same sport, so a locale-based rule can't capture it.
- Unverified: MLS Season Pass and NBC EPL score bugs, CPBL order, WBSC Olympic baseball order, NPB TV score bug stacking. (Neither NPB nor CPBL is a tracked league today.)

## Taiwan / CPBL terminology (sport-side facts; locale rulings are in the translator's references)

- 美式足球 is the dominant Taiwan term for American football (美式橄欖球 is a recognised secondary); 曲棍球 alone means field hockey, so qualify 冰球; 驟死賽 is the standard sudden-death term for soccer and hockey OT; PK戰/PK大戰 is the broadcast-real soccer shootout term (mainland: 点球大战).
- CPBL switched from S-B-O to B-S-O scoreboards around 2008 (NPB in 2011). Don't build a Taiwan-specific S-B-O reorder. Display form (Latin B/S/O vs characters) is medium confidence.
- Compact inning form on headlines is `X局上/X局下`; full 上半局/下半局 suits prose and aria-labels. 延長賽 = extra innings.
- 開球 is overloaded (soccer kickoff, golf tee shot, ceremonial first pitch 開球式): don't use it for a baseball "game about to start".
- NFL down in Taiwan commentary is 檔; on-screen shorthand often stays numeric ("1st and 10"). Medium confidence; ELTA carries NFL there.

## Postseason side trophies

The decision rule for which ESPN `season.type: 3` games earn a PowerScore stakes ladder lives in powerscore-scientist `postseason-and-stakes.md`.
