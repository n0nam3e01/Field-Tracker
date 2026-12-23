"use client";

import { Hint } from "./Hint";
import { useId, useMemo, useRef } from "react";
import { sowingCheck, type FrostFreeYear } from "@/lib/crops/frost";
import { formatDoy, frostDates } from "@/lib/crops/frostDates";
import { cellSizeKm } from "@/lib/power/grid";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import { daysWord, kkOrdLoc, monthNames, outOf10, plural } from "@/lib/i18n/format";
import styles from "./SowingCheck.module.css";

/** Slider limits. Sowing: 1 Apr – 30 Jun (day of year in a non-leap year). Days: covers every FAO range in the crop table. */
export const SOW_MIN = 91;
export const SOW_MAX = 181;
export const DAYS_MIN = 60;
export const DAYS_MAX = 220;
/** The timeline shows 1 Mar – 30 Nov. */
const AXIS_FROM = 60;
const AXIS_TO = 334;

const yearsOf = (lang: Lang, n: number) => plural(lang, n, lang === "en" ? ["year", "years"] : lang === "kk" ? ["жыл"] : ["года", "лет", "лет"]);

/** "Usually frost-free" when the shown count is at least 9 years out of 10: the same 9-in-10 cut-off as the frost dates. */
const SAFE_OF_10 = 9;

