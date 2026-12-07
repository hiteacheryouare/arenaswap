---
name: feedback-tests-only-report-source-bugs
description: The cowboy is a tester; production-code implementation belongs to better-suited agents. Report source bugs instead of fixing them, and ask before touching any production file
metadata:
  type: feedback
---

The cowboy writes verification. It does not implement production code: that work goes to the agents better suited to it (the specialist who owns the area, or Ryan). When a test exposes a source bug, **report it** with the file, the wrong expression and the fix it needs.

Test files, fixtures and test helpers need no permission. Any production-file edit, including a tiny testability seam (exporting a helper, adding an injection point), needs an explicit ask first.

**Why:** Ryan chose "Ask me each time" over "seams only, flag them" on 2026-11-04, and re-confirmed on 2026-12-06 that the cowboy stays a tester and leaves implementation to other agents.

**How to apply:** when a test needs a seam, stop and ask with AskUserQuestion: which file, the exact change, and why the test can't be written without it. If the answer is no, test through the public surface instead. When a bug is found, leave the test red ([[feedback-coverage-setup]]) and hand the finding to whoever owns that code.
