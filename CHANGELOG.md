# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Final review fixes before 3.0 — 2026-12-17

The popup's state parser now keeps `breakdown.rivalry` and `totalWithoutFavorite`, so the Rivals line in Blowouts mode finally reaches the screen. A postponed or cancelled game no longer shows 0–0 in the detail view's sticky bar (`wasNotPlayed` is now the one test for that), and a game that leaves the live list and comes back takes `/situation` replies again, because `liveExtras` now drops only replies asked for before the forget. Crest sampling waits at most 1.5 s per poll, Multiview registers its frame script without `matchOriginAsFallback` on Chrome before 119, a second Multiview hijack keeps the first one's holds, and backup setup cards key items by identity rather than display name.

## Four loading lines that didn't make sense are gone — 2026-12-17

The mascot's eyes, both goals at once, the remote in timeout and the couch's tactical advice are out of every locale, so the list is 148 lines. Lines are picked by number, so the later keys moved down and `LOADING_MESSAGE_COUNT` has to match the last one.

## Review fixes for the user QA sweep — 2026-12-17

Setup clears the team list before every roster fetch, so a failed load no longer shows teams from leagues the user just unticked. A released tab whose unmute fails keeps its `appliedMute` entry so the next sync tries again, the header and card gaps bottom out at 4px instead of 0 at very large text, and the spread on the odds line takes the display language's decimal mark like the over/under does.

## Leaving Standby skips a favorite that is still losing big — 2026-12-17

Standby now reads `totalWithoutFavorite`, a second score that `liveScoreFor` takes without the favorite boost, instead of subtracting the boost from the total. Blowouts mode rescales scores after the boost goes in, so the subtraction came out a couple of points low whenever rivals were saved. Leaving Standby now only picks among games that cleared the line, and saved thresholds snap to the slider's step of 5.

## A blown-out favorite no longer blocks Standby — 2026-12-17

Standby now measures each game without the favorite team boost, through `everyGameBelowStandby`, so your team losing big no longer keeps you off the backup stream while everything else is dead. At the new defaults that had been happening in about two-thirds of those moments. A favorite in a genuinely good game still keeps you there.

## Favorites pull a little harder and Standby waits for a real lull — 2026-12-17

New profiles start with a favorite team boost of 12 instead of 10, and Standby Stream kicks in below 15 instead of 20. On 270 replayed evenings 12 is the smallest boost that lets your team win a tie with an equally good game, and at 20 Standby was handing close early games to the highlight show for about 6% of the night. Saved settings keep their values, because every save writes the whole prefs object.

## Each default is written down once — 2026-12-17

`standbyStreamThreshold` gets a named default and `scoreThresholdStep` ties both threshold sliders to the step the defaults have to sit on, which a new test checks. The finished-tab, theme, Multiview games and scoring-mode normalizers now fall back to the default instead of repeating it, and the Days ahead and Switch delay sliders read core's bounds and default.

## Soccer notifications put the home side first — 2026-12-16

Switch and held notifications, the Multiview notification and frame title, and the names a screen reader gives the card, its details button and its tab picker now follow the card's order, so an Arsenal home game reads "ARS 2–1 LEE" everywhere. They all go through `isHomeFirst`, which also covers Olympic hoops and hockey.

## A tab you mute by hand stays muted — 2026-12-16

ArenaSwap remembers what it last set each tab to (`appliedMute`, kept in session storage so it survives a service worker restart), and a tab that differs was changed by the user and is left alone until ArenaSwap's own next switch. Turning ArenaSwap off only hands back the mutes it made itself, and after the boss button a tab the user unmutes stays unmuted. Mute syncs run one at a time, so an activation during a switch can't mistake ArenaSwap's own writes for the user's.

## Turning Standby Stream off clears the standby banner — 2026-12-16

Switching Standby Stream off while parked on the standby tab left "On Standby Stream until something heats up" up for good. `adoptPrefs` now drops `onStandbyStream` when the setting goes off.

## Turning Multiview off keeps the browser permission — 2026-12-16

The setting is per profile but the permission covers the whole browser, so removing it on turn-off made every other profile and backup with Multiview on read as off. Turning it off now only flips the setting; turning it on still asks for the permission when it's missing.

## Replacing a profile from a file keeps its name — 2026-12-16

"Replace main" swapped in the file's settings and also renamed main to whatever the file's profile was called. A replaced profile now keeps its own name, and adding the file as a new profile still takes the file's name.

## Settings search hides what an off feature would show — 2026-12-16

Searching "Standby below", "Exciting at" or "Days ahead" while Standby Stream, Multiview or upcoming games were off landed on a page with only the on/off toggle. Catalog entries now carry `needs`, like scoring modes' `requires`, and stay out of results until their feature is on.

## Temperature starts in the unit your region uses — 2026-12-16

A new profile's weather unit follows the browser language's region: °F in the US and the few places that share it, °C everywhere else. A stored choice always wins, so people who already have saved settings see no change, and `@arenaswap/core` with no locale behaves as before.

## The tab picker only offers web pages — 2026-12-16

"Assign a tab" and the Standby tab picker listed `edge://`, `brave://` and extension pages, including ArenaSwap's own settings. They now use the same `isSuggestableUrl` check the tab suggestions use.

## The team picker says when a league didn't load — 2026-12-16

If one selected league's teams failed to load, setup and Favorite Teams showed the others with no hint, so a search for that league's team said "No teams match". The picker now keeps the teams that loaded and shows the existing rosters error with Retry above them, via `fetchTeamsWithFailures`.

## Setup is saved once "You're all set!" shows — 2026-12-16

Closing the popup on the last setup screen used to throw away every pick and start over at Welcome. Leagues, favorites and the completed flag are now saved as that screen appears; Take the tour and Jump right in still start the tour and the welcome toast.

## Search finds St. John's and Hawaiʻi — 2026-12-16

Game and team search ignore apostrophes, periods and the ʻokina, and treat "st" and "saint" as the same word, so "st johns", "saint marys" and "hawaii" all match. Team search now matches every typed word in any order, like game search already did.

## Setup and the tour say "assign", like the card — 2026-12-16

The welcome screen and the tour told people to "link" a tab, but the control on every card says "Assign a tab". Four strings changed in every locale to the verb each one already uses on the card; French and Portuguese (Portugal) already matched.

## Screen readers name every picker, and every control shows focus — 2026-12-16

Each picker is named after its game, the sensitivity slider speaks its label, the settings back header and the ❤️ get the orange focus ring, Skip tour is readable over the dark PowerScore film in light theme, and cut-off Guide bars show focus on their text. Focus stays where the browser leaves it when views change: moving it onto the card after Back left an orange ring around that card for mouse users.

## The popup holds together at very large browser text — 2026-12-16

At Chrome's 150% text size the on/off switch ran off the edge of the header, crests covered the score on cards, and team names split mid-word in the detail header. All three now make room, and screenshots at the normal size are pixel-identical before and after.

## Odds use your language's decimal mark — 2026-12-16

The over/under number on cards now formats with the display locale, so German and Portuguese read "224,5". The "O/U" label itself is unchanged.

## The settings e2e test counts the About row — 2026-12-16

The About page added an eighth row to the settings index, and the round-trip test still expected seven.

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
