# ArenaSwap - the-coverage-cowboy memory

- [Coverage is reported, never gated](feedback_coverage_setup.md) - no coverageThreshold, json-summary required; a source bug stays a red test and gets reported
- [Tester, not implementer](feedback_tests_only_report_source_bugs.md) - report source bugs, leave implementation to other agents, ask before any production edit
- [Sideline verification risks](project_core_verification_risks.md) - quiet ESPN drift, strict vs tolerant schema fields, what is fixed and what is open
- [Docs coverage harness](project_docs_coverage_harness.md) - dist is gitignored; ARENASWAP_SITE_DIR and ARENASWAP_SITE_COVERAGE; build coverage into a scratch outDir
- [Docs site metrics](project_docs_site_metrics.md) - line coverage is weak for a static site; siteCrawl and siteIntegrity are the real signals
- [Turbo test groups](project_turbo_test_groups.md) - 12 component + 3 e2e cypress groups, test:specGroups guard, what a new group needs
- [UI safety net](project_ui_safety_net.md) - safetyNet containment kit: usage, rule shapes and why, traps, teeth recipe
- [Extension coverage wiring](reference_extension_coverage_wiring.md) - shared cwd needs nyc.config.cjs + env target; istanbul plugin is ESM-only; check builds for __coverage__
- [Recordings and ESPN extras](reference_recordings_and_espn_extras.md) - reading slate recordings, torn gzip tails, payload quirks
- [Turbo inputs gotchas](reference_turbo_inputs_gotchas.md) - explicit globs ignore .gitignore, NONEXISTENT tasks hash, --dry=json isolation proof
