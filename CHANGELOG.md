# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Leaving Standby skips a favorite that is still losing big — 2026-12-17

Standby now reads `totalWithoutFavorite`, a second score that `liveScoreFor` takes without the favorite boost, instead of subtracting the boost from the total. Blowouts mode rescales scores after the boost goes in, so the subtraction came out a couple of points low whenever rivals were saved. Leaving Standby now only picks among games that cleared the line, and saved thresholds snap to the slider's step of 5.

## A blown-out favorite no longer blocks Standby — 2026-12-17

Standby now measures each game without the favorite team boost, through `everyGameBelowStandby`, so your team losing big no longer keeps you off the backup stream while everything else is dead. At the new defaults that had been happening in about two-thirds of those moments. A favorite in a genuinely good game still keeps you there.

## Favorites pull a little harder and Standby waits for a real lull — 2026-12-17

New profiles start with a favorite team boost of 12 instead of 10, and Standby Stream kicks in below 15 instead of 20. On 270 replayed evenings 12 is the smallest boost that lets your team win a tie with an equally good game, and at 20 Standby was handing close early games to the highlight show for about 6% of the night. Saved settings keep their values, because every save writes the whole prefs object.

## Each default is written down once — 2026-12-17

`standbyStreamThreshold` gets a named default and `scoreThresholdStep` ties both threshold sliders to the step the defaults have to sit on, which a new test checks. The finished-tab, theme, Multiview games and scoring-mode normalizers now fall back to the default instead of repeating it, and the Days ahead and Switch delay sliders read core's bounds and default.

## Even Multiview boxes stay put when the leader changes — 2026-12-15

When every box is the same size (two games side by side), a new most exciting game no longer slides over to the top-left cell. Only the sound and the orange outline move to it. `placeBoxes` keeps arrival order whenever the grid's featured span is 1, and layouts with a big box still move the leader into it.

## The theme test waits for its system listener — 2026-12-15

The theme e2e test now waits for the system-colour listener to attach and detach before changing the mocked scheme. That closes a race with React's effect when the settings suite runs alongside the other e2e groups.

## The Christmas lights follow the game — 2026-12-15

The string now hangs flush from the back bar on its own strip, a little clear of the matchup card. A score rolls one string-long wave out from the scorer's end in their colour, and a lead change holds that colour for six seconds; ties trade the two teams' colours, close-and-late quickens the twinkle, overtime splits the string by team with a wave running in from each end to meet at the middle bulb, a stopped clock (halftime, period ends, commercial breaks) waves in the breakdown's commercial-break pink, a final fills and drains into the winner's colour, and a delay wipes to the delay yellow on every open. Every change of state crossfades: the old look keeps moving on its own layer while it fades out over the new one. A favourite's flash still beats all of it. The mood lives in `utils/holidayLightsMood.ts`; close-and-late is PowerScore's late-game signal above 22, the most a fringe margin can reach, so that number has to follow `lateGame.fringeCeiling` if it is ever retuned.

## The CAA stops wearing its football logo outside football — 2026-12-14

CAA Football is its own conference with its own mark (id 48), but the crest table also sent basketball's `coastal` slug, baseball's `CAA` and every scoreboard `CAA` there, so the basketball conference filter showed "CAA FOOTBALL". Only football now resolves `CAA` to `caa`; every other sport gets `coastal.png`, which has no dark-ground art and so goes through the usual contrast check. The other slugs football and basketball share (the Valley, NEC, Patriot, SWAC) were checked by eye and their id art is the same mark.

## Settings has an About page — 2026-12-13

The last settings row opens the logo, the version, links to the site (in the language the popup is showing), GitHub and the store listing, and the fine print, and its ❤️ rains sports balls down the popup. Rate ArenaSwap goes through the review banner's own handler, so the banner stands down afterwards. The copyright line now lives once, in `packages/core/src/copyright.ts`: both build banners, the site's licenses page and the About page read it, and `npm run lint` fails until `npm run license:sync` copies a change into both LICENSE files.

## Christmas games are decorated before and after they're played — 2026-12-13

