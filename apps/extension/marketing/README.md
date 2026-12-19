# Marketing copy

Store-listing copy for the browser extension, one directory per locale. English lives at the
top level of `marketing/`; every other shipped locale gets its own subdirectory named after the
locale code used in `apps/extension/locales/` (`de`, `es`, `fil`, `fr`, `it`, `ja`, `ko`, `pt_BR`,
`pt_PT`, `zh_CN`, `zh_TW`).

Each locale directory holds the same four files, under the same filenames as the English
originals:

| File | Feeds | Limit |
| --- | --- | --- |
| `name_long.txt` | Store listing title; a copy of `extName` in `apps/extension/locales/<locale>.json`, which is what every browser shows | 75 characters max, the manifest `name` cap |
| `short_summary_chrome.txt` | Chrome Web Store short description; a copy of `extDescription` in the same locale file | 132 characters max |
| `short_summary_edge_ff.txt` | Edge / Firefox short description | no hard cap; keep it near the English length (~200 characters) |
| `desc_long.md` | The full store description, all stores | 16,000 characters max |

`desc_long.md` uses `━━━` rule lines around section headings and one sport emoji per league
group. Every translation preserves the exact rule lines, emoji, section order and line breaks —
only the heading text and prose are translated. League names, abbreviations and streaming
service names are never translated (`NFL`, `NCAA`, `La Liga`, `ESPN+`, etc.), matching how the
extension itself renders them.

`name_long.txt` and `short_summary_chrome.txt` are hard Chrome Web Store limits — a submission
over either is rejected outright, not just truncated. Both are checked with a plain character
count (not bytes) before anything ships.

Every limit above is a count of **characters**, not bytes. A CJK title made of two-byte or
three-byte UTF-8 characters therefore has far more room under a 75- or 132-character cap than
its byte length suggests — don't reach for `wc -c` or a byte length when checking these; count
code points (e.g. Python's `len()` on a decoded string, not on raw bytes).

## What's deliberately English-only

- **`kwords.txt`** — the search-keyword list at the top level of `marketing/`. Keywords need
  locale-specific research (what people actually search for in that market and language), not a
  translation of the English list — a literal translation of "redzone" or "fantasy" doesn't
  carry the same search intent in, say, Japanese or Korean. This is future work, done per locale
  when someone sits down with that market's search data.
- **`justifications/`** — the permission-justification copy submitted to store reviewers. Chrome
  Web Store and the other stores review these in English regardless of the listing's locale, so
  translating them buys nothing and adds a maintenance burden every time a permission changes.

Neither directory is duplicated per locale.

## Photo credits

The screenshot pages in `apps/docs/src/pages/screenshots` use these photos from Wikimedia Commons, with the credit line printed inside each photo frame.

| File | Commons file | Author | License |
| --- | --- | --- | --- |
| `mets-walkoff.jpg` | [File:The Mets celebrate Carson Benge's walk-off hit, May 13, 2026 (001).jpg](https://commons.wikimedia.org/wiki/File:The_Mets_celebrate_Carson_Benge%27s_walk-off_hit,_May_13,_2026_(001).jpg) | D. Benjamin Miller | CC0 |
| `nfl-madrid.jpg` | [File:2026 NFL Madrid Game 2.jpg](https://commons.wikimedia.org/wiki/File:2026_NFL_Madrid_Game_2.jpg) | Badefa | CC0 |
| `nwsl-final.jpg` | [File:Washington Spirit v. Kansas City Current Championship (55668164807).jpg](https://commons.wikimedia.org/wiki/File:Washington_Spirit_v._Kansas_City_Current_Championship_(55668164807).jpg) | Maryland GovPics | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `natty.jpg` | [File:MGC Final2-Uconn-UM 2026 2221.jpg](https://commons.wikimedia.org/wiki/File:MGC_Final2-Uconn-UM_2026_2221.jpg) | MGoBlog | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `final-four.jpg` | [File:MGC FF4-V-Zona 2026 0079.jpg](https://commons.wikimedia.org/wiki/File:MGC_FF4-V-Zona_2026_0079.jpg) | MGoBlog | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
