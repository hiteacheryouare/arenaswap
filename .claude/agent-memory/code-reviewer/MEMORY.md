# ArenaSwap — code-reviewer memory

- [CI and enforcement](project_ci_and_enforcement.md) — 12-group Cypress CI, oxlint incl. arenaswap/no-comments and react-hooks, specGroups inputs, scripts/ unchecked, the rolldown lint flake
- [Platform floor](project_platform_floor.md) — Chrome 110 / Firefox 121; ES built-ins, CSS `:has()`, storage.session 1 MB below Chrome 112, resizeQuality FF 149
- [Repo failure map](project_review_failure_map.md) — ESPN schema seam, synthetic-DnD false confidence, team-colour card seams, defaultStrings, what's closed
- [Popup failure map](review_popup_failure_map.md) — 320x560 geometry, JS/SCSS duration coupling (incl. 3400ms reveal), tab strip trap, two detail-view hosts, tricode widths
- [Extension runtime footguns](project_extension_runtime_footguns.md) — MV3 worker teardown, keep-awake, mute ledger, prefs.enabled paths, timer chains, worker-safe chromatic subpaths
- [i18n review contract](review_i18n_contract.md) — en.json key checks, where they're blind, ui defaultStrings guard test, pt_PT modern spelling
- [Known false positives](project_review_false_positives.md) — i18n substitution, lowercase JSX helpers, packages/ui shims, slider fallbacks, turbo outputs
- [PowerScore reason strings](project_powerscore_reason_strings.md) — English-only by design inside the npm package; not an i18n miss
- [PowerScore failure map](review_powerscore_failure_map.md) — adapter untested by parity sweep, mode blends, in-memory liveExtras, reason-key parity, win-prob sources
- [Review targets and commands](reference_review_targets.md) — verification commands, reading refs without touching the shared checkout, Firefox is hand-test only
- [Docs site + design system map](review_docs_site_map.md) — token shadowing, "compute don't hardcode", font folders, dead code, licences page
- [History window footgun](review_history_window_footgun.md) — scoring window 5–20 min; whole-game history only with keepFinalGames (400 samples)
- [Background slate lifecycle](review_background_slate_lifecycle.md) — refreshSlate on every worker start, request per Eastern day per league, 2 empty polls walk a league quiet, guideSlateAt throttle
- [PowerScore replay harness](review_powerscore_replay_harness.md) — hit@1 tie luck, dist+src engine mix, non-self-contained hourly files, recorder lifecycle, recordings path
- [Cypress test strength](review_cypress_test_strength.md) — StrictMode wrappers don't double-run effects, growing alias counts, mutation recipe
- [Baseball situation timing](review_baseball_situation_timing.md) — dueUp only between half-innings, never beside atBat; End → topOfInning undefined
- [Bracket failure map](review_bracket_failure_map.md) — TBD rows placed by date, Final Four pairing, First Four focus, jiti fixture recipe
- [Package boundaries](review_package_boundaries.md) — core↔sideline resolution per env, turbo NONEXISTENT-task hashing, worktree recipe proving a move duplicated no module state
