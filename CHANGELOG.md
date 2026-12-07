# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Every file we name is camelCase — 2026-12-06

The 74 PascalCase and kebab-case components, SCSS partials and test files are now camelCase (`GameCardDemo.tsx` is `gameCardDemo.tsx`, `_game-card.scss` is `_gameCard.scss`) and lint's `unicorn/filename-case` keeps them there, with `scripts/oxlint/fileNames.test.mjs` covering the SCSS and Astro files oxlint never reads. The screenshot routes `promo-v3`, `promo-large` and `promo-v3-badges` keep their names because the names are their URLs, and the translated docs' `sourceHash` values were refreshed for the import paths that changed.

## Lint enforces arrow functions, single quotes and semicolons — 2026-12-06

`npm run lint` now rejects `function` declarations and expressions (generators and functions that need their own `this` are the exception, written as `const` function expressions), double-quoted strings and statements missing a semicolon, using oxlint's own `func-style` and `prefer-arrow-callback` plus three rules in `scripts/oxlint/arenaswap.mjs`. Every fixer touches only the offending tokens, so `--fix` never reflows hand-written code, and `npm run test:oxlint` runs the rules' tests as part of `npm test`.

## Earlier entries move out of CHANGELOG.md — 2026-12-06

`CHANGELOG.md` now starts empty and fills up between releases, so agents stop loading 1,600 lines of history. Earlier entries live verbatim in `changelog/<version>.md`: 2.2.0 holds what shipped in that release, 2.3.0 holds the backport entries written on `mega`, 3.0.0 holds the unreleased work since, and at each release the `arenaswap-release` skill moves whatever has collected here into that version's file.
