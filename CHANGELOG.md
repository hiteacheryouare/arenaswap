# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Earlier entries move out of CHANGELOG.md — 2026-12-06

`CHANGELOG.md` now starts empty and fills up between releases, so agents stop loading 1,600 lines of history. Earlier entries live verbatim in `changelog/<version>.md`: 2.2.0 holds what shipped in that release, 2.3.0 holds the backport entries written on `mega`, 3.0.0 holds the unreleased work since, and at each release the `arenaswap-release` skill moves whatever has collected here into that version's file.
