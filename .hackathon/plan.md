# Plan: Gemini summary for crop cards + soil-quality source (draft, 15 Nov 2026)

Status (15 Nov, evening): user chose "Gemini + POWER soil moisture". Built: section 1 (option A, on-demand button, no build-time cache) and the NASA POWER GWETROOT soil-moisture card. SoilGrids and AIS GZK are not built.

## 1. Gemini plain-language summary on the Crops tab

Goal: one short summary in plain English above the three rotation cards.

Grounding rule (Validity): Gemini only rewrites facts the app already computed and shows. The request sends the card data as JSON (years each crop fits between the frosts, FAO water need, nitrogen flag, the evidence source tags, "What this tool does not know"). The prompt forbids new numbers, crops, yields, prices and sources, and allows only the sources listed in that JSON (FAO, NASA POWER, Government of Saskatchewan, and AIS GZK if part 2 is built). A check in code rejects any answer that contains a number missing from the input, and the app then shows no summary.

UI: a "Plain-language summary (AI, Gemini)" box with the AI-use label, the model name and the date. Loading, error and empty states. The cards stay the source of truth, and the summary is optional.

Key safety: the site is a static export (`output: "export"`), so a key in the browser would be public. Options:
- A. Add one server route `/api/summary` (Next route handler) and drop the static export. The key goes in `.env.local` and Vercel env vars. Works for any rotation the farmer enters.
- B. Keep the static export and generate summaries at build time only for the 4 demo places and their default rotations. Works offline, but there is no summary for custom rotations.
- Recommended: A, with B's cached summaries as the offline fallback for the demo path.

Files: `src/lib/ai/summary.ts` (prompt and number check), `src/app/api/summary/route.ts`, `src/components/RotationSummary.tsx` and its CSS, one line in `RotationSection.tsx`, a test, and a Data & method entry.

## 2. Soil quality from AIS GZK (aisgzk.kz, soil map "pch")

Findings (15 Nov):
- Publisher: the Land Cadastre department of NJSC "Government for Citizens" State Corporation (Land Code, Art. 44-1). The site describes itself as informational and reference only.
- The map uses ArcGIS services through the site's own proxy (`/aisgzk/Proxy/aisgzkPch/MapServer`). There is no documented public API. Direct requests return 404, and database access is by written application (the RBD request form on the site).
- The page does not show bonitet units or values without the interactive map.

Decision (user, 15 Nov): drop AIS GZK and use open sources.

## 2b. Soil alternatives (tested 15 Nov at the Kostanay demo point)

| Source | What it gives | Access | Test |
|---|---|---|---|
| NASA POWER (same API the app already uses) | GWETROOT root-zone soil wetness and GWETTOP surface soil wetness, 0–1 (unitless), monthly and daily from 1981, MERRA-2 | No key | Works. Kostanay root zone: 0.57–0.67 in 2023, 0.62–0.78 in 2024 |
| ISRIC SoilGrids 2.0 (WCS at maps.isric.org) | Organic carbon, pH, clay, sand, nitrogen at 0–5, 5–15 and 15–30 cm, 250 m, CC BY 4.0. Modelled values, not a survey of the field | No key | WCS works (GeoTIFF). The REST "query" API timed out at all 4 points |
| FAO/IIASA HWSD v2 | Soil type and properties, about 1 km | Bulk download only | Not tested |

Recommended:
- Add NASA POWER soil wetness to the Season tab as one more card or line (this season vs 1981–2025 at the same point). This is NASA data and covers the challenge's "soil moisture" item.
- Add SoilGrids topsoil values (SOC, pH, clay/sand) for the 4 demo places as a "Soil (modelled)" block on the Crops tab. A build script fetches them and saves them to `data/soil/` (offline). Gemini may cite them. Labelled as modelled 250 m estimates, not a field test, with the advice to get a lab soil test.
- Do not let soil values change the rotation rules. They are context only, since no rule mapping them to crops was agreed.

# Plan: fewer words on screen, details behind buttons (draft, 15 Nov 2026)

Status (15 Nov, approved, done): checked in a running browser. Items 1 and 2 were already done on main ("About this imagery" disclosure; Rotations notes moved to "Questions"); the screenshots in docs/screenshots were older than the code. One real problem was found and fixed instead: the demo-place buttons overflowed the left panel on desktop (the region line "North Kazakhstan region" did not wrap). Palette unchanged (no answer on what to change). Not pushed to main.

Origin: the user asked for a simpler, calmer interface with secondary information behind a button. A first redesign was made on an earlier Mapbox copy of the app (branch history, commit 17a4e7d) and the user liked it. This plan carries the same ideas to the current app. Source of the problems below: the screenshots in `docs/screenshots/` (01 and 04), not yet re-checked in a running browser.

## What is already fine
- Colours: warm light background, one green accent, status shown by icon and word, dark mode. The tokens are in `src/app/globals.css`. The palette from the first redesign is almost the same, so copying it would change nothing.
- Threat cards: "What you can do" and "How we know" are already closed disclosures.

## Proposed changes
1. Left panel (`src/app/page.tsx`, `src/app/page.module.css`): the long satellite-layer description under "Map view" (MODIS name, zoom level, pixel size, clouds, seams) moves into a closed "About this layer" disclosure. The layer name stays visible.
2. Rotations tab (`src/components/RotationSection.tsx`, `RotationSection.module.css`): the long notes ("No lower water need option is shown: …", "Compare at a glance. Frost years from …") become one short line each with a closed "Why?" or "How to read this" disclosure. The numbers and source tags stay, so every statement keeps its source.
3. A final check in a browser at desktop and phone width: screenshots, `npm run typecheck`, `npm run lint`, `npm test`.

