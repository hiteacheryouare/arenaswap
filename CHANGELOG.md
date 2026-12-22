# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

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

## Favorite and rival clubs count in Europe too — 2026-12-20

A club you follow in the Premier League, La Liga, the Bundesliga or Serie A now counts as a favorite or rival in its Champions League and Europa League games, and the other way around, for the boost, confetti, ordering and the starred crests. Favorites are still stored as `leagueId:teamId`; `teamKeysFor` in `packages/core/src/leagues.ts` is the one place that knows which competitions share a club's id, and national-team tournaments are deliberately left out. Closes #296.

## Playoffs get a bracket view — 2026-12-20

The detail screen of a postseason game opens a bracket for the College Football Playoff, March Madness (men's and women's, one region at a time) and the NFL, NBA, NHL and MLB playoffs, from the round name at the bottom of the hero or from the top bar once you scroll. Drag the window over the round strip to see more rounds or more detail, and tap a matchup to open that game; seeds, byes, bowl names, series dots and starred favorite teams show up where they apply, and TBD slots fill in as teams advance. Closes #287.

## Every page on the site gets its own share card — 2026-12-20

Links to any page except the homepage now unfurl with a card showing that page's title in its own language, drawn at build time with Satori and resvg on the site's glow and saved as JPEG, because the grain makes PNGs twenty times larger. Satori turns off `textWrap: balance` for text with an inline element in it, and the orange period is one, so the build balances lines itself by measuring with resvg; cards are cached in `node_modules/.astro/share-cards` by title, locale and renderer, so only a cold build pays the minute it takes to render all 480.

## A TV channel tab follows the channel to its next game — 2026-12-20

When a game on a TV network ends, its tab moves to that network's next game if it's live or starts within two hours, before the "When a game finishes" setting gets a say, and it keeps following the channel through the rest of the day's lineup. A channel is any network our sources mark as TV, never a streaming service. When several regional games share a slot (an NFL Sunday on CBS), the tab waits for a pick from any of those games' tab pickers or the detail view's lineup, and one notification asks for it as the earlier game nears its end. Closes #283.

## The about page's opening zoom plays on phones — 2026-12-20

On a phone with the browser's toolbars showing, no hero tile had room to start the zoom, so the headline sat out its 2.6s intro delay over a still grid. Tiles now shrink in 8px steps down to 64px until one fits, and when none does, the headline appears right away instead of waiting for a zoom that never starts.

## The homepage scoreboard demo fits on phones — 2026-12-20

On phone screens, the Celtics–Knicks scores in the homepage's PowerScore demo ran into both team crests. The band enlarges the extension's teams row with `zoom: 1.3` so it fills a desktop-width card, and under 576px that enlargement now turns off, so the row renders at the popup's own size.

## Sideways swipes on the compare table no longer freeze the page — 2026-12-20

Swiping the comparison table sideways on a phone could leave the page unable to scroll up or down. `html` and `body` clipped sideways overflow with `overflow-x: hidden`, which turns `body` into a second scroll container that iOS mishandles next to a sideways scroller; `overflow-x: clip` hides the overflow without making one.
