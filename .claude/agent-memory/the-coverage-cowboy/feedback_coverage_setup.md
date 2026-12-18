---
name: feedback-coverage-setup
description: Ryan wants coverage reported, never gated (no coverageThreshold), and wants source bugs proven with a failing test rather than fixed by the test author
metadata:
  type: feedback
---

When wiring coverage into an ArenaSwap workspace: emit `['json-summary', 'lcov', 'text']` and add **no** `coverageThreshold`.

**Why:** Ryan aggregates each workspace's `coverage/coverage-summary.json` into one visual report himself. He explicitly does not want a build-failing percentage gate: the number is context, not a merge condition. A threshold would also make an honest "this code is a thin pass-through, leave it uncovered" judgment impossible.

**How to apply:** `coverage-summary.json` must exist after the run, so `json-summary` is mandatory. Exclude type-only and barrel modules from `collectCoverageFrom`, since they report a percentage that says nothing. Where a workspace uses multiple Jest `projects`, one `jest --coverage` run merges them; two `--selectProjects` runs overwrite each other. Verify the merge by comparing per-line execution counts (merged should be the *sum* of the projects, not either one alone).

---

When a test I write fails because the source is wrong: **leave it red and report it**. Do not fix the source and do not soften the test.

**Why:** the verifier's job is to prove bugs, and a verifier that patches the code it was sent to check stops being a check. Softening a test to get green fakes the result.

**How to apply:** this repo has no expected-failure convention (no `test.failing` / `.skip` in `packages/*/tests`), so a proven bug stays genuinely red and is called out in bold at the top of the report, including the warning that it will break the "everything command". Name the exact file, the wrong expression, and what it should be. See [[feedback-tests-only-report-source-bugs]].
