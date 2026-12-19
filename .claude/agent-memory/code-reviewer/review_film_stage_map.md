---
name: review-film-stage-map
description: apps/film ad-film stage: how renders isolate state, which timing seams break (card close vs next shot), CSS zoom vs transform in Desk, and what is safe to ignore
metadata:
  type: project
---

Updated 2026-12-06 (see `.agents/agents/ui-designer/reference/film-stage-and-football-strip.md`). Facts that took tracing to establish; Ryan catches problems a few frames long.

- **Module-level caches in shot files are safe for renders.** `apps/film/render/render.ts` launches a fresh Chrome and calls `Page.navigate` once per cut + format + locale, and the frame loop always runs 0..lastFrame in order (`--stills` too). A cache only goes stale if someone scrubs `film.frame(n)` by hand in a dev page.
- **Frame order:** `host.tick(t)` runs popup actions first, then draw, then overlay measure, then draw again. Actions that return false are retried every frame.
- **An unplaced popup sits at translate(0,0), scale 1, opacity 0**, and `measure.inPopup` still returns a box for it, in the wrong place. Measure only while some shot is placing it.
- **Card seam:** the card closes via `cardTiming` (`apps/film/stage/timing.ts`; `shots/card.tsx`). The next shot must be mounted before the close completes, because any shrink uncovers the farthest corner at once. In 2026-10 cut15 was right and cut30/cut60 started the next shot ~9 frames late; re-check on any retime.
- **`Desk` uses CSS `zoom`** (`windowZoom` 1.32 landscape / 1.12 portrait in `shots/desk.tsx`): a raw `translateY(px)` on a Desk is multiplied by the zoom.
- No validator for cuts (clock monotonicity, supers inside shots): check by hand. `npx tsc --noEmit -p apps/film/tsconfig.json` is pure and quick.
- The film never checks background state against the popup's session state: `standbyStreamTabId` lives in session storage only and `suggestTabAssignments` excludes it (`apps/extension/utils/tabSuggestions.ts`).
- An animation that writes `transform` discards any centring transform the element relied on.

**How to apply:** for any cut retime, check every shot after a card against the card's close time, and that every overlay's measured popup is placed at that moment.
