# Sports Terminology by Namespace

Values spot-checked against `apps/extension/locales/*.json` on 2026-12-06. Method that produced them: search each language's real domestic coverage (Bundesliga, Ligue 1, LaLiga, Serie A, Brasileirão, Primeira Liga, CPBL, CBA, NPB, KBO) and ESPN's own localized sites (ESPN Deportes, ESPN Brasil) or NHL.fr. Never literal-translate, and never infer a string's sport from its English key: grep the render path for a `sportType ===` gate first.

## General principles

- For a sport with no native register in a language, resisting translation is correct: ship the loanword (hockey faceoff in es/pt; German baseball).
- ESPN is this app's data source, so ESPN's localized conventions are the best single precedent.
- Mind the ambiguity of "football": fr/es/it/pt use `football américain` / `fútbol americano` / `football americano` / `futebol americano` for the NFL. `sport.football` is `American Football` in de, `美式足球` in zh_TW, `美式橄榄球` in zh_CN.
- Check whether two same-value translations can render on the same screen before accepting them.

## Box-score abbreviations (`box.*`)

- Narrow-column STAT abbreviations (`runs` through `savePct`, about 37 keys) stay English in every locale. Maintainer ruling: consistency with the shipped `detail.leader*` block outranks authenticity. Do not add native baseball/football abbreviations to es/fil/fr/it/ja/ko/pt.
- Exceptions:
  - German hockey: `goals` = `T`. French hockey: `goals` = `B`. `hockeyAssists` stays `A` in both.
  - Chinese (both): baseball, basketball and hockey stats are native (得分, 安打, 失误/失誤, 打点/打點, 全垒打/全壘打, 保送, 三振, 局数/局數, 自责分/自責分, 篮板/籃板, 助攻, 投篮/投籃, 三分, 进球/進球).
  - `average` stays English everywhere (it serves both baseball AVG and football yards-per-attempt).
  - All American-football abbreviations and hockey stats beyond goals/assists (`plusMinus`, `shots`, `penaltyMinutes`, `timeOnIce`, `goalsAgainst`, `shotsAgainst`, `saves`, `savePct`) stay English even in Chinese.
- Wide team-comparison labels (`possession` … `takeaways`, about 33 keys) DO translate properly. NFL vocabulary follows real coverage: de/fr keep `Down`/`Yards`/`Turnover`; es `yardas`/`acarreo`/`castigos` (ESPN Deportes); ja/ko phonetic loanwords; pt `jardas`/`down`.
- Regional splits: blocks 盖帽 (CN) vs 阻攻 (TW); pt_BR `Tocos` vs pt_PT `Desarmes`; penalty kick 点球/點球 in both Chinese locales.

### Period and result labels go native (not covered by the stat-column rule)

Line-score column headings. Soccer extra time and shootouts are native in every language; `OT` stays `OT` everywhere (DEL, B.League, CBA print `OT`).

| locale | ET1 | ET2 | PEN | SO |
|---|---|---|---|---|
| en | ET1 | ET2 | PEN | SO |
| es | TE1 | TE2 | PEN | SO |
| pt_BR | PR1 | PR2 | PEN | SO |
| pt_PT | PR1 | PR2 | GP | SO |
| it | TS1 | TS2 | RIG | SO |
| fr | PR1 | PR2 | TAB | TB |
| de | V1 | V2 | i.E. | SO |
| fil | ET1 | ET2 | PEN | SO |
| ja | 延前 | 延後 | PK | SO |
| ko | ET1 | ET2 | PK | SO |
| zh_CN | 加1 | 加2 | 点球 | SO |
| zh_TW | 加1 | 加2 | 點球 | SO |

- `de` uses `i.E.` (lowercase, im Elfmeterschießen), not `n.E.` (the column is the shootout itself).
- `fr`: `TAB` (soccer) and `TB` (hockey, NHL.com/fr) are different on purpose.
- `it`: `RIG` not `DCR` (a column holds the tally).
- Same-value pairs that are intentional: `ja.periodPen == ja.penaltyKicks` (PK), same in zh.
- `gameCard.shootout` badge (`PENS {away}–{home}` in en): de `I.E.`, es/pt_BR `PEN`, fr `TAB`, it `RIG`, ja/ko `PK`, pt_PT `GP`, zh `点球`/`點球`, fil keeps `PENS`. The key is soccer-only (hockey overtime reads plain `OT`).

## Standings columns (`standings.*`)

Generic V/D beats Ligue 1's G/N/P in French because the keys serve every sport (NHL.fr uses V/D/DP).