Out of scope: data, rules for rotations, the Gemini summary, the Data tab, anything new.

## Needs a decision
- Palette. If the user finds the current palette too "AI-looking", say what is wrong (too green, too beige, too flat). One file changes (`globals.css`), but I will not guess.
- Whether to push this to `main` (production redeploys) or keep it on the branch until the user has looked at it.

## Not verified
- The repository rules ask for `design-loop`, `frontend-reviewer` and `frontend-qa` skills. They are not in this session, so the review step will be my own check against the screenshots.


## 2026-11-24: monochrome glass restyle, EN / RU, sharper map (user request)
- Palette: no green. Neutral greys; ink is black in light and white in dark. Amber and red stay for "watch" and "unusual"; "normal" is grey.
- Liquid glass: frosted, see-through side panels over the map; clear white glass buttons with a soft glow; white glass toggles; a cool blue theme switch. Explanations and source link lists moved from the left panel and the Season and Crops tabs to the Sources tab; card tags like [A1] open it.
- Note: AGENTS.md bans "glassmorphism cards". The user asked for this look explicitly, several times, with reference images.
- Map: mouse wheel, pinch and double-tap zoom. From zoom 10 the Satellite view stacks NASA HLS 30 m tiles (S30 and L30, 17 days around the imagery date, nearest on top) over MODIS. Display only; listed in Data & method.
- EN / RU: `src/lib/i18n` (language store like the theme, Intl plurals and dates, Russian crop and place names). Every component keeps English and Russian copy side by side, typed so a missing Russian key fails the build. The Gemini summary is asked for in Russian; the fact check now joins "1 000" digit groups, and source tags stay in Latin.
- Known limit: the page is server-rendered in English, so a Russian visitor sees English for a moment after a reload.

## 2026-11-24: simpler for a non-technical farmer (user approved the first package)
- Season tab: a plain one-line answer at the top ("Longest dry spell: worse than usual; …"), one openable row per threat (rows and detail cards merged; "Show the numbers" removed), a visible "What you can do this year" block for rows worse than usual, and a source/date line under the heading.
- Plainer words in EN and RU (titles, soil "on a 0–1 scale", chips "Enough days between frosts", option titles without "Option:", arrows instead of "instead of"). Level words Normal / Watch / Unusual are unchanged (the brief fixes them); a plain phrase sits next to each: "not worse than usual" (one-sided, matches the cut-off), "worse than usual" (worst 25%), "much worse than usual" (worst 10%).
- Empty Season tab shows the 3 steps of the app.
- Checked by an independent 3-lens review plus a verifier; 20 confirmed findings fixed (past-season wording, Russian plurals, AI titles in sync with the cards, focus after source links, model-estimate note in the headline).

## 2026-11-28: five features to stand out

Status (28 Nov): user approved all but the offline web app (section 5, not built). Built: "When to sow" (1 + 3), agronomist sheet and share link (2), "What this tool does not know" on the Season tab (4). Independent 3-lens review with a verifier: 10 confirmed findings fixed, the main one an off-by-one between the sowing check and the rotation check (now the same rule, pinned by tests on all 4 demo places).

Origin: the user asked for the first five ideas from the chat. All five reuse data the app already has (NASA POWER daily Tmin, FAO crop days); no new dataset, no new dependency.

### 1 + 3. "When to sow" block with a what-if check (Crops tab, top)
- A horizontal Jan–Dec strip: last spring frost (median and 9-in-10) and first autumn frost (median and 9-in-10), from `frostDates()` that already exists.
- Two controls: sowing date (slider, 1 Apr – 30 Jun) and days from sowing to harvest (slider, 60–180, default = FAO shortest value of the first crop in the rotation, or 100 with a "your choice" label).
- Result in one sentence: "In X of N years (1981–2025) there was no frost below 0 °C between this sowing date and harvest here (NASA POWER, area average)." Plus the year list as small chips (frost years marked).
- New pure function `yearsWithoutFrost(ffy, sowDoy, days)` in `src/lib/crops/frost.ts`, unit-tested on a hand-made series and on the cached Kostanay data (cross-checked against the existing frost-free day counts).
- Limits next to the number: 2 m air temperature over a ~55 km cell, light frost is survivable for many crops, not a yield forecast.
- Why the Crops tab: it sits next to the rotation cards that already use the same frost check.

### 2. Sheet for the agronomist
- A "Print or save as PDF" button and a "Copy link" button at the bottom of the Season and Crops tabs.
- Print: a print stylesheet hides the map and panels and prints one page: place, season, the threat rows with levels and numbers, frost dates, the sowing check, the 3 rotation cards' key facts, the questions for the agronomist, sources and the download date. Browser print, no PDF library.
- Link: the app already reads `?place=…&season=…&rotation=…`; add writing them (and `sow=`, `days=`) to the address as the farmer changes them, so the copied link reopens the same view. Drawn fields: link holds `lat`/`lon` (live request).

### 4. "What we do not know" on the Season tab
- One closed disclosure under the threat rows, same style as the one on the Crops tab: area average not your field (cell size), model estimate (MERRA-2) not a station, red means unusual not damaged, no soil or yield data. Text taken from the brief's "What we do not claim".

### 5. Works offline (installable web app)
- `src/app/manifest.ts` (name, colours from the current theme, a plain SVG field icon, no NASA logo) and `public/sw.js` registered by a small client component.
- Service worker: cache-first for `/_next/static/*` and `/data/*.json`; network-first with cache fallback for pages; never caches `/api/summary` or live NASA POWER / GIBS requests.
- Offline result: the 4 demo places, season, crops and the sowing check work with no connection after one online visit. Map tiles and the AI summary need the internet and say so.

