---
name: review-i18n-contract
description: How to verify i18n in apps/extension during review: every user-facing string goes through i18n.t, keys live in locales/en.json, 12 locales ship, ui has its own defaultStrings guard
metadata:
  type: project
---

Updated 2026-12-06.

Every user-facing string in `apps/extension` goes through `i18n.t('<dotted.key>')` with the key defined in `apps/extension/locales/en.json` (nested JSON, dotted access) and mirrored across all 12 shipped locales. `apps/extension/.wxt/i18n/structure.d.ts` is generated and lists every valid key with its substitution count.

**Why:** 12 locales ship, and untranslated literals show up as English next to translated text, most visibly in `fr`, `ja`, `zh_CN`, `zh_TW` (`gameCard.live` is "EN DIRECT" / "ライブ" / "直播").

**How to apply:**
- Extract dotted string literals from changed components and diff them against a flattened `locales/en.json` (catches typo'd keys). Then grep changed files for bare English literals in JSX text, `title=` and `aria-label=`; the key check can't see those. Numeric substitution arrays (`i18n.t('x.step', [1, 8])`) are the established pattern: don't flag them. `PowerScore` (and `Standby Stream`, `ArenaSwap`) are untranslated in every locale, so hardcoding them is harmless.
- `i18n.t(plainMessageKey variable)` costs ~12 s of tsc per call; use `translate` from `settingsCatalog`.
- **`packages/ui` has its own key guard:** `packages/ui/tests/defaultStrings.test.ts` scans every `t(...)` in ui src and FAILS when the first argument holds no quoted dotted-key literal (ternaries of literals are fine). An "index into a key table" refactor (`t(keys[i]!)`) breaks jest and drops the keys from the `components/defaultStrings.ts` fallback check (caught 2026-10-29 on the baseDiamond bitmask change; reverted). Run that file whenever a ui `t()` call moves.
- **`pt_PT.json` spelling:** modern post-Agreement forms ("Ativa", "atualização", "direto"; `gameCard.live` is `EM DIRETO`). Do not flag "Ativado"/"Atualiza". Re-grep `git show HEAD:apps/extension/locales/pt_PT.json` before raising spelling.
- **Filipino and Italian often keep English** (fil: "Scoring mode", "Fantasy roster", "Settings file"; it: "On"/"Off"). A same-as-English check flags them; they read as loanword choices. Check `.agents/agents/i18n-polyglot-translator/reference/` (`register-and-brand-terms.md`) before calling one a miss.
- Locale files are CRLF + tabs and end in CRLF; `fr_FR`/`fr_CA` are not valid extension locale codes (see the translator's `locale-mechanics.md`).

Related: [[review-popup-failure-map]]