A Christmas game (and the Fourth of July fireworks) now goes by the game's own start date whatever its status, so the garland and stockings hang on a Christmas Day game previewed on the 13th and on its final looked back on afterwards; before, only a game in progress checked its date and everything else waited for the calendar day itself. On the pregame poster the stockings take the poster's `1fr auto 1fr` grid, held open by a hidden copy of the translated "vs", so they hang under its crests rather than the live hero's.

## The detail screen names bowls and playoff rounds — 2026-12-13

The card's title line ("Rose Bowl Game", "AFC Championship") now shows on the detail screen too: across the top of the hero once a game is live or final, and under the countdown before it starts. Both use the card's `SeasonLabel` with a `className`, so preseason, resumed and doubleheader games are named there as well.

## The detail screen's score matches the card's — 2026-12-13

The game score in the detail hero and the sticky bar is DM Sans now, the same face the card has used since 12-10, so opening a game no longer swaps the digits for Geist's wider ones. Our DM Sans has no tabular figures (`tabular-nums` does nothing on it), so the hero's score row is now a shrink-wrapped grid whose two score columns always match the wider score, which keeps the divider centered even for 7–114. The rest of the detail screen's figures (box score columns, odds, PowerScore breakdown) keep Geist because they are read down a column.

## Multiview opens one tab when two leagues poll at once — 2026-12-12

Every league's poll timer calls `createMultiview`'s `update`, so two overlapping passes could each open a Multiview tab and orphan the first, and a tab closed while it was still opening left the session pointing at it; the session's methods now run one at a time. The same model-testing pass found two smaller slips: Blowouts' `pileOn` paid the home side for any run in a tied game (it now takes the leader from the live score and skips ties), and a mangled profile id in the backup tab's address threw before the page loaded.

## The Standby Stream band plays the backup stream — 2026-12-12

The home page's Standby Stream band is now a browser demo with video, in three acts: every game goes to commercial (one of three fake ads, each dressed like the real kind of ad it mocks, picked at random), to halftime, then into blowouts, and ArenaSwap cuts to a studio highlight show and back. The acts are authored data scored by the real `computePowerScore` and switched by the real `computeStandbyStreamDecision` (moved into `@arenaswap/core` for this), and each act's `holdTicks` sets how long the dead air plays before the cut, so run `npm run docs:validate-standby` after editing a beat. The studio clip is FOX's CC BY Whiparound with the set's logos painted out by fixed patches in `fetchHeroClips.sh`, which only hold because the camera is locked off for that window.

## The website compares ArenaSwap with other ways to watch — 2026-12-12

A new `/compare/` page, linked only from the footer, sets ArenaSwap next to YouTube TV Multiview, NFL RedZone, Apple TV multiview, DirecTV Multiview and flipping between games by hand, including the rows where the others win. Every yes, no and partial cell lives once in `apps/docs/src/components/compare/comparison.ts` while the locales hold only the words, so when a competitor changes, that file is the one to edit.

## The privacy notice catches up with the extension — 2026-12-12

The privacy page now names what the extension keeps that it didn't before: rivals, the decoy page address, demo mode, league marks and schedules, muted tabs and dismissed tab suggestions. It also gains a paragraph saying a settings export goes only to a downloaded file. The synced-preferences sentence lists the identifying settings and sums up the rest, so a new toggle doesn't make the page stale again.

## Scores land from the opening roll without a jump — 2026-12-10

Card scores are DM Sans on purpose now. `.game-score-value` asked for Geist, but `FlipScore` keeps its digits in an inner span that the reboot's `*` rule set to DM Sans, so the Box Score roll (which copies the score's font) rolled in Geist and snapped narrower when it handed over; Geist's wider digits also push three-digit scores into the crests. Component tests stub `FlipScore` as a plain span, so they had only ever measured Geist; `ui/flipScore.cy.tsx` checks the real one.

## Confetti no longer piles up behind a locked screen — 2026-12-10

A favorite team's scores while the popup or Guide is hidden (screen locked, window covered) no longer queue confetti that all goes off at once on return; hiding clears the canvas and those scores are skipped. Bursts also wait for the next painted frame and a newer score replaces one still waiting, because a window can stop painting without reporting itself hidden.

## Search finds the title in the corner of the card — 2026-12-10