| key | de | es | fil | fr | it | ja | ko | pt_BR | pt_PT | zh_CN | zh_TW |
|---|---|---|---|---|---|---|---|---|---|---|---|
| wins/losses | S/N | G/P | W/L | V/D | V/P | 勝/敗 | 승/패 | V/D | V/D | 胜/负 | 勝/負 |
| ties/draws | U/U | E/E | T/D | N/N | N/N | 分/分 | 무/무 | E/E | E/E | 平/平 | 和/平 |
| gamesBehind | GB | JD | GB | GB | GB | 差 | 게임차 | JA | JA | 胜差 | 勝差 |
| otLosses | OTL | DTE | OTL | DP | OTL | OTL | OTL | OTL | OTL | OTL | OTL |
| points | PKT | Pts | PTS | Pts | Pt | 勝点 | 승점 | Pts | Pts | 积分 | 積分 |
| soccerPoints | Pkt | Pts | P | Pts | Pt | 勝点 | 승점 | Pts | Pts | 积分 | 積分 |
| gamesPlayed | Sp | PJ | GP | J | PG | 試合 | 경기 | J | J | 场次 | 出賽 |
| goalDifference | TD | DG | GD | Diff | DR | 得失点差 | 득실차 | SG | DG | 净胜球 | 淨勝球 |

- zh_TW is the only locale that distinguishes ties (和, CPBL baseball) from draws (平, CSL soccer).
- de `PKT` (hockey) matches the pre-existing `detail.leaderHockeyPoints`; `Pkt` (soccer) matches the Bundesliga.
- es `G/P`, `JD`, `DTE` come from ESPN Deportes; pt `V/D`, `JA` from ESPN Brasil.
- Tab labels `detail.tabOverview`/`tabStandings`: de Übersicht/Tabelle, es Resumen/Tabla, fil Overview/Standings, fr Aperçu/Classement, it Panoramica/Classifica, ja 概要/順位表, ko 개요/순위, pt_BR Resumo/Tabela, pt_PT Resumo/Classificação, zh 概览/排名 (總覽/排名). zh uses the sport-agnostic 排名, not 积分榜.
- Matchup form letters reuse each file's `standings.draws` value (zh_TW draws is 平).

## Pregame and game-info rulings (`detail.*`)

