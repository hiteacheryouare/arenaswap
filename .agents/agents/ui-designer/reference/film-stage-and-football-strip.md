# Film Stage and Football Strip

## Ad-film stage (`apps/film/stage`; renderer in `apps/film/render`; README `apps/film/README.md`)

Traced in the 2026-10-06 review of the arrow-to-dot rework, re-checked 2026-12-06 where noted. Ryan catches problems a few frames long, so timing seams matter.

- Renders are isolated: `render/render.ts` launches a fresh Chrome and calls `Page.navigate` once per cut + format + locale (`film/index.html?cut=…&format=…&locale=…`), and the frame loop runs 0..lastFrame in order, `--stills` included. Module-level caches in shot files are safe for renders and only go stale if someone scrubs `film.frame(n)` by hand in a dev page. (The caches named in 2026-10 (`lastStops`, `liveDots`) no longer exist under those names; the principle stands.)
- Frame order: `host.tick(t)` runs popup actions first, then draw, then overlay measure, then draw again. An action at `t` is already applied when that frame's overlay is measured; actions that return false are retried every frame.
- An unplaced popup sits at translate(0,0), scale 1, opacity 0, and `measure.inPopup` still returns a box for it, in the wrong place. Any overlay that measures a popup must do it while some shot is placing it.
- Orange-card seam: the card closes using `cardTiming` (`swell/open/close`, `apps/film/stage/timing.ts`; `shots/card.tsx` eases the dot radius out over the last `closeSeconds`). The next shot has to be mounted before the close completes, because any shrink uncovers the farthest corner at once. In 2026-10, cut15 got this right while cut30/cut60 started the next shot at the bar line, about 9 frames late. Re-check every cut retime against the card's close time.
- `BrowserWindow`/`Desk` uses CSS `zoom` (`windowZoom` 1.32 landscape / 1.12 portrait in `shots/desk.tsx`). Callers divide left/top by zoom, so a raw `translateY(px)` on a Desk is multiplied by the zoom.
- There is no validator for cuts (clock monotonicity, supers inside shots): check by hand. `npx tsc --noEmit -p apps/film/tsconfig.json` is pure and quick.
- The film never checks background state against the popup's session state: `standbyStreamTabId` lives in session storage only, and `suggestTabAssignments` excludes it (`apps/extension/utils/tabSuggestions.ts`). Film state is injected in `stage/popup/popupHost.ts` and `stage/data/slate.ts`.
- The film's data is a recorded Saturday (2026-10-03) replayed through the shipped engine; the README states nothing on screen is mocked up. Keep it that way.
- Animation gotcha: an animation that writes `transform` discards any centring transform the element relied on.

## Football field strip (`packages/ui/src/components/footballField.ts`, `footballFieldStrip.tsx`)

The strip's viewBox is `0 0 120 30`. A real field is 120 x 53⅓ yards, so the cross-field axis is compressed by k = 30 / 53.333 = 0.5625 while the long axis stays 1 unit = 1 yard. Multiply every cross-field measurement by 0.5625; down-field measurements are already in units. At 289 x 75 px: 2.408 px per x-unit, 2.5 px per y-unit (near square, so a `non-scaling-stroke` hairline reads the same both ways).

What survives at 289 x 75 px (computed, not estimated):

| Marking | Rendered size |
|---|---|
| 5-yard line spacing | 12.0 px |
| End zone | 24.1 px |
| NCAA hash row separation | 18.8 px |
| NFL hash row separation | 8.7 px |
| Painted number height | 2.8 px |
| Two-digit number width | 8.0 px |
| Arrow | 2.3 x 0.7 px |
| Hash mark | 1.6 x 0.16 px |
| Yard line width (4 in) | 0.27 px |

- Every real line width is sub-pixel, so widths must come from `vector-effect: non-scaling-stroke` and relative weight, never from true scale. Painted numbers, arrows and individual hash marks can't be drawn to scale (noise): draw numbers oversized or not at all, and render hash rows as a ROW, not countable marks.
- NFL hashes (8.7 px apart) read as one thick centre line; NCAA hashes (18.8 px) read as two rows. If the strip draws hashes, that difference is visible and worth honouring (`leagueConfigs` already distinguishes `nfl` from `ncaaf`).
- Conventions to borrow: yellow = line to gain, blue = line of scrimmage (Sportvision); the ball spot is a football silhouette, not a dot (a circle collides with every other round marker); the drive is a bar proportional to yards gained. Mowing bands run across the field in 5-yard steps (a single 10-yard band across midfield on real fields). Don't mimic TV scorebugs: they carry no field strip.
- Rulebook dimensions and the ESPN states that decide whether to draw at all are in the analyst's `espn-football-feed.md`; the draw gate is `isFootballSituation` in `footballField.ts`.
