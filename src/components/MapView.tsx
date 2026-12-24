"use client";

import { copy, useLang } from "@/lib/i18n/lang";
import { fullDate } from "@/lib/i18n/format";
import { NDVI_STOPS, type ViewMode } from "@/lib/map/gibs";
import styles from "./MapView.module.css";
import ui from "./ui.module.css";

const T = copy(
  {
    label: "Map view",
    modes: { map: "Map", satellite: "Satellite", ndvi: "Greenness" } as Record<ViewMode, string>,
    image: (d: string) => `NASA image, ${d}`,
    other: (y: number, d: string) => `No images for ${y}: this is ${d}`,
    fetching: (y: number) => `Loading the ${y} picture…`,
    failed: "The picture did not load.", retry: "Try again",
    low: "bare or dry", high: "dense green",
  },
  {
    label: "Вид карты",
    modes: { map: "Карта", satellite: "Спутник", ndvi: "Зелень" } as Record<ViewMode, string>,
    image: (d: string) => `Снимок NASA, ${d}`,
    other: (y: number, d: string) => `За ${y} год снимков нет, это ${d}`,
    fetching: (y: number) => `Загружаем снимок за ${y} год…`,
    failed: "Снимок не загрузился.", retry: "Повторить",
    low: "голая земля", high: "густая зелень",
  },
  {
    label: "Карта көрінісі",
    modes: { map: "Карта", satellite: "Спутник", ndvi: "Жасылдық" } as Record<ViewMode, string>,
    image: (d: string) => `NASA суреті, ${d}`,
    other: (y: number, d: string) => `${y} жылғы сурет жоқ, бұл — ${d}`,
    fetching: (y: number) => `${y} жылғы сурет жүктеліп жатыр…`,
    failed: "Сурет жүктелмеді.", retry: "Қайталау",
    low: "жалаңаш жер", high: "қалың жасыл",
  },
);

const MODES: ViewMode[] = ["map", "satellite", "ndvi"];

/** Map / satellite / greenness, on the map itself, with the date of the picture and the greenness scale. */
export function MapView({ mode, onChange, shown, loadingYear, failed, onRetry }: {
  mode: ViewMode;
  onChange: (m: ViewMode) => void;
  /** The picture that is on the map now; null on the plain map or before the first one has come. */
  shown: { date: string; fellBack: boolean; year: number } | null;
  /** Year of the picture being fetched, if any. */
  loadingYear: number | null;
  failed: boolean;
  onRetry: () => void;
}) {
  const lang = useLang();
  const t = T[lang];
  const day = shown && fullDate(lang, shown.date);
  return (
    <div className={styles.box}>
      <div className={`${ui.seg} ${styles.seg}`} role="group" aria-label={t.label}>
        {MODES.map((m) => (
          <button key={m} type="button" className={ui.segItem} aria-pressed={mode === m} onClick={() => onChange(m)}>{t.modes[m]}</button>
        ))}
      </div>
      <p className={styles.note} role="status">
        {failed ? <>{t.failed} <button type="button" onClick={onRetry}>{t.retry}</button></> : loadingYear ? t.fetching(loadingYear) : day ? (shown.fellBack ? t.other(shown.year, day) : t.image(day)) : ""}
        {mode === "ndvi" && !failed && (
          <span className={styles.scale}>
            {t.low}
            <i aria-hidden="true" style={{ background: `linear-gradient(90deg, ${NDVI_STOPS.map((s) => `rgb(${s.rgb})`).join(", ")})` }} />
            {t.high}
          </span>
        )}
      </p>
    </div>
  );
}