- Tip-off: es `salto inicial` (not `saque inicial`, that's football); pt_BR `bola ao alto`; pt_PT `salto inicial` (stricter `bola ao ar`, flagged).
- First pitch: de `der erste Pitch`; es `el primer lanzamiento` (MLB.com/es); pt_BR `primeiro arremesso`; pt_PT `primeiro lançamento`.
- Hockey faceoff: de `Bully` (native), it `ingaggio`, es/pt loanword `faceoff`, ja フェイスオフ, ko 페이스오프.
- CJK `getReady*` headings must read as an announcement to a spectator, not an instruction to players: ja `まもなく〜`, zh_CN `即将〜`. zh_CN has no fan term for baseball first pitch, so `getReadyFirstPitch` and `getReadyGametime` both resolve to `即将开赛` (identical on purpose). ja `プレイボール` is the game-start call (not 始球式 ceremonial, not 初球).
- `infoLine` (spread + over/under, not payout odds): de `Wettlinie`, fr `Ligne`, es `Línea`, pt `Linha`, zh_CN `盘口`, zh_TW `盤口`, ko `라인`. ja deliberately keeps `オッズ` (ライン reads as the LINE app). Don't use Quote/Cote/赔率.
- `infoWatch` has a 46.4px budget: de `Sender`, pt_BR `Assistir`. See `locale-mechanics.md`.
- Known open structural issue: `detail.getReadyKickoff` is shared by football and soccer through `apps/extension/entrypoints/popup/components/gameStartPhrase.ts` (`football` and `soccer` both map to it). In de/es/pt the soccer and NFL kickoff terms differ, so no single string is right. Fix is a code-level key split, still undecided.
- `gameCard.delay`/`delayFallback`: zh_TW 延誤 (delay, not interruption).
- Pitcher stat pair (`pitcherRecordLabel`/`pitcherEraLabel`): ja/zh go fully native (勝敗/防御率), unlike the English-kept AVG/HR/RBI leader labels. Checked against NPB/KBO/CPBL.

## Postseason ladder (`postseasonBoost.*`)

Ceiling scaled by round: semifinal 75%, quarterfinal 50%, earlier 25%, exhibition 0.

| concept | de | es | fil | fr | it | ja | ko | pt_BR | pt_PT | zh_CN | zh_TW |
|---|---|---|---|---|---|---|---|---|---|---|---|
| semifinal | Halbfinale | semifinal(es) | semifinal | demi-finale | semifinale | 準決勝 | 준결승 | semifinal | meias-finais | 半决赛 | 準決賽 |
| quarterfinal | Viertelfinale | cuartos de final | quarterfinal | quart de finale | quarto di finale | 準々決勝 | 8강 | quartas de final | quartos-de-final | 四分之一决赛 | 四分之一決賽 |
| title game | Finale | la final | championship game | une finale | una finale | 決勝 | 결승 | a final | a final | 决赛 | 決賽 |
| exhibition | Freundschaftsspiel | partido de exhibición | exhibition game (`Mga` + singular) | match d'exhibition | partita di esibizione | エキシビションマッチ | 이벤트성 경기 | jogo de exibição | jogo de exibição | 表演赛 | 表演賽 |

- fil uses numeral percentages (75%/50%/25%); ja keeps `pts`, ko uses `점`.
- `postseasonBoost` brand term in French is `Bonus de playoffs` everywhere.

## Away/home separator (`guide.at`)

Verified current values, 2026-12-06: en `@`, de `-`, es `vs.`, fil `vs`, fr `@`, it `@`, ja `vs`, ko `vs`, pt_BR `x`, pt_PT `-`, zh_CN `vs`, zh_TW `vs`.
- Memory said fr and it use a hyphen. The files now say `@`. Research behind the others: continental Europe hyphen, East Asia `vs`, Brazil `x` ("miami-heat-x-denver-nuggets"), es `vs.`. Treat fr/it as an open question if anyone asks.

## Other term decisions worth reusing

- Per-locale tab / window nouns: de Tab/Fenster; es pestaña/ventana; fil tab/window; fr onglet/fenêtre; it scheda/finestra; ja タブ/ウィンドウ; ko 탭/창; pt_BR aba/janela; pt_PT separador/janela; zh_CN 标签页/窗口; zh_TW 分頁/視窗. Grep before re-deriving.
- "Free a tab from ArenaSwap" verb: de freigeben, es liberar, fil i-free, fr libérer, it liberare (Liberala), ja 解放する, ko 해제하다, pt_BR liberar, pt_PT libertar, zh 释放/釋放. Means release from extension control, not "free of charge".
- Reason-sentence rules (`powerScore.reason*`, plain facts, no jokes):
  - `{team}` is a bare proper noun: no conjugated verb on it, use nominal/colon/participle forms. French avoids "de {team}".
  - Unit-free "scored N straight" is `{count}–0` in every locale; hockey and soccer leads use their own keys (zh says 球 there, 分 elsewhere).
  - `joinWhen` order: de/es/fr/it/pt `{sentence} {when}`; fil `{sentence}, {when}`; ja/zh `{when}、/，{sentence}`; ko `{when} {sentence}`.
  - French ordinals: never `{ordinal}e`; use cardinal after the noun ("quart-temps 3", "période 2", "manche 9", "minute 88"). Only `overtimeNumbered` uses "à la {ordinal}e prolongation".
  - Minutes: es/fr/pt `minuto {ordinal}`; de `{ordinal}. Minute`; it `{ordinal}° minuto`; ja `{ordinal}分`; baseball ja `{ordinal}回表/裏` (no 第).
- Loading messages (`loading.*`): read all existing entries first; tone drifts fast. Templates: de passive headline-style; es gerund + article; fr `On + present`; it gerund; pt_BR gerund; pt_PT `A + infinitive`; ja `〜中…` for abstract and `〜ています…` for concrete actions; ko `〜 중…`; zh bare verb + object with `……`; fil Taglish affix + loanword. Keep `VAR` a bare acronym everywhere. The m101–m112 lines wink at real scandals: never name the incident, team, year or "scandal"; obliqueness is the joke. For m106 (Fail Mary): fil keeps the gridiron jargon literal, every other locale generalizes to "two officials signal opposite calls".
- Quebec runtime-override candidates (if ever built): `sport.football`/`sport.soccer` swap (Quebec: Football = NFL, Soccer = soccer), faceoff `mise au jeu` (France `engagement`), `rondelle` vs `palet`, down `l'essai` vs `la tentative`, QB `quart-arrière` vs `QB`, kicker `botteur` vs `kicker`, boo `huer` vs `siffler`. Left unchanged on purpose: `match` (RDS uses it), `Pause`, tailgate, `ludicrousSpeed`.
- Sensitivity-style terms, signal names and boost names follow each locale's existing keys; check `en.json` neighbours before adding.
