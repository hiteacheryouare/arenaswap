---
name: one-poll-lag-and-garbage-time
description: 2026-12-07 measurements from the walkthrough replay - background scores before updateHistory (up to 27 pt lag), late-run garbage time scores 80
metadata:
  type: project
---

Two findings from building the walkthrough replay (temporary/walkthroughReplay, SA@DEN 2026-04-04):

1. **One-poll lag.** background.ts scores each poll before `updateHistory(freshGames)`. The signals that read history (momentum, comeback, leadChanges) therefore miss the newest basket until the next poll. Measured: SA@DEN frame 11 is 86 when the basket is in history, 59 on the first poll and 74 on the next. Frame 21 is 100 vs 78. A switch lands about 15 s later than scoring would allow.
2. **Garbage-time inflation.** WSH@MIA Q4 1:46, 135-148 (13-point game) scores 80, all of it momentum 38 and comeback 20.

**Why:** both look like calibration or pipeline problems, but neither has been fixed or reported to Ryan as a change request. They came out of a data-only walkthrough task.

**How to apply:** if someone complains about late switches or blowouts outranking close games, start from these numbers and replay them. Fixing the lag is a pipeline change in core/background, so it goes to extension-platform-engineer. The garbage-time question goes to sports-analyst-consultant first. Related: [[wp-cross-sport-tilt]].
