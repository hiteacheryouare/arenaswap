# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.

## Betting odds get their own table — 2026-12-06

The game detail screen now shows a Betting Odds table with each team's spread, total and moneyline and the price on each, plus a Draw row for soccer, in the same team order as the hero (#260). `parseOddsMarkets` reads the current line from the scoreboard's `pointSpread`, `total` and `moneyline` markets, and a game that only sends the summary line keeps the old single Line row.

## Cards morph into their game page — 2026-12-05

Opening a game flies its card, logos, scores and clock into the detail page's top section, and Back flies them home (from the sticky bar's small logos when you've scrolled down), while everything else cross-fades over 240ms. It's React's `<ViewTransition>` via `gameMorph.tsx`, with both view shells sharing the `popup-view` name so the morph layers stack above the cross-fade; Firefox 121–143, which has no view transitions, keeps the old slide. The popup header now collapses in a microtask after the commit instead of a `useEffect`, because the snapshot could catch it still tall over a scrolled list and land the logos 19px low.

## Agents drive Cypress through `tap` — 2026-12-04

Cypress's `cypress-tap` skill is installed and pinned in `skills-lock.json`, and `npm run cypress:agent -- start|stop|status` gives each agent its own hidden `cypress open --headless` session to run specs and read the app through `cypress tap`. Every session claims a numbered slot with its own Vite cache (`ARENASWAP_VITE_CACHE_DIR`) and is stopped by its process group, so concurrent agents never share a deps cache and a stopped session leaves no Chrome behind.

## The Guide grows to fill the tab — 2026-12-04

On a day smaller than the tab, the Guide now stretches its hours across the full width and its rows down the full height, with bars, text and crests growing alongside up to twice their size, instead of padding the grid with empty hours and blank space. The page is now exactly the tab's height, so a day too big for the tab scrolls inside the grid both ways with the hour ruler and league names pinned, and opening the detail panel leaves the grid's size alone.

## Docs card demos lose the square behind each crest — 2026-12-03

The static game card demos on the help pages showed a faint white square behind both crests. A static page never runs the crest's load check, so the card's loading wash (a `background-image`) stayed on, and the demo override only cleared `background-color`; it now clears both.

## Every screenshot shows a real game — 2026-12-03

