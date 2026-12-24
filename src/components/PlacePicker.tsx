"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { copy, useLang } from "@/lib/i18n/lang";
import { placeLabel } from "@/lib/i18n/format";
import type { LatLon } from "@/lib/map/geo";
import { findSettlements, loadSettlements, type Settlement } from "@/lib/places/search";
import type { DemoPoint } from "@/lib/power/types";
import styles from "./PlacePicker.module.css";
import ui from "./ui.module.css";

const T = copy(
  {
    promise: "How the season went near your village, and what has time to grow there.",
    label: "Your village or town",
    placeholder: "For example, Fedorovka",
    loading: "Loading the list…",
    none: "Nothing found. Check the spelling, or draw your field on the map.",
    close: "No exact match. Did you mean:",
    loadError: "Could not load the list of villages. Check the internet.",
    retry: "Try again",
    locate: "My location",
    locating: "Finding you…",
    denied: "Location is switched off for this site. Type your village instead.",
    noLocation: "Could not find your location. Type your village instead.",
    outside: "You are outside the area we cover.",
    towns: "Or a town nearby",
    region: { akmola: "Akmola region", kostanay: "Kostanay region", north: "North Kazakhstan region" },
    near: (km: number, town: string) => `about ${km} km from ${town}`,
    draw: "Draw my field on the map",
    drawTitle: "Draw a field or enter coordinates",
    steps: ["Zoom the map in to your field.", "Tap its corners in order, 3 or more.", "Press “Done”."],
    drawing: (n: number) => `Tap the corners in order. Corners: ${n}.`,
    coords: "Or enter coordinates",
    lat: "Latitude, ° N", lon: "Longitude, ° E", use: "Show this place",
    both: "Enter two numbers, for example 53.2 and 63.6.",
    range: (a: number, b: number, c: number, d: number) => `The place must be within ${a}–${b}° N and ${c}–${d}° E.`,
    cancel: "Close",
    source: (d: string) => `Village list: GeoNames, ${d}.`,
  },
  {
    promise: "Каким был сезон у вашего села и что там успевает вырасти.",
    label: "Ваше село или город",
    placeholder: "Например, Фёдоровка",
    loading: "Загружаем список…",
    none: "Ничего не нашли. Проверьте написание или нарисуйте поле на карте.",
    close: "Точно такого нет. Может быть, это:",
    loadError: "Список сёл не загрузился. Проверьте интернет.",
    retry: "Попробовать снова",
    locate: "Где я сейчас",
    locating: "Ищем вас…",
    denied: "Сайту закрыт доступ к местоположению. Напишите название села.",
    noLocation: "Не получилось найти, где вы. Напишите название села.",
    outside: "Вы за пределами области, для которой работает сайт.",
    towns: "Или город рядом",
    region: { akmola: "Акмолинская область", kostanay: "Костанайская область", north: "Северо-Казахстанская область" },
    near: (km: number, town: string) => `около ${km} км от г. ${town}`,
    draw: "Нарисовать поле на карте",
    drawTitle: "Нарисовать поле или ввести координаты",
    steps: ["Приблизьте карту к своему полю.", "Отметьте углы по кругу, хотя бы 3.", "Нажмите «Готово»."],
    drawing: (n: number) => `Отмечайте углы по кругу. Углов: ${n}.`,
    coords: "Или введите координаты",
    lat: "Широта, ° с. ш.", lon: "Долгота, ° в. д.", use: "Показать это место",
    both: "Введите два числа, например 53,2 и 63,6.",
    range: (a: number, b: number, c: number, d: number) => `Место должно быть в пределах ${a}–${b}° с. ш. и ${c}–${d}° в. д.`,
    cancel: "Закрыть",
    source: (d: string) => `Список сёл: GeoNames, ${d}.`,
  },
  {
    promise: "Ауылыңыздың маңында маусым қалай өтті және онда не өсіп үлгереді.",
    label: "Ауылыңыз немесе қалаңыз",
    placeholder: "Мысалы, Федоровка",
    loading: "Тізім жүктеліп жатыр…",
    none: "Ештеңе табылмады. Жазылуын тексеріңіз немесе алқапты картаға сызыңыз.",
    close: "Дәл мұндай атау жоқ. Мүмкін, мынау:",
    loadError: "Ауылдар тізімі жүктелмеді. Интернетті тексеріңіз.",
    retry: "Қайталау",
    locate: "Мен қайдамын",
    locating: "Сізді іздеп жатырмыз…",
    denied: "Сайтқа орынды анықтауға рұқсат жоқ. Ауыл атауын жазыңыз.",
    noLocation: "Орныңыз табылмады. Ауыл атауын жазыңыз.",
    outside: "Сіз сайт қамтитын аймақтан тыссыз.",
    towns: "Немесе жақын қала",
    region: { akmola: "Ақмола облысы", kostanay: "Қостанай облысы", north: "Солтүстік Қазақстан облысы" },
    near: (km: number, town: string) => `${town} қаласынан шамамен ${km} км`,
    draw: "Алқапты картаға сызу",
    drawTitle: "Алқапты сызу немесе координат енгізу",
    steps: ["Картаны алқабыңызға жақындатыңыз.", "Бұрыштарын айналдыра белгілеңіз, кемінде 3.", "«Дайын» түймесін басыңыз."],
    drawing: (n: number) => `Бұрыштарды айналдыра белгілеңіз. Бұрыштар: ${n}.`,
    coords: "Немесе координаттарды енгізіңіз",
    lat: "Ендік, ° с. е.", lon: "Бойлық, ° ш. б.", use: "Осы орынды көрсету",
    both: "Екі сан енгізіңіз, мысалы 53,2 және 63,6.",
    range: (a: number, b: number, c: number, d: number) => `Орын ${a}–${b}° с. е. және ${c}–${d}° ш. б. шегінде болуы керек.`,
    cancel: "Жабу",
    source: (d: string) => `Ауылдар тізімі: GeoNames, ${d}.`,
  },
);

