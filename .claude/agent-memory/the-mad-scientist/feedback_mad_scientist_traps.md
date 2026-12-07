---
name: feedback-mad-scientist-traps
description: Two traps that cost real time in past spikes - animations that write transform discard centring, and piping validation into tail masks the exit code
metadata:
  type: feedback
---

- **An animation writing `transform` discards centring.** The Ludicrous Speed "text is not aligned" bug was not placement: every text layer centred itself with `transform: translateX(-50%)`, and keyframes that also animated `transform` replaced that centring for the length of the run. The fix was the independent `translate` / `scale` / `rotate` properties, which is what `lsTextIn` and `lsSlam` use now (`apps/extension/assets/global.scss`). Suspect this whenever animated, centred text drifts.
- **Piping a long validation command into `tail` masks its exit code.** A lint failure once read as success. Redirect to a file and `echo $?` instead.

**Why:** both cost hours in earlier spikes and neither is visible from reading the code.

**How to apply:** check the first when animated elements jump; use the second form for every verify command whose result decides "it works".

Related: [[project-test-speed-lab]]
