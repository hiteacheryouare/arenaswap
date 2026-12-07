# Popup Geometry and View Failure Map

Verified 2026-12-06 unless marked. Shared styles live in `packages/ui/src` (`_popup.scss`, `_gameCard.scss`, `_gameDetail.scss`, `_theme.scss`, `_motion.scss`); popup-only styles in `apps/extension/assets/{bootstrap,global}.scss`.

## Geometry

- `.popup-container` (`packages/ui/src/_popup.scss`) is the 320 x 560 frame AND the scroll container (`padding: 0.75rem; overflow-x: hidden; overflow-y: auto`). `.popup-root` does not scroll. Sticky headers and `IntersectionObserver({ root })` in the detail view depend on `.popup-container`. The docs site shows the popup at this same size on purpose ("a popup drawn larger than the popup is a different popup").
- A card in the real popup is ~289 px outer and ~263 px inside (a comment near the top of `apps/extension/assets/bootstrap.scss`), not 320. A Cypress spec that mounts a card in a 320 px wrapper gives text ~30 px more room than the popup, so "fits on one line in every locale" checks overstate the margin. Measured 2026-10-09 at the real width: the Filipino stale line (0.6rem DM Sans) is 260 of 263 px. Re-measure at 289 px outer before trusting a fit test.
- Hardcoded pixel geometry derived from the fixed box is fragile vertically: a longer translated title wraps and pushes everything below it. The width is safe. Still present in `walkthroughStepPowerScore.tsx`: the bloom origin is `containerCenterX = 160`, `containerCenterY = 181` plus the dot offset. Prefer `getBoundingClientRect()` on the anchor element.
- Fonts: the popup sets DM Sans on every element via the reboot, so wrapped Geist score text falls back unless Geist is set on the inner element.

## Duration coupling (JS state machine vs CSS keyframes)

- A JS state machine driving a CSS animation by `setTimeout` desyncs silently if only one side is edited. Current instance: `walkthroughStepPowerScore.tsx` `BLOOM_IN_DURATION = 450` / `BLOOM_OUT_DURATION = 400` against `.ps-bloom-overlay` animations in `apps/extension/assets/global.scss` (which now use `m.$motion-slow`).
- `packages/ui/tests/motionParity.test.ts` is the in-repo pattern for a regex parity test between SCSS and TS: copy it for any new pair. The open-reveal pair is covered in `card-reveal-and-motion.md`.

## Walkthrough overlay (re-check before relying on it)

`.ps-bloom-overlay` is `position: absolute; inset: 0; z-index: 100` with `onClick` advancing the tour, inside the same `.popup-container` that holds the progress dots and the Back/Next row. Reviewed 2026-10 as a product bug (Back moves the user forward ~600 ms after arrival on signal sub-steps; a second tap inside the 400 ms shrink re-issues the same target). The component still renders it this way and `walkthroughView.cy.tsx` now clicks the overlay on purpose, so the behaviour may be intended: ask Ryan before reporting it again. Never paper over a real overlap with `{ force: true }`.

## View-specific traps

