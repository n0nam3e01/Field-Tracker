# Field Tracker: project rules

## What this is
A standalone web app (it started at NASA Space Apps 2026; the hackathon is over and its rules no longer apply). A farmer in northern Kazakhstan, with no technical or GIS background and often on a phone, picks a place and sees:
1. How the latest season went at that place compared with every season since 1981 (rain, dry spells, heat, frost, soil moisture), in plain words, with what can be done.
2. What to sow next spring: from the last three years' crops, up to 3 crops, each good for something else, one of them the tip. Never one crop for every field.
3. When to sow: the date with the fewest frosts for each crop.

Languages: EN, RU, KK. Data: NASA POWER daily weather (cached in `data/` and `public/data/`), NASA GIBS imagery for the map (display only), FAO and Saskatchewan crop values, official Kazakhstan land figures. `.hackathon/` is an archive from the hackathon: `brief.md`, `demo.md`, pitch and video files are history, not rules. Plans still go in `.hackathon/plan.md`.

## Truth rules (product integrity, always)
- Real data only for anything shown as fact. Anything mocked is labelled "Sample data" in the UI and in code.
- Never invent numbers, units, dates, coordinates, citations or quotes.
- Every number on screen has a unit, a source and a date, on screen or one tap away.
- One method per number: years without frost always mean one fixed sowing date per crop (`bestSowing`), on every tab, in print and in the AI facts.
- The season headline (`seasonVerdict`) names the weather, never the harvest; one good measure never outweighs a bad one.
- State limits plainly: the weather is for a ~55 km area, not one field; nothing here predicts yield, damage or prices.
- The app works offline from cached data; a live API call is never required for the main flow.
- Sanity-check every data transform against the source (ranges, units, missing-value flags, time zone). Print a few raw rows next to the output.
- The AI summary only rewrites facts the app computed. Choices (which crops to offer, which one is the tip) are made in code by named rules (`planNext`), never by the model. Its output is checked against the facts and dropped if it fails.

## Words
- Write for a neighbour who never studied agronomy. Short active sentences, one idea each, "you"/«вы»/«сіз».
- **Hard terms live in hint chips.** On the main path a term is either plain or has a "?" (`Hint`, text in `src/lib/i18n/glossary.ts`) next to it. Index codes, model names and statistics words (CDD, ETCCDI, T2M_MIN, MERRA-2, NDVI, median, percentile, grid cell, model names) go only into "How we know", "Details" or "Data & method". Inside "How we know" and "Details", lead with a plain sentence and put the code in brackets after it.
- One name per idea on every screen and in every language; never vary it for style. The names: frost-free days (RU «дни без заморозков»), days with frost («дни с заморозком»), longest dry spell («дольше всего без дождя»), usual («обычно»), days to harvest («дней до уборки»), the area («округа»), tips («советы»), "In short" («Коротко»).
- Odds as "N years out of 10", never "quarter", "tenth" or "percentile" on the main path.
- Labels say what happens: "Show season for this field", not "Check" / "More" / "Result".
- No filler, no stock AI phrasing, no lorem ipsum, no invented statistics. Russian: verbs instead of verbal nouns, no calques from English ("Выбрано", not "Стоит"; «по сравнению с», not «против»).
- Use the `essay` skill's signs-of-AI-writing list when writing or reviewing copy.

## Design
Use the installed skills: `emil:emil-design-eng`, `emil:apple-design`, `emil:animate`, `emil:mobile-native`, `emil:animation-performance`, `emil:fix-layout-shift`, `emil:break-ui`, `taste-skill:design-taste-frontend`, `ui-ux-pro-max:ui-ux-pro-max`. The rules below are the project's distillation; when a skill and this file disagree, this file wins.

### Feel
- Calm, practical, Apple-like: content first, chrome recedes, one primary action per screen (the `--go` button). Secondary actions look secondary.
- Colour carries meaning only (`--go`, `--watch`, `--unusual`, `--data-rain`). Status is never colour alone: always a word plus an icon or pattern.
- One system: one card style, one button pair (primary = `--go` fill, secondary = tinted), the radius scale (`--radius-sm` 12 / `--radius` 18 / `--panel-radius` 26 / `--radius-pill`), the 4/8 px `--space-*` scale, the 1.2 type scale (`--step-*`). No one-off sizes, no raw hex in modules, at most two boxes nested.
- Banned: purple-blue gradients, generic SaaS hero, emoji as icons, decorative gradient orbs, glossy gradient pills, tilt cards.