### Files
New: `src/components/SowingCheck.tsx` (+ css), `src/components/ShareBar.tsx` (+ css), `src/components/SwRegister.tsx`, `src/app/manifest.ts`, `public/sw.js`, `public/icon.svg`, tests for the new function.
Changed: `src/lib/crops/frost.ts`, `src/app/page.tsx` (URL writing, blocks, print markup), `src/app/layout.tsx` (SW register), `src/app/globals.css` or `page.module.css` (print rules), `src/components/RotationSection.tsx` (one line to place the block), `src/components/DataMethod.tsx` (sowing check method + offline note). EN and RU copy for everything.

### Checks
typecheck, lint, tests; run the app, check all 5 at desktop and phone width in EN and RU; print preview; offline check (DevTools offline after one visit); independent diff review (subagent sees only the diff).

### Out of scope
New datasets, heat/rain cards, accounts, push notifications.

## 2026-11-28 (b): very simple for a beginner farmer, technical detail behind "Подробнее"

Status (29 Nov): approved and built on `field-tracker-live` (e0bb0bc, af305d6, d4c6d82), not merged to main. Checked in a browser (EN/RU, example mode, winter image, disclosures). Independent 4-lens review with adversarial verify: 12 confirmed findings fixed (main ones: autumn "9 of 10" method note, "usual" used for two measures, share/print offered in example mode). Not changed on purpose: the AI summary still uses the old option titles in its own text.

Origin: a user test ("what a beginner sees and where they stumble") plus the user's request: remove complex information from the default view, make everything plain, hide the complex details inside the cards, and keep the AI summary exactly where it is. Inputs: an idea-killer review of the 17 test items (claims re-checked against the code by 3 skeptics, all held), then a per-screen inventory of every hard default-visible string (4 readers + 4 critics). Work on branch `field-tracker-live`; do not merge to `main` until the demo path is checked (origin/main = this branch's commit, and production redeploys from main).

### Rules for every change
- One rule per screen: **answer first in plain words, then "Подробнее" (closed `<details>`)** with the numbers' method, variable names (T2M_MIN, GWETROOT, MERRA-2, ETCCDI, CDD/FD), grid size, percent cut-offs and source tags in full.
- Every number that stays visible keeps unit + source + date (a short line like "Источник: NASA POWER, данные по {date}" is enough). Dates and values are always rendered from computed data, never typed in.
- No new claims: no "safe", "will", "ripens", "almost always". Use "в 9 годах из 10", "хватает дней без заморозков", "может добавить азот".
- Level words Normal / Watch / Unusual (Норма / Внимание / Необычно) stay (brief). No emoji. Icon + word stays, so colour is not the only signal.
- **AI summary (RotationSummary): no change of position or behaviour.** Its input `OPTION_TITLE` in `format.ts` stays unchanged; new plain option titles go into a display-only map so `buildFacts` sends the same facts.
- EN and RU copy changed together (typed copy keeps a missing key a build error).

### 1. First screen: never empty
- Open on the cached Kostanay result when there is no `?place`, `?lat/lon` in the URL. A banner that stays visible while it is the example: "Это пример: Костанай. Выберите ближайший город или нарисуйте своё поле." Do not write `place=kostanay` to the share link while it is only the example. Works offline (cached data).
- Header line: "Посмотрите, как погода в вашей округе в этом сезоне отличается от всех сезонов с 1981 года, и сравните культуры перед посевом." Picker heading "Где ваше поле?", hint "Выберите ближайший город или нарисуйте своё поле на карте."
- Language: RU when the browser language is ru/kk and nothing is saved; otherwise EN (judges). A saved choice still wins. Files: `src/lib/i18n/boot.ts`, `lang.ts`.

### 2. Season tab
- Top: the one-line headline becomes 3 short lines with the level icon: «Дольше всего без дождя: не хуже обычного» / «Дни с заморозком: хуже обычного» / «Влажность почвы: намного хуже обычного». "Model estimate" leaves the headline (stays in the soil row). A single-string variant stays for the screen-reader status and the print sheet.
- Area note shortened: «Погода по округе вокруг точки, не только по вашему полю. Сравнение со всеми сезонами с 1981 года.» (the km cell size moves to "Чего этот инструмент не знает" and "How we know").
- Source line: «Источник: NASA POWER (расчёт NASA по округе), данные по {date}». Season window stays in the season line. "Season in progress" → «Сезон идёт: посчитано по {date}, цифры ещё могут измениться».
- Rows: plain descriptions (drop "(under 1 mm a day)", "on average over the season"); RU dry title «Дольше всего без дождя». Soil value «0,42 из 1 (0 — сухая, 1 — полностью насыщена водой), оценка» — only the two true endpoints, no invented dry/normal/wet cut-offs.
- Inside an opened row: «В 29 из 45 прошлых сезонов (1981–2025) период без дождя был таким же или длиннее. Обычно около 14 дней (от 6 до 31).» Rank wording moves into "Подробнее"; "usually" = median, defined there. Frost dates: «Последний весенний заморозок: обычно около {med}; в 9 годах из 10 — не позже {p9}.»
- "What you can do": drop the intro line; fix the frost tip that says "dates below" (they are in the frost row above); show the dry/soil "keep stubble" tip once when both rows are worse. Plain wording keeps the FAO tag [A1]/[A2].
- Land condition block: closed by default. Visible: title «Земли Костанайской области» + one line «Около {share}% пашни области затронуто эрозией (посчитано нами по официальным данным на 1 ноября 2022 г. [L1]). Это не описание вашего поля.» The 4 bullets and the national 2019 figure go under "Подробнее". Fix the "no region" text for drawn fields (only the 4 cities have region data).
- Month table (already closed): «Заморозки: в скольких годах из 100 были, %», «Осадки: обычно за месяц, мм»; definitions stay in its note.
- Limit stays visible: «Одна погода не скажет, пострадали ли посевы. Проверьте поле сами.»
- Files: `src/app/page.tsx`, `src/components/ThreatCard.tsx`, `src/lib/indices/actions.ts`, `src/components/LandCondition.tsx`, `src/components/MonthStrip.tsx`.