- Mock/demo components that hand-copy game-card markup instead of rendering `packages/ui/src/components/liveGameCard.tsx` drift (labels, layout). Hand-built card copies exist in the onboarding walkthrough (`walkthroughStepTabAssign/AutoSwitch/GameDetail.tsx`) and drift whenever the real card changes. Prefer rendering the real component, as the site demos do.
- Detail hero (`.gd-hero-live` in `apps/extension/assets/bootstrap.scss`) is a flat grid: `.game-detail-period` is a SIBLING of `.game-detail-center`, so `color: inherit` on it falls through to the body colour (near-black in light theme). Look for same-specificity rules later in the block that undo an earlier one.
- Direct readers of `team.color` (not via `resolveTeamColorPair`): scoreConfettiHelpers, favoriteScoreFlash, seriesDots (inline dot colour on the dark hero), the mainView popup glow. Any change to how core normalises colours reaches all of them. Crest-sampled colours (PR #216) flow through `resolveTeamColorPair`, including the clash switch (`cachedLogoSwitchColor`).
- Memoised chart options in `gameDetailView` key on `game`, so a colour change that doesn't create a new `game` object (module caches like `logoSwitchColor`) leaves charts stale while non-memoised legends update. Conversely, `game` is a new object on every `SCORES_UPDATED`, so chart memos listing it rebuild at broadcast cadence anyway; "keep array identity so the chart doesn't redraw" guards save nothing while `game` is in the deps.
- `detailTabs.tsx`: Bootstrap owns the active classes after first render. A tab that disappears while the strip stays mounted leaves NOTHING active (blank body). Real-data game swaps are safe because the `useSummaryData` reset empties standings/box/matchup in one commit so `tabbed` drops false and the strip unmounts; the demo path re-sets standings synchronously so `tabbed` stays true. The pre-game Matchup tab uses `Fragment key={isPreGame}`. Any new conditional tab needs the same thinking. With the 60 s summary refresh, a sparse answer can bounce a reader to Overview unless it keeps the previous value (as the win-probability line does).
- `useSummaryData.ts` casts rather than validates, but every read is guarded (`parseTeamRecords` optional-chains, `Array.isArray` checks, `!r.ok` throws, win-probability length-checked with `?? 0.5`, the whole chain under `.catch`). Stale answers are dropped by a per-effect `cancelled` flag plus a request sequence id. Don't open a generic "unvalidated boundary" finding without naming an unguarded hop. Its `mockSeriesMap`/`mockRecordsMap` cover exactly the 15 ids `mockGames.ts` defines.
- A root `ErrorBoundary` (`apps/extension/entrypoints/popup/errorBoundary.tsx`, used by `main.jsx`) turns a render throw into a crash screen, so an unguarded access is user-visible degradation rather than a silent white screen.
- `ludicrousSpeedOverlay` is now mounted by `cypress/component/gameList/ludicrousSpeed.cy.tsx` and `ludicrousContainment.cy.tsx` (the old note that `cypress.config.ts` stubs it out is gone). Its ~50 s scripted timeline is still best reviewed by reading plus a rendered frame check.
- Tricode type metrics (measured with fontTools against `apps/extension/public/fonts/DMSans.woff2` at `wght=700`): at the poster's 3.4rem (54.4 px) with 0.02em tracking, 3 letters are 105–113 px, 4 letters 156–160 px (ARMY 159.9, NAVY 155.6, MNST 157.6), 5 letters 177–205 px (UCONN 204.8). The poster's two tricode boxes are 8rem wide with centres 148 px apart on a 296 px card, so more than ~4 letters collide at the seam. `Team.abbreviation` is passed through from ESPN with no length cap; give any fixed-size type drawn from it a length budget.
- Calendar-day math in the popup uses the viewer's timezone (`setHours(0,0,0,0)`), not the venue's, so "days since last game" misreads for non-US viewers.

## Two hosts for the detail view

`GameDetailView` mounts in the popup (unmounts on close) and in the Guide tab's drawer (`entrypoints/guide/app.tsx`), a long-lived page that sits hidden in the tab strip. "It stops when the popup closes" is false for the Guide. Facts as of 2026-12-06:
- The Guide now listens to `visibilitychange` (`guide/app.tsx`), unlike the popup. `useBasketballSituation` polling lacks the `document.hidden` skip that `useSummaryData` has (unverified since 2026-10).
- Nothing in `entrypoints/` or `utils/` listens to `storage.onChanged`, so popup-side setting changes don't reach an open Guide, and any new pref the Guide reads inherits that staleness (the Guide reads prefs once in its load effect).
- The drawer's `GameDetailView` has no `key`, so switching games reuses the instance: refs like `previousScoreline`, scroll offset and Bootstrap's active tab carry over. Props the popup passes but the Guide omits fall back to no-op defaults (`onToggleFavoriteTeam`), leaving live-looking dead buttons.
- The drawer's `onAnimationEnd` sees bubbled child animations: check `target === currentTarget` on any new exit-animation gate.
- Detail charts init ECharts at mount size; a chart mounted in a `display:none` tab pane gets 0 x 0 and only a window resize repairs it.
