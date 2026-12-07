# Locale Mechanics

Verified against the tree 2026-12-06.

## The 12 locales

- Extension: `apps/extension/locales/{en,de,es,fil,fr,it,ja,ko,pt_BR,pt_PT,zh_CN,zh_TW}.json` (underscore codes).
- Docs site: `apps/docs/src/i18n/strings/{en,de,es,fil,fr,it,ja,ko,pt-BR,pt-PT,zh-CN,zh-TW}.json` (BCP-47 hyphens). Don't mix the two file sets.
- Locale codes come from a fixed allowlist: `SUPPORTED_LOCALES` in `node_modules/@wxt-dev/i18n/dist/build-*.mjs`. It has `es_419`, `pt_BR/pt_PT`, `zh_CN/zh_TW`, `en_*`. It does NOT have `fr_FR` or `fr_CA`.
- WXT only warns on an unsupported code, still builds, and the locale silently falls back to `en`. A `fr_FR`/`fr_CA` split was tried 2026-08-15 and reverted. There is one `fr.json` (France-neutral).
- If Quebec French is ever wanted, it must be a runtime override keyed on `navigator.language === 'fr-CA'`, not a locale file. ~17 strings diverge; see `terminology-by-locale.md`.
- Filipino is `fil`, not `tl`.

## File format

- Tab indentation, CRLF, existing key order, valid JSON. All 12 end in CRLF now (including `en.json`).
- `json.dump` with defaults destroys this. Safe recipes:
  - `json.loads(object_pairs_hook=OrderedDict)` then `json.dumps(ensure_ascii=False, indent='\t')`, then `\n` → `\r\n`. Round-trips losslessly for clean insertions.
  - For edits to existing values: read raw bytes, `bytes.replace(old, new)`, assert the expected occurrence count first, re-check CRLF count, bare-LF count, trailing newline and `json.loads` after.
- The Edit tool's exact-string match often fails on these files (invisible tab/CRLF handling). Use the byte-level recipe.
- After writing, verify: key order and key set equal `en.json` at every leaf, placeholder tokens (`{named}`, `$1`) equal per leaf, `git diff --stat` shows only the lines you meant to touch.
- Both placeholder styles are valid: positional `$1/$2` and named `{team}`. Plural keys are objects `{"1": "...", "n": "$1 ..."}`; the runtime indexes by count.
- Keys with a dot are resolved by `key.replaceAll('.', '_')`; nested keys are fine.
- A flattening audit script that does not treat plural objects as leaves reports false "missing key" errors.

## Plural-object shape per locale

`{"1": "<singular>", "n": "$1 <plural>"}`.

- de/es/fr/it/pt_BR/pt_PT: ordinary noun agreement (`Tag/Tage`, `día/días`, `jour/jours`, `giorno/giorni`, `dia/dias`).
- fil: `n` inserts the linker `na` between `$1` and the noun (`$1 na araw`); singular has none (`1 araw`).
- ja/ko: counter with no space (`1日`/`$1日`, `1일`/`$1일`).
- zh_CN/zh_TW: counter with a space (`1 天`/`$1 天`).
- Translate singular and plural nouns normally first, then apply the mechanical rule.

## CJK punctuation and spacing

- ja, zh_CN, zh_TW: full-width `！ ？ 。`, never ASCII.
- ko: half-width ASCII `!` `.` always.
- Placeholder spacing:
  - ja: no space between Japanese text and `{x}`/`$1`.
  - zh_CN/zh_TW: space between Han and a Latin placeholder (`将 {label} 上移`, `第 $1 步，共 $2 步`). Omit when the placeholder abuts full-width punctuation.
  - ko: no space before a particle or counter (`{days}일`, `{venue}로`); a space before an independent word (`{label} 위로 이동`).
- Korean orthography wants a space between Latin brand words and Hangul (`PowerScore 시그널`).
- ko: don't attach 을/를 or 과/와 straight to a `{tab}` placeholder; the final sound is unknown.
- `groupForTeam` ("{group} — {team}") keeps the Latin em dash in CJK; both placeholders are Latin-script ESPN values.
- Ellipsis: ja full-width `…`; ko half-width `…`; zh double `……`.
- zh `reason*` keys keep no space around placeholders. Exception: `fantasyPlayersInGame`, which mirrors "您的 1 名球员".

## Width tests that gate translations

Locale JSONs are imported by several Cypress specs that measure rendered text. Several specs carry the same hand-built `locales = { de, en, es, fil, fr, it: itLocale, … }` map, so a new locale must be added to each.

- Import Italian as `itLocale`, never `it`. A bare `it` import shadows Mocha's `it()` and the whole file dies.
- `apps/extension/cypress/component/detail/gameInfoPanel.cy.tsx` "fits every locale label in the label column": `infoWatch/infoVenue/infoWeather/infoLine` render in `.game-info-label` (`width: 2.9rem`, `font-size: 0.58rem`, 46.4px) and must not wrap.
  - Measured 2026-08: 2-char CJK 18.45 ✓, `Handicap` 42.63 ✓, `スプレッド` 45.62 ✓ (barely), `Pronóstico` 48.38 ✗, `Übertragung` 57.34 ✗, `Transmissão` 56.43 ✗, `Onde assistir` 59.24 ✗.
  - So de uses `Sender`, pt_BR `Assistir`.