The game search on the main list now matches whatever the card shows in its top corner, so "world series", "bowl" or "spring training" find those games. Every postseason game also answers to "playoffs" (and its word in each locale, from `main.gameSearchPostseasonTerms`), even when its label names only the round; `seasonLabelText` is the one source for that corner text, shared by the card and the search.

## The PowerScore film drops its prism — 2026-12-10

The five lines in the tour's PowerScore film now merge into one white line that fans straight back out into the five rays, with no glass prism in between, and each ray starts white so the split reads as the one line coming apart. The whole film runs slower and its two captions are larger and brighter; a mode other than Classic gets its note under the second caption once the lines split.

## The tour is rebuilt on the real popup — 2026-12-08

The nine-step tour now runs on the shipped components with demo data: real cards replaying a real Spurs at Nuggets fourth quarter, the real header, settings and tab picker, all of them toys that save nothing. PowerScore is introduced by a canvas film (`walkthroughFilm.ts` is a pure function of time and the Next/Back cues) where five lines braid into a beam, hit a glass prism and split, and each Next dives into one ray until its color fills the popup; the buttons and stepper restyle from whichever ray is under them. Boosts & Penalties and Watch It Work are their own steps again, and reduced motion gets stills throughout.

## Three agents get their original prompts back — 2026-12-07

`content-writer`, `i18n-polyglot-translator` and `sports-analyst-consultant` carry their pre-reset descriptions, examples and bodies again, ported into `.agents/agents/` with the team's hand-off and Reference sections added. Only lines the reset made untrue changed: the fixed 12 locales (an fr-CA example now treats a new locale as a product call), renamed site files, the blog that became docs articles, and the voice range read as a feel rather than a score.

## Section headings draw in when a section shows up — 2026-12-06

A section that appears after the popup is open, like Active Tabs when you hand a game a tab, now draws its orange bar down and slides its title in behind it; sections already there when the popup opens stay still so the card reveal has the stage. `useSectionArrivals` keys off which sections are present rather than which match a search, so typing in the search never replays it.

## Agents start from a clean slate — 2026-12-06

`AGENTS.md`, `CONTRIBUTING.md`, the Code of Conduct and `VOICE.md` were rewritten from scratch: agents own implementation and ask only on product calls, `CONTRIBUTING.md` is the one binding rulebook, and the voice spectrum reads as a feel rather than a score. The team (product, UI, platform, PowerScore, sports, copy and translation) is defined once in `.agents/agents/` and `npm run agents:sync` generates the Claude and Codex versions, which `npm run lint` checks for drift; a workflow now applies the `robotic` label to anything carrying the AI note.

## Every file we name is camelCase — 2026-12-06

The 74 PascalCase and kebab-case components, SCSS partials and test files are now camelCase (`GameCardDemo.tsx` is `gameCardDemo.tsx`, `_game-card.scss` is `_gameCard.scss`) and lint's `unicorn/filename-case` keeps them there, with `scripts/oxlint/fileNames.test.mjs` covering the SCSS and Astro files oxlint never reads. The screenshot routes `promo-v3`, `promo-large` and `promo-v3-badges` keep their names because the names are their URLs, and the translated docs' `sourceHash` values were refreshed for the import paths that changed.

## Lint enforces arrow functions, single quotes and semicolons — 2026-12-06

`npm run lint` now rejects `function` declarations and expressions (generators and functions that need their own `this` are the exception, written as `const` function expressions), double-quoted strings and statements missing a semicolon, using oxlint's own `func-style` and `prefer-arrow-callback` plus three rules in `scripts/oxlint/arenaswap.mjs`. Every fixer touches only the offending tokens, so `--fix` never reflows hand-written code, and `npm run test:oxlint` runs the rules' tests as part of `npm test`.

## Earlier entries move out of CHANGELOG.md — 2026-12-06

`CHANGELOG.md` now starts empty and fills up between releases, so agents stop loading 1,600 lines of history. Earlier entries live verbatim in `changelog/<version>.md`: 2.2.0 holds what shipped in that release, 2.3.0 holds the backport entries written on `mega`, 3.0.0 holds the unreleased work since, and at each release the `arenaswap-release` skill moves whatever has collected here into that version's file.
