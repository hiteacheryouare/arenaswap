# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Team lists can retry, and Escape closes one thing at a time — 2026-12-31

Favorites, Cities, Rivalries and the watched-teams checklist show an error with a retry button when teams don't load, where they used to look empty. In the Guide, Escape leaves the game drawer alone while a dialog is open on top of it, a rivalry name is saved if the popup closes mid-edit, and teams you unstar or unfollow aren't suggested again right away.

## Restarts, private windows and stream delay hold up in the background — 2026-12-31

After a browser restart, tabs keep their games until their own league has answered, so one slow or failed league no longer drops them, pinned tabs come back too, and channel tabs roll on. Private tabs are never written to `storage.local`, a final score stays hidden until the Stream delay passes, and Since you left covers games you left by hand. A Firefox Multiview box reconnects once before the lineup tiles, and on Firefox the boss button always stops Multiview.

## The bracket waits for real matchups — 2026-12-31

NFL, NBA and NHL brackets no longer fill a conference from the standings until one of its games has a known team, and NFL reseeding shows which winners a slot can still take. Postponed and canceled games read as not played instead of 0–0 finals, bowl sponsors come off names like "Rose Bowl Game Pres. by", and an open bracket refreshes every 30 seconds.

## A Blowouts rivalry with a side is scored like a favorite's — 2026-12-31

In Blowouts, a live Rivalry Game where you picked a side now counts as having one favorite playing, and `rivalriesOnSlate` puts every other Blowouts game on the same scale. Before, the rivalry was rated on the favorite scale while its neighbors weren't, so other games can now sit up to 15 points lower while one is on.

## A loading line for the wrong huddle — 2026-12-31

The loading pool grows to 149 lines in all 12 locales with "1, 2, 3, Packers! Er, Steelers…", after the Steelers coach broke a halftime huddle with his old team's name in November. Each language stumbles over the wrong name its own way, with the team names its fans use.

## Search, local day and rivalry name helpers get direct tests — 2026-12-31

The search folding, local-day and rivalry-name helpers now have direct unit tests, covering accented and Saint/St. name matching, either side of midnight in UTC and New York, and a starter rivalry keeping its translated name until a custom name replaces it. The tests follow the existing game-search test style and change no runtime behavior.

## Game clock clears the logo beside the bracket button — 2026-12-30

In game detail for a game with a bracket, the scrolled-down bar now puts the quarter and clock under the score, because beside it they printed over the right-hand logo. Games without a bracket keep the clock on the right.

## No stray dot beside the postseason round — 2026-12-30

The round or rivalry name on a boost row in game detail no longer starts with a “·”, which read as a random dot once the name wrapped into its own column.

## Game Boost number clears Firefox's arrows — 2026-12-30

On Firefox the Game Boost number now sits on the left of its box, because Firefox always draws the up and down arrows flush against the text and offers no way to add a gap. Chrome and Edge keep it on the right.

## Dependencies and the lockfile move to their latest releases — 2026-12-29

Every dependency is on its latest release except `satteri`, still held on 0.11 by `@astrojs/markdown-satteri`, and the lockfile was regenerated from a tree with no `node_modules`, so transitive packages moved too while every platform's optional binaries stayed. That fresh resolve hoisted an unused `sass@1` to the root for Vite's optional peer, which `npm prune` removed; the apps compile with their own `sass@2`.

## Smoother Firefox Multiview boxes and a Firefox guide screen — 2026-12-29

The Firefox relay now sends each box at 720p at most, because Firefox's VP8 encoder can take up to a second per 1080p frame on a busy machine, which was the stutter at startup and the hitches that came back under load; boxes went from 4–14 fps to 51–60 fps with no added delay. On Firefox the Multiview guide gains a middle screen, "What to Expect in Firefox", with a tiled-windows picture that says paid TV opens as separate windows and that Multiview is better in Chrome or Edge.

## Win probability readings are tested on their own — 2026-12-29

`parseWinProbabilityReadings` now has direct tests for what the `fetchWinProbability` tests don't reach: a league we don't ship, payloads that can't be read, plays with no period, readings before the first matched play and the middle of an inning. No behavior changed (#303).

## A channel tab says where it's headed — 2026-12-28

Game detail now heads the next game on a TV channel "Up Next on NBC · 10:30 PM", with a full-width picker and a line saying the tab moves there when this game ends. Every row's dropdown ends in "Don't move this tab", saved as `channelStopAt` so the tab follows the channel up to that slot and no further until a game is picked there again, and the dropdown search box is dark in dark mode again, because the light card's styles now reach only the closed picker, whose arrow is visible and whose text sits centered beside the crests.