The README shots, store pages 1–4, the flyers and the promo tiles are retaken from real 2026 games (Eagles at Cowboys on Thanksgiving, World Series Game 4, the Mets' walk-off, the national title game and more), replayed through the real extension at the moment each play happened, and two new store pages cover the Guide and game detail. Each page's photo is a CC0 or CC BY shot of the game on its card, credited in the frame and in `marketing/README.md`, and the card data lives in `screenshots/_data` as the extension's own exports. Every popup in those pages is drawn by the real popup's own header, title bar, league tiles and tab picker, in the order the real list sorts them, at its real 320px width and scaled to fit so no frame or image edge clips it.

## Store listing, README and templates catch up with 3.0 — 2026-12-03

The store description in all 12 languages gains the Guide and Up Next, tab suggestions, content-aware switching, the boss button, themes, Rivals and college filters, and corrects the Multiview default to 55. The README picks up scoring modes, profiles, the boss button and themes, the issue templates offer Multiview and the backup page, and the tabs, storage and notifications justifications now match what the extension actually does, and a dozen Filipino UI strings that were still in English are translated. `name_long.txt` and `short_summary_chrome.txt` in every locale are now copies of the manifest's `extName` and `extDescription`, which is what browsers show.

## Up and Down scroll past the game detail tabs — 2026-12-03

With a detail tab focused, Up and Down now scroll the popup instead of switching tabs, while Left, Right, Home and End still move along the strip. Bootstrap's tab plugin treats all four arrows the same on a horizontal strip, so `detailTabs` stops the vertical two at the list before the plugin sees them.

## Dev tooling clears every audit advisory — 2026-12-03

`npm audit` now reports nothing: root overrides pin `glob` ^14.0.7, `minimatch` ^11.0.10 and `tar` ^8.0.2, which the coverage chain (nyc, istanbul, jest) and the root `skills` CLI pulled in at affected versions. None of it ships in the extension or the site, and coverage reports and `skills` both still work on the new majors.

## Every dependency on its latest release — 2026-12-03

Every direct dependency is on its newest release, including the two majors: `@vitejs/plugin-react` 6 in the film (it only dropped Babel options we never passed) and `satteri` 0.11 on the website (our three HAST plugins needed no change). Bootstrap stays on `6.0.0-alpha.2`, still the newest v6, and the `@webext-core/fake-browser` and `shell-quote` overrides are gone because wxt now asks for fake-browser 2 and nothing installs shell-quote. oxlint 1.96 flags helpers inside test `describe` blocks, so `unicorn/consistent-function-scoping` is off for tests, and the guide and backup page stop calling `new Date()` during render.

## SoFi Stadium no longer offers an Inside and Outside photo that match — 2026-12-03

ESPN's outside photo of SoFi Stadium is the inside photo again, so the toggle on the game's info card flipped between two copies of one picture. SoFi now shows its single photo with no toggle; the id sits in `venueParse.ts`, ready for any other venue that turns out to do the same.

## Turning a conference or league off clears its games right away — 2026-12-02

A change to the leagues or college filters now prunes every list the worker holds (Up Next, kept finals, and the guide's 10-minute cache, which it also expires), so a refused or failed refetch can no longer leave the old games on screen (#253). A slate or guide fetch that started under the old settings is thrown away when it lands, so a quick on-off toggle can't put games back.

## The debug panel can poll every league on demand — 2026-12-02

The Polling header in the debug panel has a refresh button that fires every followed league's scoreboard poll at once (`REFRESH_SCOREBOARDS`), then reloads the panel. Each league reschedules itself from that poll, and the fresh scores never switch tabs on their own; the next regular poll makes that call. In demo mode it ticks the simulator instead.

## The website runs on Bootstrap alone — 2026-12-02

Tailwind is gone from the docs site: its colour and font tokens are now the Bootstrap tokens they were standing in for, and the few preflight resets that still showed live in `_reboot.scss`. Orange text uses the primary ink, so it reads at full contrast in light mode, and code finally renders in Lekton. Frames that restore the popup palette now get it all the way down, so the home page's chart tiles take the popup's grey.

## Real Multiview photos on the site, the store and the README — 2026-12-02

Two real Multiview captures (a 1+3 lineup and a 5-game grid) now sit on the Multiview help page in every locale, on a new store screenshot (page 10, exported as `10.png` and `10-1280x800.png`), under the README's popup shots, and in the homepage band in place of the clips for reduced-motion visitors. Their alt text lives under `docPhotos` in the site strings, because the translation test needs every MDX component tag to match English byte for byte.

## Multiview wears an ArenaSwap watermark — 2026-12-02

The Multiview tab now shows the stacked wordmark at half opacity, like a channel watermark, in the first free spot it fits: the right gutter, the bottom gutter, or the bottom-right grid cell that 5 and 7 boxes leave empty. It never sits on a stream; when nothing fits (4 boxes in a typical window) it hides, and it re-measures on every resize and lineup change.

## The review prompt comes back after five months — 2026-12-02

Dismissing the review prompt no longer retires it for good: once 150 days have passed and ArenaSwap has switched tabs 3 more times, it shows again, and every dismissal restarts that clock. Only pressing the review button ends the cycle. Dismissals saved before this change count, so `switchesSinceDismissal` starts at 0 for them rather than re-arming the prompt on update day.

## One search for every game — 2026-12-01

The magnifier now searches Live, Up Next and Final together, and the results keep their dividers. It sits on the top divider that still has matches, and the field keeps its focus when typing moves it down the list. Up Next still searches only the day you are paging.

## Score-flash lights chase in team colours, then sign off — 2026-12-01

When a favourite scores in December, each bulb on the strand now swaps between the scorer's primary and alternate colour on every flash, with neighbours always opposite, so the pattern marches along like a marquee. When the flash ends the strand goes dark, wipes on left to right in the scorer's primary, hangs there solid for a beat, then fades back to its December colours all at once before the resting twinkle resumes. The colour swap lands at the bottom of each dim (`holidayBulbChase` runs at twice the flash's period on `step-end`), and the sign-off ends on the last bulb's `animationend`, so its timing lives only in CSS.

## Game page pro tip sits above Game Info — 2026-12-01

On the Overview tab the pro tip now renders just before the Game Info panel in all three layouts (pregame, live and final) instead of after it, above the charts. Each layout now holds its own copy, so a game crossing from pregame to live re-rolls the tip's 5% chance.

## Pro tips catch up with the product — 2026-12-01

Pro tips now cover the boss button, the Guide, Multiview, scoring modes, Rivals, profiles and more, and the stale ones name the real setting labels and their current defaults. The `setup` tip pool had not rendered anywhere since Settings was split in May, so its tips moved into the main screen's pool and the context is gone. A tip that only holds in one scoring mode names that mode.

## Upset watch reads ranks and standings when there's no line — 2026-11-30

With no usable pregame line, Upset watch and Upset Rout now estimate the underdog from college poll ranks (unranked counts as 35th), March Madness seeds, or shrunk win rates from the league standings (NBA, NHL and WNBA tables are now fetched too; college uses the scoreboard's conference record, same conference only), with a per-league home edge. An unranked or much lower-ranked college home team leading a top-10 visitor late adds 3 on top, and the breakdown names teams by rank, seed, place or record instead of a chance the bettors never set.

## Lint bans comments that aren't quirks — 2026-11-30

A local oxlint JS plugin, `arenaswap/no-comments` in `scripts/oxlint/arenaswap.mjs`, fails any JS/TS comment that isn't a tool directive, a license header, a JSDoc type in plain JS, `@generated`, JSDoc in powerscore/core `src`, or a note starting with `Quirk:` about a platform, feed or vendor behaviour the code can't express. The existing 564 flagged groups were resolved (361 prefixed, the rest deleted, code untouched), and the plugin file is a global dependency in turbo and Lattice so editing it busts the lint cache.

## AGENTS.md says when to read VOICE.md and RELEASENOTES.md — 2026-11-30

`AGENTS.md` now sends agents to `.agents/VOICE.md` before writing any user-facing copy (locale strings, the docs site, store listings, READMEs) and to `.agents/RELEASENOTES.md` before release notes, where it used to say only "for how copy should sound". Both are plain paths rather than `@` imports, so they load when needed instead of in every session.

## Crests that vanish into their own team colour get ESPN's art for it — 2026-11-30

A dark-ground crest that fails `crestReadsOn` against its own primary or alternate colour (Montana's maroon Griz on Montana maroon, UTEP, Wake Forest, Portland Fire) is now replaced by ESPN's `primary_logo_on_primary_color` or `_on_secondary_color` art, which comes in on the same weekly `/teams` fetch as the mono marks. Every crest that already reads keeps the Apple-matched dark variant, and the mono-mark cache is versioned so stores written before it are fetched again.

## The guide's detail drawer stops shaking the page — 2026-11-28

Opening or closing a game's detail drawer on the guide made the page grow a sideways scrollbar for the length of the slide, because the drawer starts and ends parked past the right edge on `translateX(100%)` and a transform counts towards scrollable overflow. `.guide-main` now clips that axis, the same fix `.popup-root` already has, and `guideDrawer.cy.tsx` checks the root's scrollWidth at the first and last frame of both slides.

## Last shot, sudden death, onside kicks and the free runner — 2026-11-26

Classic gains Last shot (basketball within 3 once the game clock drops under the shot clock, up to 12) and Sudden death (4 an overtime up to 12 in playoff hockey and college or UFL overtime, 12/8/4 by goal gap in a penalty shootout, and a flat 10 in an NHL shootout because the hockey feed sends no shootout goals). The two-minute drill also pays three quarters for a team still down one score that's about to kick off after a late score, found from score history since the feed's down means nothing between plays. The untouched extra-inning automatic runner (MLB regular season, World Baseball Classic, college softball) now counts half, so a tied extra half-inning opens at 87 instead of 91.

## Cypress 16.4.0, so the suites run on Chrome 158 again — 2026-11-26

Cypress 16.1.0 stopped every run with `* is not a valid URL` once Chrome 158 shipped, which made the everything command fail before a single spec ran. 16.3.0 fixed it (cypress-io/cypress#35195), and both apps now pin `^16.4.0`. The settings controls containment specs also finish the slide-in before they measure, because its 14px start counts toward the root's scrollWidth even though `.popup-root` clips it.

## Iris and Glint join the opening shuffle — 2026-11-25

Later opens of the day can now draw Iris, where team color blooms out of two big crests and a hole opens over each card crest to let the card through, or Glint, a single shine across an already-visible card. Iris holds its crests at 1.2× Head to Head's size because it has no plate behind them, and Glint starts and ends a skewed bar's lean past each edge so its corners never sit on the card.

## Multiview and Standby Stream say what they're for — 2026-11-25

Multiview copy now calls it a split screen for when more than one game is exciting, and Standby Stream is a backup stream (a highlight show, pregame, a whip-around channel) instead of somewhere ArenaSwap "parks" you when games "go quiet". Ties read "tied" instead of "all square" or "level", and the README's Game Boost line no longer claims it pins a game. Every change is in all 12 extension locales, the site strings and the translated help pages, with their source hashes re-stamped.

## 27 more loading lines, and four that made no sense get rewritten — 2026-11-25

The loading pool grows from 125 to 152 lines in all 12 locales, and m33, m43, m67 and m118 are replaced in place so the numbered keys stay contiguous. A literal dollar sign in a message has to be written `$$` (the browser shows `$`), so the locale parity test now skips an escaped `$$` the same way WXT's type generator does instead of reading it as the `$1` placeholder.

## The game detail screen says when it last updated — 2026-11-25

The bottom of the detail screen, below every tab, now reads "Last updated 12 seconds ago" and counts up each second, from the league's last successful check (`leagueLastGoodAt`) rather than the last score change. Demo mode stamps that time on every simulator tick so the line shows there too, and it stays hidden until the first check after the worker starts.

## Bootstrap 6.0.0-alpha.2 — 2026-11-25

Bootstrap and `@floating-ui/dom` (1.8.0, alpha.2's new peer floor) move up, which picks up the two alpha.1 XSS fixes and drops our workarounds for the Menu dispose leak, the unread switch knob and check radius tokens, the quarter-thumb tick inset and the global scrollbar gutter. Where alpha.2 only changed a default look, `_bootstrap.scss` pins today's: code stays at 95%, close buttons inherit their color, and a keyboard-focused menu item looks hovered instead of turning into a gray slab. The range fill now stops at the thumb's center and menus wrap long items to fit the window instead of growing past it.

## Dependabot sends one weekly pull request into dev — 2026-11-25

Every minor and patch npm upgrade now arrives in a single grouped PR against `dev`, each major gets its own, and GitHub Actions get a monthly grouped PR; new releases wait out a 7-day cooldown (14 for majors). The auto-merge workflow is gone, because repo auto-merge was never enabled and its title rewrite fought Dependabot's own titles, and Dependabot only reads this file from `mega`, so the same change went there too.

## Ludicrous Speed plays closer to the film and stops strobing — 2026-11-24

The speed climb now lights the bridge's own three panels instead of floating neon signs, the made-up PLAID card is gone, and GO, STOP and the pulled brake slam in once and hold still instead of shaking or flashing several times a second. Each line holds for at least 20 characters a second of its translated length, and the stop halts the ship within a few frames instead of letting it glide back toward the camera. The canvas reads each beat's phase and camera from refs set in a layout effect, so it always cuts on the same commit as the text above it.

## Game cards show the league and conference as logos on a white tile — 2026-11-24

A card's top-left corner drops the league and conference names for their full-color logos on an 18px white squircle, so `LeagueMark` and `ConferenceMark` always use the light-ground art and `leagueMarkOnColor` and the `onColor` prop are gone. The name stays as visually hidden text, and shows again beside a logo another league shares (the NCAA and Olympic leagues) or when the logo fails to load.

## Lattice orders the tasks and leaves turbo's workspaces to turbo's cache — 2026-11-24

Lattice drives any workspace with its own `turbo.json` as `turbo run <task>`, sees only the tasks named in that file, and cached those runs without their outputs. So the extension, film, ui and sideline were never linted or typechecked, and a hit on an extension build restored nothing. Each of those tasks is now an override that runs `turbo run <task> --only` with Lattice's cache off, so turbo caches it and runs nothing upstream, and Lattice 2.0.0 is a pinned devDependency.

## The About page's demos lose their captions — 2026-11-24

The loading-line and Multiview demos no longer carry a sentence underneath explaining what they are. The Multiview line lives on as the figure's `aria-label`, since the animation itself is `aria-hidden`, and `DocDemo` drops its unused `caption` prop and the `.doc-demo-caption` style with it.

## The About page's Christmas card drops the squares behind its crests — 2026-11-24

`ChristmasDemo` renders as static HTML with no `client:` directive, so its crests never left `data-crest-state='pending'` and kept the grey placeholder plate. Its row now carries `data-crest-settle` with `<CrestSettle />`, the same script that settles the hero mosaic and the landing bands. Any other React demo rendered without hydration needs the same pairing.

## The About hero's opening card stays on screen through the pull-back — 2026-11-24

When the hold ended, removing `is-opening` handed the opening card back to the mosaic's deal animation, which replayed it from opacity 0 as the other cards dealt in. The opener now carries a permanent `is-opener` class that keeps it out of the deal, and `is-opening` only pauses its transitions during the hold.

## The debug panel says when and where the build was made — 2026-11-23

The panel behind the footer heart now shows the build's date, time and time zone, and whether CI or a local machine built it, pinned by `SOURCE_DATE_EPOCH` so a reviewer's rebuild can match ours (`utils/buildStamp.ts`). It also shows the platform, UI language, Multiview and notification permissions, how long the worker has been up, and each league's last good poll and failure count, and a Copy all button puts the whole panel on the clipboard as text.

## The popup's component families get their own folders — 2026-11-24

The walkthrough steps, holiday decorations, card reveal pieces, fantasy pages and onboarding screens moved into `components/walkthrough/`, `holiday/`, `reveal/`, `fantasy/` and `onboarding/`, with every importer and Cypress spec repointed and no Cypress stub key affected. The `ludicrous*` family stays flat for now because it has work in progress elsewhere.

## The docs site shares its logo, string and theme helpers — 2026-11-24

Seven copies of the team-logo URL builder become one `components/teamLogo.ts`, `ui.ts` and the demo strings share one lookup and flatten in `i18n/bundle.ts`, the theme module reuses core's theme types, and LivePowerScores' scoreboard client moves to `lib/liveScoreboard.ts`. A new extension test fails if `packages/ui`'s English fallback strings drift from `en.json`.

## The popup's three biggest files hand pieces to their own modules — 2026-11-24

`app.tsx` hands its open-reveal state and effects to `useOpenReveal`, its logo cache to `useLeagueLogoCache` and its six league and favorite updaters to `utils/prefsUpdates.ts`, with the hooks called where their effects used to sit so effect order is unchanged. Each settings page in `setupView.tsx` is its own component under `components/settings/` (SetupView's props are unchanged), and `useSummaryData.ts` keeps only the hook, with its parsers in `summaryParsers.ts` and demo tables in `demoSummary.ts`.

## Logic the guide and the worker share moves out of the popup folder — 2026-11-24

The open-reveal flag, the league logo cache, and `popupHelpers.ts`'s sorting, grouping, league-order and loading-line helpers now live in `utils/`, so the guide, the backup page and `profiles.ts` stop importing popup internals; `popupHelpers.ts` keeps only the popup's own view type, sport labels and tab label. Saving prefs and telling the worker is one `saveUserPrefs` helper, the three weekly caches share one freshness rule, and the device-only flags read from one `deviceFlagDefaults` object.

## The domain packages split their god files along their seams — 2026-11-24

Sideline's 1,228-line `apiClient.ts` is now a request pool, day windows, event parsing and team logos, with one home (`endpoints.ts`) for feed hosts and URL builders; core's `constants.ts` and `scoring.ts` and powerscore's `constants.ts` split the same way behind their old entry points. Every package exports exactly the names it did before (checked against the built `dist`), and the basketball situation types live in core so ui no longer reaches into sideline for them.

## The popup imports shared components straight from the ui package — 2026-11-24

Twenty one-line popup files that only re-exported `@arenaswap/ui` components are gone, and their importers point at the ui package; `flipScore` and `gameCardShared` stay because a Cypress stub and the uncommitted `popupFooter.jsx` still import through them. Core drops dead exports and the powerscore passthroughs nobody imported, and copy-pasted helpers (`isPlainRecord`, `normalizeTimestamp`, `isSameLocalDay`, `prefersReducedMotion`, the factor labels, the walkthrough crest) each live in one place now.

## A test keeps ui's English fallback strings in step with en.json — 2026-11-24

`defaultStringsParity.test.ts` compares every English fallback string in `packages/ui` with the extension's `en.json`, joining plural forms the way the fallbacks store them. A string edited in one place and forgotten in the other now fails the unit tests, so change both together.

## Dev's CI goes green on Linux — 2026-11-25

The Multiview half-minute test waits for both boxes to start before fast-forwarding, the light-speed sign wraps where Linux has no German hyphenation, component tests ignore the browser's harmless ResizeObserver loop warning, and the containment net prints every violation in full and no longer flags a 1–2px sideways scroll when nothing overhangs the root. Together with the re-sort test fix, every CI check that was red on `dev` passes.

## The live re-sort e2e test skips the opening animation first — 2026-11-22

Since the popup started holding the live order steady while its opening animation plays, `tabRegistration.cy.ts` pushed its new leader mid-animation and timed out before the order was allowed to change. The test now taps the popup to skip the animation before pushing, so it checks the live re-sort and not the animation's length.

## Multiview boxes tuck their player controls away — 2026-11-22

A second after a box's stream starts playing (and again after every stall or pause), the frame script fakes a mouse move over the player, so players that wait for a first move (Xfinity) start their own idle timer and hide their title bar and progress bar. Hovering a box still brings the controls back.

## The volatility term pays coin flips again, on each sport's own scale — 2026-11-21

The term now pays the larger of a coin-flip bonus (+5 when the win probability has stayed on 50% lately, 0 at an average 17.5 points away) and the swing bonus, and each sport carries its own `winProbabilityScales`, because football logs a third as many plays a minute and never reached basketball's movement scale. NCAA Football and the UFL set `untimedOvertime`, so a college overtime no longer counts as ten minutes played (UCLA @ Michigan read 0 through three tied quarters and overtime; it now reads +4, then +5).

## The favorite-teams Boost stops saying "tonight" — 2026-11-21

The Boost detail for a game between two of your favorite teams now just says you favorited both, in all 12 locales. Its "No wrong answers tonight" ending showed up for afternoon and morning games too.

## Conference games paint the conference on the field — 2026-11-21

The detail screen's football field now paints the conference crest on both 25-yard lines for any game carrying `game.conference`, high on the away half and low on the home half like a real college field, and it stays on conference title games even though the card hides its mark there. Crests with no dark-ground art (or whose dark art fails to load) sit on a small white panel; the crests and the midfield logo now both paint at 80%.

## The About wall shows real games in real card colours — 2026-11-19

The mosaic is now 69 games: the recorded Saturday slate from `apps/film/data/saturday.json` plus real fixture games and a few NBA, NFL, MLB and EPL matchups, with no team appearing twice. Each tile is drawn like a game card, using `buildGameCardSurface` for the surface and inks and the newly exported `onColorLogoFor` for dark-ground crests; only live games can be picked or score. The opening game also skips its fade, so the first frame is no longer hazed over by the glow behind it.

## Hero demos stop letting the glow show through — 2026-11-19

The PowerScore replay card and the homepage browser demo enter with a new `.rise-reveal`, which is opaque after its first sixth and sharpens from blur. With the old opacity fade they were see-through while the airbrush glow rose behind them, so the glow seemed to sit on top and then drop behind. The 2.0 release post no longer shows its banner image now that the masthead has its own glow, though the image stays in the frontmatter as that post's link-preview card.

## The rest of the website gets the About page treatment — 2026-11-19

The homepage and PowerScore heroes now fill the screen: the homepage headline rises word by word before the browser demo arrives, and the PowerScore hero replays the Knicks–Celtics finish on a real game card until it lands on the 92 the next section explains. The homepage charts became one game screen headed by the real `DetailHero` scoreboard, docs articles got an "On this page" rail (`PageToc`, shared with release posts), release notes list as a ledger led by the version number, the FAQ splits title and answers into two columns, and credits show a still of each clip they credit; no copy changed.

## The About hero opens on one game and pulls back — 2026-11-19

The About hero now starts zoomed in on a single game as it scores, then the camera pulls back while more and more games fill in around it, after the "There is Only One Disney" DVD promo; the headline lands as the wall clears around it, and then the usual highlight loop takes over. Every matchup in the wall is now drawn from one league's pool, since NBA, WNBA and college teams used to share a sport pool and produced games like Lakers vs. Valkyries.

## The About page gets moving demos — 2026-11-19

The About hero now fills the screen, with the headline landing word by word over a mosaic of mini scoreboards that keeps lifting one game out in orange; tiles fade by their measured distance from the headline rather than a fixed mask, so the text stays clear in every language and width. The problem section gets a browser where the sound hops between four tabs and the cursor always arrives late, the fun demo is the popup's real loading screen (moved into `packages/ui` as `loadingMessage`), and the static charts gave way to a Multiview grid that rotates the best game into the big box and then goes solo.

## The website deploys from CI instead of committed HTML — 2026-11-19

The docs site now builds to the gitignored `apps/docs/dist`, and the Deploy Docs workflow ships it to GitHub Pages with `upload-pages-artifact` and `deploy-pages` instead of committing `docs/` back to `mega`, so local test and typecheck runs no longer rewrite tracked files. PR screenshots go to the hidden `refs/assets/pr` ref through `scripts/prAssets.sh`, which clones never download. Pages' source setting must be "GitHub Actions" for the deploy to succeed.

## PR screenshots go to a hidden ref — 2026-11-19

`scripts/prAssets.sh` pushes images to `refs/assets/pr` on origin through a throwaway index and prints `raw.githubusercontent.com` links pinned to that commit, so it never touches `HEAD` or the working tree. Screenshots used to be committed to `.proposal/` and deleted in the next commit, which left 66 MB of GIFs and PNGs in history, and `git clone` doesn't fetch refs outside `refs/heads`.

## The volatility term scores recent swings, not the whole game — 2026-11-19

`computeWinProbVarianceScore` now blends how much the win probability has moved lately with the biggest recent swing, both fading every tenth of regulation, so a game that was lopsided for 30 minutes and then turns earns the bonus (CSUF @ UCLA went from −5 all night to +3/+4). Readings carry their game `progress` (`WinProbabilityReading`, overtime-aware via `getTimelineProgress`), the penalty only applies in the second half of a quiet, decided game, and the constants were fit on the per-play lines of 417 finished games.

## The website gets an About page — 2026-11-19

`/about/` lays out why ArenaSwap exists, what we believe and where it's headed, in all 12 languages, and sits in the top nav and footer; the nav now switches to the menu button below 1200px, since six links didn't fit at 992px in five languages. Its demos are the real components: the detail scoreboard, the Christmas stockings and the no-games empty state moved from the extension into `packages/ui` (the extension keeps one-line shims), so the site renders a Christmas Day final with coal in the loser's stocking and an empty state whose Refresh deals a new line.

## The header glow joins the opening reveal and fades out on scroll — 2026-11-19

The top card's glow now blooms out of the top corners over `$motion-epic` when that card lands in the opening reveal (a skip jumps it to full, and an open with no reveal keeps the old fade). It is pinned behind the header and pulls back into the corners over the first 120px of scroll (`useGlowScrollFade`). The header paints its own copy of the glow once it turns solid, so the two layers read the same `--glow-*` values off `.popup-container` and line up exactly.

## Rare games get a test set, and lopsided scores stay centred — 2026-11-18

`cypress/support/safetyNet/rareGames.ts` holds 26 games that almost never happen (152-148, a 5OT final, `Final/Pens`, Olympic 2OT, 90+7', canceled, abandoned, TBD, a 1 v 16 seed) and `rareGames.cy.tsx` checks them in every locale at popup width. It caught the score separator sitting 3.1px off centre on 152-8, so `.game-score-row` is now a `1fr auto 1fr` grid that gives both scores the same width.

## Games the feed leaves on "live" stop being switch targets — 2026-11-18

`trackProgress` remembers when each live game's score, period, clock or count last moved, and a game past its expected end that has sat unchanged for 30 minutes (`stuckQuietMs`), and isn't delayed, is left out of switching and the Standby Stream check. The background sends those games as `stuckSince`, and their cards show the same "Last updated N minutes ago" line as a league that stopped answering; the timer lives in memory, so a worker restart starts it over.

## The offseason empty state says when your leagues come back — 2026-11-18

When every league you follow is between seasons, the random empty-state title stays but its subtitle becomes "Back soon: NFL Sep 9 · NHL Oct 7 · NBA Oct 20", soonest first, from the same league schedules Settings already uses. If any league is still in season, or none has a date yet, the usual random line stays.

## Bracket placeholders and tournament seeds — 2026-11-18

Teams the feed hasn't filled in yet arrive as "TBD" with negative ids, so `isPlaceholderTeam` gives them a blank crest and an invisible, inert star (favoriting id `-1` would have favorited every TBD at once). In seeded tournament games, where the rank field carries the seed, cards and the detail hero show "16" with a "No. 16 seed" tooltip instead of an AP-style "#16".

## Canceled and abandoned games get their own cards — 2026-11-18

A canceled game used to vanish from the slate; it now shows "Canceled" with no score, like a postponed game, unless it's a series game the series no longer needs. An abandoned match (matched on `ABANDON` in the status name, which no recorded match has confirmed yet) keeps its score and the minute it stopped with nobody dimmed, and the Guide now names postponed, canceled and abandoned games instead of calling them Final.

## A delayed clock goes quiet by weight — 2026-11-18

During a delay the frozen clock on a live card drops from bold to regular instead of fading, because the delayed backdrop leaves the worst team-colour pairing at 3.08:1 and any fade pushed some matchups under the 3:1 floor. Mercy-rule and rain-shortened finals already arrive as `Final/5` and now have a test that says so.

## "Last updated" waits five minutes — 2026-11-17

The note on a live card whose league stopped answering appeared after a single quiet minute, which is only two to four missed checks. It now waits five minutes (`staleNoteAfterMinutes`), so it only shows when the score has genuinely stopped coming in.

## Upcoming cards show a delay — 2026-11-17

A weather delay before the start used to show only in game detail; the upcoming card kept showing the original start time and nothing else. It now gets the same pause icon, delay reason and amber outline as a delayed live card, with the start time left in place.

## Olympic medal games play overtime to a goal — 2026-11-17

Medal games have no shootout, but only NHL and men's college hockey were treated as playing overtime until someone scores, so an Olympic gold or bronze medal game in a second overtime read "SO". `playsOvertimeUntilAGoal` in `gameFormat.ts` now decides this for both the card and the box score, and it spots medal games by their postseason label.

## Soccer finals say AET and Pens — 2026-11-17

The final suffix was split off `shortDetail` at a slash, and soccer's `AET` and `FT-Pens` don't have one, so knockout matches settled after extra time or on penalties read plain "Final". The parser now maps `STATUS_FINAL_AET` and `STATUS_FINAL_PEN` (checked against the 2026 World Cup knockout feed) to `Final/AET` and `Final/Pens`.

## A rain delay before the start keeps the game listed — 2026-11-17

`hasMissedItsWindow` dropped any game still scheduled once start time plus the sport's wrap allowance had passed, so a 3h+ storm before first pitch hid the game from the popup and the Guide until it started. A game flagged `delayed` now gets a second allowance before it's treated as never played.

## Tests run five at a time — 2026-11-17

Turbo now caps every run at five tasks, because each Cypress group holds about 2 GB and ten at once pushed an 18 GB Mac into swap, timeouts and once a 25-minute hang. The settings and walkthrough specs are split into smaller groups (CI runs 12 component jobs), component specs share one browser tab and start each test with a full sideline request bucket, and the sideline fan-out tests run on Jest's clock, which took a cold `npm test` from 790 s to under 200 s. The postseason label spec now waits for fonts before measuring card height, since a late font load changed it by about a pixel under load.

## Box Score Roll lands without a snap — 2026-11-17

The rolling digits used to rest on a fractional-pixel `translateY` held by `fill: both`, so the browser resampled them and the real score swapped in a hair sharper and up to a pixel off. Each strip now hangs from the column's bottom and animates from its offset to no transform at all, and the landing spec asserts every strip ends at `transform: none`.

## Named what the comments used to explain — 2026-11-17

The surprises the comment purge flagged became names instead of prose: extracted constants and helpers, renames that say what a value is, and a few feed and browser quirks restored as one-line comments. Chromatic's contrast cutoffs are now derived from the background colours and WCAG ratios, the film's drum pitches come from MIDI notes, and `powerscore` gains `redCardTunables.tiedMagnitude`, which the PowerScore page uses for the red card's maximum.

## Comments only where the code can't speak — 2026-11-17

About 10,700 comment lines came out of every package and app, following the Comment Sicko rules from pstack: what stays is license headers, quirks of the browser, the feed or a vendor we can't change, functional comments (`/// <reference>`, JSDoc `@type` in JS configs, lint suppressions), public API docs in `powerscore` and `@arenaswap/core`, and spec citations. Comments that explained a surprise in our own code were flagged for a rename or refactor instead of being kept.

## The signature bar is the opening animation's last beat — 2026-11-17

The gradient bar under the list stays hidden while the slate loads and while the cards reveal, then its six colours drop in one by one, blend into the gradient and bring the credit up as the last animated card lands (or at once when the reveal is skipped). With the opening animation off or reduced motion on, it fades in over 100ms once loading ends; `MainView` works out the hold from the reveal plan and passes it to `PopupFooter`.

## Banners take Bootstrap's colours, without the slab — 2026-11-16

Every notice above the game list is a borderless `.alert` whose `theme-*` class says what it's for (primary for asks, info for Standby and held switches, danger for the load error, secondary for tips), filled with an 11% wash of that colour instead of Bootstrap's heavier `bg-subtle`. The styles moved into `packages/ui/src/_popup.scss` so the site's demos share them, and `info` is now the app's blue rather than Bootstrap's cyan.

## Our sources are spies now — 2026-11-16

Copy at 4 or below on the VOICE.md spectrum (popup errors, empty states, loading lines and every release note, translations included) says "our spies" and plays the bit up, with five new spy loading lines (`LOADING_MESSAGE_COUNT` is 125). Switch reasons keep "our sources", "our scouts" stay their own crew, and privacy copy on the site and store listing drops the data source entirely; VOICE.md, RELEASENOTES.md and AGENTS.md carry the new rule.

## Game Info rows breathe, and tickets join the list — 2026-11-16

The stadium photo's `m-0` utility had been beating its SCSS `margin-bottom` since it shipped, so the Watch row sat flush under the picture; the utility is gone, the rows are a little taller, and network logos sit centered with room above and below. The tickets row is a plain "Tickets · From $43" row like the rest, so the stacked-row variant is gone too.

## College basketball standings show records again — 2026-11-16

The college basketball summary started sending `gamesBehind` beside its conference and overall records, and that one column was enough for the parser to pick the pro-style numeric table, so every conference rendered as a column of dashes. A numeric table now needs more than games behind before it beats the two record columns.

## Cards hold their places through the opening animation — 2026-11-16

While the opening animation plays, the live sections sort on the PowerScores its stagger was planned from, so a score push can no longer glide two cards past each other mid-poster. The live order catches up, with the usual glide, once the graphic ends.

## Release prep is a skill now — 2026-11-09

Agents prepping a release, backport, hotfix or security patch now follow the `arenaswap-release` skill, which walks the version bump, notes, translations, store kit and hand-off in order and defers to RELEASENOTES.md on how the notes sound. The `tech-choices` skill moved to Ryan's global skills, so this repo no longer carries its own copy.

## "Resumed from" only on baseball — 2026-11-08

The label for a suspended game picking back up now needs an inning sport as well as a start more than 12 hours old, because only baseball finishes a suspended game on a later day; anywhere else an old live game is a feed left stuck on live.

## Three new opening animations — 2026-11-08

After the first open of the day, which still plays the long poster, every open draws one cut at random for all its cards from Head to Head, Type Slam, Box Score Roll and the quick poster, never the one the last open played (`arenaswap.lastOpenRevealCut`). The new cuts live in `assets/_openingCuts.scss` with absolute timings that `revealCutMs` mirrors, and Box Score Roll rolls copies of the scores over the hidden real ones, matched to each one's box, alignment and font (the reboot's `* { font-family }` means a child span never inherits Geist) so the handoff doesn't jump.

## Switch notifications say when your game stopped — 2026-11-08

When ArenaSwap leaves a live game because play stopped, the notification leads with it ("Rain delay in Boston.") before the usual line, reusing the `afterBreak` template. The game left is read from the active tab before the switch lands, so `executeSwitch` now awaits one tab query when notifications are on.

## Delayed starts stay on the fast poll — 2026-11-08

A scheduled game our sources mark delayed is polled at the live beat past `lateStartGraceMs`, so a long rain delay before first pitch no longer drops to quiet polling and spots the start late.

## Postponed, suspended and forfeit games stop posing as finals — 2026-11-08

Our sources send postponed and canceled games as `post` with `completed: false`, so rainouts were listed as 0–0 finals; `packages/sideline/src/disruption.ts` now marks postponed, suspended and forfeit games, drops canceled ones, and reads the reason, makeup day and doubleheader game out of the event note. A forfeit's winner comes from that note too, because the feed's `winner` flag follows the score and can name the team that forfeited.

## Ludicrous Speed's afterburner loops cleanly — 2026-11-08

The burn sweep travelled 264% of a gradient that repeats every 220%, so it jumped back on every pass; it now runs on a 200% gradient and travels exactly 200%. A label that just landed burns without replaying the 0.6-opacity fade-in, which had read as a blink at the handoff.

## Walkthrough containment spec stops racing the bloom — 2026-11-07

`onboardingContainment.cy.tsx` force-clicks Next through the walkthrough, because a PowerScore signal's bloom overlay covers the button 150 ms into each sub-step, the same 150 ms the spec waited, so whichever locale ran cold (usually `de`, first alphabetically) lost the race. Button and overlay call the same `handleNext`, so the walk is unchanged.

## College hockey standings sort by record — 2026-11-07

College hockey tables now rank by win percentage with a tie as half a win (then more wins, then fewer losses) and show W L T PCT, because the feed sends `points` as 0.0 for every college team all season and its own `winPercent` leaves ties out. A hockey table carrying `tiegames` or `ties` is treated as college, which also gives women's college hockey its missing T column.

## The PowerScore page explains PowerScore first — 2026-11-07

The website's PowerScore page now opens on one game read in and scored, then compares a close game with a blowout, the three modes and the boosts, and ends on a developer install path; the Machine scene and the live list's pill are gone. Every number and reason on it comes from `powerscore` at build time, and `cypress/e2e/powerscorePage.cy.ts` fails if an engine change flips which game wins a mode.

## Rivals for Blowouts — 2026-11-07

Favorite Teams gains a Rivals tab, and in Blowouts a rival losing by more than two scores ranks above every other game, which Blowouts squeezes into 0–85 while rivals are set; a rival winning sinks with the size of its lead. Switching still waits for the Sensitivity gap. The mode opts in through `PowerScoreMode.rivals` and the caller passes `ScoreOptions.rivalSides`, so Classic and Fantasy ignore the list, and a team can only sit on one of the two lists.

## Ludicrous Speed lands, then burns — 2026-11-07

The Ludicrous Speed label no longer strobes through eight colors: dragging onto it slams the letters down white-hot with one shudder, then a red-to-gold afterburner sweep runs through the text, and opening Settings already there skips the landing. `LudicrousSpeedLabel` is shared by Settings and the setup walkthrough, and each flame color is its own `light-dark()` custom property because the build only polyfills those reliably outside a gradient.

## Reveal crests stay visible on their own colour — 2026-11-07

The open reveal drew each crest bare on its team's colour, so a crest in that same colour (Texas's burnt-orange longhorn) vanished in the opening scene. `OnColorCrest` takes `silhouetteWhenLost`, which draws a crest as a white or black silhouette only when `crestVanishesOn` finds nothing of it left (at least 90% gone, under 4% standing out), so Penn State's lion keeps its colours. The poster's copy turns back into the colour artwork on its walk down, so it still lands as the card's own crest.

## Confetti goes off from the scoring team's crest, in both its colors — 2026-11-07

Favorite-team confetti used to launch from fixed spots in the popup, so it often looked like it came from whichever card sat there (and soccer's home side got the away side's spot). Bursts now mix shades of the team's main and alternate colors, leaving out a near-black one when there's another to show. `useFavoriteScoreConfetti` takes a `confettiStage` that finds the crest on screen, and a team scrolled out of view gets its burst fired inward from the edge it is hiding past, in the popup and the TV guide alike.

## College standings show only the matchup's conferences — 2026-11-07

College hockey, baseball and softball read the whole-league standings tree, so their Standings tab listed every conference in the country. `standingsForMatchup` now keeps only the groups holding one of the two teams for college leagues, and leaves professional tables whole.

## Commercials only excuse their own points in Multiview — 2026-11-06

A boxed game on a commercial break used to keep its Multiview box however low it fell, so a game down near 10 stayed up until the break ended. `planMultiview` now adds the score's `breakPenalty` back before the keep check, which forgives the break but nothing else.

## Pre-game win probability in Matchup — 2026-11-06

The Matchup tab opens with a Win Probability bar from the summary's `predictor`, which our sources send for NFL, college football, NBA and MLB games. The two projections are rounded separately at the source (77.7 and 22.2), so `parseWinChance` turns them into whole percentages that always add up to 100.

## Lineups tab for soccer — 2026-11-06

Soccer games get a Lineups tab once the teams name their XIs, drawing both on a pitch in real proportions and in the kit each wore that day (`rosters[].uniform`). Rows come from the formation string and the Opta position names our sources use, so there is no per-formation table; the hero's left team sits at the top, attacking down.

## Stadium photo heads Game Info — 2026-11-06

Game Info opens with the venue's photo from the summary, with the venue name and city on it in place of the Venue row, and football gets a Bootstrap toggle between the inside and outside shots plus a Surface row. Photos come through the image proxy at 640px, and one that fails to load brings the Venue row back.

## Soccer scorers under the score — 2026-11-06

The soccer detail header lists each side's scorers and minutes under that side, from the scoreboard's `details` the poll already fetches. An own goal is listed under the team it counted for and marked (OG), a penalty is marked (P), shootout kicks are left out, and more than four lines fold into "+N more".

## Conference crest on college conference games — 2026-11-06

College cards show the conference's crest and short name beside the league mark when the scoreboard flags a conference game (`Game.conference`), and step aside when a round name like "Big 12 Championship" already says it. The scoreboard links no crest, so `conferenceSlugFromName` slugs the short name, with five aliases for the conferences filed under a longer one.

## Neutral-site games name the city — 2026-11-06

A card's venue line adds the city when a game is at neither team's stadium (`Game.neutralSite`), so the Falcons' home game in Madrid reads "Santiago Bernabéu · Madrid, Spain". Every other card still names the building only.

## Network logos on live cards and in Game Info — 2026-11-06

The Watch line on live cards and in Game Info shows a network's logo in place of its name, from `geoBroadcasts[].media`, and falls back to the name when there is no logo or it fails to load. Team-coloured cards only take the white `darkLogo`, because a red wordmark disappears into a red team; only about ten national networks send artwork at all.

## Games that never started leave Up Next — 2026-11-05

A scheduled game is dropped once its sport's whole broadcast window has passed without it starting (`hasMissedItsWindow`), because our sources can leave a game that never happened on scheduled for days; it put a Tuesday game at the top of Up Next on Thursday. The rule sits in `keepGame` and on the background's held Up Next and Guide lists, and a game that does start late comes back on its first live poll.

## Release notes get their own guide — 2026-11-05

`.agents/RELEASENOTES.md` sets how release notes are written: an opener built from this week's sports news, a joke in every line, no technical details, a themed fix list and a five-star sign-off. Every release note already in `apps/docs/src/content/releases/` is named as an approved model, with the 2.3 notes quoted in full and four Transit samples, and agents are told to ignore the technical details and em dashes in the older ones. `AGENTS.md`, `VOICE.md` and the content-writer agent point to it.

## Stockings, bunting and fireworks join the holiday decorations — 2026-11-05

Football on Christmas Eve, NBA and NFL games on Christmas Day and soccer on Boxing Day hang a gold garland along the hero's bottom edge with a crested stocking per team hanging from it, filled by the score with coal for the loser at the final. MLB hangs three pleated fans of bunting for the home opener series and the postseason, and every run on July 4 (plus MLS goals, and Blue Jays runs on Canada Day) sets off a firework in the scorer's colours. The opener series is read off the home team's home record, now parsed as `Team.homeRecord`, because the scoreboard's season calendar starts at spring training.

## Roster search containment test waits out the request bucket — 2026-11-05

The two Fantasy roster no-match tests in `settingsSubpagesContainment.cy.tsx` flaked because every earlier roster test leaves its team fetches queued in the shared request bucket, which drains at 10 a second, and the player search waits behind them. They now give the no-match line 20 seconds to appear instead of 4.

## Crest placeholders are plain Bootstrap avatars — 2026-11-04

A crest's own `.avatar` box is now its placeholder, with the initials as its text and the logo laid over it, replacing the separate `.crest-fallback` disc and the twenty-odd font sizes call sites set on it. Initials are 30% of the box and icons 80%, measured with container units because Bootstrap's `--avatar-size` calc breaks on crests sized in `%` or `em`. The disc's shape is `--as-avatar-border-radius`, the logo's is `--crest-logo-radius` (square by default), and `--crest-wash` lightens a disc that sits on its own team colour.

## Multiview stays put long enough to load — 2026-11-05

Multiview now holds for the Switch cooldown and until a stream plays, keeps a game boxed through a commercial break, and when it's down to one exciting game shows it alone for 2 minutes (`multiviewSoloGraceMs`) with the other boxes still playing at opacity 0 behind it, so a game that heats back up returns without reloading. Exciting at now defaults to 55, the sports analyst's pick from replaying Oct 3–11 (scripts in `temporary/multiviewThreshold/`): it catches 92% of football two-minute drills against 44% at 65, and together these rules cut openings that close within 2 minutes from 40% to 6%.

## Long searches and roster names fit in settings — 2026-11-05

A long search with no spaces in Favorite Teams or the fantasy roster made the no-match line run off the popup, and now wraps. Rostered players' names and details that get cut short show in full on hover, and every settings page and onboarding step now runs through the safety net in every locale.

## Long speed signs hyphenate instead of running off the popup — 2026-11-04

The Ludicrous Speed signs used to stay on one line, so German's LICHTGESCHWINDIGKEIT ran past the popup's edge and the overlay scrolled sideways. A sign now breaks a long word at a real hyphenation point in the reader's language, and every sign that fits stays on one line.

## The game detail bar names a long delay in full on hover — 2026-11-04

The compact bar at the top of a scrolled game detail cut a long delay notice short with nothing on hover, and now carries the full status as its title. The detail hero, panels and edge cases now run through the safety net in every locale.

## Suggested tabs name themselves in full on hover — 2026-11-04

The tab suggestion list cut long tab titles short with nothing on hover, and now carries the full title. The game list, its notices and the cards inside it now run through the safety net in every locale.

## The Guide stops drawing finished games into the future — 2026-11-04

A final whose end nobody saw now ends no later than the present, so it can't stretch the axis or the best-time band, and a game held at period 0 (a weather delay) is drawn as a whole game still to play. The end recorder only trusts a final noticed within 10 minutes of last seeing the game live, so a night with the browser closed no longer gives a game an 11-hour bar, and a suspended match that resumes gets its real final.

## A shared safety net for cut-off and overflowing UI — 2026-11-04

`cy.assertContained()` fails when anything runs past the content edge of the box that clips it, when text is cut short without its full value as a title, or when the surface scrolls sideways; `cypress/support/safetyNet/` pairs it with the longest real names, venues and scores from the recordings, every shipped locale, and Guide time edges. It caught the picker-arrow bug at the commit before its fix, and found two more, now fixed: popup menus keep the popup's 12px side margin, and long profile names show in full on hover.

## The docs and release notes speak all twelve languages — 2026-11-04

Every help article, PowerScore page and release note now has a translation in `apps/docs/src/content/{docs,releases}/<locale>/`, with its own canonical, hreflang and sitemap entry, English heading ids so anchors work everywhere, and the help-article demos reading the extension's own strings in the reader's language. `apps/docs/tests/translations.test.ts` fails when a translation is missing or its `sourceHash` no longer matches the English, so after editing an English article, re-translate the change in all 11 and set the `sourceHash` the failure message prints.

## The help articles talk to fans, with the screens beside them — 2026-11-04

All 14 extension help articles are rewritten around what a viewer wants to do, with the implementation details cut, and the ones that show a screen are now `.mdx` with a `<Demo name='…' />` tag. The demos in `apps/docs/src/components/docs/` render the shared cards, popup header and charts for real, and draw simplified mockups of extension-only screens (the breakdown, sliders, Guide, profiles, backup) from strings copied word for word out of `en.json`. Everything but the charts renders at build time with no JavaScript.

## Multiview warms up before it opens — 2026-11-04

Once one game is exciting and another is within 10 points of Exciting at, Multiview opens muted at the end of the tab strip, so each box's site, sign-in and player load out of sight. When it qualifies, the tab moves beside the game and you switch to it. Chrome still holds back a never-shown tab's video, so the 30-second never-played fallback only counts once the tab is on screen, a warm tab lasts 2 minutes after the games drift apart, and frames report the moment their clock moves instead of on the next one-second tick.

## The Thanksgiving leaf pile is a real pile — 2026-11-04

The leaf pile at the foot of a game's details used to be loose almond shapes with the page showing through, and is now a solid raked heap of maple, oak and aspen leaves, shaded deeper in and sunlit along the top. The falling leaves share those shapes from `leafArt.ts` and tumble as they fall.

## A closed Multiview looks closed — 2026-11-04

A Multiview tab with no live session, such as one the browser restored, used to keep the moving beams and arrows behind one small line of text, so it looked like it was still loading. It now shows the boxes' off-air look across the whole tab: black, the wordmark, "That's a Wrap", the same sentence, and a Close tab button.

## Guide finals end when they ended — 2026-11-04

With Keep finished games off and finished tabs kept, the poll never saw a game go final, so the Guide stamped each final's end whenever it next opened, and a 7pm tip-off drew a bar to the next morning. The poll now always fetches finals (same request, nothing extra) and each consumer applies its own setting, so the popup still hides them.

## The extension typechecks in 5 seconds, not 90 — 2026-11-04

Calling `i18n.t` with a `plainMessageKey` variable made TypeScript intersect two 1,400-key unions on every call, and ten such calls spent 83 of the 88 seconds `tsc` took. Those calls now go through `translate` from `settingsCatalog.ts`, which is checked once; use it whenever the key isn't a literal.

## The Guide and game details get help pages — 2026-11-03

New help articles cover the Guide and a game's detail screen, including Game Boost, and `powerscore-tools` gets a README for its record, replay, simulate, validate-live and breaks commands. The existing articles now cover importing a backup from setup, tab suggestions, the Up Next day arrows and search, staying full screen through a switch, and the freed-tab, "Up next" and Multiview questions in troubleshooting.

## The E2E suite runs the real worker — 2026-11-03

Extension E2E specs can now boot the built background worker itself (`cypress/support/liveExtension.ts`), fed recorded scoreboards with its clock moved by the spec, so switching, the cooldown, Standby Stream, the boss button, Multiview and moving a setup through a backup file are checked against what the shipped worker decides. The docs site gained a spec that walks each help section with Previous and Next and checks every FAQ's structured data matches the questions on the page.

## Tests run in cached groups — 2026-11-03

Unit tests, each Cypress component folder and each end-to-end folder are now separate turbo tasks cached on only the files they load, and CI runs them as parallel jobs. `test:specGroups` fails when a spec sits outside a group or loads a file its group's inputs leave out, so a cache hit can't hide a real failure.

## Standby and Multiview mind their own tabs — 2026-11-03

One tab can no longer be both the Standby Stream and a game's tab: each picker disables the other's tab, and the worker ignores an overlap saved before this. A Standby tab in another window now shows by its title in settings. When the Multiview tab goes to another page, Multiview stops, says so in a notification, and holds those games off for 10 minutes, even across a worker restart.

## Overtime counts, the stall penalty retires — 2026-11-03

Content-aware switching now treats an NFL or UFL overtime 4th down or red-zone snap as decisive when the margin is 8 or less, with no 120-second rule. The stall penalty is gone from PowerScore, core, the site and the film, so `computePowerScore` takes `(game, history, winProbabilityHistory)` and its result has no `stalled` or `stallPenalty`.

## Profiles back out cleanly, errors stick around — 2026-11-03

Back on a Start Fresh profile's league step now deletes that profile and puts the previous one back as it was. Error toasts stay up for 6 seconds and pause while hovered or focused, and success toasts are announced politely instead of assertively.

## The walkthrough, the store and the help pages — 2026-11-03

The walkthrough's second game is now Chiefs vs. Bills, so the Eagles are its only Philly team. The store title and site page titles trade the em dash for a colon and " | ", and the store description gains Multiview, Scoring Modes and Profiles & Backup in all 12 languages. New help articles cover Multiview, the boss button, and profiles and backup, and `marketing/amo_reviewer_notes.txt` holds the Firefox build steps to paste into each submission.

## The docs match the code again — 2026-11-03

A pass over every help article, the PowerScore pages and README, CONTRIBUTING and CODESTYLE fixed what had drifted: Comeback Factor now paying a comeback that takes the lead (the history example reads 86, not 70), the demo's 18 games, the shipped setting labels, the go-ahead run and two-minute drill weights, and what Standby Stream really does when you leave its tab. The PowerScore README now warns that retiring the stall penalty changed `computePowerScore`'s arguments, and that an old four-argument call throws; its development commands now run `test:unit`, since the package no longer has a `test` script.

## The FAQ says what we're selling — 2026-11-03

A new first question, "Wait, what are you selling me?", answers that ArenaSwap is free, shows no ads and collects no data because we're sports fans who wanted it to exist. It's in all 12 site locales and leads the FAQPage structured data too.

## The sportsbook logo reads in light mode — 2026-11-03

The game detail panel always asked for the sportsbook's dark-ground logo, so in light mode DraftKings lost its white "KINGS" and read as "DRAFT". `GameInfoPanel` now picks the variant from the page's colour mode with `useDocumentTheme`.

## The hero plays Wetherholt, Bemidji State and Pullman — 2026-11-03

The home hero now runs Tampa Bay at St. Louis, Minnesota State at Bemidji State and Oregon at Washington State, with the real scores, counts and clocks wherever the record has them, and Army-Navy and Northern Arizona at Hawai'i move to the Multiview demo. Each clip now rewinds when its tab comes up, so the beats in `heroGames.ts` stay lined up with the footage on every loop, and every switch lands after a play is over. The popup hides the right third of the stream at 1440 and 1536 wide, so `fetchHeroClips.sh` gained a `pan` field that keeps each play left of it.

## Long names stop before the arrow — 2026-11-03

A long tab title in the tab picker ran under its arrow, because Bootstrap 6 makes `.form-control` a flex box and `text-truncate` does nothing on one. The label now ends in an ellipsis before the caret, the open list shows whole titles with "in use" kept visible, and the same dead truncation is fixed on the backup and profile buttons, the game header, the pre-game leaders and the Up Next search line.

## Settings and switching hold their ground — 2026-11-03

The worker now applies settings synced from another browser without a restart, drops a switched-off league's late answers, leaves a finished game alone while it's on screen in any window, and drops a queued switch when the Standby Stream tab changes. Saved prefs are normalised on load (Classic signals, cooldown and delay steps, damaged league lists), and boost inputs save once you stop typing or close the popup.

## An open popup stops bringing back tabs the worker let go — 2026-11-03

The popup reads the tab registry once when it opens and sends the whole list back on every change, so a tab that closed in the meantime could return to the registry. The worker's `UPDATE_REGISTRY` handler now keeps only tabs that are still open, and the popup follows registry changes in session storage while it's open.

## Setup forgets favorites from leagues you unticked — 2026-11-03

Picking favorite teams and then unticking their league in setup used to save those favorites anyway; finishing setup now keeps only favorites whose league is still selected. Fantasy roster edits queue behind the popup's pending prefs save (`prefsSyncRef`) so they can't interleave with a profile switch, and settings files carry `multiviewOnboardingDone` beside the Standby flag, with older files importing it as false.

## Dates and prices follow the popup's language — 2026-11-03

The ticket price in Game Info, the dates in recent form and the offseason return date now format in the language the popup is showing instead of the browser's. A popup set to German inside an English browser used to print English month names and number formats.

## The signal bars and practice sliders get names for screen readers — 2026-11-03

Each bar in the PowerScore breakdown is labelled with its signal's name, and the walkthrough's practice sliders are labelled by their captions and announce the value shown beside them. Chart tooltips now HTML-escape series names and the leading team's abbreviation, since ECharts renders tooltip text as markup.

## Slider labels and pre-game leaders make room for long text — 2026-11-03

Slider labels in settings wrap beside their values instead of colliding with them in long translations, and the pre-game leaders' team column grows to fit five-letter abbreviations without wrapping. The tab picker opens scrolled to the tab you already picked, the round name beside the postseason boost stops picking up the bold of its points, and the favorite team tip says a boosted team's games win more switches instead of promising a sure thing.

## A comeback that takes the lead counts — 2026-11-03

PowerScore paid less for a comeback that flipped the lead than for one that only tied it, and nothing once the new lead matched the old deficit. It now pays the full comeback up to a close lead and the old amount once the game turns into a rout, and a blowout with no known period no longer earns timing points.

## Our sources' odd answers, handled — 2026-11-03

A tiny or stale cache header can no longer set a league's poll speed: the floor keeps the largest of the last five, held between 6 and 25 seconds. Season totals with a thousands comma parse, player search gets the same timeout as every other request, and spelled-out conference finals grade as conference finals.

## Multiview keeps its boxes straight — 2026-11-03

The Multiview tab closes if its frames can't be allowed, a box forgets its old state when its game drops out, the featured box can stay paused, and the grid keeps its shape in very short windows. A player frame that hides its origin leaves the page's media alone until Multiview answers, then keeps asking until it's placed.

## Store, legal and translated copy catch up — 2026-11-03

The privacy page and store justifications now cover Multiview's permissions, alarms, the third host and every local cache, and the help articles and settings reference match the popup's labels. The popup's copy lost its em dashes in all 12 locales, the Filipino store description fits its 132-character cap, and Chinese uses the hockey word for a power play.

## Build and CI fixes — 2026-11-03

The Firefox sources zip ships the whole workspace, the bundle banner reads the extension's own version, and untranslated locale copies of the docs stay out of the sitemap, with the site check now expecting only self-canonical pages. Dependabot auto-merge matches package names exactly and refuses a minor update that names no packages.

## The three steps act themselves out — 2026-11-03

Each step under "Set It Once. Watch Everything." now has a small Chrome window above it, with placeholder panels in each game's team colours instead of footage, and they play in turn: two streams open in new tabs, a tab is picked from a game card's dropdown, then the sound follows ArenaSwap's switches while the other tabs mute. `SelectDropdown`, `TabFavicon` and the popup's menu skin (now the `menu-skin` mixin) moved into `@arenaswap/ui` so the demo opens the real menu, and the extension's compiled CSS is the same rules, reordered.

## The leagues band turns — 2026-11-03

The home page's leagues now ride the top half of three rings turning around a glowing hub, the NFL, NBA, MLB and NHL biggest on the inside, each ring smaller and turning the other way from the one inside it, fading out softly as crests sink to the horizon. Each ring carries its crests twice so every league is always on screen; the rings hold still for reduced motion and run off the screen edges on phones instead of shrinking. "See all 31 leagues" opens the full list by sport in a dialog, and the build fails if a league in `leagueConfigs` has no crest.

## The Standby chart plays the switch out — 2026-11-03

The home page's Standby Stream chart now draws itself behind a moving playhead, under a Chrome tab strip whose active tab moves from Bournemouth vs Aston Villa to College GameDay and back as the games cross the line. The loop runs only while the chart is on screen; with reduced motion or no script, the finished chart shows as before.

## The footer disclaimer gets its spaces back — 2026-11-03

The site footer read "extension.Legal notices.ISC License" because Astro drops line-break whitespace next to an expression or tag. `Footer.astro` now writes those spaces as explicit `{' '}`.

## The hero headline keeps its two lines — 2026-11-03

On wide screens "the Moment." was about 2px too wide for the 480px copy column and broke into "the / Moment."; German and Japanese broke into four and five lines. The home hero's headline now sizes to its column (`16cqi`, capped at the old 5.25rem), and Japanese wraps at phrase boundaries with `word-break: auto-phrase`.

## The PowerScore chart's hover shows just the score — 2026-11-03

Hovering PowerScore Over Time no longer adds a line naming the strongest boost at that reading; it shows the time and the score, like the other charts. The `moment` flag on `boostPresentation` and `boostMomentOf` existed only for that line, so they went with it.

## College hoops TV timeouts count as commercial breaks — 2026-11-02

Our sources spell college basketball's play types run together (`OfficialTVTimeOut`, `RegularTimeOut`, `MadeFreeThrow`), so the break detector never matched a college timeout and the break penalty never applied. Official TV and regular timeouts are now breaks; a 30-second `ShortTimeOut` deliberately isn't, and content-aware switching now treats a college free throw as a dead ball.

## Search the day in Up Next — 2026-11-02

A magnifier at the right of the Up Next title swaps it for a field that filters the shown day by team, city, league ("college" included), network or venue, with every word needing to match; paging keeps the query, and ✕ or Escape folds it back. The field grows out of the magnifier over the title in a shared grid cell, so the row never changes height, and the query is held in `app.tsx` beside the day page, so it survives a trip into a game's details but not a reopened popup.

## Up Next stops paging back to yesterday — 2026-10-30

Since the keepalive, the worker can stay up for days, and the slate it builds Up Next from was only fetched at startup or on a settings change, so after midnight last night's games came back from it still marked pregame. The worker now refetches the slate when a poll finds it an hour old, and Up Next drops any pregame game that started before today as a backstop.

## The header glow follows soccer's home-first order — 2026-10-30

The glow behind the popup header always put the away team's colour on the left, so a soccer top game drew its colours opposite the card below it. It now orders by `isHomeFirst` like the cards, and its properties are renamed `--glow-left` and `--glow-right` since they no longer mean away and home.

## A voice guide for every word ArenaSwap writes — 2026-10-29

`.agents/VOICE.md` sets one ArenaSwap voice, drawn from research into Transit's and Slack's writing, and a 0 to 10 spectrum it slides along from loading lines to formal statements, with jokes, emoji and contractions fading out gradually rather than in tiers. Checked lines from both inspirations sit at each point on the spectrum next to where ArenaSwap differs from them, and the guide writes down that ArenaSwap is openly a Philadelphia fan, near the loose end only and never at another team's expense. The content-writer agent and `AGENTS.md` now point to it.

## Bit and logic swaps across the extension, kept only where they bench faster — 2026-10-29

The college stale-feed window is now a 10-bit mask instead of an array rebuilt every play (~3.9×), series stakes look up a packed integer instead of a template-string key (~2.1×), and hex colours parse and print as one packed number (1.3–2×); the decisive-moment runner count, red-card counts and the mock-chart seed lose their throwaway arrays too. Each swap was benched against the old code and checked against it on every input, with new tests pinning the old behaviour first. Swaps that benched slower stay as they were: the base diamond's `if` ladder, the fantasy pitcher's `||`, `% 2` → `& 1`, `Math.floor` → `| 0`, and ternary pixel chroma.

## PowerScore reads the bases as bits — 2026-10-29

The baseball boosts now pack first, second and third into a 3-bit `baseMask` and count runners or pick the situation's reason from that, instead of building arrays and a `'101'`-style string on every score. It cuts about 5% off scoring a live ballgame, and a test pins all eight base states so the table's order can't drift.

## Multiview's backdrop sweeps orange beams again — 2026-10-28

The airbrushed glow and faded logo behind the Multiview boxes are replaced by four orange beams sweeping across each other on black, each on its own sweep and dimming clock so the light never settles into a loop. The arrows and the store art's grain stay on top, the beams hold still under reduced motion, and the setup guide's picture of the page shows them too.

## Multiview boxes on one streaming site take turns loading — 2026-10-28

Two Xfinity Stream boxes that started at the same moment both played the first box's game, because Xfinity redirected the second one. Boxes on the same site now start one at a time: the next starts once the one ahead plays, or after 15 seconds. As a safety net, a box that still lands on another box's address reloads its own game once. The queue lives in `boxQueue.ts`.

## Multiview's backdrop flies the wordmark's arrows — 2026-10-28

Behind the Multiview boxes, a solid or dashed wordmark arrow now comes in from a side every 8 to 15 seconds, zigzags along a margin or across the whole window at low opacity, and pulls its line in after it leaves, one at a time and none under reduced motion. It replaces the drifting dash strip, and the paths are planned in `multiviewFlights.ts` from the margins the grid leaves when each flight launches.

## Settings headers match the home page — 2026-10-28

Section headers on the settings page and its sub-pages now use the home page's colour and letter spacing instead of gray, but keep their own size and divider and skip the orange side bar. They're scoped by a `settings-view` class on setupView's containers, so the home page's league headers and the onboarding team picker still look the same.

## The backup tab drops its glow — 2026-10-28

The Backup & Sync tab no longer draws the airbrushed orange glow along its bottom edge; it keeps the store art's black page and palette. Multiview still has its glow.

## Content-aware switching starts off — 2026-10-28

Content-aware switching is now off by default, and its tooltip warns that waiting for a break can cost you a key moment in the game it's switching to, in all 12 languages. Anyone who already saved it on keeps it on; anyone without a saved value now switches straight away.

## The site takes the store art's black and orange — 2026-10-28

The website is redesigned around the store art: a pure black page, DM Sans Title Case headlines ending on the orange full stop, and a grainy airbrushed glow rising off the floor under the hero, the closing install, the PowerScore hero and the 404, with new home sections for Multiview (four new Commons clips), Standby Stream and "Free. Private. Open." and every headline rewritten in the store-art voice across all 12 languages. The brand lives in `packages/ui/src/_airbrush.scss`, which the backup and Multiview tabs now use too, and its tokens are declared unlayered on `html:root` because Bootstrap's own `:root` tokens come out of the build unlayered and beat anything in `@layer custom`; the popup keeps its palette, and the site's popup demos restore it with `popup-tokens`.

## Three hero crests stop vanishing into their own cards — 2026-10-28

Minnesota State, Northern Arizona and Hawai'i draw their crests in their primary colour, so on a hero demo card painted in it the crest disappeared; `heroGames.ts` now plays those three in their alternate colours. Minnesota State still plays in gold in today's hero for this reason.

## Two exciting games? Watch both in Multiview — 2026-10-27

On Chrome and Edge, when two or more registered games reach the threshold (65 by default, the sports analyst's pick), ArenaSwap switches you to a Multiview tab over a looping brand backdrop, where every game's box shows a team-colour card with both crests until its stream plays (and again if it stalls); the top game gets the big box and the only sound, marked by a speaker in its bar and an orange outline, boxes slide into their new places when the lead changes, and you go back to its own tab when it's down to one. Chrome won't start video in a tab that has never been on screen and pauses muted video in hidden ones, so Multiview opens in front and silences its other boxes by volume rather than mute; the first time it's turned on, a two-step animated guide explains it and the browser's permission prompt (the minifier had been flattening its animations to nothing), and the Firefox build has none of it because AMO forbids relaxing security headers (#230).

## "Ludicrous speed…" winds up before GO — 2026-10-25

The Ludicrous Speed announcement drops its throbbing neon glow: the words slam down plain, the dots land one at a time, and the bridge lights its pilot lamps in a sweep and rattles harder until GO. The windup is its own phase in the script. In the cockpit the slam scales around the box's top-left corner, because `scale` wraps the centring `transform`.

## The worker stops falling asleep mid-slate — 2026-10-24

The background worker now stays up while a poll is due within five minutes (a `getPlatformInfo` heartbeat, which Chrome 110+ and Firefox 121+ count, so Firefox's floor is now 121) and sleeps on an `alarms` alarm otherwise, so a game going live is no longer missed until a tab event, and a quiet league polls at its next game's listed start; a fresh install with no leagues no longer logs every league as refusing. Each league poll now reads situations before it scores, waiting at most 2 s, skips situations and summaries when no new play has happened, switches before it saves history or broadcasts, and looks at the tab strip once. The popup's dropdown menus no longer leak the whole list on every view change (Bootstrap 6 alpha's `Menu.dispose` leaves its submenu handlers behind), storage listeners only hear the area they read, and Bootstrap's JS is imported a component at a time, 122 KB off the popup.

## A game in a state we've never seen stays on the slate — 2026-10-24

An unrecognised game state is now read from the period and the feed's `completed` flag instead of being taken as final, so the game no longer vanishes mid-game; a status with no state at all is dropped as malformed. Team switch colours re-measure when `blendSteps` changes. The break scorer no longer joins flags either side of halftime into one false alarm, and it leaves out a stretch the feed backfilled under one timestamp (`unrecorded`, three NBA preseason gaps worth 71 minutes); powerscore-tools now runs in `npm test`.

## A league that stops parsing reads as stale, not quiet — 2026-10-24

A scoreboard whose every event fails to parse now counts as a league that didn't answer, so its live cards show their age and its polling isn't walked down to dormant mid-game. Every popup and background message is now checked against `ExtensionMessage`, the Cypress fake included, and new tests cover real scoreboard captures for each sport, locale parity, favorite-team confetti and the PowerScore calibration tools.

## Motion where the popup used to jump — 2026-10-24

Going back now slides in from the left, in the main views, the settings pages and the Up Next day pager, all driven by `useSlideDirection` in the popup. Toasts slide away, notices above the list fold in and out (unless they land with the list), the detail tabs share one underline that travels between them, base runners and count dots fade between states, and the card's PowerScore counts to each new value with `useCountTo`. `.popup-container` is now `overflow-x: hidden` so a sideways slide inside it can never make the popup scroll sideways.

## Switching modes back leaves no stale signal keys — 2026-10-23

The Signals chart's key and bars now follow the mode of the game's newest reading, so turning Blowouts on and back off no longer leaves Margin, Lead held, Early rout and Piling on in the key. Readings from the other mode stay on the time axis as empty bars, and they fill back in if you switch back to that mode.

## "Starts soon" gets the pregame jitters — 2026-10-22

When a game's countdown hits zero before the game goes live, the detail hero now shows one random pregame line, picked when the view opens, in place of "Starts soon": 42 shared lines plus six to eight for the game's sport (`startsSoon.*` in the locales). A Cypress spec fails any line, in any language, that wraps past two lines in the hero; it waits for DM Sans first, because the narrower fallback font let long lines pass. The sticky bar keeps "Starts soon" because its slot can't fit a sentence, and `startsSoonMessageCounts` in `popupHelpers.ts` has to match the locale files, which a Jest test checks.

## `readableInkOn` is now `readableOnBlack` — 2026-10-22

The ink picker in `@arenaswap/chromatic` was renamed, and the crest fill and the football field's end zone marks call it by the new name. Despite the name it still returns whichever of its two inks reads better on any background it's given, not only black.

## Profiles — 2026-10-21

Backup & Sync is now Profiles & Backup: named setups you click to switch between, each holding every setting and the Fantasy roster, with Rename, Export and Delete in a ⋯ menu and a New profile modal that copies the current one or starts fresh through the league and team pickers. Only the profile in use rides browser sync (`utils/profiles.ts` keeps the others in `storage.local`), so switching on one computer moves the others too, and each sets its own profile aside first. The backup tab can export any profile, and an imported file can be added as a new profile or replace the current one, taking the file's name.

## The copy stops explaining itself — 2026-10-21

Lines that narrated how ArenaSwap works or why it was built that way are gone from the extension, the website, the store listings and the README, and AGENTS.md now forbids writing them ("Copy Mistakes to Avoid"). The store listing and site hero now say 12 seconds, the real fastest check since the 6-second floor was removed, and the long listing no longer names where the scores come from.

## Settings pack up and move — 2026-10-21

A new Backup & Sync settings page lists what rides along with browser sync, and its Back up or restore… button opens a two-column tab: export and a drop zone on the left, and on the right your setup drawn with league logos, team crests and player headshots, which turns into a before-and-after of the file once one is dropped. Both directions run in that tab because a file dialog closes a Firefox popup, and onboarding's first screen links straight to it for anyone with a backup. The file holds one profile named `main`, so the named profiles that come later can reuse the same shape.

## The website has a light mode — 2026-10-21

The site now follows the visitor's OS, and a button in the nav steps through Light, Dark and System. It goes to the opposite of the OS first, so the one click that changes nothing comes last; `lib/themeBoot.js` is inlined into the head so a light page never flashes dark. The browser hero, the popup, the charts and the settings panel are pinned dark with `data-bs-theme='dark'`, the footer and Machine scene swap to the black ArenaSwap and Lattice marks, and between 992 and 1199px the language button drops its name to make room.

## Basketball cards show timeouts — 2026-10-21

Live basketball cards now draw each team's timeouts as dots, like football's, which finishes #165: seven a size down in the NBA, five in the WNBA, four in college. The background fetches the game's situation on each league poll, which needs no new permission, and tells the popup the moment a timeout is called, so the detail screen has the dots before its own fetch lands.

## The conference list spins while it loads — 2026-10-21

A college league's picker now shows a small spinner beside "Our scouts are fetching the conference list…", so a slow fetch looks like work in progress instead of a stuck page. It goes away when the list arrives or the fetch fails.

## Favorite teams stop shouting — 2026-10-21

The Your Favorites heading and the league headings under it in the team picker are no longer forced to all caps, so they match the rest of Settings. The main view's league headings keep their uppercase.

## The tour speaks plainly — 2026-10-21

Onboarding and the tour were rewritten for sports fans who have never used ArenaSwap, in short sentences with no analogies, and each term such as PowerScore, signal, boost or cooldown is explained the first time it appears. The tour now has its own plain descriptions of the Classic signals and the boosts. The breakdown card keeps its precise tooltips, and Blowouts and Fantasy signals still borrow them.

## Confetti stays on the main view — 2026-10-21

A favorite scoring no longer sets off confetti over Settings, a game's detail page or tab suggestions, and any burst still falling is cleared the moment you leave the main view. Scores keep being tracked while you're away, so coming back doesn't replay a celebration you missed.

## Eight more things to do while games load — 2026-10-20

The loading spinner adds eight fresh lines, from dusting off a foam finger to putting the kettle on between innings, and swaps six niche controversy callbacks for increasingly unhinged couch-side rituals. The same pool is localized in all twelve languages and now contains 120 messages, so neither the popup nor the guide can choose a missing string.

## Settings explain themselves in tooltips — 2026-10-20

The explainer lines under Finished tabs, Demo mode, Demo season, Keep finished games and Group by league moved into the ? tooltip beside each label, along with the boss shortcut and the note on which leagues Fantasy covers. Pages no longer repeat their index description under the header, and the Fantasy roster, Fantasy rules and college filter pages dropped their opening paragraph. The Scoring mode description and the warnings that react to a change stay inline.

## No frozen clock during a break — 2026-10-20

A live card on the main view drops its clock at halftime and between periods, and its period line names the break the way the game detail view already did: "Halftime", "End of Q1", or "Intermission" in hockey. Both now read their wording from one `formatBreak` helper, so they can't drift apart.

## A held switch says what it's waiting for — 2026-10-20

While content-aware switching holds a switch, the popup shows a notice like "Switching to BOS vs LAL after this at-bat", and an "Up next" notification goes out under the switch's own notification id, so the switch replaces it when it lands. A hold that's called off without switching takes its notification down with it.

## Switch reasons read as plain facts — 2026-10-20

The reason behind a switch is now up to three short sentences: what's happening right now, what just happened, then the score and the clock ("Lakers on a 12–2 run to take the lead. Up 7 with 2:10 left"). They replace comma-joined fragments with boost points tacked on. Teams go by nickname (a soccer club by its short name), the wording no longer contradicts the scoreboard ("cutting into it" in a tied game), and scores are untouched: 20,000 seeded games and nine days of recordings switch exactly as before.

## Content-aware switching waits for a break in play — 2026-10-20

A new Switching toggle, on for fresh installs and off for upgrades, holds a switch until the game you're leaving stops: a new batter or an out in baseball, the next play in the NFL, a dead ball in basketball, a whistle in hockey, capped at 45s to 2m by sport. The signals and caps were measured against nine days of recordings, and soccer, college football and college hockey still switch at once, because play never stops or the feed is too stale to tell.

## Full screen survives a switch — 2026-10-20

Chrome, Edge and Firefox all take a player out of full screen when its tab stops being the active one, and only a click can put the new player back, so a switch now puts the window back in full screen instead. A game in another window comes to the front, where before its tab changed out of sight and the sound stayed on the old game. A new tour step and a pro tip point TV watchers at ⌃⌘F / F11.

## The logo collapses in one piece — 2026-10-20

The top arrowhead used to ride the header box's slower clock and landed about 100ms after the letters and the bottom arrow. Every mark now shares one clock, and only the box and header trail, by the smallest margin that still keeps the orange period from being clipped.

## Tab suggestions stick to today — 2026-10-20

The suggestion banner only offers games that are live or start later today in your local time, so a preview tab for next week's matchup no longer gets paired early. A scheduled game with no start time is skipped, since nothing says it's today.

## Store keywords follow the persona research — 2026-10-20

`sports-betting` and `espn` are out of `kwords.txt`: the Chrome Web Store bans real-money gambling extensions, so a betting keyword only invites the question, and the other names our sources. In their place are the phrases the research found fans using: college football, March Madness, multiview, muting tabs, watching at work and the boss button.

## Onboarding and the tour follow the Theme setting — 2026-10-17

The dark pin is gone from `useTheme`, so the tour comes up light for anyone who picked Light (first-run still opens dark, since nothing is stored yet), and its logos, washes and boost inks switch with the theme; light mode uses each boost's darker `ink` so it stays legible on white. The tour's last step and its watching ring had gone blank in both themes because they still read `--bs-primary`, which Bootstrap 6 no longer declares.

## The stylesheets sit one level deep for the layer wrapper — 2026-10-17

Every rule in our SCSS moved one tab in, inside an `@at-root` block, so the Bootstrap 6 commit could turn that block into `@layer custom` without re-indenting about 9,000 lines beside real edits, and all six entry stylesheets compiled byte-identical before and after. The commit is listed in `.git-blame-ignore-revs`, which GitHub reads on its own; locally, run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once for `git blame` to skip it.

## Bootstrap 6 — 2026-10-16

Everything moves to `bootstrap@6.0.0-alpha.1`, pinned exactly so each beta is a deliberate bump: the theme is `light-dark()` token pairs, our CSS sits in Bootstrap's `custom` cascade layer, and a PostCSS pass (`tokenPrefix.ts`) keeps the `--as-` prefix that v6 dropped; v6 compiles without Sass deprecation warnings, so the `quietDeps` silencer is gone. Crests and headshots are now avatars that fall back to team colour and initials, and selects, switches, sliders, the breakdown, the guide and site drawers, the detail tabs, the onboarding steps and the docs prose all run on v6's own components. `tokenNames.test.ts` fails on any `--as-` token nobody declares, which is where a renamed token in the next prerelease will show up.

## The offseason wrap test stops depending on your scrollbars — 2026-10-16

The setupView spec that checks "Back Nov 30 (410 days)" drops its count to a new line only failed on macOS overlay scrollbars, which give the card back the 15px a classic scrollbar takes, just enough for the whole label to fit. The test now narrows the line to the date's own width so the count has to wrap whatever the system's scrollbar setting is.

## Boost tooltips say what, the line underneath says why — 2026-10-16

Every boost and penalty tooltip is now one "Applies when…" sentence describing the rule, and the game-specific reason ("CLE is one of your favorites.", "A win and CHW takes the series.") moved out of the tooltip into a line under the row, built by `boostReason` in `utils/boostReason.ts`. The walkthrough reads the same tooltip strings, and the reasons that only described an idle boost (play stopped, no favorite playing, no manual boost) were deleted along with the favorite-count note.

## Breakdown sections fold away — 2026-10-16

Each section of the PowerScore Breakdown now folds under its heading with Bootstrap's own collapse plugin, leaving its total in view, and the card remembers what you folded across games and popup opens. The folds live in `localStorage` under `arenaswap.breakdownCollapsed` so a section can mount already closed instead of snapping shut a frame late.

## The breakdown card splits into three sections — 2026-10-16

The PowerScore Breakdown now groups its rows under Signals, Boosts & Penalties, and the game's own sport (Football Boosts & Penalties and so on), and each group ends in its own total above the unchanged final line. Every signal stays on the card, but a boost or penalty only appears while it is moving the score, and a section with nothing moving is left out; which boosts belong to which sports lives in `boostSports` in `scoringModeMeta.ts`.

## Soccer cards put the home team on the left — 2026-10-14

Every soccer competition, MLS and the NWSL included, now draws its host on the left of the card, the detail header, the sticky bar, the opening graphic, the Guide's bars and the season-stats comparison, and Olympic basketball and hockey do the same under FIBA and IIHF rules. The order comes from `isHomeFirst` in core, set by sport and league rather than by language, and every other league keeps the visitor on the left; the colour rule still switches the away team wherever it is drawn.

## Team colours match Apple Sports on 73 of 78 sides — 2026-10-14

A club whose colour is white is now drawn in its alternate, the home team never switches, and an away team with a white alternate and no second colour in its crest goes black if its colour is very dark, white if it is a lighter red, and keeps its colour in between. The table of Apple matchups in `chromatic`'s tests now holds 35 games; the five sides it still gets wrong are the Kings, Tulsa and Fulham, where Apple's own colours differ from our sources', and Red Sox @ Yankees.

## Commercial breaks replace the clock stall — 2026-10-13

PowerScore now takes 15 points off a game while it is on a commercial break, spotted per sport by `nextCommercialBreak` in `packages/core/src/commercialBreaks.ts`: baseball's Mid and End innings and mid-inning pitching changes (which nothing penalized before), the TV timeouts the NFL and basketball feeds log, college football's period ends, kicks after scores and team timeouts, and the NHL's TV timeout marks, with the frozen clock kept only for leagues whose feed has no plays and soccer left alone. `npm run powerscore:breaks` replays the recordings against cached play-by-play and fails if any league raises more than 5% false alarms; every league sits at or under it. The engine takes the break as a new optional `onBreak` context field, and `stallCount` still works for anyone who counts frozen clocks themselves.

## Tab pickers show each tab's favicon — 2026-10-12

The game card and Standby Stream tab pickers, and the Suggested Tabs rows, now show each tab's favicon beside its title, on the closed picker too. The extension pages' CSP now allows `img-src https:` (it used to allowlist only our sources' image host, which quietly blanked every favicon), and `manifestCsp.test.ts` guards that. A tab without a favicon, or one served over plain http, gets a globe instead.

## Ryan's calls on the QA sweep — 2026-10-12

Lead changes now fade from the latest flip the play log saw, and a lead built inside overtime or extra innings gives back the overtime premium once it passes the sport's close margin; a nine-day replay moved 50 game-minutes by a few points and changed the top pick in one minute out of 7,195. Basketball clocks under a minute print tenths the way broadcasts do (45.3, 0.8), onboarding saves leagues in the default order, the college division picker turns up in Settings search, and European Portuguese uses the 1990 spelling throughout.

## Clubs with no crest get named in the opening animation — 2026-10-12

A club our sources send without a logo, or whose logo fails to load (the London Lions in Portland were the first), is now named in full where its crest would be, both in the opening crest scene and on the poster. On the poster the name hands over to the card's own abbreviation disc just before it shrinks onto the card, so nothing pops in when the card takes over. `OnColorCrest` now reports a failed logo through `onFailed`, and stops treating a logo from any other host as its own dark variant.

## A top-to-bottom QA sweep — 2026-10-12

Code review, coverage, translation and sports-rules passes over the extension and its packages fixed 80 issues and 262 translations. The bigger ones: team pickers were missing 562 college football teams, a game boost marked every live game as stalled, standby ignored the cooldown in one direction and enforced it in the other, and suspended soccer matches read as finished and closed their tabs. Hockey now reads SO for a shootout and 2OT in the playoffs, quarter breaks say "End of Q1" instead of "Intermission", and 262 translation fixes landed across 11 languages.

## The docs build cache sees every workspace manifest — 2026-10-11

The licences page reads every workspace's `package.json`, so the docs build's turbo inputs now include all of them and a dependency bump anywhere invalidates the cached site instead of shipping a stale licences page. The film build likewise rebuilds when the Cypress `fakeBrowser.ts` it borrows changes.

## The films are their own workspace — 2026-10-11

The ad films moved from `scripts/film` into `apps/film` (`@arenaswap/film`), which is now linted and type-checked with everything else, and `npm run film`, `film:build`, `film:render`, `film:extract` and `film:pregame` still take the same arguments. `film:build` goes through turbo, which builds the extension's popup first and restores both builds from cache when nothing has changed, while a plain `npm run build` still leaves the films alone. Move any soundtrack, crest cache or renders you have from `scripts/film` into `apps/film`.

## Game data has its own package — 2026-10-11

The scoreboard client, its schemas and every parser that reads a summary, standings table or box score moved out of `packages/core` and the popup into `packages/sideline` (`@arenaswap/sideline`), a source package that imports core only through its root. Core keeps the game model, scoring, polling cadence and preferences, and never depends on sideline. The popup's league-table fetch is now `fetchSharedLeagueStandings`, so it no longer shares a name with the background's `fetchLeagueStandings`, and the demo payloads stay on their own subpaths so they still load lazily.

## The PowerScore calibration tools are their own workspace — 2026-10-11

The recorder, replay, simulator and live validator moved from `scripts/powerscore` into `packages/powerscore-tools`, which is now linted, type-checked and bundled like every other package, and the `npm run powerscore:*` commands still take the same arguments. Recordings now live in `packages/powerscore-tools/recordings`, so move any you have out of the old folder. Every bundle now reads the engine and core straight from source (the simulator and live validator used to pick up whatever was last built), so nothing scores with a stale build.

## Colour science gets its own package — 2026-10-11

The contrast maths, team colour pairing and crest readers moved out of `packages/ui` into `packages/chromatic` (`@arenaswap/chromatic`), a source package with its own tests, so nothing deep-imports `@arenaswap/ui/src/components/colorUtils` any more. Import from the package root anywhere a page renders, but the background service worker takes the `/colorMath` and `/crestColor` subpaths, because the root also loads the two crest readers that touch localStorage at import.

## Teams without published colours get theirs from the crest — 2026-10-11

Our sources send no colours for any men's college hockey team, the Olympic hockey nations, or about a hundred programmes each in college baseball, softball and football, so those games used to fall back to grey or blue and orange. The background now reads the most common colour off each such crest (black only when the crest has no colour in it) and stores it by logo URL, so every surface paints it on first load and nothing changes colour on screen. Crests download eight at a time, and one that fails gets another try five minutes later.

## The onboarding e2e waits for every league's teams — 2026-10-09

The test that walks all three onboarding steps gives the team picker 15 seconds to show the 76ers, since it waits for every enabled league's teams while the request alias it waits on only covers the first. It had failed on a loaded runner twice in one day and passed every time it ran alone.

## A boss-is-coming button — 2026-10-09

One press, from the new header button or Alt+Shift+X, mutes every tab ArenaSwap manages, jumps to the decoy page set under Settings (a blank tab if none), and pauses auto-switching until you flip the header switch back on. The shortcut shown in the tooltip and the settings comes from what the browser actually registered.

## The baseball detail screen shows who's due up — 2026-10-09

Between half-innings, a Due Up block under the hero lists the next three hitters with a portrait, their position and their line for the day ("0-1, BB"). It gives way to the at-bat panel at the first pitch, because our sources only name the next hitters while nobody is at the plate. The list keeps the order it arrives in rather than sorting on lineup slot, since the lineup wraps and the ninth hitter bats ahead of the leadoff man.

## Game cards stop being buttons with buttons inside — 2026-10-09

A card is now a labelled group with a details button as its first Tab stop, so screen readers read the matchup, score, clock and status, the PowerScore bar has a name, and the stars, odds tooltip and tab picker are controls of their own. Clicking the card still opens the game, and the website's demo cards take `interactive={false}`: they keep the hover lift but lose the tab stop and the pointer cursor.

## The detail screen follows a live game — 2026-10-09

While a game is live, the detail screen asks for its summary again every minute, the pace the background already polls at, so the win probability line, box score and series state keep moving instead of freezing at the moment you opened it. A refresh swaps the data in quietly: a failed or thin one keeps what's on screen, a slow answer that lands after a newer one is dropped, and a hidden page skips its polls.

## Live cards say when their league went quiet — 2026-10-09

A live card whose league has been refusing polls for a full minute now carries one muted line under its venue, "Last updated 7 minutes ago", which counts up while the popup is open, turns to hours past an hour and disappears on the next good poll. The worker reports when each league last answered as `leagueLastGoodAt`. A refresh that finds a league refusing also keeps that league's live cards instead of dropping them, and neither a refresh nor a settings change brings back a game that has gone live as an upcoming one too.

## The Guide stops mistaking a refusal for a quiet day — 2026-10-09

When our sources refuse every league, the Guide now shows the popup's "Couldn't load games" banner with its Retry button instead of "no games", and a worker that never answers no longer leaves the spinner up. A slate that every league refused is not cached, and one that lost some leagues keeps their previous games; both are asked about again after a minute, or at once on Retry, rather than after ten minutes or on every poll.

## Football reads its win probability off the scoreboard — 2026-10-09

NFL and college football games no longer get a summary request every minute: the background reads the home side's win probability off the scoreboard, one reading per play, and keeps it in session storage across worker restarts. A game picked up mid-play still starts from the summary's full line, and the summary stays on for basketball (its box score feeds the lead-change count), fantasy rosters, leagues whose scoreboard we haven't checked, and any game whose scoreboard goes quiet.

## A league that keeps getting refused backs off, and a hung request gives up — 2026-10-09

A failed league poll now waits twice as long after each failure, starting at 15 seconds and stopping at the interval that league was already on, so a refusal no longer speeds up a sleeping league; the first good answer resets it. Every scoreboard, standings, team and situation request now gives up after 10 seconds, so one that never answers can't hold a league's slate hostage; win probability keeps the signal its caller hands it.

## Work that went missing on the way to dev comes back — 2026-10-09

The store listings' prose league list and the 2.1.1 release notes only ever reached `mega`, so `dev` gets them back, along with two agent memory notes. The finished-tabs changelog entry that a September merge dropped is back too, shortened to fit the rule above.

## The PowerScore chart drops its boost shading — 2026-10-08

The tinted bands behind the PowerScore line while a moment boost paid are gone; the orange fill under the line stays. Hovering a reading still names the boost that was paying, so the ECharts mark-area component is no longer registered in the popup.

## The boost tooltips get a second look — 2026-10-08

A game decided at the horn no longer pays the empty net, baseball's Scoring opportunity tooltip speaks in whole sentences, and the postseason and favorite tooltips read the setting rather than the rounded points, so a boost of 1 stops claiming it's set to 0. The no-hitter moves to amber so no two factors on one card sit closer than 11 in ΔE00, and the powerscore README and docs now list every `details` key. Tests push every sentence through all 12 locales, and a stored hockey score through to its tooltip.

## Open tab menus sit above the Up Next day pager — 2026-10-07

The tab picker on a live card no longer tucks behind the orange day label ("Today") of the Up Next pager when its menu opens downward over it. The open card now climbs to 4, past Bootstrap's active page link at 3.

## Boost tooltips talk about this game — 2026-10-07

Hovering a boost now tells you what is happening in this game, like "A win and CHW takes the series.", instead of the general rule behind the boost. The engine's boosts return the reason they paid, or didn't, as keyed sentences next to their points, and the popup translates those. Anything without one, such as a score from an older engine, still shows the general rule.

## Every boost and penalty gets its own colour — 2026-10-07

The breakdown's palette grew from six tones to thirteen, so no two boosts or penalties share a colour, and the go-ahead run, upset rout and clock stall swap the icons they borrowed from elsewhere in the popup for a home plate, a tornado and a pause button. Hues that sit close together only meet across sports, and tests now hold every colour and icon unique and any two on one card at least 11 apart in ΔE00.

## The films play a real track — 2026-10-07

The films are scored to Otis McDonald's "Put It On The Floor", sped up 1% to 96 BPM so three of its beats fill one of the cut's bars, and lined up so its last hit lands as the dot drops into the wordmark; the recording stays out of the repo in `scripts/film/music/`, and the synthesized pep band plays when it's missing. The sound effects are now a drumline (tenors for the dots, basses for a switch, stick clicks, cymbals), every ball change sits on one of the track's beats, and the five balls are redrawn as flat filled icons in the style of Bootstrap Icons.

## The 15 and the 30 sign off with the credits — 2026-10-07

The 15 and the 30 now run on into three bars of credits after the film, the Lattice & Company rosette and then Ryan Mullin's wordmark, without the 60's disclaimers. The 30 also asks "Got a team?" on a second orange card that grows out of Kentucky's LIVE dot and shrinks back into it, as the 60 does.

## The films open on the problem — 2026-10-07

Every scene now carries the benefit it shows, opening on "Too many games on?", cutting the switches and box scores that only filled time, demonstrating Standby Stream end to end, and leaving college hockey (no team colours) out of the viewer's leagues. The ending lifts Kentucky's LIVE badge to centre stage and turns its dot into each sport's ball before it becomes the wordmark's period, and the 60 runs on into credits with the Lattice & Company rosette, Ryan Mullin's wordmark and the site's own disclaimers. The score is now a synthesized college pep band, a brass stand tune over sousaphones and a marching drumline, still on the 128 BPM bar grid.

## A power play is a scoring opportunity — 2026-10-06

Hockey's power play and empty net no longer get line items of their own: they are the hockey case of the `scoringOpportunity` boost, so the breakdown, reasons and chart show one Scoring opportunity row in every sport. The `powerPlay` and `emptyNet` boost ids and their `BoostDefinition` exports are gone from powerscore 3.0.0, which hasn't been published yet, and the points they pay are unchanged. Their tooltip sentences come along, so hovering Scoring opportunity in hockey names the pulled goalie or the power play, and both on a 6-on-4.

## Only the clock ticks in Lekton — 2026-10-06

The detail hero, its sticky bar and the Guide's bars set a running clock's period ("Q3", "P1") in DM Sans and only the digits after it in Lekton, where before the whole string went monospace. `resolveStatus` now hands the clock back on its own, and `gameStatusText` renders the pair.

## The films trade arrows for the orange dot — 2026-10-06

The swap arrows, the stream glow and every camera push are gone: the popup holds still beside the browser, and the night runs at real speed while it opens, so its cards never re-sort mid-reveal. The dot opens two full-frame orange cards that shrink back about the point they grew from, and the ending is Kentucky's LIVE dot coming loose to become the tagline's full stop, then the wordmark's. The copy is rewritten benefit-first, and the 60 adds Standby Stream (the real 7:14 PM lull) and a pre-game Matchup screen for Bears at Packers, since Saturday's recording kept no pre-game data.

## The no-leagues notice sits at the top — 2026-10-05

The "No leagues picked" notice on the league picker now shows above the sport groups instead of below them, so it's visible without scrolling to the bottom of the list.

## The films carry full BT.709 tags — 2026-10-05

The film renders only tagged a colour matrix, so players read the primaries and transfer as unknown; a `setparams` filter now tags all three as BT.709. Rendering the same frames twice showed the confetti can land a frame apart between runs, so the film README no longer promises byte-identical output.

## Three films of a real Saturday night — 2026-10-05

`npm run film` renders 15, 30 and 60-second ads in 16:9 and 9:16 from Saturday, October 3, replaying the recorded slate through the real popup, the real PowerScore engine and the shipped switch rule, so every score, switch and burst of confetti on screen happened. The popup runs inside headless Chrome on a virtual clock with every CSS animation scrubbed to it, and the soundtrack is synthesized in `scripts/film/audio`; `scripts/film/README.md` covers rebuilding, retiming and translating them.
## Series dots stay visible, and dash out the games nobody plays — 2026-10-07

A won game's dot is now the team colour brightened the way the win probability chart's lines are, so navy and black wins stop disappearing into the dark hero. Playoff series dash out the games a clinch made unnecessary and fade the ones that only happen if the trailing side keeps winning. The dots read the playoff series entry first, since NBA and NHL summaries carry no current one and MLB's shrinks to the games played once a side clinches.

## Game details start loading on hover — 2026-10-06

Resting the pointer on a game card for 100ms (or tabbing to it) now starts the summary and standings requests the detail screen needs, so the chart, records and tabs are usually there by the time the click lands instead of arriving half a second later. Both go through a small in-popup cache that keeps a response for 15 seconds, because our sources' own `max-age` is five seconds at most and already counted down by the time the popup sees it; a summary only answers for the game status it was fetched under, so a hover just before tip-off can't hide the box score after it.

## Finished-game tests stop expiring — 2026-10-06

Two core tests built their finished games on the fixtures' default date of October 5, then read the real clock, so the 24-hour final retention dropped those games once that date passed and the tests failed on every branch. They now stamp the game with the current time, like the rest of the finished-game tests, and two more post-game checks that were passing on a missing game now see one.

## Basketball's hero reads like a scorebug — 2026-10-04

The fouls sentence under a live basketball hero is gone: a caret beside the score points at the team with the ball, BONUS sits under a team's timeout dots once it's in the bonus, and the NBA's seven timeouts draw as dots, a size down, instead of a numeral. Our sources send no possession for basketball, so core reads it off the last play's type, and the popup holds the last side named through timeouts and substitutions until the period ends.

## Preseason games say so — 2026-10-04

A preseason game now carries "Preseason" (or "Spring Training" in MLB) in the spot on its card where a playoff round's name goes, in every shipped language. It is read off `season.slug` rather than `season.type`, because soccer's type is a per-competition id that could land on 1, and PowerScore treats the game exactly as before.

## The replay scores itself honestly, and the recorder outlives its terminal — 2026-10-04

A tie at the top of the replay's ranking now earns its share of credit instead of whichever game the sort left first, labels on games seen for less than one history window are left out (both scorers are cold there), switches per hour counts only real switches over hours that had polls, and the replay bundles one engine, the working tree's, instead of mixing in a stale dist. Rescored that way, v3 Classic leads 2.2.0 by 5.5 points on the first night and 2.0 on the out-of-sample late slate. `npm run powerscore:record -- --detach` keeps recording after the session that started it ends, refuses to start a second copy, keeps the Mac awake, writes every live game in full at the top of each hour so any hour replays alone, and records the injury report Fantasy reads.

## The settings cog is filled again — 2026-10-04

The header's settings button is back to the filled `bi-gear-fill`, along with the tour's drawings of it and the store screenshots, undoing the outline swap from 2026-10-02 in both themes. The calendar and question mark beside it stay outline, so the cog stands out on purpose.

## Fantasy defenses get credit for the right fumbles — 2026-10-04

Checked against the London game's real box score: a defense's takeaways are now its own interceptions plus the fumbles the other offense lost, since our sources' `fumblesRecovered` also counts an offense falling on its own fumble, and a kicker's longest make is scored at its distance tier instead of every field goal counting as a short one, so the Fantasy rules page now lists the 40–49 and 50+ yard rules too. The replay can now take a fantasy roster (`--roster`) and hands each summary the live game, which Fantasy needed to find rostered players.

## Quieter boost shading, livelier player search — 2026-10-04

The bands that shade boost moments on the PowerScore chart no longer print the boost's name inside the chart (hovering still names it), and the Fantasy roster search shows one of the game list's own loading lines while it looks for players instead of a fixed message, drawn once per search so a screen reader isn't handed a new one on every keystroke.

## SECURITY.md, the README and the bug report form catch up — 2026-10-04

The supported-versions footnote in `SECURITY.md` now counts Firefox and Edge installs alongside Chrome's, and the README's feature list says "our sources" instead of naming the scoreboard API. The bug report form's version placeholder reads 3.0.0.

## Everything is 3.0.0 — 2026-10-04

Every package moves to 3.0.0 for ArenaSwap 3, and `powerscore` publishes as its next major: modes, the moment boosts and `scoreGame`, with the 2.x API still working as deprecated wrappers. The lockfile's workspace versions moved with them, by hand rather than through an install.

## PowerScore 3 speaks all twelve languages — 2026-10-04

Every string the modes, the new boosts, Fantasy's roster and scoring pages and the new detail-screen lines added (211 keys) is translated into the eleven other locales, with each mode named the way that language's fans would say it and fantasy terms kept as the loanwords fantasy players there actually use. The breakdown, Settings and Fantasy specs measure every language for overflow at popup width, and nothing needed shortening.

## The new boosts are tuned against the first night's labels — 2026-10-04

After a calibration pass with the sports analyst, a go-ahead run climbs from half value in the 6th to full in the 9th, the two-minute drill leans less on timeouts, a baseball underdog needs a longer price before upset watch pays, and none of the new boosts pay on a clock game sitting at 0:00 with a winner. An end-of-inning break now scores as the bottom half with three outs rather than the next inning, so it can't outrank the live play before it; against 286 blind-labelled minutes v3 Classic now ranks the labelled game first 67.3% of the time to 2.2.0's 60.3%.

## Basketball shows the bonus and timeouts, soccer shows red cards — 2026-10-04

A live basketball game's detail screen now shows each team's timeouts under its name and one plain line for the bonus and fouls to give (#165), read from our sources' live situation only while that screen is open, and the box score adds lead changes and the largest lead. Soccer's Latest Play section lists every red card with its minute, stoppage time included ("90+6'"), built from the player and team ourselves since the source text is English only (#162).

## Settings picks the mode, and Fantasy gets a roster — 2026-10-03

The top of Settings → Scoring now picks Classic, Blowouts, Fantasy or Custom, where each enabled league gets its own mode, with signal switches for every mode in use (Classic's stay whenever Blowouts or Fantasy is, since both lean on a Classic score). Fantasy adds a slider for how much your players lift their games, a roster page that searches players by name and NFL defenses by team, and a scoring rules page that only offers the rules a box score can actually fill; a game with your players in it lists their lines under "Your Players". Both sub-pages load on demand, so they cost the popup nothing until opened.

## Fantasy lifts your players' games instead of blending them down — 2026-10-03

Fantasy's 60/40 mix with Classic ranked a game with your player below the same game without one (a late one-point game fell from 67 to 57), so your players' Fantasy score is now added on top of Classic at the slider's weight, capped at 100: their games pull ahead when they matter and can never sink below a game without them. The same review stopped Blowouts paying the postseason boost, made a scoring rule changed mid-game rescore both sides instead of reading as points just scored, counted players missing from a posted lineup or listed out as inactive, fetched hockey situations only for the NHL and only on its own poll, and halved what each history snapshot costs in session storage.

## The popup draws whichever mode scored the game — 2026-10-03

The breakdown card, the signal chart and the walkthrough now draw the active mode's own signals with their own names and colours from one table in `packages/ui/src/components/scoringModeMeta.ts`, boost rows come from the score's own list, and reasons are translated from their keys instead of being read back out of English. The PowerScore chart shades the stretches where a moment boost was paying, and Blowouts games get a lead tracker; a Classic score sent with its breakdown renders exactly as it did before, measured row by row.

## The docs site explains modes and every new boost — 2026-10-03

The PowerScore pages on the docs site now cover all three modes and their signals, every new boost with when it pays and its cap, the PowerScore 3 types and `scoreGame` API (with 2.x kept as deprecated but working), and how to use the engine with a feed of your own; a new extension page explains Classic, Blowouts, Fantasy and Custom. The settings page's postseason default was also wrong (it said 5; it's 8).

## Six fixes from testing the boosts against real payloads — 2026-10-03

A no-hit bid no longer drops to zero during every "End of inning" break (our sources report it live with no half-inning, so it now scores as the next inning before its first pitch), a red card shown in stoppage time pays in full instead of half-faded, and box-score lead changes are dated between the two polls around them rather than between two increases, so a flip after a quiet stretch no longer reads as minutes old. Standings are fetched only for leagues whose tables carry race markers (not the NBA, NHL or WNBA), the top of a soccer conference table counts as a seed rather than a title line, and the tests behind all of this run on payloads recorded or fetched from our sources.

## PowerScore's README covers 3.0, and Fantasy can search for players — 2026-10-03

The package README now starts from `scoreGame` with the least a feed can send, shows what each optional field switches on, how to use it with any data source and your own league ids, the three modes, building your own with `defineMode`, and what migrating from 2.x changes (nothing breaks). Core's `searchPlayers` finds players in Fantasy's leagues by name, forgiving accents, word order, a surname prefix and one typo, and `resolveRosterEntry` looks up a pick's position and team once when it's added.

## Scores reach the popup with their full breakdown — 2026-10-03

Every score the background sends now carries a `breakdown` (the mode that scored it, each signal and boost as a list, and the reasons as keys) beside the flat 2.x fields, and history snapshots record the same, so screens can move over to modes one at a time while everything else keeps reading the fields it always has. `normalizeScores` validates a breakdown whole or drops it whole, so a half-formed one can never draw a chart that disagrees with itself.

## Modes reach the extension's scoring, and Fantasy reads the box score — 2026-10-03

Prefs gain `scoringMode` (Classic, Blowouts, Fantasy or Custom, with `leagueModes` picking per league under Custom), switched-off signals for the non-Classic modes, a Fantasy blend and scoring overrides, all normalized and checked against the engine's own definitions; `disabledSignals` stays as Classic's list so no stored prefs need migrating. The fantasy roster lives under its own storage key, and every summary turns each rostered player's box-score line into fantasy points, with the first total seen taken as a baseline so a player picked up mid-game doesn't count as a sudden burst.

## PowerScore gets Blowouts and Fantasy modes — 2026-10-03

Blowouts (#86) scores margin, a lead held, an early rout and a leader still piling on, and floors every game at 30% of its Classic score so a close game stays eligible but never outranks a real beatdown. Fantasy (#85) scores what your rostered players are doing (football down to who has the ball and whether your kicker is in range), their recent fantasy points and how many of them are playing, blended 60/40 with Classic, and `computeFantasyPoints` carries the analyst's default scoring with bounds for every rule.

## The background feeds the new boosts — 2026-10-03

The 60-second summary sweep now hands its payload to core's live-extras tracker for the closing line and box-score lead changes, live hockey games within three goals fetch the power-play and empty-net situation after each poll, and leagues with late-season races refresh their standings every half hour. A game already past its blowout margin is summarised every three minutes instead of every one, which is where the extra requests are paid for.

## Core reads series, hits, red cards and the closing line — 2026-10-03

The scoreboard parse now keeps each team's hits and errors, the playoff series and soccer's red cards (as `redCardEvents`, so a core game still fits the engine's `Game`), and `liveExtras.ts` reads the summary's closing line and box-score lead changes, the hockey situation and the standings' race markers into the engine's context. The replay drives the same tracker, so on recorded slates the new boosts see exactly what the extension will.

## Classic PowerScore learns the moments fans flip to — 2026-10-03

Classic now pays for a go-ahead run on base (#161), a one-score two-minute drill (#166), a no-hit bid from the 6th (#159), a fresh red card in a close match (#162), a late power play or empty net (#163), an underdog hanging around late (#157) and what the result decides: a series on the brink, two ranked teams, a late-season race (#158). The sports analyst set every number, and the boosts share caps (20 for moments, 70 for a no-hitter, 16 for upset plus stakes) so they can't stack past a late one-score swing; runners on base also stop paying once the third out is made.

## The slate recorder survives a busy hour and a restart — 2026-10-03

The recorder now rotates its hourly file without awaiting, so writes that land mid-rotation can no longer open a second stream on the same file, and each run writes its own files rather than appending to one a killed run left without a gzip trailer. A failed poll keeps the live cadence instead of dropping to the five-minute idle one, and every request gives up after ten seconds.

## Recorded slates replay through 2.2.0 and PowerScore 3 side by side — 2026-10-03

`npm run powerscore:replay` plays a recording through the frozen 2.2.0 pipeline and the working tree's engine, simulates a viewer switching tabs with each, and scores them against labelled flip-to moments in `scripts/powerscore/fixtures/labels/`; `--diff` lists where they disagree on the top game and `--timeline` writes a minute-by-minute slate to label from. It drives the same core helpers background.ts does, so on the first recorded night v2 and v3 Classic agreed on all 591 polls.

## The background scores through PowerScore 3, and the switch rule lives in core — 2026-10-03

Every live game is now scored by `scoreGame` through `scoreLiveGame` in `packages/core/src/scoring.ts`, which also took over the snapshot windowing, the clock-stall count and the switch rule (`chooseSwitchTarget`) from background.ts, so the replay harness runs exactly the code the extension does. The popup still gets the flat 2.x result through `toLegacyPowerScoreResult` until it learns to draw modes, and `Game` is now generic over its league id so a feed with its own leagues can use `Game<string>`.

## PowerScore 3's engine scores every mode through one pipeline — 2026-10-03

`scoreGame(game, context, options)` returns each signal and boost as a list with structured `{ key, params }` reasons, and folds in the favorite, postseason and manual boosts that background.ts used to add by hand, so a mode is just a list of signals and boosts. `computePowerScore` and the 2.x types still work as thin wrappers, and `tests/classicParity.test.ts` pins Classic against a frozen copy of 2.2.0 over 20,000 seeded games; the only differences are that a disabled signal's reason no longer reaches the line, and the disabled path floors before adding win probability, the way the normal path always did.

## Live slates get recorded for the PowerScore replay — 2026-10-03

`npm run powerscore:record` polls every league and writes what our sources send, raw, to gzipped hourly files under `scripts/powerscore/recordings/`, with live games at 15 seconds and the summary, hockey and basketball situation, and standings alongside. It keeps payloads raw on purpose, so a slate recorded today can be re-parsed by whatever version of core and PowerScore the replay is testing later.

## The Standings tab is in standings order — 2026-10-03

Every table on the Standings tab is now sorted by record: winning percentage, points in hockey, league position in soccer, and conference record for the college fallback. Our sources sent some tables alphabetized or by playoff seed, so the sort is stable and teams level on record keep the order they arrived in, which is where the official tiebreakers live. A team yet to play a conference game sits at .500, between the unbeaten and the winless.

## The ticket row asks the question and the link names the price — 2026-10-03

The tickets row in a game's info panel is now labelled "Want to go in person?", with a link under it that reads "Tickets from $34", or just "Tickets" when the seller lists no price. The row stacks through `InfoRow`'s `stacked` prop, since a question that long wraps in the label column the other rows share. The two strings traded places in every locale, so `infoTickets` is the label and `ticketsCta` is the bare link again.

## The title rounds get past the college filter — 2026-10-02

Each college league's picker has a switch, on by default, that lets the national tournament through whatever else is picked: the men's bracket from the Round of 64, the women's from the Sweet 16, every Playoff game, the hockey tournament and both World Series, with the cutoffs set by the sports analyst in `readCollegeBracket`. Top 25 ignores the rank on a seeded bracket game, since our sources put the seed there and every team in the field would pass. The same review named the college switches for screen readers, pointed the poll lookahead at the divisions the filter fetches, kept preseason out of an NFL team's recent form, and stopped the docs deploy running from anywhere but the newest mega.

## College leagues filter by division, conference and Top 25 — 2026-10-02

Each college league tile in Settings → Leagues opens a picker of divisions, Top 25 and conference crests, and a game shows if it matches anything picked, with favorite teams always let through. Conference ids differ by sport (the SEC is 8 in football and 23 in basketball), so crests are looked up by name and never by id, and hockey, baseball and softball games carry no conference at all, so their teams are matched through a weekly cached conference list. Football can now fetch FCS, D-II and D-III, which it never showed before, and women's basketball asks for `groups=50`, because `49` returned no games on any date.

## Settings marks the leagues that are out of season — 2026-10-02

Each tile in Settings → Leagues now says "Back Nov 1 (30 days)" under a league that hasn't started yet, or "Offseason" when its season is over and no next date is known. It reads the calendar in the scoreboard reply the league pickers already fetch weekly, not the season type, which calls college basketball "Regular Season" a month before tip-off, and it waits two weeks past the last listed day because playoff dates are added to the calendar late. When the label is too long for the tile, the count moves to its own line in one piece; that is the only place the line can break.

## Pre-game screens get a Matchup tab and a ticket link — 2026-10-02

Before a game starts, a Matchup tab shows each team's last five results, how they compare on a few season stats, and who is out or questionable, with basketball and hockey adding rest days, all from the summary request the screen already made, and it disappears once the game starts. Game Info also gets a "Want to go in person?" link to the seller page for that game, and our sources' referral tag is stripped off so the link carries no affiliate code.

## Best time to watch follows the crowd — 2026-10-02

The guide's Best time to watch band now goes mostly by how many games are on at once, since that's when ArenaSwap is most useful, instead of by how late in their games they are. Late game counts for a quarter of each game's weight, enough to pick the end of a stretch where the same games run all afternoon but never enough to beat a moment with more games on.

## The Guide's best-time window holds still — 2026-10-02

Once the best window was under way it printed from the current minute, so "3:47 PM–4:17 PM" crept forward and said PM twice; it now snaps outward to five minutes and is formatted with `Intl`'s `formatRange`, as "3:45 – 4:20 PM" or "15:45–16:20". The Guide's times and day pager follow the display language through the popup's `LocaleContext`, and a bar's tooltip joins its teams with the locale's `guide.at` instead of a hard-coded "@".

## The debug panel matches the rest of the popup — 2026-10-02

The heart's hidden debug panel no longer sits in its own fixed-height scroll box, where a three-column league grid wider than the popup gave it a sideways scrollbar. It now flows with the popup's scroll and is laid out like the settings pages, with Bootstrap-icon section headings, label and value rows, plain coloured mode words in place of badges, PowerScore progress bars, and theme colours so it follows light mode.

## Settings regrouped into six pages — 2026-10-02

Display was holding a dozen unrelated switches, so notifications, finished-tab handling and demo mode moved into Switching, league grouping and order moved into Display, and the favorite team bonus rejoined the postseason boost under Scoring. Switching and Display are split by section headings, and Demo mode no longer has its own row on the index.

## The header glow follows the top card — 2026-10-02

The glow behind the header now takes its colours from whichever live card sits at the top of the list, not the game with the best PowerScore. With a favorite team playing, those were two different games, so the header wore one matchup's colours above another's card.

## CI runs on every pull request — 2026-10-02

A new CI workflow runs lint and typecheck, unit and component tests, e2e, and a build and zip for each browser as parallel jobs on every PR and every push to mega, with Turbo's local cache carried between runs through GitHub's cache and nothing remote. The docs deploy now waits for a green CI run on mega and builds that exact commit, so it fires after every passing push instead of only when docs paths change.

## Loose ends from the polish review — 2026-10-02

Two chart lines that lifting pulled onto the same blue now switch a side, the league logo follows its side's ink so it survives a gold card, the breakdown rows stay on one line on Chrome builds without subgrid, and the site's skip link clears AA. Two specs that raced a timer and an island's hydration now wait for them, since CI would otherwise go red at random.

## The copy reads like one product, in every language — 2026-10-02

Headings are Title Case in English, every plus is a boost, the tour says click, pro tips quote the real setting labels, Ludicrous Speed stays a name in all 12 locales, and the flat error, empty and notification lines picked up some wit, our sources' binoculars included. The site bundles and `defaultStrings.ts` follow the extension's English, and a new `gameListHeader.cy.tsx` holds the load-failed banner to two lines beside Retry in every locale, which is why German, French and both Portuguese say it more briefly.

## Settings, onboarding and the tour stop fighting you — 2026-10-02

The boost fields can be cleared and stop at 100, "Settings saved" only appears when something changed, sliders read in your units with digits that hold still, team search ignores accents and the whole row stars a team, the tour can be skipped and ends once, and search results land on the setting they name. Focus follows every step and page change, pickers announce their value, the help buttons are 24px targets, and Ludicrous Speed's strobes hold still under reduced motion. The digits-only `Geist Figures` face in `_fonts.scss` is how a label like "+10 per team" gets steady numbers without re-fonting its words.

## The detail screen holds its place and speaks your language — 2026-10-02

Tip-off and the final whistle no longer throw you back to Overview, the overview no longer remounts and replays its charts when the tab strip arrives, the sticky bar takes over the score the moment it slides under, and the Back button keeps its fill and focus ring. Stats line up flush right in Geist, the breakdown's numbers clear 4.5:1 with real minus signs and a name column that fits every language, the count and the bases are read aloud, and the charts honour reduced motion and translate their tooltips. The PowerScore reason is rebuilt from locale strings by `utils/powerScoreReason.ts`, which drops a line it can't fully translate rather than mixing languages, and a test over the scorer's tunables catches any upstream rewording.

## The main list sweats the small stuff too — 2026-10-02

The notices above the list share one surface that reads in both themes, Retry and Refresh show they're working, the no-games joke stays quiet when the load failed, and Up Next cards drop the day the pager already names. Cards stop twitching and blinking (tabular PowerScore figures, a still live dot, a glow that eases between team colours, one delay label instead of two), the star gets a 24px target, final cards lose the stale betting line, and the period label, the timeouts plural and every date now speak the popup's language. The shared Translator in `packages/ui` takes a plural count the way the extension's `i18n.t` does, and overtime reads OT, 2OT, 3OT to match the box score.

## Switch notifications replace each other instead of piling up — 2026-10-02

Switch and Standby Stream notifications now share one id, so each one replaces the last instead of a long night leaving a separate entry for every switch in the OS notification centre. Chrome, Edge and Firefox all replace a showing notification when another arrives under its id, so anything new that notifies on a switch should reuse `switchNotificationId`.

## The popup, onboarding and the Standby Stream guide open in place — 2026-10-02

The popup's first view and onboarding no longer slide in sideways as if you had navigated to them, and the Standby Stream guide no longer sits blank for half a second waiting on a logo fade it doesn't have; its second page also gains a Back button. Onboarding's step 2 Next now moves on before the rosters load, with only the newest roster request allowed to land, a failed roster fetch offers Retry alone, and the tour previews up to four of your own enabled leagues with a translated LIVE. The tour keeps its slide, because it always opens from a button.

## The popup tells the page its language — 2026-10-02

The popup now sets `<html lang>` from `displayLocale` before it renders, so screen readers read German, Japanese or Korean strings with the right voice, and `text-uppercase` and hyphenation follow that language. The Guide uses the same helper, so a language we don't ship is tagged as the English it falls back to.

## The review prompt waits behind tab suggestions — 2026-10-02

The review prompt stays away while there are tab suggestions to review, because the two notices stacked above the first game pushed the first live card off a 560px popup. It comes back once the suggestions are dealt with.

## Focus rings and two light-mode stragglers use the real colours — 2026-10-02

A keyboard-focused game card now rings in `bs.$primary` instead of a Tailwind orange, the breakdown's help icons and game boost field focus in orange rather than indigo, and those help icons now clear 3:1 on the light card. The "pick your leagues" heading and the toast close button follow the light theme instead of staying white.

## Loading lines end in one ellipsis, and the league buttons say what they do — 2026-10-02

Every loading line, the hyperdrive and Ludicrous Speed lines and the tour's watching caption (118 strings per locale) ended in three full stops in eight locales, and now end in "…" as the CJK locales already did. The per-sport league buttons read Select all and Clear instead of "all" and "none" in every locale, and the 0–0 pro tip's scorelines get an en dash.

## A postponed game's poster stops counting down — 2026-10-02

The pre-game poster always drew the start countdown, so a postponed game showed "Postponed" over a clock still ticking toward the old start, or "Starts soon" once that time had passed. The countdown now steps aside whenever there's a status to show, the rule the sticky bar already followed.

## The win probability tooltip lists the away team first — 2026-10-02

The chart declared its series home first, so hovering listed the teams in the reverse of the legend and hero; the tooltip now reads away then home. Game Info's weather line joins with the same bullet as the networks row, and the box score's Show all button carries `aria-expanded`.

## The footer heart gets a plain cursor, and the score roll times its cleanup — 2026-10-02

The footer heart that hides the debug panel was styled with Tailwind classes the extension never compiles, so it showed a pointer cursor that invited clicks; a `.popup-signature-heart` rule now sets its cursor, reset and margins. `FlipScore` removes the outgoing digit on `motionDuration.base`, the 240ms the roll itself runs on, instead of a literal 350ms.

## The website sweats the small stuff — 2026-10-02

A polish pass over the docs site: buttons keep their colour when pressed and show a focus ring, the top nav marks where you are, wide tables scroll on phones, anchors land below the fixed header, docs links keep you in your language, the frame around the English docs and release notes is translated in all 12 locales with dates formatted per locale, and headlines balance their line breaks. The site's own copy no longer names its data source outside the legal pages, and the fine print, small dates, skip link, Escape-to-close menu and a 180px touch icon bring it up to AA. In-article links are rewritten by a Sätteri hast plugin in `src/lib/relativeDocLinks.ts`, since Astro 7's default Markdown processor ignores `rehypePlugins`.

## The contribution docs describe this repo again — 2026-10-02

CONTRIBUTING.md had drifted into describing Firebase, an apps/web workspace and a ban on the Jest and Cypress suites the repo actually runs; it now matches the real workspaces, tooling, everything command, 12-locale rule and robotic label, with its governance voice unchanged. The issue templates are now issue forms, joined by a translation form and a pull request template, and Code of Conduct reports go to a channel that exists.

## The share image fits link previews — 2026-10-02

`social-card.png` is now 1200×630 (about 1.91:1) instead of 1400×560, so Facebook, LinkedIn, iMessage and X previews stop cropping its sides. The popup in it shows today's team-coloured cards and was rendered from the fixed store screenshot 1, so its small print no longer names our sources.

## Every store screenshot page gets a fresh export — 2026-10-02

All nine screenshot pages are exported again into `marketing/img` at 1280×800 and 2x, and pages 6 to 9 get PNGs for the first time; page 5 exports as `4-5`, since `5.png` is the wordmark. The pages were fixed first: crests use the abbreviation paths our sources send instead of numeric ids whose dark variants 404, a small `ScreenshotCrests` script settles each crest so team initials stop showing through, the tabs and network lines name real broadcasters, and page 5 says scores come from our sources.

## The English store name has its space back — 2026-10-02

The English extension and store name read "MarchMadness", the only one of twelve locales that ran the words together. With the space it is 64 characters, inside the 75 the stores allow.

## The site stops moving things it shouldn't — 2026-10-02

`.feature-card` no longer lifts on hover, since none of its uses are clickable, and the landing page's live dot no longer pulses. The PowerScore headline's rotating league is `aria-hidden`, so screen readers hear the sentence it settles on instead of twelve league names, and the orange dots skip decimals and version numbers and now paint the ideographic full stop in the Japanese and Chinese headlines.

## The site's page heads and the 2.0 release note fill their gaps — 2026-10-02

Every page gains `theme-color`, `og:site_name`, `og:image` dimensions and an `og:locale` in the `language_TERRITORY` form Open Graph expects (en_US rather than en), and a release note's lead image gets its size from the PNG header at build time, so the text under it stops jumping. The 2.0.0 note's sections are `##` so the side outline lists them, two unreferenced images and a stray `.gitkeep` leave `public/`, the scroll-reveal stagger runs off the motion scale with one observer instead of two, and an island whose site bundle lacks a card string falls back to the shared English.

## Cards glide when the order changes — 2026-10-02

When a PowerScore push reorders the list, or a game moves between Active Tabs and Live Games, every card that moved slides from its old spot to its new one over 400ms instead of jumping, in the popup and the landing page hero alike. Only an actual reorder starts a glide: a game arriving or leaving still pushes the cards below it without animation, and reduced motion turns the glide off.

## Every forecast gets its own icon, moons included — 2026-10-02

Weather icons now come from the AccuWeather icon number our sources send next to the condition, so all 40 codes are covered, the night codes draw a moon instead of a sun, and the label map is only a fallback. Labels like "Mostly cloudy w/ t-storms" were being split on their slash and falling through to a plain cloud, and the snow decoration had the same bug, so "Mostly cloudy w/ snow" never snowed.

## The league mark reads on team colour — 2026-10-02

The league label on a live or scheduled card now takes the text colour of the side it sits on instead of the grey it had on the white plate, and its logo is the version drawn for a dark ground. Final cards keep the grey label and the light-ground logo.

## Live and upcoming cards wear both teams' colours — 2026-10-01

Live and scheduled cards, the detail header and the opening graphic are now painted in the two teams' colours, with each side's text in white or near-black depending on what reads on that colour, the crest our sources draw for a dark background, and only the tab picker on a dark panel at the bottom; Final cards keep their plain plate. Colour pairing copies Apple Sports, as worked out from 44 of its matchups: when the two colours look alike (CIEDE2000 under 11) the away team switches to its alternate, or to a colour read off its crest when that alternate is white, the old step that swapped near-black primaries for the alternate is gone, and the series dots and the Guide's edges now draw the published colours rather than lightened ones; chart lines alone are still lifted or darkened to read against the chart. The table of Apple matchups lives in `colorUtils.test.ts`, minus Red Sox @ Yankees and Lakers @ Kings, the two it gets wrong.

## Every league shares one list — 2026-09-30

Each main-screen section is now a single list across all leagues: live games by PowerScore, Up Next by start time, Final by most recently finished, favorites pinned to the top of all three, and each card names its league with a small logo and short label. The old league sections live on behind a new **Group games by league** switch, which is off for fresh installs and on for anyone whose saved prefs predate it, and grouped Up Next now sorts by start time inside each league while grouped Final keeps each league in one run, so headers no longer repeat.

## Lekton only sets clocks that tick — 2026-09-30

Periods, innings, down and distance, shootout tallies, start times, records, the Guide's ruler, the debug panel and the Ludicrous Speed signs are now DM Sans, and Lekton is left on the live clock, the countdown and the hero and sticky-bar status while a clock is running. `GameStatus.tabular` became `ticking` and is true only for a running clock, so an inning now reads in DM Sans too. The `.font-lekton` utility is gone in favour of rules on those few selectors, while the font files, the licence credit and the docs site's code font stay.

## The top of the list glows in the best game's colours — 2026-09-30

A soft gradient of the two team colours of the live game with the highest PowerScore, the one ArenaSwap would switch to, fades down from behind the header and scrolls away with the list. It's the one piece of the Spotlight redesign kept on v2, sits behind the header and the cards, and doesn't appear when nothing is live.

## Every picker in the popup is a Bootstrap dropdown — 2026-09-25

The five native `<select>`s (the tab picker on each card, When a game finishes, the standby tab, the demo season and the walkthrough's demo picker) and the Theme switcher now share `selectDropdown.tsx`: Bootstrap's `Dropdown` opening off a `.form-select`, so they look the same closed but can carry icons, a tick and disabled rows. A card holding an open menu lifts itself above its neighbours, because a hovered card's lift transform makes it a stacking context and the next card was painting over the menu. A native select gave type-to-jump for free, which the dropdown does not; tests drive them through `cy.choose(label)`.

## The guide's baseball end-time test stops depending on the date — 2026-09-25

Its fixture game started on 2026-09-21 and end times are kept for three days, so from 2026-09-24 the real clock aged it out of the slate and the test failed with nothing broken. The two tests that use it now pin the fake clock to that evening through `loadBackground`'s `initialSystemTime`.

## Light mode, with a Light / Dark / System setting — 2026-09-25

Display has a Theme setting, defaulting to Dark, and Light is a flat white palette whose tokens live in `packages/ui/src/_theme.scss` and switch on `data-bs-theme` on `<html>`; dark stays what `:root` compiles to, so the website is untouched. `public/themeBoot.js` reads a `localStorage` copy of the setting before first paint so a light popup never opens dark for a frame, and it repeats `utils/theme.ts`'s rule, which a test holds the two to. Charts, snow and league logos are drawn from JavaScript and are told the theme instead of reading CSS; onboarding and the tour stay dark.

## 2.1.1 folds back into the 2.2 line — 2026-09-22

Merging `dev` into `mega` brings over the store listings that swapped the SUPPORTED LEAGUES list for prose in all 12 `desc_long.md` files, along with the 2.1.1 release notes. `mega`'s own backport of the day-at-a-time scoreboard fix was dropped in favour of `dev`'s version, whose token bucket is the reason its day pool can stay three wide.

## The Firefox sources zip stops shipping test output — 2026-09-22

`wxt zip:firefox` was sweeping the gitignored `coverage/` reports and failed-run `cypress/screenshots/` into the archive AMO reviewers download, 368 files and ~10MB of a 13.4MB upload. Both are now in `excludeSources`, the same trap `dist/` fell into before: anything left lying in `apps/extension/` ships unless it is listed there.

## Dependencies, Actions and npm brought to latest — 2026-09-22

`@astrojs/react` 7 swaps Babel for Oxc and drops the `babel` option, which the docs config never set, so it went in untouched alongside patch bumps to `astro`, `@astrojs/mdx` and `sass`. The workflows move to `checkout` v7, `setup-node` v7, `github-script` v9 and `fetch-metadata` v3, and `packageManager` now pins npm 12.1.0; `engines` still accepts npm 11, which runs fine and just ignores `allowScripts`.

## Release notes for 2.2 — 2026-09-22

`apps/docs/src/content/releases/2.2.0.md` covers everything in PR #120, the Guide polish still sitting uncommitted on `dev` included, and the entries below are its source. A change that was introduced and then reverted inside the PR, the monochrome crest treatment, is described by where it ended up: a crest is always the team's own crest in its own colors. The notes carry no byte counts, request counts or tooling names, and call ESPN "our sources" throughout.

## Cypress typechecks the confetti hook against its real declaration — 2026-09-22

The Guide now imports `useFavoriteScoreConfetti`, which pulled the hook into the Cypress tsconfig for the first time, and that project never included the hand-written `canvasConfetti.d.ts`, so `tsc -p cypress` failed. The declaration is now in its `include` list beside `scss.d.ts`.

## The Guide reads like a scoreboard — 2026-09-22

Guide bars now carry the score and clock for a live game, the final score with the loser dimmed, or the kickoff and network before the start. Labels stay pinned beside the league column after their bar has scrolled away, and the drawer shows the game's real PowerScore and charts: it takes them from `GET_STATE` and `SCORES_UPDATED`, which it previously ignored. "Best time to watch" on today's page now looks only ahead of the current time.

## The team picker loads with the popup's own spinner — 2026-09-22

The team picker in Favorite Teams and onboarding now shows the same orange `popup-loading-spinner`, with its caption underneath, that the game list uses, instead of a small grey Bootstrap default.

## The Guide draws games as long as they actually ran — 2026-09-22

A final now ends on the Guide where it really ended, not at its league's estimate: the background stamps the poll that first sees a game it watched live go final, and for baseball finals it never saw end it asks the summary for `gameDuration`, the only league that sends one. A live bar is projected from `computeGameProgress`, newly exported by powerscore, as a typical game's worth of what regulation has left, so a slow game grows past its slot instead of trailing ten minutes ahead of the now line.

## Clashing NHL teams keep their own colours — 2026-09-22

ESPN's NHL scoreboard has stopped sending `alternateColor`, and when two primaries clashed (Sabres and Blue Jackets navy, Hurricanes and Panthers red) `resolveTeamColorPair` used the default orange as the home team's "alternate" and chose it. A missing alternate now falls back to the team's own primary, so a clash with nothing to swap in draws both teams' real colours rather than handing one side the default.

## The README catches up — 2026-09-21

The README was still promising a 6-second switch cadence that the code gave up when `pollMinEagerMs` went to 12 seconds, asking for Node 20.17+ against an `engines` field that starts at 22.9, and drawing a package tree with `packages/ui` missing from it. Guide, tab suggestions, Up Next, the game detail tabs and the 12 locales are in the feature list now, and the website, CONTRIBUTING, SECURITY and the Code of Conduct are linked from it for the first time. That same stale 6-second figure is still sitting in `en.json` and `desc_long.md` where correcting it means 11 translations, so it was deliberately left for a pass that can do them.

## The README shows five screens — 2026-09-21

The screenshot row grew from three shots to five: game detail now appears twice, once as an NFL drive and once as an MLB at-bat, and the box score is in the README for the first time. The `demo-1/2/3` filenames became descriptive names because the numbers never matched display order — the old README rendered them 1, 3, 2 — and the superseded `demo-3.png` is kept in `marketing/img` for store listings rather than deleted. Thumbnails went 190px to 150px since five at 190 overflow the ~896px readme column on a repo home page, and 150 is the widest that still holds one line down to an 800px column.

## The fixes get audited — 2026-09-21

Every fix from the coverage round was mutation-tested — each one reverted to confirm the test standing guard over it genuinely goes red — and the momentum floor, the cooldown that now survives a worker restart, the ink crossover at luminance 0.1993 and the win-probability symbols all held up. Four defects came out of the pass and are left as failing tests rather than fixed: a switch time recorded by a fast clock now outlives the worker and refuses every switch until the skew passes, `parseClockToSeconds` reads `1.0` as one second and `0.9` as fifty-four so a countdown appears to run backwards, the docs site prints a soccer clock as `95:00` where the popup prints `95'` because `formatGameClock` was the one helper the extraction left behind, and the reduced-motion opt-out loses on specificity to the celebration rule so a reader who asked for less motion still gets the strobe.

## Four test comments that outlived the bugs they described — 2026-09-21

An audit of the new suites against the rules their authors were given found the `liveClock` header still explaining that `(min ?? 0)` fails to catch NaN, and three "FAILING ON PURPOSE" notices sitting on tests that pass — comments that tell the next reader the opposite of what the code does are worse than no comment. The `symbolSize` assertions also moved off `toBeGreaterThan(0)`, which a 1px dot satisfies while being exactly as invisible as the missing symbol they exist to catch; mutating the source from 7 to 1 now fails three tests where it failed none.

## Seven silent bugs, found by pointing coverage at the whole repo — 2026-09-21

Every workspace reports coverage now — Jest in four of them, Cypress behind an environment variable in the two that build, so a shipped bundle is never instrumented — and one auditor per workspace went after the gap between tested and verified rather than after the percentage. Seven real defects came out of it, each proved with a failing test before anything was changed: an overturned goal scoring as maximum momentum for the other team, `NaN` reaching the game clock and then storage as a third type, the switch cooldown resetting on every MV3 teardown so the setting quietly stopped holding, and a win-probability line one poll old drawing nothing at all. The clock parser and the period formatter now live in dependency-free modules both apps import, which is what the duplicated copies cost.

## The website gets a net under it — 2026-09-21

Four new Cypress specs cover what a visitor to the docs site actually does: every internal link, sitemap entry, `<html lang>` and locale page is checked against the finished build in one pass, the React demos are proved to hydrate and to speak the page’s language, and the install button is driven under seven user agents to confirm Firefox and Edge visitors reach their own stores. Client-side coverage is available behind `ARENASWAP_SITE_COVERAGE=1`, which instruments the islands and redirects nothing — a normal build still ships clean JavaScript to the tracked `docs/` output. `liveBoardSoccer.cy.ts` caught `LivePowerScores.tsx` keeping private copies of `formatPeriod` and the ESPN clock parser, neither carrying the soccer handling the shared originals have; both copies are gone now.

## The detail tabs cut rather than fade — 2026-09-21

Overview, Box score and Standings swap with no crossfade: the panes drop Bootstrap's `fade` class, which is also the flag its tab plugin reads to decide whether to wait on a transition before revealing one, so the swap is synchronous rather than merely fast. They are one game seen three ways rather than three places to travel between, and a beat of half-legible scoreline between the tap and the table was the wrong thing to spend it on. The tab buttons keep their own hover and active feedback.

## Both apps move on one clock — 2026-09-21

The extension and the website had drifted to 17 durations and 16 easing curves between them, including two near-identical signature ease-outs doing the same job in different places, so `packages/ui/src/_motion.scss` now holds seven durations, three loop cadences and four curves and everything ambient reads from it — including Bootstrap's own components, whose timings are compiled into its declarations and so had to be reached through `$btn-transition` and its neighbours in the theme rather than from a rule. `cubic-bezier(0.22, 1, 0.36, 1)` won the signature, so the site's 19 uses of `cubic-bezier(0.16, 1, 0.3, 1)` came to it. The hand-tuned set pieces are deliberately exempt — the card reveal, Ludicrous Speed, the wordmark collapse and the onboarding rise keep their own beats — and `prefers-reduced-motion` now goes through one mixin with a stated rule about what belongs inside it: movement and looping, not a colour settling on hover.

## The loading spinner learns 39 more jokes — 2026-09-20

The pool goes from 73 lines to 112, filling in the sports the list barely acknowledged — hockey, soccer, tennis, cricket — plus fan superstition, a few where the extension is self-aware about ranking games by chaos, and a run of oblique winks at famous sports fiascos in the vein of the Deflategate line already there. Those last ones never name what they are pointing at, which is the whole joke, so the translations were told to keep the reference buried rather than clarify it for the local market. `LOADING_MESSAGE_COUNT` in `popupHelpers.ts` is still hand-maintained and is the only thing tying the random index to the twelve locale files, so it has to move with the key count.

## Three things the scoreboard poll was already carrying — 2026-09-20

A ranked team wears its poll position in front of its tricode on the cards and in front of its full
name on the detail hero, a gridiron team carries its timeouts as dots in both places, and the play
that just happened gets a titled section at the top of the live detail screen with a left rule in
the colour of whoever made it — all of it read off `situation` and `curatedRank`, which the
scoreboard response has always included and `espnSchemas` has always stripped. The play
deliberately does not sit on the list card: directly above the venue and the networks it read as one
more line of venue chrome. Baseball also gets the live pitcher-batter pair under the count, which is
what replaces `probableStarter` once the first pitch is thrown, and the two swap ends at the half so
each man stands under his own club rather than holding a fixed pitcher-left layout.

## The game detail screen files itself under tabs, and one of them is the table — 2026-09-20

The screen is Overview / Box score / Standings now rather than one long scroll, on Bootstrap’s own `Tab` plugin — it owns the active classes, the roving tabindex and the arrow keys, and React leaves them alone because the `className` it renders never changes between renders. The table is the whole league off `/apis/v2/.../standings?level=3`, divisions grouped under their conference, which is 4-15KB gzipped and so is fetched alongside the summary rather than on click; men’s and women’s college basketball and college football keep the matchup’s own conference out of the `/summary` block instead, because their full tables are 6.2MB, 6.2MB and 2.6MB for 365, 363 and 138 teams. The two teams playing carry the line score’s team-colour row wash, and a tab is drawn only once there is something behind it.

## The opening animation has a switch — 2026-09-19

Display settings carry an on/off for the popup's open reveal, and off resolves the mode to `none` before a card is drawn. It lives in `UserPreferences` like every other setting, but `resolveOpenRevealMode` runs inside a `useState` initialiser and `browser.storage` cannot answer that early, so the popup mirrors the value into `localStorage` once the prefs land and the animation reads the mirror on the next open — the same arrangement the day stamp already uses, and the reason the switch takes effect one open later. Turning it off leaves the day unstamped, so turning it back on returns the long version rather than the quick one.

## The site header folds its mark the same way — 2026-09-19

The website's navigation runs the extension's own collapse rather than an impression of it: `driveWordmarkCollapse` came out of the popup hook as a plain module an Astro script can call, and the nav draws the real `Wordmark` instead of a picture of one. The bar keeps its 64px, because the drawer hangs off that height and the hero measures against it, so the only thing that moves is the mark — down to 25px rather than 28, which is what holds the `a` and the `s` at the size they were once the box stops being four-fifths air. The background arrives on the same signal now instead of a listener of its own, which costs every page 4.3KB of inline SVG and an 8.4KB script it did not carry before.

## The popup header pins, and the wordmark folds into the favicon — 2026-09-19

Scrolling the game list sticks the header to the top and, past 40px, plays a 450ms collapse into the icon: the `a` slides left along its row with the arrow's tail pinned off its shoulder, the orange period sweeps left through `wap` and then closes to nothing behind the `s`, and the two surviving letters are on screen for every frame rather than being covered and brought back. The last frame is the shipped icon — the two files share their letterforms, so those travel under a transform, while the icon's wider arrowhead and lighter chevron are reached by lerping matched point rings that `npm run ui:wordmark-shapes` bakes out of both SVGs. Note that `icon_white_on_transparent.svg` carries a period the real icon does not: every PNG under `apps/extension/public/icon` has zero orange pixels, and their white ink measures 1.212 wide for its height against 1.218 without the dot and 1.414 with it. The collapsed mark keeps a margin inside its own box rather than sitting flush like the wordmark does — long thin type gets away with that and a compact heavy glyph does not. The bar's surface is a separate signal from its collapse, snapping opaque at the first pixel of scroll rather than fading in on the collapse curve 40px and 450ms later, and every pose puts `scrollTop` back, because the browser hands the ~19px the bar gives up straight to the scroll position and that is enough to flutter the header and to lose the offset a game detail returns you to.

## Halftime and Final are words, so they stop being set like figures — 2026-09-19

Lekton exists in this product to hold a ticking clock's columns still, and the states that replace the clock with a word — Halftime, Intermission, Final, an ESPN delay description — have nothing to hold, so they now take the body face on the live card, the detail hero and the sticky bar. `resolveStatusText` became `resolveStatus` and returns `{ text, tabular }`, which keeps the decision in the one place the branch order already lives rather than duplicating it at three call sites. The period, the clock, the inning and the countdown are unchanged.

## The opening graphic draws its type in an ink the band can hold — 2026-09-19

Penn State reach the popup as `#FFFFFF` over their navy, because `apiClient` promotes a primary too dark for the rest of the product, so every card they appeared on named them in white on a white band and drew their tricode the same way. `teamDisplayInk` picks the ink per side against WCAG's 3:1 large-text bar, which display type at this size earns: white where white reads, the club's own other colour where it does not, and the near-black only for a club with nothing else to offer. The wipe bars are still white and still vanish crossing a light band, which is a moving element rather than words and was left alone.

## Every outdated dependency to its latest, `@astrojs/mdx` across a major — 2026-09-18

The only major in the set is `@astrojs/mdx` 7 → 8, which hands MDX processing off to the Markdown processor and is inert here because `astro.config.mjs` calls a bare `mdx()` with no plugins, no `markdown` block and no `extendMarkdownConfig`. A stray root-level `astro` came out with it, since nothing outside `apps/docs` ever imported it, and `npm audit fix` took four transitive advisories to zero. npm 12 declines install scripts it has not been allowlisted for, which is how Cypress lost its binary; `allowScripts` now permits that one postinstall and records the other five as reviewed and refused.

## The clashing pair is ranked on readable sides rather than filtered for ink — 2026-09-18

`pickPair` drops its ink special case and ranks the substitutions by how many of their two sides are readable, falling through to distance only on a tie — which is what the `isInk` channel threshold and its two filter passes were approximating. Filtering on readable-on-both-sides leaves nothing to choose between but the discards, and the farthest apart of those is always black against white at 441.7, so Houston's published white and Texas Tech's published black drew two red teams as ink. The ranking keeps Tech's red on the card and still separates the Nationals from the Cardinals through a navy.

## The naming takes the card, on a split laid flat, filled rather than outlined — 2026-09-18

The full-name beat moved onto two flat full-width bands, away over home, because a leaning seam leaves each club half a card and at half a card the longest word sized everything — the naming was drawn at a third of its tricodes and read as a caption. Set solid white in the club's own case, broken at ESPN's `Team.nickname` and left on one line wherever that draws it bigger, at 38–40px against the 17.6px the pass before could reach. Every size is measured off DOM advances rather than counted from characters, since an advance is a property of the letters and not their number — 0.5168em each for "Pittsburgh" against 0.6629 for "Commanders".

## The naming is a scene of its own, set where the tricodes are — 2026-09-18

The names take the tricode's own treatment — two stacked copies, since a stroke follows every contour the font draws — and are centred on the crest slots at 25% and 75% rather than hung in a corner, which is what the two passes before this had missed. One window carries crests and naming, and the poster begins at the frame the naming clears; a spec computes that percentage from the two constants rather than trusting the keyframes to agree.

## The card the graphic was over is the same card afterwards — 2026-09-18

`gameCardReveal` dropped its wrapper element when the graphic finished, and React reconciles children by position, so the card subtree was rebuilt rather than moved — destroying whatever the user was interacting with, which is exactly the interaction that ends the reveal. One render path now with `playing` gating each layer in place, so the card keeps its index and the empty wrapper stays for good.

## A crest bound for a monochrome mark stops flashing the colours it is giving up — 2026-09-18

The verdict is read off the colour artwork's pixels, so the artwork must load — but it was also being painted while judged, giving abbreviation, colour, abbreviation, mark. `Crest` holds behind its placeholder until the artwork it asks for is the artwork that loaded, using `visibility` rather than `display` so a lazy guide crest still has a box to be scrolled into. The hold releases on the measurement having been *attempted* rather than answered, since `crestReadsOn` refuses to record a verdict off a tainted canvas and those crests would otherwise never appear.

## Zod ships as `zod/mini`, and the string-format validators nobody called go with it — 2026-09-18

Both schema files were written in the chained API, which is why the complete Zod 4 build survived into each MV3 bundle carrying `nanoid`, `cuid2`, `jwt`, `ipv6` and six more validators an extension cannot use. Ported to the functional form, zod's own share goes 79,455 → 17,407 bytes in `background.js` and 79,766 → 19,102 in the popup's preloaded vendor chunk. `external` in the rolldown config had to move from `'zod'` to `'zod/mini'` at the same time, since it matches by exact string.

## The popup stops preloading a megabyte of charting it will probably never draw — 2026-09-18

echarts was reachable from the popup entry, so `popup.html` modulepreloaded 1,005,346 bytes for four charts most opens never reach. The split is inside `gameDetailChart` rather than at its call sites: only the init/resize/dispose half moved behind `import()`, and the Suspense fallback is the card's own empty canvas box, so the 176px is reserved by the rule that will size the chart. Vendor chunk 1,005,346 → 487,940, and the guide page — which has never drawn a chart — gains the whole half megabyte.

## The oversized crests take their colour across the whole card, not into a disc — 2026-09-18

Third pass on where this beat's colour goes, and the answer is across the card at full size with no disc and no third surface. The field is the same element `teamCrest` already paints, so it is correct by construction — bare where the artwork reads on its team's colour, `teamCrest`'s inline tinted plate where it does not. The two fields also take the poster's own `clip-path` polygons, so the seam is one shape written once.

## A crest is the team's crest, in the team's colours, everywhere — 2026-09-17

Reverts the crest contrast treatment entirely: a crest swapped for a white silhouette is no longer that team's crest, and which teams it caught was not something a reader could predict or a designer could see coming. Gone with it are the mono-mark fetch and its cache, the `/summary` mark parse, `TeamMonoMarks`, the persisted verdict store and every plate rule. Kept: `pickPair` still refuses to answer a clash with black against white.

## The first open of the day opens on the two crests, too big for the card — 2026-09-17

A beat before the poster — the two crests at 1.34 of the card's height, overhanging and cut at the card's edge, shrinking towards the hold the poster takes them to. It was accepted after two refusals because it is made of nothing new: the thing that takes it away is the next beat arriving, so there is no transition to design. `--reveal-delay` split into the cascade and `--reveal-spine` (when a card's poster starts) now that the timeline has two phases, and the rate came back 1.5 → 1.3.

## The open animation is cut like a broadcast package rather than timed like one — 2026-09-17

Slowing the graphic was the easy half and did not land. Audited against the motion-design vocabulary — offset, overshoot, secondary action, parallax, masked reveal, easing — it scored one of six, so the lettering now drives in from its outer edge and overshoots, the crest drifts 5px against the lettering's 16, the colour fields are shaded inward along the lean, and the pass became three bars opening out as they cross. The team records added in the previous pass came back out at the maintainer's call.

## The popup stops scrolling sideways while the open animation plays — 2026-09-17

A clip path clips painting and says nothing about scrollable overflow, so the parked wipe bars went on counting toward scroll width from off the card — 334px against a 305px frame. Both layers take `overflow: clip` back alongside the clip path with `overflow-clip-margin: 1px`, and measuring it found `.popup-root` had been 14px draggable for every view change in the popup's history, from the shell's own `translateX(14px)`.

## The seam crosses the centre by a tenth of the card at most, not by however tall it is — 2026-09-17

The lean is half the horizontal run of the angle across the card's height and was bounded by nothing, so the shipped 210px card's seam crossed the centre by 39.7px of 296 while the 148px component fixture measured symmetric — which is why the first two readings of this were wrong. Bounded at a tenth of the card's width, and `--reveal-skew` is derived from the bounded lean, so the stylesheet no longer names 20.5° in six places and the bar stays parallel to the edge it reveals by construction.

## A parked wipe bar is off the card, once the skew is counted — 2026-09-17

Skewing about the centre throws a strip's ends sideways by half its height times the angle, so a bar overshooting 30% above and below the card had a 112px bounding box and left 13.7px of white in a corner for a second and a half. The strip is the stage's height now, so its ends land exactly `--reveal-lean` to either side and `revealSweepRun` is the card's width plus a bar width plus two leans.

## The graphic covers the card by a pixel, because a cover of its exact shape cannot — 2026-09-17

Both boundaries antialias, so a cover of the card's exact shape leaks 22% of its border at the corners — and a cover that merely *contains* the shape does not fix it, because raising its coverage to no less than the card's is not raising it to 1. Only a full pixel of bleed does, via `clip-path` at the card's radius plus one, on the vertical axis alone since `left: 25%`/`75%` are the crest slots. The lean is measured across the bled height, or the seam and the bar revealing it quietly stop being one line.

## A window is a list of days, because ESPN stopped answering for a span — 2026-09-16

`dates=20260914-20260915` now answers 400 in **all 31 leagues** at any width including a single day, while `dates=20260915` answers 200 — so the three entries below diagnosed a real symptom as a per-league quirk when it is universal. A window is enumerated as its Eastern days at one request each, behind a per-league-per-day cache whose TTL is read off what came back: 30 minutes for a settled past day, 10 for a schedule, never for today. Two things fell out: `limit` is real and had never been sent (an MLB month gives 100 events without it and 369 with), and the lookahead had been 400ing on every call, so no league had been sleeping at all.

## The popup's slate asks for what the popup wants, because the response has a budget — 2026-09-15

Reverts having `refreshSlate` fetch the guide's superset so the two could share one request. ESPN caps a scoreboard response server-side and truncates the tail, so reaching two days back for the guide's finals spent the whole event budget on a college football weekend's *past* games and left the popup one day of future. Two callers wanting overlapping data is not a reason to widen one request for both when the response has a cap.

## A final survives the league that failed to mention it — 2026-09-15

Two corrections after the entry below lost MLB's finals. The undated-board latch now expires after ten minutes rather than lasting the worker's life, since "Failed to get events endpoint" reads like ESPN's service failing rather than a rejected parameter. The deeper one predates the fallback: `refreshSlate` rebuilt `upcomingGames` and `retainedFinalGames` from `result.games` wholesale, so a league that failed only its slate leg had every final thrown away — only the leagues that answered have their entries replaced now.

## MLB will not take a dated window on the live board, so which leagues will is ESPN's to say — 2026-09-15

MLB's scoreboard answered 400 to the two-day window the college football fix started sending in every league, so the first refusal per league is remembered and later polls fall back to the undated board. Only 400 and 404 count as a refusal — a 403 is ESPN shedding load and would otherwise drop college football onto its curated week for the worker's life. Superseded by the 2026-09-16 entry above: the refusal is not per-league.

## A refused scoreboard stops reading as an empty one, and four ways of asking ESPN less — 2026-09-15

`fetchGamesWithLeagueLogos` collects with `allSettled`, so a 403 league contributed nothing and threw nothing — every caller read it as "this league has nothing on", which drew the empty slate on a full Saturday and, worse, walked a league towards dormant while its games were being played. It returns `shedLeagues` now. Four cost reductions ride along: the eager poll floor is read off each league's own `cache-control: max-age`, a 16-token bucket refilling at 10/s shapes the bursts `settledInPool` cannot see, the guide reads the slate the poll already holds, and the team marks moved from a module-scope `let` to `storage.local` on a weekly TTL.

## The site's live demo stops asking about 31 leagues to draw eight cards — 2026-09-15

`LivePowerScores` fanned all 31 leagues every 15 seconds for as long as the tab stayed open — 124 requests a minute, with `client:visible` governing only when it hydrates. The 15s cadence now asks only the leagues with something live, the full 31 are swept every two minutes six at a time, and a hidden or scrolled-past tab asks for nothing. Worth knowing: a half-spoofed Chrome `User-Agent` is refused deterministically by ESPN and looks exactly like fingerprinting — a complete header set behaves like bare curl.

## The popup stops spending the whole of ESPN's burst allowance on the league pickers — 2026-09-15

`app.tsx` fanned all 31 leagues on every popup open to fill the onboarding and settings pickers, which is more than ESPN's burst allowance from one IP, and `allSettled` made the resulting 403s silent — the slate simply came back short. None of it needed the network: `resolveLeagueLogoUrl` answers for all 31 offline, so the pickers are seeded from that and the fetch became a weekly `storage.local` upgrade.

## Every layer of the open animation is drawn against the card's own box, and the outline is an outline — 2026-09-15

Review pass on the reveal. `-webkit-text-stroke` strokes every contour the font draws including the ones a filled glyph hides, so DM Sans' overlapping stems came out cross-hatched — it takes two stacked copies, not an alpha fix. The tricodes now scale by the longer of the two (UCONN against UMASS overlapped by 52px), the crest plate grows around the crest box rather than shrinking the mark inside it, and the stagger plan is fixed on the first non-empty list because both live sections re-sort inside the animation window.

## The popup opens on the matchup, and the bar that crosses it is what turns the tricode into the crest — 2026-09-15

From a Figma storyboard: every card arrives as the matchup poster it is underneath — two team colours wiping in to meet on a leaning seam, outlined tricodes, a white bar crossing each side, then the colour retreating to uncover the 5px rails `buildGameCardStyle` had been drawing in those same colours all along, so the ending is paint that is already identical. The trade under the bar is a clip complement rather than a dissolve, so every pixel shows exactly one layer and the edge *is* the bar. Capped at eight cards, since a thirty-game Saturday is otherwise three hundred animated elements.

## A crest is judged where it is drawn, every time it is drawn — 2026-09-14

`TeamCrest` held its contrast verdict as mount-time state, but the guide's drawer reconciles one game's detail into the next and every hero remixes its backdrop — so the last team's answer drew the next team's crest permanently, since a component showing a mono mark never reloads the artwork that would correct it. The verdict is read out of the module caches on every render now, and a `getContext` failure past Chrome's canvas ceiling is no longer written down as "this crest reads fine" for the life of the profile.

## A crest stops losing its ends to the circle drawn around it — 2026-09-13

The sticky bar drew an 18px crest inside an 18px round clip, shaving 25px of ink off the Giants' 'ny' — a wordmark reaches the corners of its own box. The clip belongs to the plate, so it is gone wherever `is-bare` says nothing is painted underneath, and where a plate is drawn the crest insets to three quarters of it: measured over 264 crests, the furthest ink reaches 65% of the way to its own corner.

## The crest on the 50 is judged against the grass it is painted on — 2026-09-13

Midfield takes the same three-rung treatment as the end zones, against `turfColor` — which moved out of the stylesheet into `footballField.ts`, since the paint and the verdict reading different hexes is how the two would drift. It sits in a `foreignObject` rather than joining the end zone marks in the overlay, because the ball and both live lines cross the 50 and belong over the paint.

## Both end zones are lettered with the crest and nickname of the team that defends them — 2026-09-13

Replaces the rotated abbreviation, using ESPN's own `team.name` carried as `Team.nickname` rather than sliced off `displayName`, which would turn the Nittany Lions into the Lions. `writing-mode` rather than a rotation, so the lettering truncates against the end zone's real 60px depth; the fifteen-letter college names fit at no legible size and truncate rather than dragging the type smaller for everybody else.

## A team shown in its own second colour keeps its crest, and the detail heroes draw it bigger — 2026-09-13

`strongInkReachShare` asked for 60% of what the surface could reach, which threw USC's cardinal on their own gold (2.6:1) away for a black mark — a club picks its two colours to be told apart, not to clear a text bar. It is 35%, and **only on team-colour heroes**: a guide bar reaches 15.2:1 and the popup 18.9:1, so no verdict there moves. Hero crests go 44→64px pre-game and 36→52px live, decided by the gap left to the score.

## The Marlins keep their own colours, because a share is an area and an outline is not — 2026-09-13

Miami's crest is a black M with a thin blue-and-pink stroke, and a tenth of the ink is more area than any outline has; measured over 124 crests on four surfaces each, the genuinely empty ones sit at 0.0–0.4%, so the strong share is 4%. No contrast floor could have separated these — Baltimore's orange on a bar is 3.77:1 and the Rangers' brightest navy on their own navy is 3.73:1. Persisted verdicts carry the thresholds they were reached under, joined into a string from the constants themselves rather than a number somebody must remember to raise.

## The docs fonts load in dev again, out of src/ rather than public/ — 2026-09-13

Astro sets Vite's `base` for the build and not for the dev server, so no path into `public/` can be correct in both modes — the built URL carried the base and dev 404'd every font. The nine files moved to `apps/docs/src/fonts/` (`$font-base-url: '/src/fonts'`), where Vite resolves them as source assets, applies `base` itself and content-hashes them. The extension is untouched: it has no base to disagree about.

## A team keeps its own colours, and gives them up only where they stop being readable — 2026-09-13

`pickPair` discarded its usability filter when no substitution passed and fell back to maximising raw RGB distance, which is always black against white; it now keeps both published primaries and only substitutes when both sides are ink. The hero became one scrimmed poster surface in all three states, and a crest draws in colour unless under 10% of its ink clears 4.5:1 against the backdrop actually painted — then ESPN's black or white monochrome mark, then a tinted disc. The verdict is cached in `localStorage` because a popup is a new document every open.

## The Guide reads as a grid rather than as bars floating in a void — 2026-09-13

Legibility pass over the rendered page: three weights of rule plus a banded odd row, the league name as a sticky 168px left column, a lighter fill and red dot on live bars, the best-window band's dashed edges moved up to the ruler where they cut nothing, and the first hour's tick lined up with its own gridline. No x coordinate accounts for the gutter — only the canvas width and the opening scroll position add it, and anything drawn in canvas coordinates scrolls away from the sticky column it is meant to continue, which is why the tail below the last group is a sticky cell rather than a rule on the body. The band explainer keeps its full sentence and lives inside the switch's own control, so the switch label opens it and nothing prints 'Best time to watch' twice.

## A tab stops being ArenaSwap's the moment its game is over — 2026-09-12

A new Display setting decides what happens to a registered tab once its game wraps: leave it alone, free it from ArenaSwap, or close it, and it's off by default. A game only counts as over when our sources say it's final, never because it went missing from a scoreboard, and a freed tab goes straight back into the tab suggestions.

## The Guide opens on today rather than on the day before yesterday — 2026-09-12

`fetchLeagueGames` reaches two days back whenever finals are asked for, so the day list started in the past and index 0 was no longer today. `defaultDayKey` resolves today, else the next day with games, else the most recent past day; past days stay on the pager, because a late kickoff still running belongs to yesterday.

## The Guide pages into the week, and follows the Up Next setting to do it — 2026-09-11

The guide spans `max(upcomingGamesDays, 3)` days and pages a day at a time, reusing Up Next's pager, `groupByDate` and existing locale keys. A continuous axis was rejected: seven days is a ~21,000px canvas of mostly empty rows. Only today draws a now line.

## A live college football game stops being missing because ESPN did not feature it — 2026-09-11

ESPN's dateless scoreboard is an editorially curated week for college football, not a day — 24 events against 86 dated, dropping live games. The live poll now names its date window in every league, reaching back one day so a late kickoff filed under yesterday survives Eastern midnight. A dated college football Saturday is still capped near 80 events.

## The Guide stops looking like a wireframe of itself — 2026-09-11

Polish pass: team colours returned as 3px rails at the bar ends (lightening on, unlike the white game card), crests and league marks took the tinted `CrestDisc`, the canvas stretches to the scroller, the detail drawer became a sliding flex sibling at 321px so it cannot occlude the header, and the band label moved into the header where no scroll position can slice it.

## Today's slate gets a timeline, and the best window comes out of arithmetic — 2026-09-11

New browser tab: today's card as a timeline, bars sized from a per-league `runMinutes` table (p75 broadcast length — `sportWrapAllowanceMs` is deliberately generous retention and wrong for this), with a band over the leverage-weighted concurrency peak rather than the raw one. It fetches its own slate through `GET_GUIDE_SLATE` so display preferences cannot trim it, never widening `games`, and is drawn in CSS rather than echarts.

## The font warnings go quiet, and DM Sans stops shipping four copies of one file — 2026-09-11

`$font-base-url` carried the deploy base by hand, which made Vite's `checkPublicFile` miss and warn 13 times; written bare, Vite prepends `base` itself. `$bootstrap-icons-font-dir` was never set for docs, so one dead `@font-face` shipped behind a hand-written duplicate. DM Sans' four weight files were byte-identical copies of one variable font — consolidated to `DMSans.woff2`, measured identical to the thousandth of a pixel at every weight.

## "Starts soon" comes out of the scoreboard face — 2026-09-11

`.gd-countdown-soon` is words rather than scoreboard data, so it takes DM Sans instead of Lekton. Also removed the dead `detail.powerScoreLabel` key and made the English breakdown labels consistently sentence case.

## The test browser is Chrome, and Cypress is 16 — 2026-09-11

`defaultBrowser: 'chrome'` in both `cypress.config.ts` files, since Cypress 16 deprecates its bundled Electron and a later major removes it. Node engines narrowed to 22/24/26; nine of 16's ten breaking changes are inert here, and the native Chrome network path cost nothing.

## A league with nothing on stops asking ESPN every three minutes — 2026-09-11

A third poll state below dormant for a league whose next game is more than 24 hours out: one ranged lookahead request buys sleeping up to 30 minutes at a time, against dormant's 576 requests a day. `undefined` (nobody asked) and `null` (asked, nothing in window) stay distinct so an unasked or failed league stays dormant rather than sleeping.

## The Ludicrous Speed egg is click to skip, and nothing else — 2026-09-11

Removed the review-only transport keys — including `f`, which persisted a 4× rate to `localStorage` — and the untranslated hint strip they came with. The specs walk the real script on a faked clock instead of the deleted keys, going from 33 seconds to 3.

## The review prompt stops appearing on the loading screen — 2026-09-11

`showReviewPrompt` is read from `storage.local` rather than the SWR fetch, so it was the one banner that could render under the spinner and under the failure notice. Gated on `!isLoading` in `mainView`, not in the eligibility helper.

## The stylesheets stop using @import, and two dead overrides fall out — 2026-09-11

All 21 of our own `@import` rules became `@use`/`@forward`; the theme forwards Bootstrap and each app configures it by argument. Fell out on the way: two overrides naming variables Bootstrap does not have, a duplicate copy of Reboot, and 39 `@extend` heading twins that `@use` cannot reach. The compiled CSS was verified as a pure relocation on all four entry stylesheets.

## Bootstrap's Sass warnings go quiet on a gate that lifts itself — 2026-09-11

`quietDeps` — scoped by origin, unlike `silenceDeprecations`, which would have buried our own two warnings as well — silences Bootstrap 5.3.8's 331, gated on the installed Bootstrap being below 5.5.0 so the switch lifts itself when the announced fix lands. Our own two were fixed with `calc($i / 6 * 100%)`.

## The postseason boost knows which round it is paying for — 2026-09-09

The flat +5 became a ladder keyed on distance from the trophy, paying 25/50/75/100% of the preference (default raised to 8), with the round name printed on the card in ESPN's own casing. Sampling all 31 leagues also fixed three live bugs: the 2026 World Cup round of 32 scoring as regular season, NCAA baseball and softball inverted, and the Pro Bowl paying like a conference final. An ungradeable round takes the bottom rung, never the ceiling.

## A dome game stops reporting the weather outside — 2026-09-09

ESPN sends the stadium postcode's forecast for roofed venues too, so domes reported thunderstorms and December would have buried them in falling snow. `parseWeather` takes `venue.indoor` and returns undefined, covering the chip and the decoration at one point. Retractable roofs report `indoor: true` whether open or shut and lose their weather either way.

## The standby strip stops being a white slab with dark-theme ink on it — 2026-09-09

`.bg-body-secondary` was never themed, so the strip drew `#8b949e` on Bootstrap's light `#e9ecef` at 2.59:1. `$body-secondary-bg` and `$body-tertiary-bg` are set at the root now (4.95:1), with `$progress-bg` pinned so the two progress tracks on light cards stay byte-identical.

## The sticky bar counts down to a scheduled game instead of printing two zeros — 2026-09-09

A scheduled game's sticky bar showed `ATL 0 — 0 PHI`; it now drops the scores and puts a two-unit countdown in the status slot, which is empty before a start anyway. New `formatCompactCountdown` prints the largest non-zero unit and the one below it, and needed no new locale keys.

## The settings cog turns under the pointer — 2026-09-09

A 90° turn over 0.35s on hover and focus, hung on the icon's `::before` because an inline `<i>` takes no transform. `:not(:disabled)` keeps it off the docs site's inert copy of the header, and it is off entirely under `prefers-reduced-motion`.

## A navy crest in the tab-match list stops being a silhouette — 2026-09-08

Suggestion rows took the team picker's white tinted disc (18.9:1 on the popup), and the shared tint state moved into a `CrestDisc` component. The sticky bar cannot have one: measured, a 24px disc overlaps the status text in English and Japanese.

## The site's demo game is a comeback now, and the score chart stops starting at zero — 2026-09-08

The landing page's demo game stayed within four points for its whole history, so two of the four charts drew flat lines; it is a 15-point comeback now, with win probability written out as literals rather than derived from the margin. `buildTeamScoreOption` takes `scale: true`, which also fixes every basketball score chart the popup has ever drawn.

## The wrap screen's charts can actually draw, and eleven other things a review found — 2026-09-08

`coversWholeGame` needed a history span the rolling per-sport window could never produce, so three of the wrap screen's four charts had never drawn for anyone — snapshots older than the window are thinned to one per two minutes instead of dropped. Also: finals were only ever recorded on `refreshSlate` and vanished at Eastern midnight, the range query reached back one day against a 27-hour window, the dimmed loser's score was 2.33:1, `brighten` cannot lift a channel already at 255, soccer extra time drew as `OT`/`2OT`, and six assertions were passing for the wrong reason.

## The chart stops turning navy into grey, and the finished card says Final/OT — 2026-09-07

Lifting a chart colour by mixing toward white desaturates it, so five teams' navies came out as three greys; scaling the channels by a common factor preserves the hue. The finished card takes ESPN's own `Final/OT`, `Final/10` and `Final/SO` suffix as a token, and the wrap gets an Ended row derived from `gameInfo.gameDuration`. Team-coloured scores were built, rendered, and taken back out.

## A game that ends stops disappearing, and says how many people were there — 2026-09-07

With Keep finished games on, a final stays 24 hours past an estimated wrap — start plus `sportWrapAllowanceMs`, since ESPN publishes no completion timestamp anywhere — on a flat card with no PowerScore, clock or tab dropdown. `startTime` is now populated for every status rather than only `pre`, and attendance comes off the scoreboard payload the background already fetches, where it reads `0` until the game is final.

## A live game shows its box score, out of a response we were already fetching — 2026-09-07

The detail screen shows a line score, team comparison and one team's player tables at a time, parsed out of the `/summary` response the win-probability chart already requests — no new network calls. Columns are condensed to six and selected by ESPN's stable `keys`, never its display labels (`SOG` is shootout goals, `sacks` means opposite things in two categories), and team abbreviations are darkened until they clear 4.5:1 on the light card. 98 new locale keys across twelve files.

## The popup opens 590KB lighter and stops asking ESPN for what it already has — 2026-09-07

Registering the five echarts modules the option builders actually emit, instead of importing the barrel, takes the popup chunk from 1,711,274 to 1,106,134 bytes. Also: worker startup re-scores in memory rather than refetching all 31 leagues, the popup reads preferences in two round-trips instead of four, and two undeclared Geist weights (91KB) left the package.