const T = copy(
  {
    title: "When to sow",
    lead: "Pick a sowing date and growing time. See how many past years had no frost.",
    spring: (med: string, p9: string) => `Last spring frost: usually about ${med}; in 9 years out of 10 by ${p9}.`,
    autumn: (med: string, p9: string) => `First autumn frost: usually about ${med}; in 9 years out of 10 not before ${p9}.`,
    datesSource: (period: string) => `Frost dates: NASA POWER, ${period}.`,
    sowLabel: "Sowing date",
    daysLabel: "Days to harvest",
    harvest: (d: string) => `Harvest about ${d}`,
    harvestLate: "Harvest after 31 Dec",
    sowDefault: "Picked the day after spring frosts were over in 9 years out of 10.",
    sowClamped: (d: string) => `Picked ${d}, the nearest the slider allows.`,
    sowClampedMore: (d: string) => `Why sowing starts at ${d}: the day after spring frosts end (9 of 10 years) is off the slider, so we use the nearest date.`,
    daysDefault: (crop: string, n: number) => `Picked ${n} ${daysWord("en", n)}, the shortest growing time for ${crop} in the UN (FAO) guide. Adjust for your variety.`,
    yours: "Your value.",
    reset: "Reset",
    result: (ok: number, total: number) => `${outOf10(ok, total) >= SAFE_OF_10 ? "Usually frost-free" : "Frost risk"}: ${outOf10(ok, total)} years out of 10 (${ok} of ${total})`,
    verdictMore: "\u201cUsually frost-free\u201d means no frost between sowing and harvest in at least 9 years out of 10 (our choice, the same 9-in-10 cut-off as the frost dates).",
    // Names the fixed dates, so it cannot be confused with the rotation cards' count (any long-enough gap between frosts).
    resultText: (period: string, sow: string, harvest: string) => `had no frost between sowing on ${sow} and harvest on ${harvest} (${period}, NASA POWER).`,
    resultTextLate: (period: string, sow: string) => `had no frost from sowing on ${sow} to a harvest after 31 Dec (${period}, NASA POWER).`,
    limitShort: "From past years: not a forecast, not a yield estimate. Area weather, not your exact field.",
    more: "More",
    yearsTitle: "Years with frost",
    springYears: "Frost on or after sowing",
    autumnYears: "Frost before harvest",
    none: "none",
    earlier: "One day earlier",
    later: "One day later",
    fewer: "One day fewer",
    more1: "One day more",
    legendRisk: "Frost possible",
    legendWindow: "Sowing to harvest",
    legendMedian: "Usual date",
    legendMore: "Shaded: before the spring date and after the autumn date that hold in 9 of 10 years. Dashed: the usual dates. “Usually” is the median: half the years earlier, half later.",
    limits: (ns: number, ew: number) =>
      `Frost here means air at 2 m below 0 °C, averaged over about ${ns} × ${ew} km (NASA POWER), not measured at your field. Many crops survive a light frost.`,
    sourceMore: (period: string) => `Variable: NASA POWER T2M_MIN (daily lowest air temperature at 2 m), daily, ${period}.`,
    noData: "Not enough complete years of data here to check frost dates.",
  },
  {
    title: "Когда сеять",
    lead: "Выберите дату посева и срок роста. Покажем, сколько лет обошлось без заморозка.",
    spring: (med: string, p9: string) => `Последний весенний заморозок: обычно около ${med}; в 9 годах из 10 — не позже ${p9}.`,
    autumn: (med: string, p9: string) => `Первый осенний заморозок: обычно около ${med}; в 9 годах из 10 — не раньше ${p9}.`,
    datesSource: (period: string) => `Даты заморозков: NASA POWER, ${period}.`,
    sowLabel: "Дата посева",
    daysLabel: "Дней до уборки",
    harvest: (d: string) => `Уборка примерно ${d}`,
    harvestLate: "Уборка позже 31 декабря",
    sowDefault: "Выбран день, после которого весенних заморозков не было в 9 годах из 10.",
    sowClamped: (d: string) => `Выбрано ${d} — ближайшая дата на шкале.`,
    sowClampedMore: (d: string) => `Почему посев с ${d}: день после конца весенних заморозков (9 лет из 10) не помещается на ползунок, берём ближайшую дату.`,
    daysDefault: (crop: string, n: number) => `Выбрано ${n} ${daysWord("ru", n)} — самый короткий срок роста для культуры «${crop}» по справочнику ООН (FAO). Поправьте под свой сорт.`,
    yours: "Ваше значение.",
    reset: "Сбросить",
    result: (ok: number, total: number) => `${outOf10(ok, total) >= SAFE_OF_10 ? "Обычно без заморозка" : "Есть риск заморозка"}: ${outOf10(ok, total)} ${plural("ru", outOf10(ok, total), ["год", "года", "лет"])} из 10 (${ok} из ${total})`,
    verdictMore: "«Обычно без заморозка» — от посева до уборки заморозка не было хотя бы в 9 годах из 10 (наш выбор, тот же порог «9 из 10», что и для дат заморозков).",
    resultText: (period: string, sow: string, harvest: string) => `без заморозка от посева ${sow} до уборки ${harvest} (${period}, NASA POWER).`,
    resultTextLate: (period: string, sow: string) => `без заморозка от посева ${sow} до уборки после 31 декабря (${period}, NASA POWER).`,
    limitShort: "По прошлым годам: не прогноз и не оценка урожая. Погода по округе, а не точно по вашему полю.",
    more: "Подробнее",
    yearsTitle: "Годы с заморозком",
    springYears: "Заморозок в день посева или позже",
    autumnYears: "Заморозок до уборки",
    none: "нет",
    earlier: "На день раньше",
    later: "На день позже",
    fewer: "На день меньше",
    more1: "На день больше",
    legendRisk: "Возможен заморозок",
    legendWindow: "От посева до уборки",
    legendMedian: "Обычная дата",
    legendMore: "Штриховка — до весенней и после осенней даты «9 лет из 10». Пунктир — обычные даты. «Обычно» — медиана: в половине лет раньше, в половине позже.",
    limits: (ns: number, ew: number) =>
      `Заморозок здесь — воздух на высоте 2 м ниже 0 °C, в среднем по участку около ${ns} × ${ew} км (NASA POWER), а не замер на вашем поле. Многие культуры переносят лёгкий заморозок.`,
    sourceMore: (period: string) => `Показатель: NASA POWER T2M_MIN (самая низкая за сутки температура воздуха на высоте 2 м), по дням, ${period}.`,
    noData: "Для этого места мало полных лет данных, чтобы проверить заморозки.",
  },
  {
    title: "Қашан егу керек",
    lead: "Егу күнін және өсу мерзімін таңдаңыз. Неше жыл үсіксіз өткенін көрсетеміз.",
    spring: (med: string, p9: string) => `Көктемгі соңғы үсік: әдетте — ${med}; 10 жылдың 9-ында ең кеші — ${p9}.`,
    autumn: (med: string, p9: string) => `Күзгі алғашқы үсік: әдетте — ${med}; 10 жылдың 9-ында ең ерте — ${p9}.`,
    datesSource: (period: string) => `Үсік күндері: NASA POWER, ${period}.`,
    sowLabel: "Егу күні",
    daysLabel: "Жинауға дейінгі күндер",
    harvest: (d: string) => `Жинау: шамамен ${d}`,
    harvestLate: "Жинау 31 желтоқсаннан кейін",
    sowDefault: "Әдепкі: 10 жылдың 9-ында көктемгі үсік біткеннен кейінгі күн.",
    sowClamped: (d: string) => `${d} қойылды — жүгірткідегі ең жақын күн.`,
    sowClampedMore: (d: string) => `Неліктен егу күні — ${d}: көктемгі үсік біткеннен кейінгі күн (10 жылдың 9-ы) жүгірткіге сыймайды, ең жақын күн алынды.`,
    daysDefault: (crop: string, n: number) => `${n} ${daysWord("kk", n)} қойылды — FAO бойынша «${crop}» үшін ең қысқа мерзім. Өз сортыңызға қарай түзетіңіз.`,
    yours: "Сіздің мәніңіз.",
    reset: "Қалпына келтіру",
    result: (ok: number, total: number) => `${outOf10(ok, total) >= SAFE_OF_10 ? "Әдетте үсіксіз" : "Үсік қаупі бар"}: 10 жылдың ${kkOrdLoc(outOf10(ok, total))} (${total} жылдың ${ok}-інде)`,
    verdictMore: "«Әдетте үсіксіз» — егуден жинауға дейін кемінде 10 жылдың 9-ында үсік болмаған (біздің таңдау, үсік күндеріндегідей «10-нан 9» шегі).",
    resultText: (period: string, sow: string, harvest: string) => `егу (${sow}) мен жинау (${harvest}) аралығында үсік болмады (${period}, NASA POWER).`,
    resultTextLate: (period: string, sow: string) => `егу (${sow}) мен 31 желтоқсаннан кейінгі жинау аралығында үсік болмады (${period}, NASA POWER).`,
    limitShort: "Өткен жылдар бойынша: бұл болжам емес, өнім көлемін де бағаламайды. Ауа райы аумақ бойынша, дәл сіздің алқабыңыз бойынша емес.",
    more: "Толығырақ",
    yearsTitle: "Үсік болған жылдар",
    springYears: "Егу күні немесе одан кейін үсік",
    autumnYears: "Жинауға дейін үсік",
    none: "жоқ",
    earlier: "Бір күн ертерек",
    later: "Бір күн кешірек",
    fewer: "Бір күн аз",
    more1: "Бір күн көп",
    legendRisk: "Үсік болуы мүмкін",
    legendWindow: "Егуден жинауға дейін",
    legendMedian: "Әдеттегі күн",
    legendMore: "Штрихтау — көктемгі «10 жылдың 9-ы» күніне дейін және күзгісінен кейін. Пунктир — әдеттегі күндер. «Әдетте» — медиана: жылдардың жартысында ертерек, жартысында кешірек.",
    limits: (ns: number, ew: number) =>
      `Мұнда үсік — 2 м биіктіктегі ауаның 0 °C-тан төмен болуы, шамамен ${ns} × ${ew} км аумақтың орташасы (NASA POWER), сіздің алқаптағы өлшем емес. Көптеген дақылдар әлсіз үсікке шыдайды.`,
    sourceMore: (period: string) => `Көрсеткіш: NASA POWER T2M_MIN (2 м биіктіктегі тәуліктік ең төмен ауа температурасы), күн сайын, ${period}.`,
    noData: "Бұл орын үшін үсікті тексеруге толық жылдар аз.",
  },
);

