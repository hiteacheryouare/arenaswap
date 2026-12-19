---
name: project-core-verification-risks
description: Where the ESPN parsing layer (packages/sideline) can fail quietly - drift reads as an off-season, and the strict/tolerant field split is inconsistent
metadata:
  type: project
---

Corrected 2026-12-06: the ESPN schemas and fetchers live in `packages/sideline` (`src/espnSchemas.ts`, `src/apiClient.ts`, `src/scoreboardEvent.ts`), not `packages/core`.

The dangerous failures here are *quiet* ones, and they share one root: a drifted league and a league in its off-season look identical upstream.

- `parseScoreboard` salvages row by row: a bad event is dropped and counted (`droppedEvents`), not thrown.
- **Fixed:** when a league drops events and keeps none, `apiClient.ts` throws `LeagueFetchError`, so `fetchGamesWithLeagueLogos` reports it in `shedLeagues` instead of returning a clean zero-game fetch. The background worker then keeps the last good slate for shed leagues (`keepRefusedLeagues`) and warns if the whole slate is shed.
- The only trace of partial drift is a `logWarn` that fires once per change in the dropped count (`src/dropWarnings.ts`), and the logger is silent under `NODE_ENV=test`.
- **Fixed:** an unknown `status.type.state` no longer vanishes. `parseStatus` in `scoreboardEvent.ts` logs once per unknown string and falls back to the `completed` flag, then to `period > 0` (`in`) or `pre`. A missing or blank state still returns `undefined` and drops the game.

**Strict/tolerant split (check before assuming a field is safe):**
- `espnNumericText` (string or number, coerced to string) covers ids, scores, jerseys, `displayValue`, group ids.
- A bare `z.number()` rejects a quoted value and drops the whole game: `period`, `attendance`, `down`, `distance`, `yardLine`, `temperature`, `shootoutScore`.
- Two asymmetries worth fixing if Ryan ever asks: `shootoutScore` is strict while `score` beside it is tolerant, and the teams endpoint declares `id` as `z.string()` while the scoreboard's competitor `id` accepts both.
- `z.optional()` means "may be absent", not "may be null": a `null` score fails the competitor even though the reader was written to cope with a missing one.

Related: [[feedback-coverage-setup]]
