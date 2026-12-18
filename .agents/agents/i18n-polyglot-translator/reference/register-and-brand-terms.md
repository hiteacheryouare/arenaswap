# Register, Brand Terms and Per-Locale Calibration

Verified against `apps/extension/locales/*.json` on 2026-12-06 unless marked.

## Brand terms

- `ArenaSwap`, `PowerScore`, `Standby Stream` are proper nouns: literal Latin in all 12 locales, never translated, never lowercased into a common noun, never hyphenated. Verified: `Standby Stream` appears literally in every locale file; none of the old translations (待机流, スタンバイストリーム, 대기 스트림, Transmisión en espera) remain.
- This holds even where `en.json` lowercases the phrase ("on standby stream").
- Generic "standby tab" / "stream" wording (`setup.standbyTab`, `standbyGuide.chooseTitle`, `thresholdTitle`) is NOT the brand and does translate (es `Pestaña de espera`, fr `Onglet de standby`, ja `スタンバイタブ`).
- League names/abbreviations render untranslated (ESPN labels); only sport category headings (`sport.*`) translate.
- The `ludicrousSpeed.*` Spaceballs block: fil leaves it 100% English incl. sensitivity levels l1–l7. ja/ko localize the joke (ko `미친 속도`, ja `バカ速モード`). it uses the Italian dub terms ("velocità smodata", "colonnello Sandurz"); ko uses 반말 for the in-character dialogue. fr_CA never diverged from fr there.

## Second-person register per locale

| locale | register |
|---|---|
| de | du |
| es | tú, Latin-American leaning (Mexican): `asado`, `momio`, `seguidilla`; never vosotros |
| fr | tu |
| it | tu (action labels are tu-imperative: Mantieni, Attiva, Mostra) |
| pt_BR | você (`Prepare-se`) |
| pt_PT | tu (`Prepara-te`, `o teu`, `podes`; never `Prepare-se`) |
| zh_CN | formal 您. The one 你 is inside `ludicrousSpeed`, on purpose. Verified: 91 `您`, 1 `你` |
| zh_TW | informal 你 (94 occurrences) |
| ko | casual-polite 해요체 for sentences; noun phrase or verb stem for labels (뒤로, 다음, 재시도) |
| ja | no pronoun to get wrong |
| fil | Taglish, see below |

- When the app is the actor (not the user), use an infinitive: `pregameTabExplainer` is infinitive everywhere (es was corrected `Abre` → `Abrir`).
- Register bugs are the most common defect in a new batch. Before reviewing, grep the file for its established 2nd-person form and check every new string with a pronoun. This has caught real bugs in fr, pt_PT and zh_CN.
- Select-option and label strings across fr/es/pt/de use the infinitive ("Laisser…", "Dejar…", "Deixar…", "…lassen").

## pt_PT spelling (CORRECTED)

- Old memory said pt_PT uses pre-1990-Agreement spelling. That is no longer true. Verified 2026-12-06: `pt_PT.json` has 40 modern forms (`ativ-`, `direto`) versus 4 old; `gameCard.live` is `EM DIRETO`; docs `pt-PT.json` has 28 `direto`, 5 `ativar`, 0 `directo`.
- Use modern spelling in new pt_PT strings. Re-grep before raising spelling at all.
- pt_PT vs pt_BR divergences that are real vocabulary: `separador` vs `aba` (tab), `libertar` vs `liberar` (free), `primeiro lançamento` vs `primeiro arremesso`, `meias-finais` + `quartos-de-final` vs `semifinal` + `quartas de final`, `marcador` vs `placar`, `Definições` vs `Configurações`, `Guarda-redes` vs `Goleiros`, `Avançados` vs `Atacantes`.

## Short uppercase badges (`gameCard.live` is the template)

For a new short uppercase badge, copy the locale's treatment of `gameCard.live`:
- Literal English: de, fil, ko (`LIVE`).
- Translated one word: it `DIRETTA`, zh `直播`, ja `ライブ`.
- Translated "EN X": es `EN VIVO`, fr `EN DIRECT`, pt_BR `AO VIVO`, pt_PT `EM DIRETO`.
- `WATCHING` came out as: de/fil/ko `WATCHING`; es `VIENDO`; fr `EN VISIONNAGE`; it `GUARDANDO`; pt_BR `ASSISTINDO`; pt_PT `A VER`; ja `視聴中`; zh `观看中`/`觀看中`. Match the sibling caption's verb.
- `TO` (`gameCard.timeoutsShort` = `{count} TO`) is identical in all 12, like `OT`. Verified.

## fil (Filipino) calibration

Taglish: translate the chrome, keep core sports and gaming vocabulary as English loanwords. Over-translating reads as MORE foreign.