## Multiview comes to Firefox through a video relay — 2026-12-28

Firefox builds now include Multiview, which relays each game tab's own video, found in whichever frame of the site plays it, into its box over a local WebRTC connection instead of framing the site, because Firefox enforces X-Frame-Options and frame-ancestors and AMO forbids relaxing them; this raises the Firefox floor to 128, the first to read `optional_host_permissions`. When a box's player uses EME or still shows no picture 30 s after the page is shown, the whole lineup tiles instead: each game tab moves into a window of its own laid out like the Multiview grid, only the featured game is heard, and the tiles record lives in `storage.local` so every tab still goes home after an extension reload, while a quit is left for the next startup to gather up. Chrome and Edge keep the framed Multiview, with the relay and the tiling compiled out of their builds by `import.meta.env.FIREFOX`, and the permission guide on Firefox quotes Firefox's own prompt.

## Busy game cards get room to breathe — 2026-12-28

A card with three or more extras (timeouts, network, odds, weather, venue) now spaces them out, moves the star beside the name and puts PowerScore in the tab picker's plate; past three, `planCard` in `packages/ui` keeps the most important three, and the rest stay on game detail. Timeouts matter most from the final period on, the network drops once a tab is assigned, and the stale note takes a spot without counting toward the three, so the layout never jumps mid-game. Team Leaders also puts stats under the full player name, long round names wrap inside the card, and dark crests show up in the dark odds table.

## Since you left lists what you missed when ArenaSwap switches you back — 2026-12-28

A new Switching setting, off by default. When a switch lands on a game you left, the notification and the top of that game's Overview tab list up to three scoring plays since you left, swings first, then "+N more". Basketball gets a tally with its lead changes or a named run, and a league with no play list gets the score change. "Since you left" is anything past the score at the moment you left, never a time window, so the 5–20 minute `scoreHistory` plays no part, and the play list comes from the summary the worker already fetches for win probability (#325).

## Switch delay is Stream delay, and scores wait for your stream too — 2026-12-28

