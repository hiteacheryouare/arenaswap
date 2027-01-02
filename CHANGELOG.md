# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## DVR has its own section, and only offers games it can play — 2027-01-01

Upcoming and finished games now keep DVR in its own section, like live ones, and an upcoming game says DVR is on and starts when the game does. Play DVR only appears once the background worker has confirmed it can put the game back together. Starting or playing a game the worker forgot while it was asleep now looks the game up again instead of doing nothing.

## DVR follows your video, in a tab or in Multiview — 2027-01-01

Pause, rewind, skip or sit through an ad, and a DVR game's score stays matched to the video in its tab, once you've allowed site access from the DVR guide or the new Follow the video setting. DVR games can now join Multiview too: a box in Chrome and Edge is a second copy of the page, so it is moved to your place first, leads from then on, and hands the place back to the tab, and a game whose site won't allow that stays out. The video's address is never stored, only its length, which is also how a reloaded page finds its place again.

## Play a finished game back on DVR — 2027-01-01

Press Play DVR on a finished game, set the clock to match your screen once, and its score and PowerScore unfold as you watch, in the same list as live games and in the running for switches if it has a tab. The position is stored as "this point in the game at this real time" instead of being counted, so the background worker can stop and restart without losing it. The tape is the one recorded while DVR was on, or is rebuilt from the play-by-play on the spot, and overtime is never offered as a choice until you reach it.

## Start DVR on a game you can't watch live — 2027-01-01

Start DVR, on a game's screen before or during play, withholds its score in the background worker, takes the game out of switching and Multiview, and keeps it in the list for 14 days after it ends. Leagues whose play-by-play can't be turned back into a game are recorded to IndexedDB as they're polled; the other six need no recording. Finished games ArenaSwap never saw are now rebuilt and rated too, one every 30 seconds so our sources aren't flooded.

## Hide final scores, and rate finished games — 2027-01-01

Finished games now carry a PowerScore for the whole game: the average over the most exciting tenth, with later moments counting up to three times as much. The new DVR settings page has Hide final scores, off by default, which sorts finished games by that PowerScore and withholds the result in the background worker, so the popup, Guide and bracket never receive it. Keep finished games moved there from Display.

## Record a session and export it — 2027-01-01

The hidden debug panel has a "Record this session" switch, off by default, and an "Export session" link that saves the recording, the debug state and stored settings as one `.jsonl.gz` file. `powerscore:replay` and `powerscore:breaks` read it like any other recording. Web addresses are cut to the site name, and private windows and the boss button page are left out.

## One state for everything the game summary returns — 2027-01-01

`useSummaryData` now keeps its eleven values in one object that starts from and resets to `emptySummary`, so a new value cannot be left over from the previous game because someone forgot to clear it.

## Detail page tabs hold their own content — 2027-01-01

Each tab on the detail page is now one entry with its label, when it shows and what it draws, replacing a tab list and a separate chain of conditions that had to agree.

## The tour is a list of steps — 2027-01-01

The walkthrough's nine steps are now one list in `walkthroughView.tsx`, and each step is told its number instead of spelling it out. Adding or moving a step is one line, and the step markers follow.

## Settings pages share two callbacks — 2027-01-01

Every settings control now calls `onTogglePref` or `onSetPref` with the preference it changes, instead of having its own callback threaded from the popup through each page. Controls that do more than store a value, such as Multiview's permission request, keep their own.

## One list for every on/off setting — 2027-01-01

The plain on/off preferences and their defaults now live in `switchPrefs.ts`, and the type, the defaults and the check on saved settings all read that list. Saved settings load exactly as before. `groupByLeague` keeps its exception: off for a new install, on for anyone whose saved settings predate it.

## One catalog for every decoration — 2027-01-01

Snow, lights, bunting, bowl games and the rest are now entries in `decorationCatalog.tsx`, each holding its own condition, switch and drawing, and the detail screen draws whatever the list returns. Nothing looks or behaves differently. The order of the list decides which decoration wins when two want the same spot.

## The homepage says Multiview works best in Chrome and Edge — 2026-12-31

The note under the Multiview section now reads "Works best in Chrome and Edge." in all 12 locales, in place of the line about Firefox opening paid TV as tiled windows. Firefox support is unchanged, and the docs still explain the tiling.
