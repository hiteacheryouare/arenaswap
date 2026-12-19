---
name: switch-defaults-20261217
description: 2026-12-17 default-settings sweep on 247 rebuilt games - sensitivity 4 is the knee, cooldown inert, fav +10 shows favorite in only 55% of its close moments; how to rebuild evenings without recordings
metadata:
  type: project
---

Measured 2026-12-17 for the default-settings calibration (brief: `temporary/defaultSettings/BRIEF.md`, write-up `temporary/defaultSettings/powerscore-scientist.md`, scripts + `results.json` in `temporary/defaultSettings/powerscore-scientist/`).

Key numbers (270 slates of 3–6 concurrent games, 9 evenings, 793 contested h; holdout of 270 slates agrees within ~1 pt):
- Sensitivity 3/4/5 at cooldown 45: 4.0/6.1/8.7 switches/h, 76.5/82.0/84.3% on the top-scored game, 0.75/1.83/3.6 flip-backs/h (≤5 min). 4 is the knee.
- Cooldown is nearly inert: 0→180 s takes switches 6.3→5.2/h. Flip-backs mostly happen after 45 s; 42% of them are break dodges (leave a game on a detected commercial break, come back).
- switchDelay 15 s lands on the same frontier as sensitivity ~3.5, so it isn't a new lever.
- Fav +10: favorite on screen 55% of its close time, 81% of close-late time. +15 → 63/84%, blowout trap (fav blown out, on screen, another game ≥20 better) 0.2→1.0%. +20 trap 2.5–4.6%. I recommended 15 as a preference call. The 100 cap almost never erases the bonus (0.3%).
- Standby 20: all assigned games are below it for 16% of live time, 2.2 trips/h of ~4 min. No resume hysteresis.
- Multiview 55: open 9.8% of live time, 0.6×/h, ~10 min each.

**Why:** favorite 10 and cooldown 45 date to the first commit and had never been measured before this sweep.
**How to apply:** if anyone revisits switch defaults or "switches too often", start from these numbers. With no recordings, `temporary/releasePrep/replay/rebuild.mjs` plus its cache rebuild real evenings from play wallclocks (Apr 4–6, May 13, Oct 27, Nov 21/26/28 2026). If Ryan decides on fav 15 or standby 15, record his call here. Related: [[one-poll-lag-and-garbage-time]], [[wp-cross-sport-tilt]].

Round 2 (same day, against the analyst's "keep 10 as a tiebreaker / keep Standby 20"):
- Trump rate (time on fav with raw score 11+ / 20+ below the best other game): bonus 0 → 0.4/0.2%, 10 → 9.9/0.8%, 12 → 12.2/1.8%, 13 → 13.5/2.6%, 15 → 15.9/3.9%. Close-late coverage 81.1/82.4/83.1/84.3%, with no knee. At 10 the bonus already holds the tab against a game 21 raw points better, so "tiebreaker" is only true on the way in. Revised pick: **12**.
- The 15–20 Standby band is ~80% close live games (tied NHL P1, one-score CFB Q1–Q3, MLB within 3 runs early); blowouts 5%, breaks 8–10%. Under 15 is 61% blowout/break/intermission. Pick stays **15**.

**Ryan's call (2026-12-17):** shipped favorite bonus 12 and Standby 15.

Round 3 (after Ryan picked fav 12 and Standby 15, both now in preferences.ts): my earlier Standby numbers left the favorite bonus out of the totals. With the favorite registered: 10/20 → 11.3% of live time on Standby, 12/15 → 6.9%. A blown-out favorite blocks Standby in 63–66% of quiet moments (was 19–31%). The postseason boost lifts 20% of playoff blowout time over 15 (thin sample). The e2e WNBA semifinal fixture at 99–60, 3:53 Q4 scores 16 (lateGame 10 + postseason 6); clockSeconds 600 gives 9. Open product call: whether Standby should compare `total − favoriteBoost`.
