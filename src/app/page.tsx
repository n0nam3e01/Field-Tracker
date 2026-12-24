"use client";

import dynamic from "next/dynamic";
import { flushSync } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LangSwitch } from "@/components/LangSwitch";
import { useLiquidGlass } from "@/components/LiquidGlass";
import { MapView } from "@/components/MapView";
import { PinIcon, PlacePicker } from "@/components/PlacePicker";
import { PrintSheet } from "@/components/PrintSheet";
import { EXAMPLE_ROTATION, ROTATION_YEARS, RotationSection, type RotationInput } from "@/components/RotationSection";
import { SeasonTab } from "@/components/SeasonTab";
import { ShareButton } from "@/components/ShareBar";
import { Sources } from "@/components/Sources";
import { DAYS_MAX, DAYS_MIN, SOW_MAX, SOW_MIN, SowingCheck, type SowingInput } from "@/components/SowingCheck";
import { Tabs } from "@/components/Tabs";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { seasonVerdict, ThreatBody } from "@/components/ThreatCard";
import ui from "@/components/ui.module.css";
import { CROP_BY_ID } from "@/lib/crops/crops";
import { frostFreeByYear } from "@/lib/crops/frost";
import { frostDates as computeFrostDates } from "@/lib/crops/frostDates";
import { placeLabel, plural } from "@/lib/i18n/format";
import { copy, useLang } from "@/lib/i18n/lang";
import { monthStrip } from "@/lib/indices/months";
import { summarizeSeason } from "@/lib/indices/threats";
import { centroid, m2ToHa, MIN_DRAW_ZOOM, MIN_FIELD_M2, polygonAreaM2, selfIntersects, type LatLon } from "@/lib/map/geo";
import { gibsTileUrl, hlsStack, imageryDate, layerFor, type ViewMode } from "@/lib/map/gibs";
import { cleanPlaceName } from "@/lib/places/name";
import { cellSizeKm } from "@/lib/power/grid";
import { loadLiveSeries, topUpSeries } from "@/lib/power/live";
import { loadCachedSeries, loadDemoPoints } from "@/lib/power/load";
import type { DemoPoint, PowerSeries } from "@/lib/power/types";
import styles from "./page.module.css";