- Keep English: sport names, broadcast jargon (tip-off, kickoff, halftime, quarter, overtime, buzzer, red zone, refs), `switch`, `cooldown`, `sensitivity`, `delay`, `threshold`, `signal`, `boost`, `penalty`, `bonus`, `tab`, `odds`/`spread`/`moneyline`, `Demo Mode`, `Error`, `Info`, `Volatility`, unit letters `d/h/m/s`.
- Signal names: `Momentum` and `Comeback` stay English (broadcast loanwords). `Closeness` → `Kalapitan`, `Late-game` → `Huling Yugto` (ArenaSwap-coined, no broadcast currency).
- Native: `game` → `laro`, `favorite` → `paborito`, `league` → `liga`, `Settings` → `Mga Setting`.
- `team` stays English (`Mga Paboritong Team`, `Piliin ang mga Team Mo`). The lone outlier `detail.teamLeaders` ("Mga Lider ng Koponan") should follow the majority.
- Verbs: `i-` + English root for actions (i-enable, i-refresh), `na-` prefix for completed states (na-save).
- Plural labels: `Mga ` + the English noun in SINGULAR (`Mga rebound`, `Mga yellow card`, `Mga power play goal`). Never `Mga rebounds`. Don't apply to:
  - rates (`Possession`, `Faceoff %`)
  - gerund headings (`batting`, `pitching`, `passing`, `rushing`, `receiving`, `goaltending`)
  - named singular states (`Third down`)
  - column abbreviations (never expand them)
- Other structures: `Kabuuang yards`, `Yards sa passing`, `Minuto sa penalty`, `Mga pagkakataon sa power play`, `Stats ng Team`, `Kabuuan` (totals). `box` uses sentence case.
- `box.onGoal` (soccer) = `On goal` and `box.shotsOnGoal` (hockey) = `Mga shot sa goal`. Never the same string.
- Reuse existing native phrasing (`natapos nang laro`) instead of inventing parallel vocabulary.

## it calibration

- `Basket` not `Pallacanestro`; `palla a due`; `ingaggio` (hockey faceoff, FISG); `Hockey su ghiaccio`; `Football americano`; `zona rossa` (red zone); `parte alta/bassa dell'inning`.
- `Boost` stays an English loanword everywhere; `Dettaglio PowerScore` not `Scomposizione`.
- Late-game signal = `Fine gara`, NOT `Finale` (collides with `detail.final`).
- `RIG` (rigori) serves the shootout for soccer and hockey; Italian hockey media reuses it.
- City names: keep "Philadelphia" in `footer.credit` (de/fr/ja/zh also keep English).

## ko calibration

- Signal → 시그널; Closeness 접전도; Late-game 종반; Momentum 모멘텀; Lead changes 리드 변화; Comeback 역전; Volatility 변동성; Boost 부스트; Penalty 페널티.
- Favorite team → 응원팀 (not 즐겨찾기); favoriting action 등록/해제. Search keywords still list 즐겨찾기/별표.
- Threshold 기준점; scoring opportunity 득점 기회; odds 배당률; betting 베팅; line 라인 (informal, flagged; 핸디캡 is the formal alternative).
- Sensitivity scale l1–l7: 거의 반응 없음 · 소극적 · 신중 · 균형 · 적극적 · 성급함 · 미친 속도.
- Baseball: 초/말 for top/bottom (KBO convention; don't calque), B/S/O stay Latin, 플레이볼. Basketball tip-off 점프볼; kickoff 킥오프.
- `gameCard.shootout` = `PK` (matches ja, attested as "PK전"). 3+ Hangul syllables overflow narrow columns. `detail.intermission` 인터미션 and faceoff 페이스오프 are loanwords; the faceoff one is lower confidence.
- Round names: 준결승 / 8강 (not 준준결승).

## zh_TW calibration

zh_TW is never a script conversion of zh_CN. Taiwan software/sports vocabulary:
- 分頁 (tab) not 標籤頁; 設定 not 設置; 儲存 not 保存; 取得 not 獲取; 優先權 not 優先級; 導覽 (tour); 延誤 (delay, not 中斷); 比賽加成 (Game Boost, aligned with the other 加成 boosts; zh_CN uses 比赛加速).
- American football 美式足球 (zh_CN 美式橄榄球); baseball: keep B/S/O (CPBL moved to B-S-O in 2008; ignore stale "S-B-O" trivia).
- Inning half: 上半局/下半局 (full form; it is an aria-label on a ▲/▼ icon, switch to compact form only if it becomes a visible ticker label).
- `detail.getReadyFirstPitch` = 第一球即將投出; don't reuse 開球 (soccer kickoff, and reads as ceremonial first pitch 開球式).
- Penalty kick 點球, never 十二碼 (HK Cantonese). Blocks 阻攻 (zh_CN 盖帽). Steals 搶斷 in both.
- Philly cheesesteak joke uses 起司牛肉潛艇堡 (a hoagie, not a burger).
- Round names: 準決賽 (zh_CN 半决赛); quarterfinal 四分之一決賽 in both scripts.
- Keep "Philadelphia"/"Boston" in `footer.credit` untranslated.
- No string names a Taiwanese national team ("Chinese Taipei"); revisit if one is added.

## es, fr, de, pt notes

- `es` is one locale with Latin-American vocabulary. No es-MX/es-ES split.
- `de`: `Bully` is native for hockey faceoff; `Tab`, `Fenster`; `Tore` goals; baseball unit is `der erste Pitch` (not `Wurf`); no `Standby-Stream` hyphenation.
- `fr` (single France-neutral file): Quebec runtime-override candidates only (see `terminology-by-locale.md`).
- `pt_PT.box.defensemen` = `Defensores` on purpose: `Defesas` is both the position and the goalie's saves, and the two render on the same screen. When a Romance locale's position noun and goalkeeping noun collide, check whether the keys co-render.
