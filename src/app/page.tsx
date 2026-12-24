"use client";

import dynamic from "next/dynamic";
import { flushSync } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LangSwitch } from "@/components/LangSwitch";
import { MapView } from "@/components/MapView";
import { PlacePicker } from "@/components/PlacePicker";
import { PrintSheet } from "@/components/PrintSheet";
import { ROTATION_YEARS, RotationSection, type RotationInput } from "@/components/RotationSection";
import { SeasonTab } from "@/components/SeasonTab";
import { ShareButton } from "@/components/ShareBar";
import { Sources } from "@/components/Sources";
import { DAYS_MAX, DAYS_MIN, resolveSowing, SOW_MAX, SOW_MIN, SowingCheck, type SowingInput } from "@/components/SowingCheck";
import { Tabs } from "@/components/Tabs";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { seasonVerdict, ThreatBody } from "@/components/ThreatCard";
import ui from "@/components/ui.module.css";
import { CROP_BY_ID } from "@/lib/crops/crops";
import { frostFreeByYear } from "@/lib/crops/frost";
import { formatDoy, frostDates as computeFrostDates } from "@/lib/crops/frostDates";
import { nextSpring, planNext } from "@/lib/crops/rotation";
import { cropCase } from "@/lib/ai/plain";
import { cropName, outOf10, placeLabel, plural } from "@/lib/i18n/format";
import { copy, useLang } from "@/lib/i18n/lang";
import { monthStrip } from "@/lib/indices/months";
import { summarizeSeason } from "@/lib/indices/threats";
import { centroid, inArea, m2ToHa, MIN_DRAW_ZOOM, MIN_FIELD_M2, polygonAreaM2, selfIntersects, type LatLon } from "@/lib/map/geo";
import { gibsTileUrl, hlsStack, imageryDate, layerFor, type ViewMode } from "@/lib/map/gibs";
import { cleanPlaceName } from "@/lib/places/name";
import { WIDE } from "@/lib/map/layout";
import { cellSizeKm } from "@/lib/power/grid";
import { loadLiveSeries, topUpSeries } from "@/lib/power/live";
import { readSaved, writeSaved } from "@/lib/power/saved";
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
    loading: (place: string) => `Asking NASA for the weather near ${place} since 1981. It usually takes a few seconds.`,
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
    zoomIn: "Tap the corners of your field, 3 or more", closer: "Closer: tap where your field is",
    corners: (n: number) => `${n} ${plural("en", n, ["corner", "corners"])}`,
    done: "Done", undo: "Undo", cancel: "Cancel",
    imagery: "Imagery",
    share: (place: string, year: number, verdict: string) => `${place}, season ${year}: ${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}.`,
    loadError: (network: boolean): string => (network ? "Could not load the weather. Check the internet and try again." : "NASA answered with an error. Try again in a few minutes."),
    townsError: "Could not load the towns. Check the internet and try again.",
    slow: "NASA is answering slower than usual.",
    nearest: (town: string) => `Show ${town}, the nearest saved town`,
    outside: "This link points outside the area we cover (northern Kazakhstan). Find your village.",
    badLink: "This link did not open. Find your village.",
    noSeason: (y: number) => `There is no full season for ${y}, so the latest one is shown.`,
    badCrops: "The crops in this link could not be read. Choose yours.",
    skip: "Skip to the village search",
    shareCrops: (place: string, y: number, tip: string, other: string[]) => `${place}: sow ${tip} in spring ${y}${other.length ? `, or ${other.join(" or ")}` : ""}.`,
    shareSowing: (place: string, crop: string, a: string, b: string, x: number) => `${place}: ${crop} is best sown ${a} – ${b}, ${x} years out of 10 without frost.`,
  },
  {
    loadingMap: "Загружаем карту…",
    mapUnavailable: "Карта недоступна",
    yourField: "Ваше поле",
    ha: "га",
    crosses: "Линии пересекаются. Ставьте углы по порядку или отмените.",
    tooSmall: "Слишком мало для поля. Раздвиньте углы.",
    loading: (place: string) => `Запрашиваем у NASA погоду с 1981 года: ${place}. Обычно это несколько секунд.`,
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
    zoomIn: "Отметьте углы поля, хотя бы 3", closer: "Ближе: нажмите туда, где ваше поле",
    corners: (n: number) => `${n} ${plural("ru", n, ["угол", "угла", "углов"])}`,
    done: "Готово", undo: "Отменить", cancel: "Выйти",
    imagery: "Снимки",
    share: (place: string, year: number, verdict: string) => `${place}, сезон ${year}: ${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}.`,
    loadError: (network: boolean) => (network ? "Погода не загрузилась. Проверьте интернет и попробуйте снова." : "NASA ответила с ошибкой. Попробуйте через несколько минут."),
    townsError: "Города не загрузились. Проверьте интернет и попробуйте снова.",
    slow: "NASA отвечает дольше обычного.",
    nearest: (town: string) => `Показать ближайший город: ${town}`,
    outside: "Ссылка ведёт за пределы области, для которой работает сайт (север Казахстана). Найдите своё село.",
    badLink: "Ссылка не открылась. Найдите своё село.",
    noSeason: (y: number) => `За ${y} год полного сезона нет, показан последний.`,
    badCrops: "Культуры из ссылки не открылись. Выберите свои.",
    skip: "К поиску села",
    shareCrops: (place: string, y: number, tip: string, other: string[]) => `${place}. Весной ${y} года посеять: ${tip}${other.length ? `. Другие варианты: ${other.join(", ")}` : ""}.`,
    shareSowing: (place: string, crop: string, a: string, b: string, x: number) => `${place}: ${crop} — лучше сеять ${a} – ${b}, ${x} ${plural("ru", x, ["год", "года", "лет"])} из 10 без заморозка.`,
  },
  {
    loadingMap: "Карта жүктеліп жатыр…",
    mapUnavailable: "Карта қолжетімсіз",
    yourField: "Сіздің алқабыңыз",
    ha: "га",
    crosses: "Сызықтар қиылысады. Бұрыштарды ретімен қойыңыз немесе соңғысын алып тастаңыз.",
    tooSmall: "Алқап үшін тым кішкентай. Бұрыштарды алшақтатыңыз.",
    loading: (place: string) => `NASA-дан 1981 жылдан бергі ауа райын сұрап жатырмыз: ${place}. Әдетте бірнеше секунд алады.`,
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
    zoomIn: "Алқап бұрыштарын белгілеңіз, кемінде 3", closer: "Жақынырақ: алқабыңыз тұрған жерді басыңыз",
    corners: (n: number) => `${n} бұрыш`,
    done: "Дайын", undo: "Болдырмау", cancel: "Шығу",
    imagery: "Суреттер",
    share: (place: string, year: number, verdict: string) => `${place}, ${year} маусымы: ${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}.`,
    loadError: (network: boolean) => (network ? "Ауа райы жүктелмеді. Интернетті тексеріп, қайталаңыз." : "NASA қате жауап берді. Бірнеше минуттан кейін қайталаңыз."),
    townsError: "Қалалар жүктелмеді. Интернетті тексеріп, қайталаңыз.",
    slow: "NASA әдеттегіден баяу жауап беріп тұр.",
    nearest: (town: string) => `Ең жақын қаланы көрсету: ${town}`,
    outside: "Сілтеме сайт қамтитын аймақтан (Қазақстанның солтүстігі) тыс жерді көрсетеді. Ауылыңызды табыңыз.",
    badLink: "Сілтеме ашылмады. Ауылыңызды табыңыз.",
    noSeason: (y: number) => `${y} жылдың толық маусымы жоқ, соңғысы көрсетілді.`,
    badCrops: "Сілтемедегі дақылдар ашылмады. Өзіңіздікін таңдаңыз.",
    skip: "Ауыл іздеуге өту",
    shareCrops: (place: string, y: number, tip: string, other: string[]) => `${place}. ${y} жылдың көктемінде егу: ${tip}${other.length ? `. Басқа нұсқалар: ${other.join(", ")}` : ""}.`,
    shareSowing: (place: string, crop: string, a: string, b: string, x: number) => `${place}: ${crop} — егуге ең жақсы мерзім ${a} – ${b}, 10 жылдың ${x} жылы үсіксіз.`,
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
  const [rotation, setRotation] = useState<RotationInput>({ years: Array<string | null>(ROTATION_YEARS).fill(null), days: {} });
  const [sowing, setSowing] = useState<SowingInput>({ sow: null, crop: null });
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  /** NASA has been silent for a while: offer a way out. */
  const [slow, setSlow] = useState<string | null>(null);
  /** Why a shared link could not be opened as it was written. */
  const [linkNote, setLinkNote] = useState<"outside" | "badLink" | null>(null);
  const [askedYear, setAskedYear] = useState<number | null>(null);
  const [badCrops, setBadCrops] = useState(false);
  const [imageryTry, setImageryTry] = useState(0);
  /** True once the start state was read from the address, so writing the address back cannot wipe it first. */
  const [urlRead, setUrlRead] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);

  const loadKey = selected === "field" ? (field ? `field:${field.center.map((x) => x.toFixed(4)).join()}#${attempt}` : null) : selected ? `${selected}#${attempt}` : null;
  const series: Load<PowerSeries> | null = !loadKey ? null : loaded?.key === loadKey ? loaded.result : { state: "loading" };

  /** Sets the whole view from an address query: at the start, and when the person presses Back. Unknown values are ignored. */
  const applyQuery = useCallback((query: string, towns: DemoPoint[]) => {
    const q = new URLSearchParams(query);
    const int = (k: string, lo: number, hi: number) => {
      const n = Number(q.get(k));
      return q.get(k)?.trim() && Number.isInteger(n) && n >= lo && n <= hi ? n : null;
    };
    const year = int("season", 1000, 9999);
    setSeasonYear(year);
    setAskedYear(year);
    const rot = (q.get("rotation") ?? "").split(",");
    const ownCrops = rot.length === ROTATION_YEARS && rot.every((id) => Object.hasOwn(CROP_BY_ID, id));
    // The crops belong to calendar years ("from" is the first one). A link from an older season moves them back and
    // leaves the newest years open, so last year's wheat never turns into this year's.
    const from = int("from", 2000, 2100);
    const late = from === null ? 0 : Math.max(0, nextSpring(new Date().toISOString()) - ROTATION_YEARS - from);
    const known: (string | null)[] = [...rot.slice(late), ...Array<null>(Math.min(late, ROTATION_YEARS)).fill(null)];
    const asked = q.get("crop");
    const crop = asked && Object.hasOwn(CROP_BY_ID, asked) ? asked : null;
    const days = int("days", DAYS_MIN, DAYS_MAX);
    const daysOf = crop ?? (ownCrops ? rot.find((id) => id !== "fallow") : null) ?? "wheat";
    setRotation((r) => ({ ...r, ...(ownCrops ? { years: known } : {}), ...(days ? { days: { ...r.days, [daysOf]: days } } : {}) }));
    setSowing({ sow: int("sow", SOW_MIN, SOW_MAX), crop });
    setBadCrops(q.has("rotation") && !ownCrops);
    const view = q.get("tab");
    setTab(view === "crops" || view === "sowing" ? view : "season");

    const place = q.get("place");
    const lat = q.get("lat")?.trim() ? Number(q.get("lat")) : NaN;
    const lon = q.get("lon")?.trim() ? Number(q.get("lon")) : NaN;
    const town = towns.some((p) => p.id === place);
    const own = !town && inArea(lat, lon);
    setLinkNote(town || own || !(place || q.has("lat") || q.has("lon")) ? null : Number.isFinite(lat) && Number.isFinite(lon) ? "outside" : "badLink");
    if (own) {
      const name = cleanPlaceName(q.get("name"));
      setField({ ring: null, center: [lat, lon], areaHa: null, ...(name ? { name } : {}) });
    } else setField(null);
    setSelected(town ? place : own ? "field" : EXAMPLE_PLACE);
    setExample(!town && !own);
    setPicking(!town && !own);
    return town || own;
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    loadDemoPoints(ac.signal)
      .then((data) => {
        setPoints({ state: "ready", data });
        // A shared link, or else the last view on this device.
        let query = window.location.search;
        if (!new URLSearchParams(query).size) {
          try {
            query = localStorage.getItem(LAST_KEY) ?? "";
          } catch {
            // Storage blocked: start with the example.
          }
        }
        // A link to a place opens on its answer, not on the map above it.
        if (applyQuery(query, data) && window.innerWidth < WIDE) requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
        setUrlRead(true);
        document.documentElement.removeAttribute("data-has-place"); // React decides from here (see HAS_PLACE_SCRIPT)
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setPoints({ state: "error", message: errorDetail(e) });
      });
    return () => ac.abort();
  }, [pointsAttempt, applyQuery]);
  const towns = points.state === "ready" ? points.data : null;
  useEffect(() => {
    if (!towns) return;
    const back = () => applyQuery(window.location.search, towns);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [towns, applyQuery]);
  // Opens without a signal next time (public/sw.js). Not in development, where files change under the same name.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!selected || !loadKey) return;
    const ac = new AbortController();
    const show = (data: PowerSeries) => !ac.signal.aborted && setLoaded({ key: loadKey, result: { state: "ready", data } });
    const slowTimer = setTimeout(() => setSlow(loadKey), 6000);
    (async () => {
      if (selected !== "field" || !field) {
        // Saved towns: the saved copy at once, then the days NASA POWER has published since.
        const saved = await loadCachedSeries(selected, ac.signal);
        show(saved);
        const fresh = await topUpSeries(saved, ac.signal);
        if (fresh !== saved) show(fresh);
        return;
      }
      // Own places: the copy kept on this device, if any, works the same way, also without a signal.
      const [lat, lon] = field.center;
      const kept = await readSaved(lat, lon);
      if (kept) {
        const named = { ...kept, label: field.name ?? "Your field" };
        show(named);
        const fresh = await topUpSeries(named, ac.signal);
        if (fresh !== named) {
          show(fresh);
          void writeSaved(lat, lon, fresh);
        }
        return;
      }
      const live = await loadLiveSeries(lat, lon, field.name ?? "Your field", ac.signal);
      show(live);
      void writeSaved(lat, lon, live);
    })().catch((e: unknown) => {
      if (!ac.signal.aborted) setLoaded({ key: loadKey, result: { state: "error", message: errorDetail(e) } });
    });
    return () => {
      clearTimeout(slowTimer);
      ac.abort();
    };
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
    if (data && rotation.years.every((y) => y !== null)) {
      q.set("rotation", rotation.years.join(","));
      q.set("from", String(nextSpring(data.end) - ROTATION_YEARS));
    }
    if (sowing.crop) q.set("crop", sowing.crop);
    if (sowing.sow !== null) q.set("sow", String(sowing.sow));
    const daysOf = sowing.crop ?? rotation.years.find((y) => y && y !== "fallow") ?? "wheat";
    if (rotation.days[daysOf]) q.set("days", String(rotation.days[daysOf]));
    if (tab !== "season") q.set("tab", tab);
    // Plain commas keep the link readable (?rotation=wheat,wheat,barley); they are allowed in a query string.
    return q.toString().replace(/%2C/g, ",");
  }, [selected, example, field, seasonYear, summary?.year, rotation, sowing, tab, data]);
  // A new place, a new tab or leaving the latest season is a step the Back button undoes; stepping on through the
  // years, a crop or a date only updates the address.
  const stepRef = useRef<string | null>(null);
  useEffect(() => {
    if (!urlRead) return;
    const step = `${example ? "" : loadKey}|${tab}|${seasonYear === null ? "" : "past"}`;
    // Debounced: dragging the sowing bar changes the address many times a second, and Safari throws after about 100
    // history calls in a short time.
    const timer = setTimeout(() => {
      const path = `${window.location.pathname}${shareQuery ? `?${shareQuery}` : ""}`;
      try {
        if (path !== `${window.location.pathname}${window.location.search}`) {
          if (stepRef.current !== null && stepRef.current !== step) window.history.pushState(null, "", path);
          else window.history.replaceState(window.history.state, "", path);
        }
        stepRef.current = step;
        if (shareQuery) localStorage.setItem(LAST_KEY, shareQuery);
      } catch {
        // The address and the memory of the last place are conveniences; the page works without them.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [shareQuery, urlRead, example, loadKey, tab, seasonYear]);
  const shareUrl = typeof window === "undefined" ? "" : `${window.location.origin}${window.location.pathname}${shareQuery ? `?${shareQuery}` : ""}`;

  const town = points.state === "ready" ? points.data.find((p) => p.id === selected) : undefined;
  const placeName = selected === "field" ? (field?.name ?? t.yourField) : town ? placeLabel(lang, town.id, town.label) : "";

  // The picture of the map: always 15 July of the shown season, when fields can be told apart (never winter snow).
  // Follows the season after a short pause, so quick steps through the years do not ask for pictures nobody sees.
  const wantedYear = summary?.year ?? new Date().getUTCFullYear();
  const [imageryYear, setImageryYear] = useState(wantedYear);
  const imageryYearRef = useRef(imageryYear);
  useEffect(() => {
    imageryYearRef.current = imageryYear;
  }, [imageryYear]);
  useEffect(() => {
    const timer = setTimeout(() => setImageryYear(wantedYear), 400);
    return () => clearTimeout(timer);
  }, [wantedYear]);
  const imagery = useMemo(() => {
    if (mode === "map") return null;
    const layer = layerFor(mode, imageryYear);
    const d = imageryDate(layer, imageryYear);
    return { ...d, url: `${gibsTileUrl(layer, d.date)}${imageryTry ? `?try=${imageryTry}` : ""}`, detail: mode === "satellite" ? hlsStack(d.date).map((h) => h.url) : [] };
  }, [mode, imageryYear, imageryTry]);
  // The date on the map is the date of the picture that is really there, not of the one being fetched.
  const [onMap, setOnMap] = useState<{ url: string; date: string; fellBack: boolean; year: number } | null>(null);
  const imageryRef = useRef<{ url: string; date: string; fellBack: boolean } | null>(null);
  useEffect(() => {
    imageryRef.current = imagery;
  }, [imagery]);
  const onPicture = useCallback((url: string, ok: boolean) => {
    const now = imageryRef.current;
    if (!now || now.url !== url) return;
    setImageryFailed(!ok);
    setOnMap(ok ? { url, date: now.date, fellBack: now.fellBack, year: imageryYearRef.current } : null);
  }, []);
  // The connection came back: try the picture again by itself.
  useEffect(() => {
    if (!imageryFailed) return;
    const again = () => setImageryTry((n) => n + 1);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [imageryFailed]);

  /** Phones: the answer comes to the top of the screen. From WIDE it is always in view. */
  const showResults = useCallback(() => {
    if (window.innerWidth >= WIDE) {
      document.getElementById("results-body")?.scrollTo({ top: 0 });
      return;
    }
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
  }, []);
  const choose = useCallback((id: string) => {
    setSelected(id);
    setExample(false);
    setPicking(false);
    setSeasonYear(null); // a past year never sticks silently to a new place
    setTab("season");
    setLinkNote(null);
    setAskedYear(null);
    showResults();
    // The control that was pressed is gone now: continue from the name of the place.
    requestAnimationFrame(() => document.getElementById("place-name")?.focus({ preventScroll: true }));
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
    if (window.innerWidth < WIDE) window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
  };
  const setDays = useCallback((crop: string, n: number | null) => setRotation((r) => {
    const days = { ...r.days };
    if (n === null) delete days[crop];
    else days[crop] = n;
    return { ...r, days };
  }), []);
  const goTab = useCallback((next: Tab) => {
    setTab(next);
    showResults();
  }, [showResults]);

  const startDrawing = () => {
    setImageryFailed(false);
    setDraft([]);
    setDrawError(null);
    setDrawing(true);
    if (mode === "map") setMode("satellite"); // fields are easier to outline on a picture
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
  // What is sent is what is on screen: the season, the crop tip or the sowing dates.
  const shareText = useMemo(() => {
    if (!summary || !verdict) return "";
    if (tab === "crops" && data && ffy.length && rotation.years.every((y) => y !== null)) {
      const plan = planNext(rotation.years as string[], nextSpring(data.end), ffy, rotation.days);
      const names = plan.options.map((o) => cropCase(lang, o.fit.crop, "nom"));
      if (names.length) return t.shareCrops(placeName, plan.year, names[0]!, names.slice(1));
    }
    const sow = tab === "sowing" ? resolveSowing(ffy, sowing, rotation.years, rotation.days) : null;
    if (sow) return t.shareSowing(placeName, cropName(lang, sow.crop).toLowerCase(), formatDoy(sow.best.from, lang), formatDoy(sow.best.to, lang), outOf10(sow.best.ok, sow.best.total));
    return t.share(placeName, summary.year, verdict.title);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- verdict and t follow lang and summary
  }, [tab, summary, rotation, sowing, ffy, lang, placeName, data]);
  useEffect(() => {
    document.title = summary && !example ? `${placeName}, ${summary.year} – Field Tracker` : "Field Tracker";
  }, [summary, example, placeName]);
  const nearest = useMemo(() => {
    if (!field || !towns) return null;
    const far = (p: DemoPoint) => (p.lat - field.center[0]) ** 2 + ((p.lon - field.center[1]) * 0.6) ** 2;
    return [...towns].sort((a, b) => far(a) - far(b))[0] ?? null;
  }, [field, towns]);
  const frostPeriod = ffy.length ? `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}` : "";
  const setYear = (y: number) => setSeasonYear(y === latestYear ? null : y);

  return (
    <>
      {printing && data && summary && !example && (
        <PrintSheet series={data} summary={summary} ffy={ffy} sowing={sowing} rotation={rotation} url={shareUrl} />
      )}
      <div className={styles.app}>
        <a href="#place" className={styles.skip} onClick={(e) => { e.preventDefault(); openPicker(); }}>{t.skip}</a>
        <section className={styles.map} aria-label={t.where}>
          {points.state === "ready" ? (
            <PointMap
              fill
              focusTown={!example}
              points={points.data}
              selected={selected}
              onSelect={chooseTown}
              mode={mode}
              tileUrl={imagery?.url ?? null}
              detailUrls={imagery?.detail}
              attribution={t.imagery}
              onPicture={onPicture}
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
              <div className={styles.drawBar} ref={(el) => el?.focus()} tabIndex={-1}>
                <p role="status">{drawError ?? (zoomOk ? (draft.length ? t.corners(draft.length) : t.zoomIn) : t.closer)}</p>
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
                }}
                shown={mode === "map" ? null : onMap}
                loadingYear={mode !== "map" && onMap?.url !== imagery?.url ? Number(imagery?.date.slice(0, 4)) : null}
                failed={mode !== "map" && imageryFailed}
                onRetry={() => setImageryTry((n) => n + 1)}
              />
            )}
          </div>
        </section>

        <aside id="place" className={`${styles.panel} ${styles.place}`} aria-label={t.pick}>
          <header className={styles.header}>
            <h1><Mark /> Field Tracker</h1>
            <LangSwitch />
            <ThemeSwitch />
          </header>
          {points.state === "error" && (
            <div role="alert" className={styles.error}>
              <p>{t.townsError}</p>
              <button type="button" className={ui.quiet} onClick={() => setPointsAttempt((n) => n + 1)}>{t.tryAgain}</button>
            </div>
          )}
          {points.state !== "error" && picking && (
            <div className={styles.picker}>
            <PlacePicker
              towns={towns ?? []}
              selected={example ? null : selected}
              onTown={chooseTown}
              onPoint={(center, name) => chooseField({ ring: null, center, areaHa: null, ...(name ? { name } : {}) })}
              drawing={drawing}
              onDraw={startDrawing}
              onClose={selected && !example ? () => {
                setPicking(false);
                requestAnimationFrame(() => document.getElementById("change-place")?.focus());
              } : undefined}
              focusKey={focusSearch}
            />
            </div>
          )}
        </aside>

        <main ref={resultsRef} className={`${styles.panel} ${styles.results}`} aria-label={t.results}>
          <div className={styles.resultsHead}>
            {example ? (
              <p>{t.example(placeName)}</p>
            ) : (
              <>
                <h2 id="place-name" tabIndex={-1} className={styles.placeName}>
                  {placeName}
                  {field?.areaHa ? <small>, {field.areaHa >= 10 ? Math.round(field.areaHa) : field.areaHa.toFixed(1)} {t.ha}</small> : null}
                </h2>
                <span className={styles.actions}>
                  {!picking && <button type="button" id="change-place" className={ui.quiet} onClick={openPicker}>{t.change}</button>}
                  <ShareButton url={shareUrl} text={shareText} />
                </span>
              </>
            )}
          </div>
          <div className={styles.tabsBar}>
            <Tabs
              tabs={(["season", "crops", "sowing"] as const).map((id) => ({ id, label: t.tabs[id] }))}
              active={tab}
              onChange={goTab}
              idPrefix="results"
              label={t.results}
            />
          </div>
          <div id="results-body" className={styles.body}>
          {linkNote && <p role="alert" className={styles.note}>{t[linkNote]}</p>}
          {askedYear !== null && summary && summary.year !== askedYear && !summary.years.includes(askedYear) && <p role="status" className={styles.note}>{t.noSeason(askedYear)}</p>}
          <p className="sr-only" role="status">{series?.state === "ready" ? shareText : ""}</p>
          {badCrops && tab !== "season" && <p role="status" className={styles.note}>{t.badCrops}</p>}
          <div role="tabpanel" id={`results-panel-${tab}`} aria-labelledby={`results-tab-${tab}`} className={styles.panelBody}>
            {points.state !== "error" && (!series || series.state === "loading") && (
              <div className={styles.loading}>
                <p role="status">
                  {slow === loadKey && slow ? <strong>{t.slow} </strong> : null}
                  {selected === "field" ? t.loading(placeName) : t.loadingSaved}
                </p>
                {slow === loadKey && slow && nearest && (
                  <button type="button" className={ui.quiet} onClick={() => chooseTown(nearest.id)}>{t.nearest(placeLabel(lang, nearest.id, nearest.label))}</button>
                )}
                {/* The shape of the answer, so nothing jumps when it arrives. */}
                <div className={styles.skeleton} aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div>
              </div>
            )}
            {series?.state === "error" && (
              <div role="alert" className={styles.error}>
                <p>{t.loadError(isNetworkError(series.message))}</p>
                <button type="button" className={ui.go} onClick={() => {
                  setAttempt((n) => n + 1);
                  document.getElementById("place-name")?.focus({ preventScroll: true });
                }}>{t.tryAgain}</button>
                {selected === "field" && nearest && (
                  <button type="button" className={ui.quiet} onClick={() => chooseTown(nearest.id)}>{t.nearest(placeLabel(lang, nearest.id, nearest.label))}</button>
                )}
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
            {data && tab === "crops" && <RotationSection series={data} ffy={ffy} input={rotation} onChange={setRotation} onSowing={(crop) => {
              setSowing({ sow: null, crop });
              goTab("sowing");
            }} />}
            {data && tab === "sowing" && (
              <SowingCheck ffy={ffy} lat={data.lat} input={sowing} onChange={setSowing} years={rotation.years} farmerDays={rotation.days} onDays={setDays} />
            )}
          </div>
          <details className={styles.sources} open={sourcesOpen} onToggle={(e) => e.target === e.currentTarget && setSourcesOpen(e.currentTarget.open)}>
            <summary>{t.sources}</summary>
            {sourcesOpen && <Sources series={data} summary={summary} strip={strip} cellKm={cell} onPrint={data && summary && !example ? () => window.print() : null} />}
          </details>
          </div>
        </main>
      </div>
    </>
  );
}

/** The mark: a field split into strips, the same as the site icon (icon.svg). */
function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--field-casing)" />
      <path d="M6 11 15 7l11 5-3 12-14 1z" fill="var(--field-line)" />
      <path d="M9.500 17.500 24.800 15M11.500 9 13 24.700" stroke="var(--field-casing)" strokeWidth="1.800" />
    </svg>
  );
}

/** True when the failure looks like no connection (fetch failed), not a bad answer from the server. */
function isNetworkError(message: string): boolean {
  return /could not reach|failed to fetch|networkerror|load failed|network request failed/i.test(message) || !navigator.onLine;
}

function errorDetail(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