- `apps/extension/cypress/component/detail/pregameDetail.cy.tsx` "keeps every locale heading on one line in the card": `getReady*` headings are `.gd-setup-heading` (0.62rem bold, 278px usable, about 54 Latin chars).
- `dueUpPanel.cy.tsx` has the same one-line heading check.
- A card in the real popup is ~289px outer / ~263px inside, not 320px. A fit test mounted in a 320px wrapper overstates the margin by ~30px. The Filipino stale line (0.6rem DM Sans) measured 260 of 263px.
- Box-score line-score columns are ~26px at 0.6rem: two CJK glyphs (~18px) fit, three (~27px) don't. No spec measures that header row.
- Tab labels in `detailTabs` (three tabs sharing 320px, bold 0.64rem, ~100px each): benchmark against `box.heading` ("Boxscore" / "ボックススコア").
- Select options in settings render ~296px wide (`form-select-sm`).
- To measure a candidate: mount in a scratch Cypress spec, clone the node into an auto-width absolutely-positioned probe, compare `getBoundingClientRect().width`. Include a deliberately over-long control string to prove the probe can detect overflow.

## Keyword (`setup.keywords*`) fields

- These are search aliases, not copy. Strip accents/diacritics (`unita`, not `unità`), since matching uses `normalize('NFD')` + diacritic strip (`apps/extension/utils/searchText.ts`).
- German `ß` does NOT decompose under NFD. Keep both spellings (`fussball, fußball`). ä/ö/ü need no duplicate.
- A keyword must not steal traffic from a differently-labeled setting. pt_BR `viradas` was removed from Lead Changes because `Virada` is the Comeback label.
- Re-apply earlier single-string rulings to every new list touching the same concept. ja `ライン` is banned for betting (reads as the LINE app) and was removed from `keywordsBetting`.
- Some overlaps are fine and were flagged only: ja `待機` in cooldown and standby, `逆転` in lead changes and comeback.

## Marketing files (`apps/extension/marketing/<locale>/`)

- Per locale: `name_long.txt`, `short_summary_chrome.txt`, `short_summary_edge_ff.txt`, `desc_long.md`. `kwords.txt` and `justifications/` stay English-only (keyword research is locale-specific work; reviewers read English).
- Limits are code points, not bytes: `name_long.txt` ≤ 75, `short_summary_chrome.txt` ≤ 132. Count with Python `len()` on decoded text; `wc -c` badly overstates CJK.
- `desc_long.md` shape is identical across locales (same rule lines, one emoji per sport, same line count).
- League names and modifiers ("NCAA Men's", "Olympic Women's Ice Hockey", "March Madness") stay Latin in every locale. Only the sport category headings translate (mirror `sport.*`).
- Reuse each locale's existing toggle/closing phrasing from the locale JSON instead of translating the English fresh.
- "football" is ambiguous in fr/es/it/pt: keep "football américain" (etc.) for American football; never let the qualifier drop, and never let the bare word sit in a list where it would read as soccer.
- German passive plus separable verb: read the sentence back as German, not just against the English. ("Die Stummschaltung des richtigen Tabs wird aufgehoben" is right; "wird stummgeschaltet aufgehoben" is a bug that shipped once.)
- Manifest name: the real Chrome cap is 75 chars. The English manifest name is not localized yet (`__MSG_name__` plumbing is unbuilt).
- Release notes: `releases/<locale>/<x.y.z>.md` with a `sourceHash`; `apps/docs/tests/translations.test.ts` fails on stale or missing ones. Per the `arenaswap-release` skill, translate on `dev` only.

## Docs-site strings (`apps/docs/src/i18n/strings/*.json`)

- Source of truth `en.json`. `cd apps/docs && npm run build` throws on any key or array-length mismatch against `en.json`; use that as the authority.
- `ui.*` and top-level `sport.*` keys are copy-only: copy the extension locale's value verbatim, never re-translate. The docs `ui.sensitivity.label` English ("Sensitivity") has drifted from the extension's "Switch sensitivity"; translations still carry the extension's value.
- Settings-band item names (`home.settings.items[].name`) also pull from extension keys (`gameBoost.heading`, `favoriteTeamBonus.label`, `cooldown.label`, `switchDelay.label`, `sensitivity.label`).
- `powerscore.heroTagline*` puzzle: `heroTaglinePrefix` + rotating league token + `heroTaglineSuffix` must read as one sentence; at rest `heroRestingToken` + `heroRestingSuffix` must read as one too. The token is always literally between prefix and the active suffix. Current solutions:

| locale | prefix | suffix | resting token | resting suffix |
|---|---|---|---|---|
| en | The Score Behind Every | ` Score.` | Score | `.` |
| de | Der Score hinter jedem | `-Spielstand.` | Score | `.` |
| es | El puntaje detrás de cada puntaje | `.` | del partido | `.` |
| fr/it/pt | "… de la" + TOKEN | `.` | partie / partita / partida | `.` |
| fil | Ang score sa likod ng bawat | ` score.` | score | `.` |
| ja, ko, zh | quantifier (あらゆる / 매 / 每一个) | noun-carrying suffix | `""` (empty on purpose) | same as suffix |

  - Rule: if the resting token differs in grammatical gender from what the rotating token's article implies, don't bake the article into the shared prefix. Put the whole article+noun in the resting token (es `del partido`).
  - Empty-string resting tokens in ja/ko/zh are deliberate, not bugs.
  - Table verified against the files 2026-12-06.