### 3. Crops tab (AI summary untouched)
- When to sow: lead «Подвиньте ползунки: когда сеете и сколько растёт культура. Покажем, как часто в прошлые годы был заморозок.» Frost lines «Последний весенний заморозок: обычно до {med}. В 9 годах из 10 после {p9} заморозков уже не было.» Days hint keeps the word "shortest" and FAO: «Сейчас стоит {n} дней — самый короткий срок для «{crop}» по справочнику FAO. Поменяйте под свой сорт.» Result «{ok} из {total} лет: от посева до уборки заморозков не было ({period}, NASA POWER).»
- Hidden under "Подробнее" there: the frost-year lists, the 2 m air / {ns}×{ew} km / light-frost text, T2M_MIN. One visible limit line: «По прошлым годам: это не прогноз и не оценка урожая. Погода по округе, а не точно по вашему полю.»
- Rotation cards: chips «Хватает дней без заморозков: {n} из {total} лет» («не больше …» when a crop has no data), «Может добавить почве азот». Display titles: «Культура, которой чаще хватает дней без заморозков», «Не сеять родственные культуры подряд», «Добавить горох или другую бобовую». "Why": one plain reason visible; "our rule", mm ranges, the 25 mm "about the same" band and the irrigated-crops caveat go under "Подробнее" (the short "для поливных полей" stays next to the water verdict). Caption under the options stays visible as the source/date tag; spell out FAO once («справочник FAO, продовольственная организация ООН»).
- Long "Days between frosts…" paragraph → one line «Заморозок — воздух ниже 0 °C по округе (NASA POWER). Многие культуры переносят лёгкий заморозок.»
- Files: `src/components/SowingCheck.tsx`, `src/components/RotationSection.tsx` (not `format.ts` / `buildFacts`).

### 4. Map and left panel
- Layer names: «Карта / Снимок со спутника / Зелень растений». NDVI legend ends in words («Голая или сухая земля» … «Густая зелень»); numbers 0.1–1.0 and the NDVI name go under "Подробнее о снимке".
- Imagery caption: «Снимок от {date} · NASA GIBS» (+ «собран из пролётов за 8 дней» for the greenness view). For past seasons add «середина июля, когда поля в росте». Nov–Mar: «Сейчас поля обычно голые или под снегом, снимок мало что покажет» + button «Показать снимок за 15 июля».
- Wire up the copy that exists but is never shown (clouds/snow, pixel size from `metresPerPixelZ9(lat)`, seams, HLS 30 m, "where the weather comes from") as closed "Подробнее о снимке" / "Откуда берётся погода".
- Drawing: numbered steps visible before pressing the button: «1. Приблизьте карту (+). 2. Нажимайте на углы поля по кругу (не меньше 3). 3. Нажмите «Готово».» Plain error texts. Field card «Ваше поле · 42 га»; coordinates under a closed «Центр поля». Zoom button tooltips in RU.
- Errors: one plain sentence («Не удалось загрузить погоду для этого места. Проверьте интернет и попробуйте снова.»), the technical message under "Подробнее".
- Files: `src/components/MapTools.tsx`, `src/components/PointMap.tsx`, `src/app/page.tsx`, `src/components/ShareBar.tsx`.

### 5. Sources tab (detail allowed, start plain)
- Plain intro at the top: «Откуда берутся цифры. Эта страница для проверки — вам или вашему агроному.» + 3 lines of main sources (NASA POWER — расчёт NASA по округе, с {series.start}; FAO; официальные данные о землях 2022).
- List titles «Откуда советы / Откуда данные о культурах / Откуда цифры о землях» (ids src-A*/C*/L* unchanged). Panel keeps the name «Данные и метод», button «Показать подробности: данные, как считаем, ограничения». Date label «проверено 14 нояб. 2026» (from the `read` field).
- Limits list in plainer words, nothing dropped (MERRA-2 kept in brackets). Print sheet: same plain source line, dates from existing fields, add the missing C3 date.
- Files: `src/app/page.tsx`, `src/components/DataMethod.tsx`, `src/components/PrintSheet.tsx`.