At N seconds, the popup, the Guide, the score flash and switch notifications show each game as it stood N seconds ago, with clock, status, PowerScore and charts included, from per-poll frames that `createStreamDelay` keeps for up to 3 minutes. The stored key is still `switchDelaySeconds`, so no one's setting resets, and the slider gains 5, 10 and 20 s steps that Switch cooldown doesn't share. Play-by-play, box score and the win probability chart come from the summary fetch and stay live (#324).

## The six big bowl games dress up — 2026-12-27

On game detail, long-stemmed roses, peaches, cotton bolls and oranges fall and pile up at their bowls, papel picado hangs over the Fiesta Bowl, and Mardi Gras beads hang under the Sugar Bowl. The bowl is read from `postseasonLabel`, so it follows whatever round the bowl hosts that year. Papel picado takes the December lights' place for that game, and one Bowl games switch covers all six.

## Rivalries are Rivalry Games, and your favorite is your side — 2026-12-27

The matchup list is now called Rivalry Games, so it no longer reads like the Rivals team list, and the Rivals tab says what rivals do. A rivalry game with exactly one of your favorites in it now roots for that team without a pick, which also makes the opponent a rival in Blowouts. Picking Neither saves `none` in the side slot so it can override the favorite.

## Guide bars keep their background behind long network names — 2026-12-27

A game whose text ran wider than its bar, most often "NBA League Pass", was mistaken for one scrolled under the league column and lost its background. Bars keep their true length, so the network name truncates first and then the team logos drop.

## Allegiant Stadium's inside is inside again — 2026-12-27

The data feed files the NFL's two Allegiant Stadium photos backwards, so `venueParse.ts` now swaps them. Kyle Field, Jordan-Hare and Galaxy Stadium send one picture twice, and join SoFi in showing a single photo with no toggle.

## The box score's team tabs stay readable on hover — 2026-12-27

Hovering the unselected team filled it with the dark theme's surface colour behind dark text. Bootstrap 6 added a hover fill to nav links, so `.nav-tabs` now sets it to transparent and hover is the border alone, as before.

## Switching detail tabs no longer flashes — 2026-12-27

Game detail and bracket tabs showed one blank frame and then faded in, because Bootstrap 6.0.0-alpha.2 animates every pane unless it carries `tab-pane-instant`. Both now carry it.

## Long round names center when they wrap — 2026-12-27

A bowl or round name too long to share a card's top row used to drop to its own line against the left edge, and is now centered there. A name that fits still sits on the right.

## Ticket links ask before leaving ArenaSwap — 2026-12-27

The Tickets row in game detail now opens a dialog every time, naming the seller by the link's hostname and saying that it sets the prices and handles the order, that any price we show is an estimate, and that ArenaSwap isn't affiliated with the seller and earns no commission. The commission line holds only while `parseTickets` strips every referral parameter, so check that line again if the feed adds a new referral tag.

## Tabs keep their games through a browser restart — 2026-12-27

The worker now mirrors every managed tab's address into `storage.local` (`tabMemory`), and when it wakes to a wiped `storage.session` (a restart, update or reload) it hands restored tabs their games, the Standby Stream, Multiview and its mute bookkeeping back, rolls a TV channel tab on to what the channel shows now, drops games that ended, and offers to reopen whatever didn't come back. Firefox only starts the event page at browser startup when it has a `runtime.onStartup` listener, so the worker now registers an empty one.

## The ad films are gone — 2026-12-27

`apps/film` was an experiment and is removed, along with the `npm run film*` scripts, the extension's `build:film` task and its turbo and Lattice wiring. `@arenaswap/powerscore-tools` loses its `./recording` export, which only the films imported. Renders and soundtracks left in an old `apps/film` or `scripts/film` folder are no longer gitignored, so delete them by hand.

## First-open setup catches up with the rest of the popup — 2026-12-26

Setup now uses the tour's layout on every step: step dots at the top, buttons pinned to the bottom, a slide between steps, and the same league cards and switches as Settings → Leagues, which also fixes league crests that vanished in light mode. The team step's right-hand button reads Skip until a team is starred and Done after, and both keep what was picked; All set shows the picked crests and throws the tour's confetti. Every button now has a 4px gap between its label and its icon, set once in `packages/ui`.

## Dependencies move to their latest releases — 2026-12-26

Every dependency is on its latest release except `satteri`, which stays on 0.11 because `@astrojs/markdown-satteri` still requires it and the docs' Markdown plugins must share its types. Fontsource 6 dropped the `metadata.json` and `unicode.json` files the share cards read their CJK font chunks from, so the cards now read each chunk's file and Unicode range from the package's `700.css`; the rendered cards are byte-identical.

## Pull requests verify only what they change, locally — 2026-12-25

`npm run verify:affected` runs the verification command for every package changed since `origin/dev`, committed or not, and every package that depends on one, and it is now what contributors and agents run before opening a pull request. CI still runs the full command on every pull request, so the zips, which only rebuild what the builds already built, are left to it.

## Settings pages mount once for both scrollbars — 2026-12-25

The settings pages containment sweep used to mount every page twice in every locale, once per scrollbar; it now mounts once, checks the overlay bar, then adds the 15px bar to the mounted page and checks again. settingsPages fell from 51 s to 29 s, and the classic bar still takes its full 15px after the mount.

## Timing specs hold up on a busy machine — 2026-12-25

Five component specs measured against the wall clock and failed whenever the machine was loaded, which made agents rerun whole groups: the crestless reveal now allows 250 ms between start times (a stand-in that missed the clock is 600 ms off), the header and score-count samplers count frames instead of 700 ms, the PowerScore walkthrough records every ray change with a `MutationObserver` instead of polling every 16 ms, and Multiview waits two painted frames instead of 50 ms. All five passed with every core busy. Two more failed in CI and got the same treatment: Multiview's 15-second queue spec ticked the clock before React had started its timer, and the bracket's key presses waited for the round window to stop sliding.

## Component tests stop waiting in real time — 2026-12-25

Component tests now stub the request throttle (16 at once, then 10 a second) that the favorite-team and roster sweeps used to wait out in every locale, the walkthrough containment sweep waits for each step to change instead of sleeping 150 ms per press, and the auto-switch walkthrough spec ticks its 7 s replay on `cy.clock`. settingsSubpages fell from 86 s to 49 s, each walkthrough half from about 31 s to 14 s, and onboarding from 73 s to 64 s.

## Cypress stops echoing the app's console to agents — 2026-12-25

Vite 8 forwards every browser `console` call, stack and all, into the terminal whenever it detects an AI coding agent, so an agent's component run printed two to five times what a person's did (settingsSubpages 48 KB instead of 9 KB). The component dev server now leaves it off; `ARENASWAP_FORWARD_CONSOLE=1` turns it back on for a debugging run.

## Turbo reruns only what an edit can reach — 2026-12-24

Editing `.oxlintrc.json` or the oxlint plugin now reruns lint alone (18 tasks instead of all 108, every build and Cypress group included), and the extension's `marketing/` folder no longer rebuilds the browser targets. The docs build now hashes the extension locales, utils and demo screenshots it reads, film's typecheck hashes `fakeBrowser.ts`, the extension's unit tests hash `cypress/support/`, and `test:specGroups` hashes the root `turbo.json`, so none of them can replay a stale pass.

## Pushes to dev warm the caches pull requests read — 2026-12-24

A pull request can only read caches from its own branch, its base branch and `mega`, and CI never runs on `dev`, so the first run of every pull request into `dev` borrowed `mega`'s dependencies and share cards. `caches.yml` now saves `dev`'s `node_modules`, verified Cypress binary and share cards on each push, in one job that does nothing beyond setup when they're already current.

## CI restores node_modules instead of running npm ci — 2026-12-24

Every CI job spent about 25 seconds in `npm ci`; the setup action now restores every workspace's `node_modules` keyed on the exact lockfile and installs only on a miss, saving from the checks job alone right after install so build caches never end up in it. The Cypress binary cache is now saved only after `cypress verify`, because a cache saved by a job that never ran Cypress made every Cypress job repeat the smoke test.

## The game list's containment specs get their own CI job — 2026-12-24

gameList was the slowest Cypress job in CI (186 s median), and two of its specs, `ludicrousContainment` and `listCardsContainment`, took 69 of its 114 seconds of tests. The four `*Containment` specs now run as the `gameListContainment` group in `cypress/component/gameListContainment/`, which brings CI to 20 jobs, GitHub's concurrency limit for this repo.

## CI fits under GitHub's 20-job limit — 2026-12-24

A personal account's public repo runs at most 20 jobs at once, and CI asked for 22, so every run queued and two overlapping runs queued for minutes. The three browser builds now share one job that builds the extension alone, since the checks and site jobs already build the docs, and the unit tests run in the renamed Lint, typecheck & unit tests job: 19 jobs, 2 fewer setups' worth of minutes per run, and no copy of the 3-minute docs build in the build job.

## CI keeps the docs share cards between runs — 2026-12-24

Rendering the 492 share cards took about 190 of the docs build's 200 seconds, and CI started from an empty card cache every time. Lint & typecheck, the site e2e job and the docs deploy now restore `apps/docs/node_modules/.astro/share-cards`, and only the site job saves it; the cache is named by title and renderer, so a restored card is never stale.

## The Multiview tab's title follows the language — 2026-12-23

The Multiview tab now takes its title from `setup.groupMultiview`, the way the Guide and Backup tabs do, instead of keeping the English "Multiview · ArenaSwap" from its HTML. Every locale calls it "Multiview" today, so the title only changes on screen once a translation differs. Closes #300.

## Guide bars show the network's logo — 2026-12-22

Scheduled bars in the Guide show the network's logo instead of its name through the new `NetworkLogo` in `networkList.tsx`, and fall back to the name the same way the cards do.

## Crests beside every team abbreviation in the detail tabs — 2026-12-22

Win Probability, Recent form, Season stats, Injuries, Betting Odds and the box score's Team Stats now put the team's crest beside its abbreviation, built from the box score's line-score pattern, which moved to `teamIdentity.tsx`. On a right-hand column the crest sits on the outside edge.

## Cities and Rivalries open from settings rows — 2026-12-22

On the Favorites and Rivals tabs, in onboarding's team picker and on the Rivalries page, the Cities, Rivalries and Add rivalry links are now the same chevron rows as the settings index, built from `settingsIndexRow.tsx`. They sit at the top of the scrolling list and hide while the fan searches, since matching cities and rivalries already show up as results; Add rivalry stays put and dims at the cap.

## The settings cog stops flickering on hover — 2026-12-22

The gear's quarter turn swings its corners past the button, so a pointer resting just off the edge could unhover, catch a corner on the way back and rehover, spinning the cog back and forth in place. The glyph now takes no pointer events, and every header icon button counts a hover up to 4px past its edge, so the turn still starts the instant the pointer arrives.

## Suggested favorites from the games you watch — 2026-12-22

Each game a fan gives a tab to counts toward both of its teams, and a team that turns up in 3 games within 60 days (5 for baseball) is offered in a banner at the top of the Favorites page, with a checklist to follow it. Teams the fan passes on, by closing the banner, unchecking them or unfollowing them, stay hidden for 90 days, and no new suggestion appears within 30 days of the last pass. The history lives in `watchedTeamGames` and `passedTeams` in local storage, keyed by profile and never synced or backed up; channel rollover doesn't count, because only the popup's `UPDATE_REGISTRY` message records a game. Closes #284.

## Favorite-against-rival games show up as rivalries — 2026-12-22

A game between a favorite and a team on the Rivals list now appears among the fan's rivalries, mixed into its league, where it can be named or unchecked; its page says why it's there. Those edits are stored under `auto:` plus the pair key in the same `off` and `names` maps the starters use, so they stay put if the teams come and go from the lists. The team picker for a new rivalry now shows each college school once under College, and Northeastern against Boston University joins the starters.

## At most two optional banners above the games — 2026-12-22

Tab suggestions, the release notes pointer, the review prompt and the pro tip now share two slots, in that order of precedence, and the rest wait for a later open without being marked seen; the load error and the Standby and held-switch lines always show. Slots lock once the list settles, so a banner closed with ✕ leaves its slot empty instead of pulling the next one in, and a new optional banner has to be added to `optionalBannerPrecedence` in `apps/extension/utils/bannerSlots.ts`.

## The popup points at the release notes after an update — 2026-12-22

After a minor or major update, the popup shows a banner that links to that version's release notes on the site, until the fan opens the notes or closes the banner; patch updates and fresh installs stay quiet. The last version seen lives in `releaseNotesSeenVersion` in local storage, and because 3.0 never wrote one, a missing value from someone who finished onboarding counts as an update. Closes #297.

## Rivalry games get a boost — 2026-12-21

The Rivals tab now holds rivalries too: 121 researched starters that are on by default, up to 10 a fan adds, and any game between a favorite and a hated team, each with an editable name and an optional side to root for. A live rivalry gets a boost (default 8, 0 turns it off) that drops away as the margin grows, and a side the fan picks is scored as a favorite even at 0. Our sources give college baseball and softball their own school ids, so `packages/core/src/collegeSchools.json` (rebuilt by `npm run core:college-schools`) is what lets a college rivalry count in every sport. Closes #269.

## The homepage's team crests match each language — 2026-12-21

The row of crests under the install button now shows teams fans in each locale follow, with their local names, instead of the same Philadelphia-led row everywhere; English is unchanged. Every pick has to come through a league or tournament we track, so the French and Portuguese clubs only qualify through the Champions League or Europa League, and `apps/docs/src/components/landing/teamStripTeams.ts` should be re-checked each summer when those lists change.

## Follow every team in a city at once — 2026-12-20

Favorites and Rivals gain a Cities page and city search: following one of 79 TV markets in North America and Europe adds its teams, lets the fan pick where a league has two or more, and brings in teams that join later, up to five cities per list. Teams are still copied into the flat favorite and rival lists, so nothing that reads them changed; `reconcileTeamPacks` in `packages/core/src/teamPacks.ts` works out on every load what each pack still owes, and because a pack's `offered` set only grows, a removed team stays removed and a relocated one stays followed. Closes #262.

## Playoffs get a bracket view — 2026-12-20

The detail screen of a postseason game opens a bracket for the College Football Playoff, March Madness (men's and women's, one region at a time) and the NFL, NBA, NHL and MLB playoffs, from the round name at the bottom of the hero or from the top bar once you scroll. Drag the window over the round strip to see more rounds or more detail, and tap a matchup to open that game; seeds, byes, bowl names, series dots and starred favorite teams show up where they apply, and TBD slots fill in as teams advance. Closes #287.

## Every page on the site gets its own share card — 2026-12-20

Links to any page except the homepage now unfurl with a card showing that page's title in its own language, drawn at build time with Satori and resvg on the site's glow and saved as JPEG, because the grain makes PNGs twenty times larger. Satori turns off `textWrap: balance` for text with an inline element in it, and the orange period is one, so the build balances lines itself by measuring with resvg; cards are cached in `node_modules/.astro/share-cards` by title, locale and renderer, so only a cold build pays the minute it takes to render all 480.

## A TV channel tab follows the channel to its next game — 2026-12-20

When a game on a TV network ends, its tab moves to that network's next game if it's live or starts within two hours, before the "When a game finishes" setting gets a say, and it keeps following the channel through the rest of the day's lineup. A channel is any network our sources mark as TV, never a streaming service. When several regional games share a slot (an NFL Sunday on CBS), the tab waits for a pick from any of those games' tab pickers or the detail view's lineup, and one notification asks for it as the earlier game nears its end. Closes #283.
