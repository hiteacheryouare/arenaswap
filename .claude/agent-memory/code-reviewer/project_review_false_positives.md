---
name: project-review-false-positives
description: ArenaSwap patterns that look like bugs on first read but are correct or pre-existing: i18n substitution, lowercase JSX helpers, packages/ui shims, slider step fallbacks, turbo outputs
metadata:
  type: project
---

These things repeatedly get flagged (by Copilot and by fresh reviewers) and are not bugs. Verified against library source, not assumed. Tailwind items were dropped 2026-12-06 (no Tailwind remains in the repo).

**1. i18n substitution: `{name}` placeholders and plural objects are both valid.**
`apps/extension/locales/*.json` mixes positional `$1/$2` and named `{team}/{max}/{label}`. `@wxt-dev/i18n` supports named substitutions via `applyNamedSubstitutions` (`/\{([A-Za-z0-9_]+)\}/g`), so `t('key', { team: 'BOS' })` is a supported overload. Plural keys are objects (`powerScore.favoriteTeamsInMatchup: {"1": "...", "n": "$1 ..."}`); the build joins them with `" | "` and the runtime indexes by count, so `t(key, someNumber)` is correct. Nested keys work (`key.replaceAll('.', '_')`).
**Why:** a naive audit that flattens the locale JSON reports plural keys as "missing" and named placeholders as "never substituted".
**How to apply:** flatten AND treat plural objects as leaves before reporting a missing key.

**2. Lowercase function names that return JSX are house style.**
`.github/CONTRIBUTING.md` mandates camelCase for identifiers and files, which collides with React's capitalisation rule: `gameSection` / `leagueRows` helpers return JSX. Safe when the JSX call site uses a capitalised identifier or the helper calls no hooks. Hook-calling exports in `packages/ui/src/components/gameCardShared.tsx` are PascalCase and used as JSX (`TeamColumn`, `OddsProvider`, `CardDetailsButton`). The residual risk is latent: some camelCase helpers are invoked conditionally (`cond && gameSection(...)`), so adding a hook to one later would vary the hook count per render. Flag it only if a hook is actually added, and grep call sites first.
On the `gc2TeamLogo` Copilot finding: it was real (added `45f3ef2`, 2026-05-31, lowercase + hook) and is already fixed (`d196b56`, 2026-06-13). On a 100+ commit branch, date-check a stale bot finding with `git log -S'<symbol>' --all`: "not at HEAD" and "never existed" are different conclusions.

**3. `packages/ui` is not a duplicate of the popup components.**
Files like `apps/extension/entrypoints/popup/components/gameCardShared.tsx` are one-line re-export shims; `packages/ui` source is what ships. A few (`liveGameCard`, `preGameCard`, `gameCardTypes`) are thin wrappers adding extension-only props. Don't open a "duplicated logic has diverged" finding without checking whether the extension-side file is a shim. Do still review `packages/ui` as shipping popup code.

**4. The cooldown / switch-delay sliders' off-step fallback is pre-existing.**
`cooldownSlider` and `switchDelaySlider` map prefs onto a fixed `steps` array and fall back to a default index when the value is off-step; `normalizeUserPreferences` only clamps to `>= 0`. Unchanged since before the 2026-08 redesign, defaults (45, 0) are on-step. Don't open it against a diff that merely relabels those sliders; raise it once as a repo-level suggestion (snap in `normalizeUserPreferences`).

**5. `turbo.json` build outputs: check the PACKAGE-level config before calling `.output/**` undeclared.**
Root `build.outputs` is `["dist/**"]`; `apps/extension/turbo.json` (`extends: ["//"]`) overrides it per target (`.output/chrome-mv3/**`, firefox, the three `zip*` tasks). The scoping is deliberate (a shared `.output/**` would let one target's cache restore hand back another's build). `find apps packages -maxdepth 2 -name turbo.json` before reasoning about caching.

**6. Never grep for class names with `\bword\b`: the hyphen is a word boundary** (`\bgrow\b` matches `flex-grow-1`). Match whole tokens.
