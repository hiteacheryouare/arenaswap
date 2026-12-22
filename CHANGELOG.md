# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Playoffs get a bracket view — 2026-12-20

The detail screen of a postseason game opens a bracket for the College Football Playoff, March Madness (men's and women's, one region at a time) and the NFL, NBA, NHL and MLB playoffs, from the round name at the bottom of the hero or from the top bar once you scroll. Drag the window over the round strip to see more rounds or more detail, and tap a matchup to open that game; seeds, byes, bowl names, series dots and starred favorite teams show up where they apply, and TBD slots fill in as teams advance. Closes #287.

## Every page on the site gets its own share card — 2026-12-20

Links to any page except the homepage now unfurl with a card showing that page's title in its own language, drawn at build time with Satori and resvg on the site's glow and saved as JPEG, because the grain makes PNGs twenty times larger. Satori turns off `textWrap: balance` for text with an inline element in it, and the orange period is one, so the build balances lines itself by measuring with resvg; cards are cached in `node_modules/.astro/share-cards` by title, locale and renderer, so only a cold build pays the minute it takes to render all 480.

## A TV channel tab follows the channel to its next game — 2026-12-20

When a game on a TV network ends, its tab moves to that network's next game if it's live or starts within two hours, before the "When a game finishes" setting gets a say, and it keeps following the channel through the rest of the day's lineup. A channel is any network our sources mark as TV, never a streaming service. When several regional games share a slot (an NFL Sunday on CBS), the tab waits for a pick from any of those games' tab pickers or the detail view's lineup, and one notification asks for it as the earlier game nears its end. Closes #283.
