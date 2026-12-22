# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## The containment check stops failing on Linux's phantom width — 2026-12-21

After a long address is typed into the Boss Button field, Chrome on Linux sometimes reports the popup up to 14px wider than anything in it, which failed CI about one run in two. `cypress/support/safetyNet/containment.ts` now flags a sideways-scrolling root only when an element or a line of text actually sticks out, instead of forgiving a fixed 2px.

## Multiview boxes stay signed in to Xfinity — 2026-12-21

A box could freeze and then show Xfinity's sign-in page, because frames nested inside an extension page never get a site's `SameSite=Lax` cookies and Xfinity checks the login from one. The Chrome and Edge builds now hold the `cookies` permission, which warns nothing and reads nothing until Multiview's optional site access is granted, and `utils/multiviewCookies.ts` appends the boxed sites' withheld cookies to frame requests inside the Multiview tab only. It appends rather than replaces so cookies the browser does send, including partitioned ones, survive, and every matching append rule applies, so the site-wide and per-host rules never carry the same cookie.

## The privacy policy says what Multiview does with cookies — 2026-12-21

The Multiview paragraph of the privacy policy, in all 12 languages, now says the boxes are sent the sign-in cookies a normal tab of that site would get, that none are changed, kept after Multiview closes or sent anywhere else, and the policy's date moves to December 21, 2026.

## Every Chrome permission explanation fits the store's limit — 2026-12-21

The Chrome Web Store caps each permission explanation at 1,000 characters, and `optional_host.txt` and others in `apps/extension/marketing/justifications/` ran over. They're trimmed, the network-rules one now mentions the cookie rules, and the claim that ArenaSwap drops its site access with `chrome.permissions.remove()` is gone, because it never did.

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