const T = copy(
  {
    loadingMap: "Loading map…",
    mapUnavailable: "Map unavailable",
    yourField: "Your field",
    ha: "ha",
    crosses: "The lines cross. Tap the corners in order, or undo.",
    tooSmall: "Too small for a field. Spread the corners out.",
    loading: (place: string) => `Asking NASA for the weather near ${place} since 1981. This takes up to half a minute.`,
    loadingSaved: "Loading the weather…",
    tryAgain: "Try again",
    where: "Place and map",
    change: "Change",
    example: (place: string) => `This is an example: ${place}.`,
    pick: "Find my village",
    results: "Results",
    tabs: { season: "Season", crops: "What to sow", sowing: "When to sow" },
    notEnough: "Not enough full seasons here to compare.",
    sources: "Where the numbers come from and what we don't know",
    zoomIn: "Zoom in (+), then tap the field corners",
    corners: (n: number) => `${n} ${plural("en", n, ["corner", "corners"])}`,
    done: "Done", undo: "Undo", cancel: "Cancel",
    imagery: "Imagery",
    share: (place: string, year: number, verdict: string) => `${place}, season ${year}: ${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}.`,
    loadError: (network: boolean): string => (network ? "Could not load the weather. Check the internet and try again." : "NASA answered with an error. Try again in a few minutes."),
    townsError: "Could not load the towns. Check the internet and try again.",
  },
  {
    loadingMap: "Загружаем карту…",
    mapUnavailable: "Карта недоступна",
    yourField: "Ваше поле",
    ha: "га",
    crosses: "Линии пересекаются. Ставьте углы по порядку или отмените.",
    tooSmall: "Слишком мало для поля. Раздвиньте углы.",
    loading: (place: string) => `Запрашиваем у NASA погоду с 1981 года: ${place}. Это занимает до полуминуты.`,
    loadingSaved: "Загружаем погоду…",
    tryAgain: "Попробовать снова",
    where: "Место и карта",
    change: "Сменить",
    example: (place: string) => `Это пример: ${place}.`,
    pick: "Найти своё село",
    results: "Результаты",
    tabs: { season: "Сезон", crops: "Что сеять", sowing: "Когда сеять" },
    notEnough: "Здесь мало полных сезонов для сравнения.",
    sources: "Откуда цифры и чего мы не знаем",
    zoomIn: "Приблизьте (+) и отметьте углы поля",
    corners: (n: number) => `${n} ${plural("ru", n, ["угол", "угла", "углов"])}`,
    done: "Готово", undo: "Отменить", cancel: "Выйти",
    imagery: "Снимки",
    share: (place: string, year: number, verdict: string) => `${place}, сезон ${year}: ${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}.`,
    loadError: (network: boolean) => (network ? "Погода не загрузилась. Проверьте интернет и попробуйте снова." : "NASA ответила с ошибкой. Попробуйте через несколько минут."),
    townsError: "Города не загрузились. Проверьте интернет и попробуйте снова.",
  },
  {
    loadingMap: "Карта жүктеліп жатыр…",
    mapUnavailable: "Карта қолжетімсіз",
    yourField: "Сіздің алқабыңыз",
    ha: "га",
    crosses: "Сызықтар қиылысады. Бұрыштарды ретімен қойыңыз немесе соңғысын алып тастаңыз.",
    tooSmall: "Алқап үшін тым кішкентай. Бұрыштарды алшақтатыңыз.",
    loading: (place: string) => `NASA-дан 1981 жылдан бергі ауа райын сұрап жатырмыз: ${place}. Бұл жарты минутқа дейін созылады.`,
    loadingSaved: "Ауа райы жүктеліп жатыр…",
    tryAgain: "Қайталау",
    where: "Орын және карта",
    change: "Ауыстыру",
    example: (place: string) => `Бұл — мысал: ${place}.`,
    pick: "Ауылымды табу",
    results: "Нәтижелер",
    tabs: { season: "Маусым", crops: "Не егу", sowing: "Қашан егу" },
    notEnough: "Мұнда салыстыруға толық маусымдар аз.",
    sources: "Сандар қайдан және біз не білмейміз",
    zoomIn: "Жақындатып (+), алқап бұрыштарын белгілеңіз",
    corners: (n: number) => `${n} бұрыш`,
    done: "Дайын", undo: "Болдырмау", cancel: "Шығу",
    imagery: "Суреттер",
    share: (place: string, year: number, verdict: string) => `${place}, ${year} маусымы: ${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}.`,
    loadError: (network: boolean) => (network ? "Ауа райы жүктелмеді. Интернетті тексеріп, қайталаңыз." : "NASA қате жауап берді. Бірнеше минуттан кейін қайталаңыз."),
    townsError: "Қалалар жүктелмеді. Интернетті тексеріп, қайталаңыз.",
  },
);

const PointMap = dynamic(() => import("@/components/PointMap"), { ssr: false });

type Load<X> = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: X };
type Tab = "season" | "crops" | "sowing";
type Field = { ring: LatLon[] | null; center: LatLon; areaHa: number | null; name?: string };