### Not doing (needs a separate OK)
Village search by name (new non-NASA API, live call), "My location" (puts the farmer's coordinates in the share link), more cached places, renaming Normal/Watch/Unusual, moving the AI summary.

### Checks
typecheck, lint, tests (update copy-based tests; add one for the example-on-first-load not writing `place` to the URL); run the app: EN and RU, phone and desktop width, every "Подробнее" opens, print preview; data-validator on the headline/frost/soil wording; independent diff review (subagent sees only the diff); screenshots before/after. Tag `demo-safe` only after the demo path works.

### Size
About 13 files, copy-heavy, no new data, no new dependency. Roughly 4–6 hours in 3 commits: (1) first screen + language, (2) Season + Crops wording and disclosures, (3) map + Sources.

## 2026-11-25: Vercel deploys
- Vercel (Hobby) blocks git-triggered deploys when the commit author is not the account owner. Commits signed "Field Tracker team" were BLOCKED, so production stayed on an old build.
- Fix: this repo's git author is the owner's GitHub noreply address (set in the repo's local git config, not globally). Two blocked builds were redeployed by hand through Vercel before that.
- The AI summary route retries Gemini on 429/5xx (production saw 503 "overloaded").

## 2026-11-29: answer first, then details (user list, approved choices)

User decisions (29 Nov): AI summary moves to the top of the Crops tab; village search from our own offline list (GeoNames, CC BY); English stays the main language, add Kazakh (ru/kk browsers get their language, others English).

1. Text shorter and simpler on every screen (in progress), green "next step" buttons (done: draw, finish, check).
2. When to sow: drag the black bar to move the sowing date, drag its right end to change days, −/+ buttons next to both sliders, arrow keys on the bar.
3. Top of the Season tab: 3 plain conclusions from computed data only — how the season went, sowing ("in 9 of 10 years the last spring frost was over by {date}" — never "safe"), frost-free days (middle of 1981–2025, with range). Level words get a one-line meaning: Unusual ≈ "happens about 1 season in 10 here", Watch ≈ "about 1 in 4" (these restate the 10% / 25% cut-offs).
4. Crops tab: AI summary first; offline it shows a plain one-line fallback; cards stay the source of truth.
5. "?" next to unfamiliar words (frost-free days, soil moisture, plant greenness, rotation, legume, 9 of 10 years): one-sentence explanation in a small popover. One accuracy line on the main screen: "NASA data for the area, not your exact field. Check with an agronomist."
6. Place: "My location" button (browser geolocation, asks permission; denied → plain message, list and drawing still work). Village search: a build script fetches GeoNames KZ populated places for the 3 northern regions once, saves a small JSON in data/ (name EN/RU/KK, lat, lon, region); search is local. A found village is checked live (NASA POWER), like a typed point.
7. Kazakh: Lang = en | ru | kk; every copy object gets a kk version; AI summary asked in Kazakh. Machine-written by me — needs a native speaker's check before it is shown to judges as final.
Checks: typecheck, lint, tests, browser EN/RU/KK at phone and desktop width, independent diff review.

## 2026-12-01: simpler screen + risk diagram / упрощённый экран + диаграмма рисков

**Goal / Цель.** Anyone can understand the Season tab in 5 seconds: «Каким был сезон здесь, по сравнению с другими сезонами этого места». We add one risk diagram built only from numbers `summarizeSeason()` already computes. **No donut and no "% of field"** like agrouchet: dry spell, frost and soil are not parts of one whole, so those shares would be invented.

### 1. What the person sees, top to bottom (Season tab, phone)
1. Title + one-line lead (unchanged).
2. 4 town buttons + map. Village search, «Моё местоположение» and the drawing steps fold into one closed `<details>` «Другое место: поиск, моё место, нарисовать поле» / "Other place: search, my location, draw field" / KK equivalent.
3. seasonLine (unchanged): place, `formatWindow` + year, ended / so far / past season.
4. **Карточка «Каким был сезон {year}»** (RiskChart):
   - Header: `LevelIcon(worst)` + verdict sentence (the existing first line of SeasonAnswer, **without** the `LEVEL_HOW_OFTEN` clause; the zones show it).
   - 2–3 rows, one per `summary.threats` (dry, frost, soil). See the diagram spec below.
   - Zone legend printed once + `<Hint term="levels" />`.
   - Footer: source, period, data date, area, plus «Это прошлый сезон, а не прогноз и не оценка вреда посевам.»
   - Small season picker «Другой сезон ‹ 2026 ›» (the existing picker block, moved under the card header) so the demo can step to 1998.
5. One sowing line: «Сеять после {spring9of10} (весенние заморозки закончились к этой дате в 9 из 10 лет)» + `<Hint term="nineOfTen" />`. Keep the existing `a.sow` text if a one-date variant is not trivial.
6. Tips: only when some level ≠ normal, the first `ActionsNow` tip with its [source] tag, and «Ещё советы» closed. When all are normal there is nothing here (the verdict already says it).
7. Button «Сравнить культуры» (continueButton).
8. One visible line `t.limits`.
9. Closed `<details>` «Подробнее о сезоне» / "Season details" / KK. It holds: the fieldHealth h3 + Hint, sourceLine, the 3 existing **ThreatItem** rows (unchanged: value + unit, compare sentence, SeasonHistory, tips, How we know), frost-free days (the old SeasonAnswer line 3), the rest of ActionsNow, MonthStrip, and «Чего мы не знаем».
10. ShareBar (unchanged).

### 2. Diagram spec / Спецификация диаграммы
**Data (only existing fields):**
- `src/lib/indices/threats.ts:summarizeSeason` provides `threats[i].id` and `threats[i].ranking.{asBadOrWorse, pastCount, level}`, plus `year`, `firstOtherYear`, `lastOtherYear`, `window`.
- `src/lib/indices/rank.ts:CUTOFFS` sets the zone edges.
- `series.data.end` gives the data date (as in sourceLine), and `cell` gives the area size (as in notKnowItems).
- New pure helper `src/lib/indices/risk.ts`:
  - `riskPosition(r: Ranking) => { betterCount: r.pastCount - r.asBadOrWorse, position: 1 - r.asBadOrWorse / r.pastCount }`
  - `zoneEdges() => { watchFrom: 1 - CUTOFFS.watch, unusualFrom: 1 - CUTOFFS.unusual }`. Never hard-coded.
- No new science and no new dependency. Plain inline SVG, like SeasonHistory.

**Encoding (one row, ~343 px wide on a phone):**
- Line 1 (text): `LevelIcon(level)` + `threatTitle` + level-word pill (`LEVEL_WORD`). The soil title gets «, оценка» (`COPY.soil.valueNote`).
- Track (SVG, `aria-hidden`, 14–16 px tall, full width), left = легче/better, right = тяжелее/worse:
  - Zones are Норма [0, 0.75), Внимание [0.75, 0.90), Необычно [0.90, 1].
  - Texture plus colour: Normal is a plain `--normal-bg` fill, Watch has sparse diagonal hatching (`--watch-bg`), Unusual has dense cross-hatching (`--unusual-bg`). The hatching uses an SVG `<pattern>`. No gradients, no glass.
  - Marker: a dark tick at `position`, with the row's LevelIcon shape on it. Clamp it 1 px inside the zone given by `ranking.level`.
  - Every row uses the same scale.
- Line 2 (small text): reuse the existing `threatCompareText(lang, threat, summary)`, e.g. «В 34 из 45 других сезонов (1981–2025) засушливый период был таким же или длиннее.» It already exists in EN/RU/KK with checked grammar, and it handles ties correctly. Do not add a new "хуже, чем 0 из 45" phrasing.
- Axis ends under the last row only: «← легче» / «тяжелее →», EN "← milder" / "harsher →", KK «← жеңіл» / «ауыр →» (send to the KK reviewer).
- Tapping a row (a button at least 44 px tall) opens «Подробнее о сезоне» and that ThreatItem's `<details>`, then scrolls to it. This needs `id`s on the ThreatItem details.

**Not by colour alone:** icon shape (circle+check, triangle, octagon), the level word, zone texture, marker position, and the text sentence. Check in greyscale, light and dark.

**Text alternative:** `<section aria-labelledby>` with an `<ol>`. Each `<li>` holds the visible lines, so a screen reader gets title + level + compare sentence. The SVG stays `aria-hidden`, with no duplicate `role="img"`.

**Wording RU / EN / KK (new keys in page.tsx copy tables or RiskChart COPY):**
- Title: «Каким был сезон {year}» / "How season {year} went" / KK: «{year} маусымы қандай болды»
- Subtitle: «По сравнению с другими сезонами этого места, {first}–{last}» / "Compared with this place's other seasons, {first}–{last}" / KK: «Осы жердің басқа маусымдарымен салыстырғанда, {first}–{last}»
- Legend: «Норма · Внимание (худшая четверть) · Необычно (худшие 1 из 10)» / "Normal · Watch (worst quarter) · Unusual (worst 1 in 10)". KK reuses `LEVEL_WORD.kk` + reviewer.
- Footer: «NASA POWER (MERRA-2), {formatWindow} {year}, данные по {fullDate(end)}. Округа ≈{cell} км, не ваше поле. Влажность почвы — модельная оценка (0–1). Пороги выбрали мы, это не порог ущерба.» EN and KK mirror it, reusing the `areaNote` / `UI.colour` text where possible.
- Not a forecast: «Это прошлый сезон, а не прогноз и не оценка вреда посевам.» / "A past season, not a forecast and not crop damage." / KK via reviewer.
- If the season is in progress, add «пока, по {date}» / "so far, to {date}" (same rule as seasonLine).

### 3. What moves / Что убираем с глаз (nothing is deleted)
- SeasonAnswer: the verdict line becomes the card header. The sow line stays visible. The frost-free days line moves into «Подробнее о сезоне», and the same numbers are also on the Crops tab (SowingCheck).
- The `LEVEL_HOW_OFTEN` clause leaves the header; the zones and the legend + Hint carry it.
- areaNote and sourceLine merge into the diagram footer. The full sourceLine stays inside «Подробнее».
- The fieldHealth h3 and the 3 ThreatItem rows go inside «Подробнее о сезоне», unchanged.
- ActionsNow: one tip visible only when needed, the rest closed. The "no extra tips" empty state is hidden when everything is normal.
- **LandCondition (erosion, 2022, whole region) goes to the Sources tab** as «Земля в {регион}», with its own source lines kept. It is not about this season.
- MonthStrip goes into «Подробнее о сезоне» (it stays closed).
- «Чего мы не знаем» goes into «Подробнее»; the `t.limits` line stays visible.
- Left panel: search, my location and drawing steps go behind one closed toggle. The map view switcher (Map/Satellite/NDVI) is optional and only done if it is a 1-line change.

### 4. NOT changed / Не меняем
- `rank.ts`, `season.ts`, the `summarizeSeason` logic, CUTOFFS and all data files in `data/`.
- ThreatItem internals, SeasonHistory, PrintSheet (full numbers stay), DataMethod, the Crops tab (rotation cards, AI summary placement), ShareBar, URL params, the cache-first data path. No live API on the demo path.
- No new npm dependency, no chart library, no donut.

### 5. Files
- `C:\Users\Manas\OneDrive\Desktop\Field-Tracker\src\lib\indices\risk.ts` (new, pure: `riskPosition`, `zoneEdges`, `zoneOf`)
- `C:\Users\Manas\OneDrive\Desktop\Field-Tracker\src\lib\indices\risk.test.ts` (new, vitest)
- `C:\Users\Manas\OneDrive\Desktop\Field-Tracker\src\components\RiskChart.tsx` + `RiskChart.module.css` (new)
- `C:\Users\Manas\OneDrive\Desktop\Field-Tracker\src\components\ThreatCard.tsx`: export `LevelIcon`; add `id`/open control on ThreatItem `<details>`; optional `compact` prop on SeasonAnswer (verdict only, no how-often) instead of rewriting it.
- `C:\Users\Manas\OneDrive\Desktop\Field-Tracker\src\app\page.tsx`: seasonPanel reorder (lines ~862–920), picker placement, collapse of the left-panel options, LandCondition into the Sources panel, new EN/RU/KK strings.
- `C:\Users\Manas\OneDrive\Desktop\Field-Tracker\src\app\page.module.css`: spacing and toggle styles.
- `.hackathon/plan.md` (this section) and `README.md` (one line on the diagram, only if the README describes the screen).
- That is 6 files touched and over 3, so plan mode applies per CLAUDE.md. Wait for approval.

### 6. Checks
- `npm run typecheck`, `npm run lint`, `npm test`.
- New tests in `risk.test.ts`:
  - For every season at all 4 cached points, every threat satisfies `zoneOf(position) === ranking.level`. Edges are inclusive: `position >= unusualFrom` means unusual, and `>= watchFrom` means watch.
  - Kostanay 2026 gives 34/45, 45/45, 34/45 (all Normal) and positions ≈0.244 / 0 / 0.244. Kostanay 1998 gives Watch / Unusual / Unusual (10, 3, 4 of 45).
  - A summary with 2 threats renders without the soil row.
- Print 3 raw rows (year, cdd, fd, soil) next to the test output, per AGENTS.md.
- Browser, `npm run dev`, phone 375 px and desktop, RU/EN/KK, light and dark, greyscale screenshot:
  - Kostanay 2026: all markers left, verdict normal.
  - Kostanay 1998: triangle in the hatched zone, octagons in the cross-hatched zone.
  - The tap on a row opens the right ThreatItem.
  - The keyboard path works and touch targets are at least 44 px.
  - No horizontal scroll at 320 px.
- Run the `data-validator` agent, because a data-derived visual is new.
- Run `frontend-reviewer`, then `frontend-qa` on the local page. Fix Blocker and Major findings.
- Independent diff review by a subagent that sees only the diff.
- KK strings go to the KK grammar check (as in 3e4dc9d).
- Demo script: open Kostanay, then step the season picker to 1998 (Watch/Unusual/Unusual). That is 2 taps in a 30-second video.

### 7. Size estimate
About 3–4 h: risk.ts + test ~45 min, RiskChart + CSS ~1.5 h, page.tsx reorder + strings ×3 ~1 h, checks + review fixes ~1 h.

On-screen numbers before the first tap go from about 15–24 to about 6: the year, three "N of 45" counts, 1981–2025, the data date and the sow date. Every number keeps its source and date in the footer.

**Not verified:** the Kostanay figures come from a scratch recomputation and are not yet confirmed in the running app. Rendering has not been tested.

**Status 2026-12-01:** built. RiskChart on top of the Season tab, details folded, land figures on Sources, "Other place" folded on the left. typecheck, lint, 104 tests pass; checked in the browser (RU/EN/KK, phone and desktop, dark). Independent review: 7 minor findings fixed (model names from snapshot, KK grammar, no empty box, "three measures" wording, drawing panel cannot close while drawing). Not done: KK native-speaker check, greyscale screenshot.

## 2026-12-20: понятность для любого человека (по отчётам 3 оценщиков)

Оценщики: дизайн в браузере (ui-ux-pro-max, emil-design-eng), английский текст и русский текст (оба по essay: признаки текста от ИИ). Скилла humanizer на компьютере нет. Правило автора: сложные термины живут в плашках («?», «Как мы это знаем», «Подробнее», «Данные и метод»), и это не ошибка.

**A. Факты (исправить первыми)**
1. DataMethod.tsx: «вчерашний / двухдневный снимок» (EN: yesterday / 2 days back) устарело, после 33039f2 все слои берутся за 3 дня до сегодня. Также сломанная фраза «дни от 8 до и до 8 после».
2. ИИ-сводка (RotationSummary / lib/ai): для пшеница→горох→ячмень предложила «горох вместо ячменя», то есть горох после гороха, и перепутала цель («почва» против «вода»). Проверить существующую проверку фактов; добавить отказ при повторе культуры подряд или чужой цели, тогда показывать шаблонную фразу.

**B. Термины и слова**
3. Добавить «?» для уже написанных объяснений, которые нигде не показаны: soil, dry, legume (заголовки карточек, вариант «Добавить бобовую»). Добавить объяснение «азот».
4. Одно слово для одного понятия во всех 3 языках: дни без заморозков / дни с заморозком / дольше всего без дождя / обычно (медиана только в плашке) / дней до уборки / округа (ячейка сетки только в «Данные и метод») / советы / «Коротко» / «проверено» / «Может дать почве азот» / «в 9 годах из 10» / «1 из 4 худших» вместо «четверть» / FAO.
5. На главном экране без «?» убрать коды: «MERRA2, GEOSIT» в подписи сезона, имя модели gemini в подписи сводки, «0,62 из 1» → «0,62 по шкале 0–1». Коды перенести в «Данные и метод».
6. Кнопки говорят, что будет: «Проверить поле» → «Показать сезон для поля», «Подробнее/More» у ошибки → «Показать ошибку», «Результат» → «Ваши варианты», «Отменить» → «Отменить угол».
7. Кальки и канцелярит в RU: «пришла с ошибкой», «Стоит 90 дней» → «Выбрано», «Против этого места», «Нет доступных мест», «засухи» → «сухие периоды» (как в EN).
8. Текст плашек начинается с простой фразы, термин после неё (frostDatesNote, ffHow, waterA, legendMore, nineOfTen).
9. Фраза «в 45 из 45 сезонов было столько же или больше» для крайнего случая → «Меньше всего дней с заморозком с 1981 года».
10. KK: те же правки только там, где меняется смысл; носитель языка не проверял.

**C. Удобство**
11. Карта перехватывает прокрутку страницы колесом в одноколоночном виде → колесо выключить, кнопки +/− оставить.
12. Телефон: после выбора места прокрутить к «Как прошёл сезон» (сейчас результат на ~1640 px ниже).
13. Столбики графика сезонов 5 px не нажать пальцем → область нажатия на всю высоту колонки и кнопки ‹ ›.
14. Кнопка «?» заметнее (крупнее значок, контраст), у листа внизу на телефоне видимая кнопка ×.
15. EN/RU/KZ 36 px → 44 px; выбранный город отмечен не только цветом (галочка).
16. document.title и заголовок на RU/KK.
17. Если спутниковые снимки не загрузились, тихо показать обычную карту без тревожной надписи.

**D. Решает автор (противоречит прежним решениям)**
- Стекло и размытие (backdrop-filter) панелей: AGENTS.md запрещает, но добавлено по просьбе автора 2026-11-24. Оставить или сделать плотные панели?
- Нажатие на строку угрозы уводит вниз в «Подробнее о сезоне» (решение 2026-11-29/12-01). Раскрывать на месте?
- В строках угроз нет числа, только «Норма». Добавить «16 дней · Норма»?
- Севооборот стартует пустым. Подставить пример «пшеница → пшеница → ячмень» с пометкой «Пример»?

Проверка после правок: typecheck, lint, tests; браузер EN/RU, телефон и компьютер; независимый frontend-review по диффу.

**Status 2026-12-20 (evening):** the project is now a standalone app; AGENTS.md rewritten (design rules from the Emil Kowalski, Apple, taste and ui-ux skills; Liquid Glass; native Apple-style scroll). Built: Liquid Glass tokens (clear tint, rim and specular highlights, no nested glass, reduced-transparency fallback, 4.5:1 checked over white and black); phone layout with the map pinned at the top and the panels scrolling over it, map dims slightly as it is covered; smoothScroll.ts removed; map wheel zoom only full screen (trackpad pinch still zooms); threat rows show the value and open in place; rotation starts with a labelled example (no AI summary, share link or print for it); Gemini advice fixed (no legume next to a legume, soil advice only for an option that adds a legume, no pea-only prompt examples). Decisions D answered by the user: glass stays but as real Liquid Glass. Not done: edge refraction (SVG displacement, Chromium only), compact sticky header, README still describes the hackathon.

**2026-12-21: plain words for a novice + glass by the owner's references.** Three persona reviewers (farmer, newcomer, RU editor) read the screen. Done: every season row now leads with a verdict chip (Как обычно / Лучше обычного / Хуже обычного / Намного хуже обычного), an anchor «Обычно здесь около N» and «в N годах из 10 (n из 45)»; season headline «Хороший / Обычный / Тяжелее обычного сезон»; legend without «четверть/десятая»; «Когда сеять» says «Обычно без заморозка» or «Есть риск заморозка»; rotation chips «Успевает между заморозками: 9 лет из 10», «Пьёт меньше воды», with a note why the count differs from «Когда сеять»; «Стоит» calques gone; tips reworded. "N из 10" never says 10 unless every year counted. Glass: thinner tint, 24px blur, top gloss; lime glowing drop for the selected tab/language/theme/map view that flows (stretches) between tabs. Not done: a one-line conclusion over the rotation cards, a «Минус:» line on options, KK native check.

- 2026-12-21: Liquid Glass, pass 2. Edge refraction (SVG displacement after the blur, Chromium only, off while the map moves, off on panels taller than 1400 px), brighter rim and top-left gloss, dark tint 0.52, tab bar as glass bubbles with a glowing lime drop. Contrast over bright satellite imagery not measured.

## 2026-12-24: critics loop, target 9
- Round 1: design 6.3, usability 5.4, speed 5.5. Round 2: 7.4 / 6.7 / 8.0, accessibility 7.3. Round 3: running.
- Done: three question tabs, one frost method, rain and heat in the season verdict, value-based scales, offline for own places (public/sw.js, src/lib/power/saved.ts), Back button, link checks, summer satellite picture, lime field.
- Open: Kazakh not checked by a native speaker; data and method section only in RU/EN; no real phone tested; not deployed.

## 2026-12-24: after round 4 (design 7.6, usability 7.3, speed 8.2, accessibility 8.0)
Fixed: no "best dates" when no date works; saved pages open at once on a weak signal.
Next, in this order (full reports: scratch file r4.txt, may be gone):
1. What to sow: real years (2024, 2025, 2026) and advice for spring 2027; compare the two crops, not the weakest one; same in the share text.
2. Season rows: bars from less to more with the bad zone on its side; title "Много жары, остальное как обычно"; 2012 tip must not clash with the verdict; status word and chevron in fixed columns.
3. When to sow: dates first, one control for the variety's days; frost-only note right under the dates; wide lime band.
4. Table: take the crops out of the "Сейчас" header, no mid-word break, bottom padding.
5. Focus after the green buttons and in the draw bar (inline ref steals focus on every render); Escape leaves drawing.
6. Satellite: retry single tiles, accept a picture with 70% of tiles, detail layers only after zoom rests; even out the seam.
7. Area limit 40-64 / 40-95 is far wider than northern Kazakhstan (accepts Tashkent).
8. Search: Боровской for "Боровское"; the typed name first; coordinates in the search field.
9. Phone first screen: fewer controls, example marked on its card.
Round 5 has a fifth critic (layout, site-critics-round.js). Every critic must reach the bar separately. The user typed 9 here; another session relayed 8.5: confirm with the user at 8.5.

## 2026-12-24 (late): owner's list
Done: the lime drop on the language and map switches; zoom buttons in the bottom left corner; new choice of crops (planNext: 23 crops to pick, 3 different options, advice for spring 2027 from real years 2024-2026); new prompt and answer check. This closes items 1 and 4 above.
Default days to ripen are now the middle of the Saskatchewan range (wheat 110, was FAO's 120), so "When to sow" dates and odds changed too. Not checked by an agronomist.
