# Football Field Strip

`packages/ui/src/components/footballField.ts`, `footballFieldStrip.tsx`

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