export interface SowingInput {
  /** Day of year; null = the default (day after the 9-in-10 last spring frost). */
  sow: number | null;
  /** null = the default from the rotation's first crop. */
  days: number | null;
}

interface Props {
  ffy: FrostFreeYear[];
  lat: number;
  input: SowingInput;
  onChange: (next: SowingInput) => void;
  /** Default days and where they come from (an FAO crop value). */
  defaultDays: { days: number; crop: string };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pct = (doy: number) => `${((clamp(doy, AXIS_FROM, AXIS_TO) - AXIS_FROM) / (AXIS_TO - AXIS_FROM)) * 100}%`;

/** Summary of the sowing check for the print sheet and the share link; same numbers as the block shows. */
export function resolveSowing(ffy: FrostFreeYear[], input: SowingInput, defaultDays: number) {
  const dates = frostDates(ffy);
  if (!dates) return null;
  const wanted = dates.spring9of10 + 1;
  const sow = input.sow ?? clamp(wanted, SOW_MIN, SOW_MAX);
  const days = input.days ?? defaultDays;
  const rows = sowingCheck(ffy, sow, days);
  // True when the default could not be the day after the 9-in-10 frost because the slider does not reach it.
  const clamped = input.sow === null && wanted !== sow;
  return { dates, sow, days, rows, ok: rows.filter((r) => r.frost === null).length, clamped };
}

export function SowingCheck({ ffy, lat, input, onChange, defaultDays }: Props) {
  const lang = useLang();
  const t = T[lang];
  const id = useId();
  const res = useMemo(() => resolveSowing(ffy, input, defaultDays.days), [ffy, input, defaultDays.days]);
  const months = useMemo(() => monthNames(lang), [lang]);
  const trackRef = useRef<HTMLDivElement>(null);
  // Pointer drag on the sowing-to-harvest bar: the middle moves the sowing date (days stay), the right end changes
  // the days, the left end moves the sowing date and keeps the harvest date. A tap elsewhere on the track moves
  // the sowing date there. Keyboard users have the two sliders below, which stay in sync.
  const drag = useRef<{ mode: "move" | "start" | "end"; x: number; sow: number; days: number; width: number } | null>(null);

  if (!res) {
    return (
      <section aria-labelledby={`${id}-h`} className={styles.block}>
        <h3 id={`${id}-h`} className={styles.title}>{t.title}</h3>
        <p className={styles.muted}>{t.noData}</p>
      </section>
    );
  }
  const { dates, sow, days, rows, ok, clamped } = res;
  const span = AXIS_TO - AXIS_FROM;
  const setSow = (v: number) => onChange({ ...input, sow: clamp(Math.round(v), SOW_MIN, SOW_MAX) });
  const setDays = (v: number) => onChange({ ...input, days: clamp(Math.round(v), DAYS_MIN, DAYS_MAX) });
  const onBarDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    const track = trackRef.current;
    if (!track) return;
    e.preventDefault();
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    const edge = Math.min(16, r.width / 3);
    const mode = e.clientX - r.left < edge ? "start" : r.right - e.clientX < edge ? "end" : "move";
    drag.current = { mode, x: e.clientX, sow, days, width: track.getBoundingClientRect().width };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onBarMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d) return;
    const delta = Math.round(((e.clientX - d.x) / d.width) * span);
    if (d.mode === "move") {
      const next = clamp(d.sow + delta, SOW_MIN, SOW_MAX);
      if (next !== sow) setSow(next);
    } else if (d.mode === "end") {
      const next = clamp(d.days + delta, DAYS_MIN, DAYS_MAX);
      if (next !== days) setDays(next);
    } else {
      // Left end: keep the harvest date, so the days shrink or grow by the same amount.
      // Keep the harvest date: the sowing date may only move as far as the days allow.
      const harvest = d.sow + d.days;
      const nextSow = clamp(d.sow + delta, Math.max(SOW_MIN, harvest - DAYS_MAX), Math.min(SOW_MAX, harvest - DAYS_MIN));
      const nextDays = harvest - nextSow;
      if (nextSow !== sow || nextDays !== days) onChange({ ...input, sow: nextSow, days: nextDays });
    }
  };
  const onBarUp = () => {
    drag.current = null;
  };
  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSow(AXIS_FROM + ((e.clientX - r.left) / r.width) * span);
  };
  const harvestDoy = sow + days;
  const period = `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}`;
  const cell = cellSizeKm(lat);
  const springYears = rows.filter((r) => r.frost === "spring").map((r) => r.year);
  const autumnYears = rows.filter((r) => r.frost === "autumn").map((r) => r.year);
  // Month ticks on the 1st of Apr..Nov (non-leap days of year). March is left out: at the track's edge its label ran into April's.
  const ticks = [91, 121, 152, 182, 213, 244, 274, 305].map((d, i) => ({ d, label: months[i + 3]! }));

  return (
    <section aria-labelledby={`${id}-h`} className={styles.block}>
      <h3 id={`${id}-h`} className={styles.title}>{t.title}</h3>
      <p className={styles.lead}>{t.lead}</p>

      <div className={styles.timeline} aria-hidden="true">
        <div ref={trackRef} className={styles.track} onPointerDown={onTrackDown}>
          <span className={styles.risk} style={{ left: 0, width: pct(dates.spring9of10) }} />
          <span className={styles.risk} style={{ left: pct(dates.autumn9of10), right: 0 }} />
          <span
            className={styles.window}
            style={{ left: pct(sow), width: `calc(${pct(sow + days)} - ${pct(sow)})` }}
            onPointerDown={onBarDown}
            onPointerMove={onBarMove}
            onPointerUp={onBarUp}
            onPointerCancel={onBarUp}
          >
            <i className={styles.grip} />
            <i className={`${styles.grip} ${styles.gripEnd}`} />
          </span>
          <span className={styles.median} style={{ left: pct(dates.springMedian) }} />
          <span className={styles.median} style={{ left: pct(dates.autumnMedian) }} />
        </div>
        <div className={styles.ticks}>
          {ticks.map((tk) => (
            <span key={tk.d} style={{ left: pct(tk.d) }}>{tk.label}</span>
          ))}
        </div>
        <div className={styles.legend}>
          <span><i className={styles.keyRisk} />{t.legendRisk}</span>
          <span><i className={styles.keyWindow} />{t.legendWindow}</span>
          <span><i className={styles.keyMedian} />{t.legendMedian}</span>
        </div>
      </div>

      <p className={styles.line}>{t.spring(formatDoy(dates.springMedian, lang), formatDoy(dates.spring9of10, lang))} <Hint term="nineOfTen" /></p>
      <p className={styles.line}>{t.autumn(formatDoy(dates.autumnMedian, lang), formatDoy(dates.autumn9of10, lang))}</p>
      <p className={styles.source}>{t.datesSource(period)}</p>

      <div className={styles.controls}>
        <div className={styles.control}>
          <label htmlFor={`${id}-sow`}>
            {t.sowLabel}: <strong>{formatDoy(sow, lang)}</strong>
          </label>
          <div className={styles.sliderRow}>
          <button type="button" className={styles.step} aria-label={t.earlier} onClick={() => setSow(sow - 1)} disabled={sow <= SOW_MIN}>−</button>
          <input
            id={`${id}-sow`}
            type="range"
            min={SOW_MIN}
            max={SOW_MAX}
            step={1}
            value={sow}
            aria-valuetext={formatDoy(sow, lang)}
            onChange={(e) => onChange({ ...input, sow: Number(e.target.value) })}
          />
          <button type="button" className={styles.step} aria-label={t.later} onClick={() => setSow(sow + 1)} disabled={sow >= SOW_MAX}>+</button>
          </div>
          <p className={styles.hint}>
            {input.sow !== null ? t.yours : clamped ? t.sowClamped(formatDoy(sow, lang)) : t.sowDefault}{" "}
            {input.sow !== null && (
              <button type="button" className={styles.reset} onClick={() => onChange({ ...input, sow: null })}>
                {t.reset}
              </button>
            )}
          </p>
        </div>
        <div className={styles.control}>
          <label htmlFor={`${id}-days`}>
            {t.daysLabel}: <strong>{days}</strong>
          </label>
          <div className={styles.sliderRow}>
          <button type="button" className={styles.step} aria-label={t.fewer} onClick={() => setDays(days - 1)} disabled={days <= DAYS_MIN}>−</button>
          <input
            id={`${id}-days`}
            type="range"
            min={DAYS_MIN}
            max={DAYS_MAX}
            step={1}
            value={days}
            aria-valuetext={`${days} ${daysWord(lang, days)}`}
            onChange={(e) => onChange({ ...input, days: Number(e.target.value) })}
          />
          <button type="button" className={styles.step} aria-label={t.more1} onClick={() => setDays(days + 1)} disabled={days >= DAYS_MAX}>+</button>
          </div>
          <p className={styles.hint}>
            {harvestDoy > 365 ? t.harvestLate : t.harvest(formatDoy(harvestDoy, lang))}. {input.days === null ? t.daysDefault(defaultDays.crop, defaultDays.days) : t.yours}{" "}
            {input.days !== null && (
              <button type="button" className={styles.reset} onClick={() => onChange({ ...input, days: null })}>
                {t.reset}
              </button>
            )}
          </p>
        </div>
      </div>

      <p className={styles.result} role="status">
        <strong className={styles.big}>{t.result(ok, rows.length)}</strong> {harvestDoy > 365 ? t.resultTextLate(period, formatDoy(sow, lang)) : t.resultText(period, formatDoy(sow, lang), formatDoy(harvestDoy, lang))}
      </p>
      <p className={styles.limits}>{t.limitShort}</p>
      <details className={styles.details}>
        <summary>{t.more}</summary>
        <p className={styles.yearsTitle}>{t.yearsTitle}</p>
        <dl className={styles.years}>
          <dt>{t.springYears} ({springYears.length})</dt>
          <dd>{springYears.length ? springYears.join(", ") : t.none}</dd>
          <dt>{t.autumnYears} ({autumnYears.length})</dt>
          <dd>{autumnYears.length ? autumnYears.join(", ") : t.none}</dd>
        </dl>
        {clamped && <p>{t.sowClampedMore(formatDoy(sow, lang))}</p>}
        <p>{t.legendMore}</p>
        <p>{t.verdictMore}</p>
        <p>{t.limits(Math.round(cell.northSouth), Math.round(cell.eastWest))}</p>
        <p>{t.sourceMore(period)}</p>
      </details>
    </section>
  );
}
