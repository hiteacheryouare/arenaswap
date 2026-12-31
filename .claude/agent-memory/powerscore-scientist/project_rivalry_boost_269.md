---
name: rivalry-boost-269
description: 2026-12-21 rivalry boost for #269 - Ryan picked 8, full within one score (football 8), fade to 0 at the rout margin, fav+rivalry = bigger + half smaller; built in packages/powerscore; trump>=20 knee at 8
metadata:
  type: project
---

Recommendation written to `temporary/rivalries/powerscore.md` (scripts + results in `temporary/rivalries/powerscore-scientist/`). The analyst answered separately in `temporary/rivalries/sports.md`, and Ryan picks between the two.

Measured on the 12-17 rebuilt timelines (270+270 slates, one neutral rivalry forced into each slate):
- Size, neutral rivalry, linear fade: trump>=20 stays at 0.1–0.2% through size 8, then 0.5% at 10 and 1.2% at 12. That's the knee. At 8, close-late coverage goes 68→81% and top-game time drops 1.5 pts; blowout time doesn't move (4.5%) and switches/flip-backs are flat.
- A flat boost with no fade more than doubles time on a blown-out rivalry (4.5→10.7%). Fading out to t3 pays 92% of the time and leaks into the Blowouts beatdown band (margin > t2). So the boost should be 0 past `closenessMargins[1]`.
- Step and linear fades measure the same. A progress ramp only removes early lift, and close-late coverage is unchanged.
- Rooting (favorite 12 + rivalry 8): trump>=20 goes 1.8→6.3%, of which 3.7 pts are close-early. Blowout time is unchanged, against 26% for a flat favorite 20. A cap of 16 gives 4.1%.
- Standby lift from the boost alone is 1.1–1.7% of live time.
- Football override question: a one-TD game pays 3/8 under the plain margins, so I suggested one score = 8, as upsetWatch uses.

**Why:** Ryan's spec says the boost pays only while close, applies in every mode, and is on for everyone by default. That makes it conservative by design: a rivalry must not beat an equal game on its own (that's the favorite's 12).
**How to apply:** once Ryan picks a size and shape, record the call here. If the rivalry boost gets retuned, rerun `rivalryProbe.mjs` (12 s). Blowouts does NOT pay postseason (`paysPostseason: false`). Related: [[switch-defaults-20261217]].

**Ryan's calls (2026-12-21), built uncommitted the same day:** size 8 for every rivalry; the middle-ground fade (full within one score, football 8 / UFL 9, overtime counts as tied, straight line to 0 at `closenessMargins[2]`) rather than my 0-past-two-scores; favorite + rivalry = bigger + round(smaller / 2), so 16 at defaults. Breakdown details are plain facts only (rivalry, side, close or margin), never the boost's own size or state ("full", "fading", "paying") — Ryan objected to that wording.
Middle ground vs my tighter fade, size 8: paid time 79→85%, fringe on-screen +2 pts, close-late and blowout time unchanged, top game −0.1, trump≥20 +0.0–0.2. Blowouts beatdown band gets at most +1 from the fade's t2–t3 tail. Rerun `middleGroundProbe.mjs` (3 s, needs a fresh `npm run build` of the package).
