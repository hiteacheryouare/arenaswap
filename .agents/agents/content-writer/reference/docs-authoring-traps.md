# Docs authoring traps

Verified against the repo on 2026-12-06. Only facts a writer can't see from the page itself.

## Frontmatter and the content collection

- Docs articles live in `apps/docs/src/content/docs/<locale>/...` (English at the root of `docs/`, e.g. `docs/extension/*.mdx`; other locales in `docs/<locale>/...`). Releases live in `apps/docs/src/content/releases/`.
- `apps/docs/src/content.config.ts` declares `faq: z.array(z.object({ q, a })).optional()`.
- **An unquoted YAML plain scalar containing `: ` (colon-space) breaks `astro sync`.** Quote any `q` or `a` that contains one. `astro sync` runs as the first step of `apps/docs`'s `typecheck` script, so `npm run typecheck` in `apps/docs` is the real proof after touching `faq:` blocks.
- Cheap pre-check before running it: parse only the frontmatter block with `python3 -c "import yaml; yaml.safe_load(...)"`.

## Naming

- The feature is **"Demo mode"** (lowercase m) in prose and in UI references, matching `settings.demoMode` in `apps/extension/locales/en.json`. A release note capitalizing a feature name once is not a ruling. Localized docs follow their own locale string: `fil.json` ships "Demo Mode", so the Filipino pages are correct to capitalize it.
- "Standby Stream" stays capitalized (it is a named feature in every locale).
- "Tab Registry" is an internal term (AGENTS.md glossary). The product says "assign a tab" and "register a tab"; don't teach users the internal noun unless a UI surface starts showing it.

## Facts that bite

- **Sensitivity direction:** a higher sensitivity (level 7, "Ludicrous Speed") means a smaller PowerScore gap is enough to switch, so MORE switching. A switch that fails to fire points to low sensitivity, a long cooldown or a long delay. Sensitivity runs opposite to cooldown and delay: check any sentence that says "raise" or "high".
- **Check the code, not the changelog, for behavior.** CHANGELOG entries describe the state at the time of the change; a feature revised twice in a week is the likeliest to be misdescribed. Open the component's state-transition logic before describing how it behaves. When they disagree, describe the code and say nothing about the discrepancy.
- Cross-link by heading anchor: grep for `docs/powerscore/<page>/#` before renaming any heading, since pages link to each other by anchor.
- Link to the stable branch (`mega`) for GitHub source links, not `dev` (carried over from the old memory, not re-verified).
- Polling-speed claims: the real floor is `pollMinEagerMs = 12_000`, so "as often as every 12 seconds". The old "6 seconds" figure is wrong. Localized marketing files under `apps/extension/marketing/<locale>/` may still say 6 and need the translator handoff.

## Checks worth scripting

- Verify every numeric PowerScore example by running it: `packages/powerscore/dist/index.js` is a Rolldown bundle and imports fine under plain `node` (checked 2026-12-06; the old extensionless-import failure is gone). Run `npm run build` in `packages/powerscore` first if `dist` might be stale.

- Count words per sentence and check every `it`/`this`/`which` for its antecedent (a deliberate second pass catches 30+ word run-ons that read fine at speed).