/** Region the map covers; own points must be inside it. */
const LAT: [number, number] = [40, 64];
const LON: [number, number] = [40, 95];
const inArea = (lat: number, lon: number) => lat >= LAT[0] && lat <= LAT[1] && lon >= LON[0] && lon <= LON[1];
/** Accepts "53.2" and "53,2" (comma decimals are common in Kazakhstan and Russia). */
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.trim().replace(",", ".")));

export function PlacePicker({
  towns, selected, onTown, onPoint, drawing, corners, drawError, onDraw, onClose, focusKey,
}: {
  towns: DemoPoint[];
  selected: string | null;
  onTown: (id: string) => void;
  onPoint: (point: LatLon, name?: string) => void;
  drawing: boolean;
  corners: number;
  drawError: string | null;
  onDraw: () => void;
  /** Set when there is already a place to go back to. */
  onClose?: () => void;
  /** Changes when the farmer asked to pick a place: moves focus to the search field. 0 = do not move focus. */
  focusKey: number;
}) {
  const lang = useLang();
  const t = T[lang];
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [list, setList] = useState<{ places: Settlement[]; downloaded: string } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [geo, setGeo] = useState<{ busy: boolean; msg: string | null }>({ busy: false, msg: null });
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [typedError, setTypedError] = useState<string | null>(null);

  useEffect(() => {
    if (focusKey > 0) inputRef.current?.focus({ preventScroll: true });
  }, [focusKey]);

  // Loaded when the field gets focus (about 400 kB), so it is usually ready by the second letter.
  const ensureList = () => {
    if (list || state === "loading") return;
    setState("loading");
    loadSettlements()
      .then((f) => {
        setList({ places: f.places, downloaded: f.downloaded });
        setState("idle");
      })
      .catch(() => setState("error"));
  };
  const typed = q.trim().length >= 2;
  const found = list && typed ? findSettlements(list.places, q) : { places: [], exact: true };
  const nameOf = (p: Settlement) => p[lang] || p.ru || p.en;

  const locate = () => {
    if (geo.busy) return;
    if (!("geolocation" in navigator)) return setGeo({ busy: false, msg: t.noLocation });
    setGeo({ busy: true, msg: null });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // Rounded to 0.01° (about 1 km): the weather cell is tens of km wide, and a shared link stays vague.
        const a = Math.round(p.coords.latitude * 100) / 100;
        const b = Math.round(p.coords.longitude * 100) / 100;
        setGeo({ busy: false, msg: inArea(a, b) ? null : t.outside });
        if (inArea(a, b)) onPoint([a, b]);
      },
      (e) => setGeo({ busy: false, msg: e.code === e.PERMISSION_DENIED ? t.denied : t.noLocation }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  };
  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    const a = num(lat);
    const b = num(lon);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return setTypedError(t.both);
    if (!inArea(a, b)) return setTypedError(t.range(LAT[0], LAT[1], LON[0], LON[1]));
    setTypedError(null);
    onPoint([a, b]);
  };

  return (
    <div className={styles.box}>
      <p className={styles.promise}>{t.promise}</p>
      <label className={styles.label} htmlFor={`${id}-q`}>{t.label}</label>
      <input
        ref={inputRef}
        id={`${id}-q`}
        type="search"
        enterKeyHint="search"
        className={styles.input}
        value={q}
        placeholder={t.placeholder}
        autoComplete="off"
        onFocus={ensureList}
        onChange={(e) => {
          setQ(e.target.value);
          ensureList();
        }}
        onKeyDown={(e) => {
          // Enter opens the first match, as people expect from a search field.
          const p = found.places[0];
          if (e.key === "Enter" && p) onPoint([p.lat, p.lon], nameOf(p));
        }}
        aria-describedby={`${id}-status`}
      />
      <p id={`${id}-status`} className={`${ui.fine} ${styles.status}`} role="status">
        {typed && (state === "loading" ? t.loading : state === "error" ? t.loadError : !list ? "" : found.places.length === 0 ? t.none : found.exact ? "" : t.close)}
      </p>
      {state === "error" && <button type="button" className={ui.quiet} onClick={ensureList}>{t.retry}</button>}
      {found.places.length > 0 && (
        <ul className={styles.results}>
          {found.places.map((p) => (
            <li key={p.id}>
              <button type="button" className={styles.result} onClick={() => onPoint([p.lat, p.lon], nameOf(p))}>
                {nameOf(p)}
                <small>{t.region[p.region]}{p.near && <>, {t.near(p.near.km, p.near[lang])}</>}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!typed && (
        <>
          <button type="button" className={`${ui.quiet} ${ui.withIcon}`} onClick={locate} aria-disabled={geo.busy || undefined}>
            <PinIcon /> {geo.busy ? t.locating : t.locate}
          </button>
          {geo.msg && <p className={ui.fine} role="status">{geo.msg}</p>}
          <p className={ui.eyebrow} id={`${id}-towns`}>{t.towns}</p>
          <div className={styles.chips} role="group" aria-labelledby={`${id}-towns`}>
            {towns.map((p) => (
              <button key={p.id} type="button" className={ui.quiet} aria-pressed={selected === p.id} onClick={() => onTown(p.id)}>
                {placeLabel(lang, p.id, p.label)}
              </button>
            ))}
          </div>
          <details open={drawing || undefined}>
            <summary>{t.drawTitle}</summary>
            <div className={styles.draw}>
              {drawing ? (
                <p role="status"><strong>{t.drawing(corners)}</strong> {drawError}</p>
              ) : (
                <>
                  <ol className={styles.steps}>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                  <button type="button" className={ui.quiet} onClick={onDraw}>{t.draw}</button>
                </>
              )}
              <p className={ui.eyebrow}>{t.coords}</p>
              <form onSubmit={submitTyped} className={styles.coords} noValidate>
                <label className={styles.label}><span>{t.lat}</span>
                  <input className={styles.input} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} aria-invalid={!!typedError || undefined} aria-describedby={`${id}-typed`} />
                </label>
                <label className={styles.label}><span>{t.lon}</span>
                  <input className={styles.input} inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} aria-invalid={!!typedError || undefined} aria-describedby={`${id}-typed`} />
                </label>
                <button type="submit" className={ui.quiet}>{t.use}</button>
              </form>
              <p id={`${id}-typed`} role="alert" className={styles.error}>{typedError ?? ""}</p>
            </div>
          </details>
        </>
      )}
      {onClose && !drawing && <button type="button" className={ui.quiet} onClick={onClose}>{t.cancel}</button>}
    </div>
  );
}

export function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z" />
      <circle cx="12" cy="9.500" r="2.400" />
    </svg>
  );
}
