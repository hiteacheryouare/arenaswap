# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Playoffs get a bracket view — 2026-12-20

The detail screen of a postseason game opens a bracket for the College Football Playoff, March Madness (men's and women's, one region at a time) and the NFL, NBA, NHL and MLB playoffs, from the round name at the bottom of the hero or from the top bar once you scroll. Drag the window over the round strip to see more rounds or more detail, and tap a matchup to open that game; seeds, byes, bowl names, series dots and starred favorite teams show up where they apply, and TBD slots fill in as teams advance. Closes #287.

## A TV channel tab follows the channel to its next game — 2026-12-20

When a game on a TV network ends, its tab moves to that network's next game if it's live or starts within two hours, before the "When a game finishes" setting gets a say, and it keeps following the channel through the rest of the day's lineup. A channel is any network our sources mark as TV, never a streaming service. When several regional games share a slot (an NFL Sunday on CBS), the tab waits for a pick from any of those games' tab pickers or the detail view's lineup, and one notification asks for it as the earlier game nears its end. Closes #283.
