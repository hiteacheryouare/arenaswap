# Replay and Recording Harness (`packages/powerscore-tools`)

Private workspace (`@arenaswap/powerscore-tools`): slate recorder, replay, distribution simulator, live validator, break evaluator. Scripts: `record`, `replay`, `simulate`, `validate-live`, `breaks` (all `rolldown -c` then `node dist/<tool>.cjs`); root aliases like `npm run powerscore:replay -- --diff`. README: `packages/powerscore-tools/README.md`.

These scripts decide PowerScore tuning, and their failure modes can move the headline numbers by as much as the tuning does, without a test noticing. A probe that bundles the replay's own modules (rolldown → node) reproduces the reported numbers exactly in ~6 s: measure a finding's effect instead of arguing about it.

## Where the data is

- Raw recordings are gitignored: `packages/powerscore-tools/recordings/` (the tool default) and `scripts/powerscore/recordings/`. As of 2026-12-06 only the second exists, holding one dated folder (`2026-10-09`) plus `recorder.log`. Pass `--recording scripts/powerscore/recordings` (a folder, a day folder or one file). Recordings are gzipped JSONL.
- The extension's debug panel exports a session as one `.jsonl.gz` that `--recording` accepts. Its `games` lines hold parsed `Game` objects, so parser changes don't show up in a replay of one. The last line, `state`, holds the debug state and settings; the reader skips it.
- Fixtures: `packages/powerscore-tools/fixtures/{labels,playByPlay}`. The cached play-by-play wallclocks behind the break measurements came from `temporary/commercials/pbp` (gitignored; may be gone).
- Labelled moments (blind labels) are UTC ISO strings with exact frame timestamps, so the 90 s window and time zones weren't the problem. The first 20 min after a recorder start are cold (no history), and slate "a" labels start 40 s in.

## Traps

- Integer totals tie at the top. `toSorted` (stable, league-insertion order) picks the first of a tie for hit@1, while `chooseSwitchTarget`'s reduce picks the last. On slates a–c this swung v3 Classic by up to 2.6 points (67.3% vs 64.7% if ties count as misses), the same size as the tuning gain. For any new metric or tuning claim, check tie sensitivity first.
- The replay bundle holds two engines: `packages/powerscore/dist` (reached through core's `import 'powerscore'`: `sportTypeConfigMap`, `computeFantasyPoints`) and `packages/powerscore/src` (scorers/session). Tuning a constant core reads and replaying without rebuilding powerscore gives a hybrid. Compare the dist mtime with the last src change.
- Hourly recordings are not self-contained: `unchanged` ids point at earlier files, so replaying one day folder or one file drops games that sat unchanged (24 min of an NHL intermission was seen).
- The recorder runs as a child of the Claude session (npm → zsh → claude). Session teardown sends SIGTERM; the handler closes the gzip cleanly, so nothing is lost, but recording stops. `--detach` keeps it going (log in `recordings/recorder.log`, pid file beside it).
- `describe.ts`: ESPN sends `Mid`/`End` innings as STATUS_IN_PROGRESS with outs 0 and empty bases, so the blind timeline shows "B5 --- 0out" / "5 --- 0out", not a break.
- Parse recorded frames through the code under test with `parseScoreboardEvents`, exported from `@arenaswap/sideline` (`packages/sideline/src/index.ts`; sideline is a source package, so there is no dist to go stale). Core itself still resolves to its `dist` in a `wxt build`.
- The replay evaluates PowerScore 2.2.0 and the working tree side by side. The scorecard also counts switches, so a higher hit rate bought with churn shows up.
