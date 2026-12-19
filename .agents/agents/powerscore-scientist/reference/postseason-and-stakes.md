# Postseason Boost and Side-Trophy Rule

Decided 2026-09-09. Code: `packages/powerscore/src/postseason.ts` (`postseasonBoostShare`: round 0 = 1, 1 = 0.75, 2 = 0.5, 3 = 0.25; no round = 0) and the round parser `packages/sideline/src/postseasonRound.ts`. Locale terms for the ladder are in the translator's `sports-terminology.md`.

## The rule

A game earns distance-from-trophy treatment only if the trophy at the end of its bracket is the one the sport's ENTIRE field was competing for. Every other trophy is a side trophy: its final gets one flat bottom-tier nudge and its earlier rounds get zero. This resolves every ambiguous ESPN `season.type: 3` case without a hand-kept list of event names.

Corollary: the ladder measures DISTANCE from the trophy, not the SIZE of the trophy. A WCWS final and a Stanley Cup Game 7 both sit at distance 0. Do not add a league-prestige multiplier: the tracked-league allowlist is already the prestige filter, and a per-competition tier list rots yearly.

## Verdicts by category

| Category | ESPN stamp | Boost |
|---|---|---|
| CFP round games (First Round / Quarterfinal / Semifinal / National Championship) | type 3, named in the note headline | full ladder |
| Non-playoff bowls (~26 of ~40 CFB postseason games) | type 3, week 1, no round signal | zero |
| NIT / WBIT / College Basketball Crown, championship game | type 3 | bottom tier only |
| NIT / WBIT / Crown, every earlier round | type 3 | zero |
| Women's NIT (WNIT, Triple Crown Sports) | type 3 | zero, including its final |
| College hockey conference tournament final | type 2, note headline only | bottom tier (only if a headline parser exists) |
| Conference tournament semifinal or earlier, any sport | type 2 or 3 | zero |
| NCAA basketball conference tournament final | UNVERIFIED (2 or 3) | bottom tier |
| NCAA baseball/softball type 3 / 4 / 5 / 6 (Regionals / Supers / CWS / Finals) | | 3 / 2 / 1 / 0, mapping confirmed sound |

- College football detection inverts: REQUIRE an affirmative round signal in the note headline to pay anything. No round name means a bowl. This survives bracket expansion (a 16-team CFP will still name its games).
- Some ESPN-tagged "postseason" games earn 0 (non-playoff bowls, NFL Pro Bowl, early NIT/WBIT rounds).

## Why non-playoff bowls get nothing, not the bottom tier

A non-playoff bowl is the lowest-stakes game college football plays all year (lower than a Week 8 conference game that at least moves standings), with draft opt-outs, an open transfer portal and often an interim coach. Bowl season overlaps NFL Weeks 15–17, the NBA and the NHL, so any positive boost lifts an exhibition above a tight pro game on a crowded slate. If a bowl turns into a good game, closeness and late-game surface it on their own. Division of labour: live signals encode what the scoreboard shows; the boost encodes only stakes, and these have none.

## Inversions worth remembering

- College hockey: stakes run opposite to conference prestige. Atlantic Hockey America and the CCHA get no at-large bids, so their tournament final is the only route to the NCAA tournament, strictly higher stakes than a Hockey East final where both teams are usually already in on PairWise (now the NPI). Never tier conference finals by conference strength.
- One-bid basketball leagues, same argument (UMBC reached the 2018 tournament, and the first 16-over-1, by winning the America East final on a buzzer-beater).
- Double elimination breaks the distance ladder: within a CWS/WCWS or regional bracket an opening game and a bracket final sit at the same distance with very different stakes, and correcting it needs per-team loss counts we don't track. Accepted imprecision. If the note headline reliably marks elimination or regional-championship games, that is the cheap upgrade (sample first).