/** First visit without a place in the address: a real, saved place shown as a labelled example. */
const EXAMPLE_PLACE = "kostanay";
/** The last view (the address query), so a farmer who comes back lands on their own village. */
const LAST_KEY = "ft:last";
/** Panels float over a full-screen map from this width (page.module.css, src/lib/map/layout.ts). */
const WIDE = 1280;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Page() {
  const lang = useLang();
  const t = T[lang];
  const [points, setPoints] = useState<Load<DemoPoint[]>>({ state: "loading" });
  const [pointsAttempt, setPointsAttempt] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [example, setExample] = useState(false);
  /** The place form is open. Closed after a pick, so the place takes one row and the answer comes first. */
  const [picking, setPicking] = useState(true);
  const [focusSearch, setFocusSearch] = useState(0);
  const [field, setField] = useState<Field | null>(null);
  const [mode, setMode] = useState<ViewMode>("satellite");
  const [imageryFailed, setImageryFailed] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState<LatLon[]>([]);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [zoomOk, setZoomOk] = useState(false);
  /** null = the latest complete season. A new place resets it. */
  const [seasonYear, setSeasonYear] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; result: Load<PowerSeries> } | null>(null);
  const [tab, setTab] = useState<Tab>("season");
  const [rotation, setRotation] = useState<RotationInput>({ years: [...EXAMPLE_ROTATION], priority: "soil", days: {}, example: true });
  const [sowing, setSowing] = useState<SowingInput>({ sow: null, days: null, crop: null });
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  /** True once the start state was read from the address, so writing the address back cannot wipe it first. */
  const [urlRead, setUrlRead] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);
  const placeRef = useRef<HTMLElement>(null);
  useLiquidGlass(resultsRef);
  useLiquidGlass(placeRef);

  const loadKey = selected === "field" ? (field ? `field:${field.center.map((x) => x.toFixed(4)).join()}#${attempt}` : null) : selected ? `${selected}#${attempt}` : null;
  const series: Load<PowerSeries> | null = !loadKey ? null : loaded?.key === loadKey ? loaded.result : { state: "loading" };

  useEffect(() => {
    const ac = new AbortController();
    loadDemoPoints(ac.signal)
      .then((data) => {
        setPoints({ state: "ready", data });
        // Start state from the address (a shared link), or else the last view on this device. Unknown values are ignored.
        let query = window.location.search;
        if (!new URLSearchParams(query).size) {
          try {
            query = localStorage.getItem(LAST_KEY) ?? "";
          } catch {
            // Storage blocked: start with the example.
          }
        }
        const q = new URLSearchParams(query);
        const int = (k: string, lo: number, hi: number) => {
          const n = Number(q.get(k));
          return q.get(k)?.trim() && Number.isInteger(n) && n >= lo && n <= hi ? n : null;
        };
        setSeasonYear(int("season", 1981, 2100));
        const rot = (q.get("rotation") ?? "").split(",");
        const priority = q.get("priority") === "water" ? "water" : "soil";
        const ownCrops = rot.length === ROTATION_YEARS && rot.every((id) => Object.hasOwn(CROP_BY_ID, id));
        setRotation((r) => ({ ...r, priority, ...(ownCrops ? { years: rot, example: false } : {}) }));
        const crop = q.get("crop");
        setSowing({ sow: int("sow", SOW_MIN, SOW_MAX), days: int("days", DAYS_MIN, DAYS_MAX), crop: crop && Object.hasOwn(CROP_BY_ID, crop) ? crop : null });
        const view = q.get("tab");
        if (view === "crops" || view === "sowing") setTab(view);

        const place = q.get("place");
        const lat = q.get("lat")?.trim() ? Number(q.get("lat")) : NaN;
        const lon = q.get("lon")?.trim() ? Number(q.get("lon")) : NaN;
        if (place && data.some((p) => p.id === place)) {
          setSelected(place);
          setPicking(false);
        } else if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
          const name = cleanPlaceName(q.get("name"));
          setField({ ring: null, center: [lat, lon], areaHa: null, ...(name ? { name } : {}) });
          setSelected("field");
          setPicking(false);
        } else if (data.some((p) => p.id === EXAMPLE_PLACE)) {
          setSelected(EXAMPLE_PLACE);
          setExample(true);
        }
        setUrlRead(true);
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setPoints({ state: "error", message: errorDetail(e) });
      });
    return () => ac.abort();
  }, [pointsAttempt]);

  useEffect(() => {
    if (!selected || !loadKey) return;
    const ac = new AbortController();
    const load = selected === "field" && field
      ? loadLiveSeries(field.center[0], field.center[1], field.name ?? "Your field", ac.signal)
      : loadCachedSeries(selected, ac.signal);
    load
      .then((data) => {
        setLoaded({ key: loadKey, result: { state: "ready", data } });
        if (selected === "field") return;
        // Saved towns: show the saved copy at once, then add the days NASA POWER has published since.
        return topUpSeries(data, ac.signal).then((fresh) => {
          if (!ac.signal.aborted && fresh !== data) setLoaded({ key: loadKey, result: { state: "ready", data: fresh } });
        });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setLoaded({ key: loadKey, result: { state: "error", message: errorDetail(e) } });
      });
    return () => ac.abort();
    // `field` is read only for its centre and name, and its centre is part of loadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, loadKey]);

  const data = series?.state === "ready" ? series.data : null;
  const summary = useMemo(() => (data ? (summarizeSeason(data, seasonYear ?? undefined) ?? summarizeSeason(data)) : null), [data, seasonYear]);
  const ffy = useMemo(() => (data ? frostFreeByYear(data) : []), [data]);
  const frostDates = useMemo(() => computeFrostDates(ffy), [ffy]);
  const strip = useMemo(() => (data && sourcesOpen ? monthStrip(data) : null), [data, sourcesOpen]);
  const cell = useMemo(() => (data ? cellSizeKm(data.lat) : null), [data]);
  const latestYear = summary?.years[summary.years.length - 1];
  // The latest season is still running when the data ends on or before the season's last day.
  const running = !!summary && !!data && summary.year === latestYear &&
    data.end < `${summary.year}-${String(summary.window.endMonth).padStart(2, "0")}-${String(summary.window.endDay).padStart(2, "0")}`;

  // The address that reopens this view.
  const shareQuery = useMemo(() => {
    const q = new URLSearchParams();
    if (example || !selected) return "";
    if (selected === "field" && field) {
      q.set("lat", field.center[0].toFixed(4));
      q.set("lon", field.center[1].toFixed(4));
      if (field.name) q.set("name", field.name);
    } else q.set("place", selected);
    if (seasonYear !== null && summary?.year === seasonYear) q.set("season", String(seasonYear));
    if (!rotation.example && rotation.years.every((y) => y !== null)) q.set("rotation", rotation.years.join(","));
    if (rotation.priority !== "soil") q.set("priority", rotation.priority);
    if (sowing.crop) q.set("crop", sowing.crop);
    if (sowing.sow !== null) q.set("sow", String(sowing.sow));
    if (sowing.days !== null) q.set("days", String(sowing.days));
    if (tab !== "season") q.set("tab", tab);
    // Plain commas keep the link readable (?rotation=wheat,wheat,barley); they are allowed in a query string.
    return q.toString().replace(/%2C/g, ",");
  }, [selected, example, field, seasonYear, summary?.year, rotation, sowing, tab]);
  useEffect(() => {
    if (!urlRead) return;
    // Debounced: dragging the sowing bar changes the address many times a second, and Safari throws after about 100
    // history calls in a short time.
    const timer = setTimeout(() => {
      const path = `${window.location.pathname}${shareQuery ? `?${shareQuery}` : ""}`;
      try {
        if (path !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", path);
        if (shareQuery) localStorage.setItem(LAST_KEY, shareQuery);
      } catch {
        // The address and the memory of the last place are conveniences; the page works without them.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [shareQuery, urlRead]);
  const shareUrl = typeof window === "undefined" ? "" : `${window.location.origin}${window.location.pathname}${shareQuery ? `?${shareQuery}` : ""}`;

  const town = points.state === "ready" ? points.data.find((p) => p.id === selected) : undefined;
  const placeName = selected === "field" ? (field?.name ?? t.yourField) : town ? placeLabel(lang, town.id, town.label) : "";

  // The picture of the map: always 15 July of the shown season, when fields can be told apart (never winter snow).
  const imageryYear = summary?.year ?? new Date().getUTCFullYear();
  const imagery = useMemo(() => {
    if (mode === "map") return null;
    const layer = layerFor(mode, imageryYear);
    const d = imageryDate(layer, imageryYear);
    return { ...d, url: gibsTileUrl(layer, d.date), detail: mode === "satellite" ? hlsStack(d.date).map((h) => h.url) : [] };
  }, [mode, imageryYear]);
  // One missing tile is normal; only when the first tiles fail and none loads is the picture given up.
  const tiles = useRef({ url: "", ok: 0, bad: 0 });
  const onTile = useCallback((url: string, ok: boolean) => {
    if (tiles.current.url !== url) tiles.current = { url, ok: 0, bad: 0 };
    const c = tiles.current;
    if (ok) c.ok++;
    else c.bad++;
    if (!ok && c.ok === 0 && c.bad === 3) {
      setMode("map");
      setImageryFailed(true);
    }
  }, []);

  /** Phones: the answer comes to the top of the screen. From WIDE it is always in view. */
  const showResults = useCallback(() => {
    if (window.innerWidth >= WIDE) {
      resultsRef.current?.scrollTo({ top: 0 });
      return;
    }
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" }));
  }, []);
  const choose = useCallback((id: string) => {
    setSelected(id);
    setExample(false);
    setPicking(false);
    setSeasonYear(null); // a past year never sticks silently to a new place
    setTab("season");
    showResults();
  }, [showResults]);
  const chooseTown = useCallback((id: string) => {
    setField(null);
    choose(id);
  }, [choose]);
  const chooseField = useCallback((next: Field) => {
    setField(next);
    choose("field");
  }, [choose]);
  const openPicker = () => {
    setPicking(true);
    setFocusSearch((n) => n + 1);
    if (window.innerWidth < WIDE) window.scrollTo({ top: placeRef.current ? placeRef.current.offsetTop - 16 : 0, behavior: reducedMotion() ? "auto" : "smooth" });
  };
  const goTab = useCallback((next: Tab) => {
    setTab(next);
    showResults();
  }, [showResults]);

  const startDrawing = () => {
    setDraft([]);
    setDrawError(null);
    setDrawing(true);
    if (mode === "map" && !imageryFailed) setMode("satellite"); // fields are easier to outline on a picture
    if (window.innerWidth < WIDE) window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
  };
  const stopDrawing = () => {
    setDraft([]);
    setDrawing(false);
    setDrawError(null);
  };
  const finishDrawing = () => {
    if (draft.length < 3) return;
    const m2 = polygonAreaM2(draft);
    if (selfIntersects(draft)) return setDrawError(t.crosses);
    if (m2 < MIN_FIELD_M2) return setDrawError(t.tooSmall);
    chooseField({ ring: draft, center: centroid(draft), areaHa: m2ToHa(m2) });
    stopDrawing();
  };
  const addCorner = useCallback((c: LatLon) => {
    setDrawError(null);
    setDraft((d) => [...d, c]);
  }, []);
  const onZoom = useCallback((z: number) => setZoomOk(z >= MIN_DRAW_ZOOM), []);

  // Source tags in the text link to "#src-…": open the list under the tabs that holds the line, then go to it.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#src-"]');
      if (!a) return;
      e.preventDefault();
      flushSync(() => setSourcesOpen(true));
      const target = document.getElementById(a.getAttribute("href")!.slice(1));
      if (!target) return;
      for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
      target.tabIndex = -1;
      target.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      target.focus({ preventScroll: true });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // The print sheet exists only while printing (from the button or the browser menu).
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const verdict = summary ? seasonVerdict(lang, summary.threats, summary) : null;
  const shareText = summary && verdict ? t.share(placeName, summary.year, verdict.title) : "";
  const frostPeriod = ffy.length ? `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}` : "";
  const setYear = (y: number) => setSeasonYear(y === latestYear ? null : y);

  return (
    <>
      {printing && data && summary && !example && (
        <PrintSheet series={data} summary={summary} ffy={ffy} sowing={sowing} rotation={rotation} url={shareUrl} />
      )}
      <div className={styles.app}>
        <div className={styles.map}>
          {points.state === "ready" ? (
            <PointMap
              fill
              points={points.data}
              selected={selected}
              onSelect={chooseTown}
              mode={mode}
              tileUrl={imagery?.url ?? null}
              detailUrls={imagery?.detail}
              attribution={t.imagery}
              onTile={onTile}
              drawing={drawing}
              draft={draft}
              field={field?.ring ?? null}
              fieldCenter={field?.center ?? null}
              fieldName={selected === "field" ? placeName : null}
              onAddCorner={addCorner}
              onZoom={onZoom}
            />
          ) : (
            <div className={styles.placeholder}>{points.state === "error" ? t.mapUnavailable : t.loadingMap}</div>
          )}
          <div className={styles.overMap}>
            {drawing ? (
              // On the map itself, so the corners and the buttons are in view together on phones.
              <div className={styles.drawBar}>
                <p role="status">{drawError ?? (zoomOk ? t.corners(draft.length) : t.zoomIn)}</p>
                <button type="button" className={ui.go} onClick={finishDrawing} disabled={draft.length < 3}>{t.done}</button>
                <button type="button" className={ui.quiet} onClick={() => setDraft((d) => d.slice(0, -1))} disabled={!draft.length}>{t.undo}</button>
                <button type="button" className={ui.quiet} onClick={stopDrawing}>{t.cancel}</button>
              </div>
            ) : (
              <MapView
                mode={mode}
                onChange={(m) => {
                  setMode(m);
                  setImageryFailed(false);
                  tiles.current = { url: "", ok: 0, bad: 0 };
                }}
                date={imagery?.date ?? null}
                fellBack={imagery?.fellBack ?? false}
                year={imageryYear}
                failed={imageryFailed}
              />
            )}
          </div>
        </div>

        <aside ref={placeRef} className={`${styles.panel} ${styles.place}`} aria-label={t.where}>
          <header className={styles.header}>
            <h1>Field Tracker</h1>
            <LangSwitch />
            <ThemeSwitch />
          </header>
          {points.state === "error" && (
            <div role="alert" className={styles.error}>
              <p>{t.townsError}</p>
              <button type="button" className={ui.quiet} onClick={() => setPointsAttempt((n) => n + 1)}>{t.tryAgain}</button>
            </div>
          )}
          {points.state !== "error" && (picking ? (
            <PlacePicker
              towns={points.state === "ready" ? points.data : []}
              selected={example ? null : selected}
              onTown={chooseTown}
              onPoint={(center, name) => chooseField({ ring: null, center, areaHa: null, ...(name ? { name } : {}) })}
              drawing={drawing}
              corners={draft.length}
              drawError={drawError}
              onDraw={startDrawing}
              onClose={selected && !example ? () => setPicking(false) : undefined}
              focusKey={focusSearch}
            />
          ) : (
            <div className={styles.placeRow}>
              <PinIcon />
              <span>
                <strong>{placeName}</strong>
                {field?.areaHa ? `, ${field.areaHa >= 10 ? Math.round(field.areaHa) : field.areaHa.toFixed(1)} ${t.ha}` : ""}
              </span>
              <button type="button" className={ui.quiet} onClick={openPicker}>{t.change}</button>
            </div>
          ))}
        </aside>

        <main ref={resultsRef} className={`${styles.panel} ${styles.results}`} aria-label={t.results}>
          <div className={styles.resultsHead}>
            {example ? (
              <>
                <p>{t.example(placeName)}</p>
                <button type="button" className={ui.quiet} onClick={openPicker}>{t.pick}</button>
              </>
            ) : (
              <>
                <p className={styles.placeName}>{placeName}</p>
                {summary && <ShareButton url={shareUrl} text={shareText} />}
              </>
            )}
          </div>
          <Tabs
            tabs={(["season", "crops", "sowing"] as const).map((id) => ({ id, label: t.tabs[id] }))}
            active={tab}
            onChange={setTab}
            idPrefix="results"
            label={t.results}
          />
          <p className="sr-only" role="status">{series?.state === "ready" ? shareText : ""}</p>
          <div role="tabpanel" tabIndex={0} id={`results-panel-${tab}`} aria-labelledby={`results-tab-${tab}`} className={styles.panelBody}>
            {(!series || series.state === "loading") && (
              <div className={styles.loading} role="status">
                <span className={styles.spinner} aria-hidden="true" />
                <p>{selected === "field" ? t.loading(placeName) : t.loadingSaved}</p>
              </div>
            )}
            {series?.state === "error" && (
              <div role="alert" className={styles.error}>
                <p>{t.loadError(isNetworkError(series.message))}</p>
                <button type="button" className={ui.go} onClick={() => setAttempt((n) => n + 1)}>{t.tryAgain}</button>
              </div>
            )}
            {data && !summary && <p>{t.notEnough}</p>}
            {data && summary && cell && tab === "season" && (
              <SeasonTab
                key={data.id === "field" ? loadKey : data.id}
                summary={summary}
                dataEnd={data.end}
                running={running}
                cellKm={cell}
                onYear={setYear}
                onCrops={() => goTab("crops")}
                renderDetails={(th) => (
                  <ThreatBody threat={th} summary={summary} series={data} onPickYear={setYear} frostDates={frostDates} frostPeriod={frostPeriod} />
                )}
              />
            )}
            {data && tab === "crops" && <RotationSection series={data} ffy={ffy} input={rotation} onChange={setRotation} onSowing={() => goTab("sowing")} />}
            {data && tab === "sowing" && (
              <SowingCheck ffy={ffy} lat={data.lat} input={sowing} onChange={setSowing} years={rotation.years} farmerDays={rotation.days} />
            )}
          </div>
          <details className={styles.sources} open={sourcesOpen} onToggle={(e) => e.target === e.currentTarget && setSourcesOpen(e.currentTarget.open)}>
            <summary>{t.sources}</summary>
            {sourcesOpen && <Sources series={data} summary={summary} strip={strip} cellKm={cell} onPrint={data && summary && !example ? () => window.print() : null} />}
          </details>
        </main>
      </div>
    </>
  );
}

/** True when the failure looks like no connection (fetch failed), not a bad answer from the server. */
function isNetworkError(message: string): boolean {
  return /could not reach|failed to fetch|networkerror|load failed|network request failed/i.test(message) || !navigator.onLine;
}

function errorDetail(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