### Liquid Glass (floating panels and controls over the map)
Glass means clear, refracting glass like Apple's Liquid Glass, not a dark blurred slab.
- See-through frosted glass (the owner's reference: liquidglassdesign.com "Liquid Glass Widget Components"): a thin tint (`--glass-fill`: white 50 % light, ink 58 % dark) with `backdrop-filter: blur(24px) saturate(170–180%)` so the map's colours glow through, a soft gloss across the top (`--glass-gloss`) and a bright thin rim. Cards inside a panel are tinted layers of the same glass (`--ctl-fill`), not opaque white boxes. Sticky chrome inside a panel (tab bar) uses the denser `--chrome-fill`. No `brightness()` or `saturate()` below 1. Blur above 24 px is not allowed.
- Accent: the selected main tab, language and map view are a plain pill in the text colour (`--drop`, `--drop-ink`), with no glow or gradient (the owner dropped the neon lime on 2026-12-25). The pill still flows to the new choice (`Switch`, tabs). Theme and other choices stay flat. The farmer's field on the map keeps the lime outline (`--field-line`) so it shows on snow and forest. `--go` stays the primary action colour.
- Edges sell it: a 1 px inner highlight on the top edge, a soft inner shade on the bottom edge (inset box-shadows), and a faint outer shadow for depth. No SVG displacement in `backdrop-filter`: measured on 2026-12-24, it cut panel scrolling at 1080p from about 150 to 42 frames a second.
- Hierarchy by material: big surfaces (side panels, sheets) get a little more blur and depth than small chips. Never stack glass on glass: only surfaces that sit directly on the map are glass; buttons and `summary` rows inside a glass panel are plain tinted fills without their own backdrop-filter (a nested backdrop-filter samples only the panel, not the map).
- Legibility first: text on glass meets 4.5:1, computed with the tint composited over pure white and over the darkest map tile; add a denser layer under text blocks where needed, and use weight 500+ for small text on glass.
- Never animate or transition `backdrop-filter`. Glass sits only on a few fixed surfaces, never on every card in a scrolling list.
- `prefers-reduced-transparency: reduce` (Chromium only; Safari ignores it) and `prefers-contrast: more`: solid `--surface`, no backdrop filter, visible 1 px border.

### Motion
- Frequency gate first: things done many times a day (year, crop, map pan/zoom, keyboard actions) get no animation, or a colour/opacity change of 150 ms or less. Exception chosen by the owner: the pill of the tabs, the language and the map view flows to the new choice (glide plus a stretch, 320–380 ms, `--ease-drawer`, no overshoot, off under reduced motion).
- Every animation has a purpose (feedback, spatial link, state change, avoiding a jarring jump). No purpose, no animation.
- Easing and duration come from tokens in `globals.css` `:root`, never raw values in modules: `--ease-out` cubic-bezier(0.22, 1, 0.36, 1) for enter/exit (exists), `--ease-in-out` cubic-bezier(0.77, 0, 0.175, 1) for on-screen moves and `--ease-drawer` cubic-bezier(0.32, 0.72, 0, 1) for sheets (create them there when first needed). Never `ease-in`, never overshoot unless a gesture carried momentum.
- Durations: press 90–160 ms, popovers 125–200 ms, menus 150–250 ms, sheets and dialogs 250–400 ms. Exits are ~60–70 % of entrances. Nothing a farmer triggers repeatedly takes over 300 ms.
- Animate only `transform` and `opacity` (plus `clip-path`, and `grid-template-rows` 0fr→1fr for disclosures). Never `transition: all`; never width, height, top, left, margin or box-shadow.
- Entrances start at `scale(0.95–0.97)` + opacity 0, never `scale(0)`; popovers grow from their trigger (`transform-origin`).
- Press feedback on every tappable thing: `:active { transform: scale(0.97) }`, uniform (not squashed). Hover only inside `@media (hover: hover) and (pointer: fine)`, colour/opacity only.
- Toggles use CSS transitions (interruptible), not keyframes. Never block input during an animation; correct state never waits for `transitionend`.
- One first-reveal of the season result after a place is picked (time-based, not scroll-driven): at most 4 cards, each rises 12 px and fades in over 200 ms, 40 ms apart. Never again for the same content, never on tables, sources or Data & method.
- Do not animate data: charts, the month table, numbers and status chips never redraw from zero or count up.
- No infinite loops on persistent elements; only an active loading indicator may loop. No spinner for waits under ~300 ms.
- `prefers-reduced-motion: reduce`: remove movement, scale, parallax and stagger; keep short opacity/colour changes; every scroll effect shows its finished state; Leaflet moves with `{ animate: false }`. Nothing is ever left at opacity 0.

### Scroll (Apple-style, native only)
Scrolling stays native: no scroll-jacking, no smooth-scroll libraries (Lenis, Locomotive, GSAP ScrollSmoother), no animation library added for page effects. Programmatic scrolling only after a user action (for example jump to the result), instant under reduced motion. Phones scroll the page (`scroll(root)`); the desktop side panel scrolls itself (`scroll(nearest)`): name the scroller in each effect. Effects use CSS `animation-timeline: scroll()` / `view()` with `animation-range` inside `@supports (animation-timeline: view())` (Chromium and Safari 26+, not Firefox by default), are scrubbed (they reverse on the way up), and degrade to the resting state at the top of the page. Effects to build:
0. **Current layout.** Below 1024 px: a short map, then one solid sheet (search, place, sticky tabs, answer). From 1024 px: a full-screen map with two glass panels; only the answer under the tabs scrolls.
1. **Map with a sheet over it (Apple Maps), not built.** On phones the map becomes sticky at the top (`45svh`; today it is `45vh` and not sticky) and the results panel slides up over it with native scroll; optionally the map scales 1→0.97 and dims to 0.25 as the sheet covers it.
2. **Compact sticky header (large-title collapse).** The panel title scales 1→0.85 (origin left) and a hairline fades in over the first 64 px of scroll. Reserve the header's height so nothing shifts.
3. **Scroll-edge fade** under floating chrome and on horizontal scrollers (month table): a short mask that appears only when content is scrolled under it (animate an `@property`-registered length, or crossfade a pseudo-element's opacity).
4. **Sticky section titles** in long panels (iOS grouped lists), solid background behind them.
Exception chosen by the owner (2026-12-25): the presentation at `/pitch` has one CSS 3D phone (`src/app/pitch/phone.ts`) with real app screenshots. It tips over, stands up and turns on two pinned slides while the reader scrolls. Scrolling itself stays native, nothing loops, and reduced motion or a very low screen gets a plain list. Its slides use bright, still mesh gradients (three or four spots of colour over a base, with a fine grain), pale ones behind numbers, one pill call to action with a round arrow and plain light cards (sources: Awwwards palettes and 21st.dev blocks, named in `pitch.module.css`); there colour is decoration. White text always sits on the plain base colour, never on a bright spot. No neon, no gradient text. No drawn landscapes, no WebGL scenes. The app itself keeps the rules below.

Not allowed: parallax on text or over the map, pinned scrollytelling, scroll-scrubbed video, horizontal scroll-jacked galleries, reveal-on-scroll for every block.

### Touch and mobile
- Mobile-first, one column on phones; breakpoints 360 / 1024 / 1280 only (container queries inside panels). No horizontal scroll at 320 px.
- Tap targets at least 44×44 px (48 for primary actions and disclosure rows), 8 px apart. `touch-action: manipulation` on controls; no `user-select: none` on data.
- The map must not trap page scroll: wheel zoom off when the map sits in the page flow; +/− buttons stay.
- After a place is picked on a phone, bring the result into view.
- Inputs at 16 px or more; never disable pinch-zoom. Use `100dvh`/`svh`, not `100vh`; pad fixed bars with `env(safe-area-inset-*)`; `overscroll-behavior: contain` on inner scroll panels.
- Hints open on tap, Enter or Space (not on focus alone), close on Escape or a tap outside, and the phone sheet has a visible close button.

### Type, colour, layout
- Body text 16–17 px, line-height 1.5, 35–65 ch. Nothing under 12 px, captions at least 14 px with 4.5:1 contrast in both themes. Headings 600–700 with `text-wrap: balance`; large headings letter-spacing −0.01 to −0.02 em.
- Numbers that update or sit in columns use `font-variant-numeric: tabular-nums`. Never truncate numbers, units or dates.
- Long RU/KK words and place names wrap (`overflow-wrap: anywhere`, `min-width: 0` on text columns). Labels that change (EN/RU/KK, "Copy" → "Copied") must not resize their control.
- Reserve space for anything that loads (map, chart, AI summary, banners). Target CLS under 0.1.
- Every async view has loading, error and empty states; errors say the cause and offer a retry; the previous result stays while the new one loads.
- Charts: units on axes, legend next to the chart, exact values on tap and focus, a text summary next to them, bars tappable on a phone (whole column is the hit area).

## Code
- Next.js + TypeScript strict, CSS Modules. No `any`, no `@ts-ignore` without a comment saying why.
- Data fetching and transforms live in their own modules (`src/lib/*`), separate from UI.
- All UI text goes through `copy(en, ru, kk)`; the three objects keep the same shape.
- Secrets in `.env.local`. Never commit or print them.
- No new dependency without a one-line reason. No refactors nobody asked for.
- README keeps: what it does, datasets, how to run in 3 commands. No challenge or judging sections.

## Workflow
1. Anything over about 30 minutes: write the plan to `.hackathon/plan.md` first and wait for approval.
2. One working flow end to end before polish.
3. Commit after every working step with a clear message.
4. Before saying "done": run the app and look at the real output in EN and RU, on phone and desktop width; run `npm run typecheck`, `npm run lint`, `npm test`. Report what was verified and what was not, including what was only checked in emulation rather than on a device.
5. After a non-trivial UI change, get an independent review from a subagent that sees only the diff, using the design skills above. Fix Blocker and Major findings.
6. After changing code that fetches or transforms scientific data, check the numbers against the raw source rows.
