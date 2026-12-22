# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Multiview boxes stay signed in to Xfinity — 2026-12-21

A box could freeze and then show Xfinity's sign-in page, because frames nested inside an extension page never get a site's `SameSite=Lax` cookies and Xfinity checks the login from one. The Chrome and Edge builds now hold the `cookies` permission, which warns nothing and reads nothing until Multiview's optional site access is granted, and `utils/multiviewCookies.ts` sets the Cookie header on frame requests inside the Multiview tab only, to the boxed sites' own cookies.

## Favorite and rival clubs count in Europe too — 2026-12-20

A club you follow in the Premier League, La Liga, the Bundesliga or Serie A now counts as a favorite or rival in its Champions League and Europa League games, and the other way around, for the boost, confetti, ordering and the starred crests. Favorites are still stored as `leagueId:teamId`; `teamKeysFor` in `packages/core/src/leagues.ts` is the one place that knows which competitions share a club's id, and national-team tournaments are deliberately left out. Closes #296.

## The about page's opening zoom plays on phones — 2026-12-20

On a phone with the browser's toolbars showing, no hero tile had room to start the zoom, so the headline sat out its 2.6s intro delay over a still grid. Tiles now shrink in 8px steps down to 64px until one fits, and when none does, the headline appears right away instead of waiting for a zoom that never starts.

## The homepage scoreboard demo fits on phones — 2026-12-20

On phone screens, the Celtics–Knicks scores in the homepage's PowerScore demo ran into both team crests. The band enlarges the extension's teams row with `zoom: 1.3` so it fills a desktop-width card, and under 576px that enlargement now turns off, so the row renders at the popup's own size.

## Sideways swipes on the compare table no longer freeze the page — 2026-12-20

Swiping the comparison table sideways on a phone could leave the page unable to scroll up or down. `html` and `body` clipped sideways overflow with `overflow-x: hidden`, which turns `body` into a second scroll container that iOS mishandles next to a sideways scroller; `overflow-x: clip` hides the overflow without making one.
