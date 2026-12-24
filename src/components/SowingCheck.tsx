"use client";

import { useId, useMemo, useRef } from "react";
import { CROP_BY_ID, type Crop } from "@/lib/crops/crops";
import { bestSowing, SOW_MAX, SOW_MIN, sowingCheck, type FrostFreeYear } from "@/lib/crops/frost";
import { formatDoy, frostDates } from "@/lib/crops/frostDates";
import { daysFor, type FarmerDays } from "@/lib/crops/rotation";
import { cellSizeKm } from "@/lib/power/grid";
import { copy, useLang } from "@/lib/i18n/lang";
import { cropName, daysWord, kkOrdLoc, monthNames, outOf10, plural } from "@/lib/i18n/format";
import { Dots } from "./Dots";
import { Hint } from "./Hint";
import styles from "./SowingCheck.module.css";
import ui from "./ui.module.css";

export { SOW_MAX, SOW_MIN };
/** Covers every FAO range in the crop table. */
export const DAYS_MIN = 60;
export const DAYS_MAX = 220;
/** The timeline shows 1 Mar – 30 Nov. */
const AXIS_FROM = 60;
const AXIS_TO = 334;
/** "Usually frost-free" when at least 9 years out of 10 had no frost: the same cut-off as the frost dates. */
const SAFE_OF_10 = 9;

const T = copy(
  {
    title: "When to sow",
    best: "Fewest frosts if you sow",
    from: (a: string, b: string) => (a === b ? `around ${a}` : `${a} – ${b}`),
    mine: (d: string) => `If you sow on ${d}`,
    odds: (x: number) => `${x} year${x === 1 ? "" : "s"} out of 10 had no frost from sowing to harvest`,
    safe: "Usually without frost.",
    risky: "Frost risk stays: consider a faster variety or crop.",
    riskyDate: "Frost risk is higher on this date.",
    only: "This looks only at frost in past years. Soil moisture, heat and your variety matter too: ask an agronomist.",
    sow: "Sowing",
    days: "Days to harvest",
    harvest: (d: string) => `Harvest about ${d}`,
    harvestLate: "Harvest after 31 December",
    fao: (n: number) => `${n} ${daysWord("en", n)} is the shortest growing time in the UN (FAO) guide. Set your variety's days.`,
    reset: "Back to the best date",
    earlier: "One day earlier", later: "One day later", fewer: "One day fewer", more: "One day more",
    risk: "Frost possible", window: "Sowing to harvest",
    spring: "Last spring frost, usually", autumn: "First autumn frost, usually", spring9: "In 9 years of 10 no later than", autumn9: "In 9 years of 10 no earlier than",
    tryDate: "Try your own date",
    details: "Frost dates and years with frost",
    count: (ok: number, total: number, period: string) => `No frost in ${ok} of ${total} years (${period}, NASA POWER).`,
    springYears: "Frost on or after sowing", autumnYears: "Frost before harvest", none: "none",
    how: (ns: number, ew: number) => `One sowing date is tried on every past year; the best is the date with the most years without frost, and dates with at most 2 fewer such years are shown as the range. Frost is air at 2 m below 0 °C (T2M_MIN), averaged over about ${ns} × ${ew} km, not measured at your field. Many crops survive a light frost.`,
    noData: "Not enough complete years of data here to check frost dates.",
    crop: "Crop",
  },
  {
    title: "Когда сеять",
    best: "Меньше всего заморозков, если сеять",
    from: (a: string, b: string) => (a === b ? `около ${a}` : `${a} – ${b}`),
    mine: (d: string) => `Если сеять ${d}`,
    odds: (x: number) => `${x} ${plural("ru", x, ["год", "года", "лет"])} из 10 от посева до уборки не было заморозка`,
    safe: "Обычно без заморозка.",
    risky: "Риск заморозка остаётся: подумайте о сорте или культуре, которые созревают быстрее.",
    riskyDate: "С этой датой риск заморозка выше.",
    only: "Здесь учтены только заморозки прошлых лет. Важны ещё влага в почве, жара и ваш сорт: спросите агронома.",
    sow: "Посев",
    days: "Дней до уборки",
    harvest: (d: string) => `Уборка примерно ${d}`,
    harvestLate: "Уборка позже 31 декабря",
    fao: (n: number) => `${n} ${daysWord("ru", n)} — самый короткий срок роста по справочнику ООН (FAO). Поставьте дни своего сорта.`,
    reset: "Вернуть лучшую дату",
    earlier: "На день раньше", later: "На день позже", fewer: "На день меньше", more: "На день больше",
    risk: "Возможен заморозок", window: "От посева до уборки",
    spring: "Последний весенний, обычно", autumn: "Первый осенний, обычно", spring9: "В 9 годах из 10 не позже", autumn9: "В 9 годах из 10 не раньше",
    tryDate: "Проверить свою дату",
    details: "Даты заморозков и годы с заморозком",
    count: (ok: number, total: number, period: string) => `Без заморозка: ${ok} из ${total} лет (${period}, NASA POWER).`,
    springYears: "Заморозок в день посева или позже", autumnYears: "Заморозок до уборки", none: "нет",
    how: (ns: number, ew: number) => `Одну дату посева проверяем на всех прошлых годах. Лучшая — та, с которой больше всего лет без заморозка; в промежуток входят и соседние даты, где таких лет меньше не больше чем на 2. Заморозок — воздух на высоте 2 м ниже 0 °C (T2M_MIN), в среднем по участку около ${ns} × ${ew} км, а не замер на вашем поле. Многие культуры переносят лёгкий заморозок.`,
    noData: "Для этого места мало полных лет данных, чтобы проверить заморозки.",
    crop: "Культура",
  },
  {
    title: "Қашан егу керек",
    best: "Үсік ең аз болатын егу мерзімі",
    from: (a: string, b: string) => (a === b ? `шамамен ${a}` : `${a} – ${b}`),
    mine: (d: string) => `Егу күні: ${d}`,
    odds: (x: number) => `10 жылдың ${kkOrdLoc(x)} егуден жинауға дейін үсік болмады`,
    safe: "Әдетте үсіксіз.",
    risky: "Үсік қаупі қалады: тезірек пісетін сортты немесе дақылды ойластырыңыз.",
    riskyDate: "Бұл күні үсік қаупі жоғарырақ.",
    only: "Мұнда тек өткен жылдардағы үсік ескерілген. Топырақ ылғалы, ыстық және сортыңыз да маңызды: агрономнан сұраңыз.",
    sow: "Егу",
    days: "Жинауға дейінгі күн",
    harvest: (d: string) => `Жинау: шамамен ${d}`,
    harvestLate: "Жинау 31 желтоқсаннан кейін",
    fao: (n: number) => `${n} күн — БҰҰ (FAO) анықтамалығындағы ең қысқа өсу мерзімі. Өз сортыңыздың күнін қойыңыз.`,
    reset: "Ең жақсы күнге қайту",
    earlier: "Бір күн ертерек", later: "Бір күн кешірек", fewer: "Бір күн аз", more: "Бір күн көп",
    risk: "Үсік болуы мүмкін", window: "Егуден жинауға дейін",
    spring: "Көктемгі соңғы үсік, әдетте", autumn: "Күзгі алғашқы үсік, әдетте", spring9: "10 жылдың 9-ында ең кеші", autumn9: "10 жылдың 9-ында ең ертесі",
    tryDate: "Өз күніңізді тексеру",
    details: "Үсік күндері және үсік болған жылдар",
    count: (ok: number, total: number, period: string) => `Үсіксіз: ${total} жылдың ${ok} жылы (${period}, NASA POWER).`,
    springYears: "Егу күні немесе одан кейін үсік", autumnYears: "Жинауға дейін үсік", none: "жоқ",
    how: (ns: number, ew: number) => `Бір егу күнін барлық өткен жылда тексереміз. Ең жақсысы — үсіксіз жылдар ең көп болатын күн; аралыққа мұндай жылдары ең көбі 2-ге аз көрші күндер де кіреді. Үсік — 2 м биіктіктегі ауаның 0 °C-тан төмен болуы (T2M_MIN), шамамен ${ns} × ${ew} км аумақтың орташасы, алқабыңыздағы өлшем емес. Көптеген дақылдар әлсіз үсікке шыдайды.`,
    noData: "Бұл орын үшін үсікті тексеруге толық жылдар аз.",
    crop: "Дақыл",
  },
);

export interface SowingInput {
  /** Day of year; null = the best date for the crop. */
  sow: number | null;
  /** null = the farmer's or the FAO days of the crop. */
  days: number | null;
  /** Crop to check; null = the first crop of the rotation that has a growing time. */
  crop: string | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pos = (doy: number) => ((clamp(doy, AXIS_FROM, AXIS_TO) - AXIS_FROM) / (AXIS_TO - AXIS_FROM)) * 100;

/** Crops of the rotation that can be checked (each once), or spring wheat, the main crop here, when none can. */
export function sowingCrops(years: (string | null)[], days: FarmerDays): Crop[] {
  const list = [...new Set(years)].flatMap((id) => (id && daysFor(CROP_BY_ID[id]!, days).days !== null ? [CROP_BY_ID[id]!] : []));
  return list.length ? list : [CROP_BY_ID.wheat!];
}

/** Everything the block, the print sheet and the share link need; one method (bestSowing) for all of them. */
export function resolveSowing(ffy: FrostFreeYear[], input: SowingInput, years: (string | null)[], farmerDays: FarmerDays) {
  const dates = frostDates(ffy);
  if (!dates) return null;
  const crops = sowingCrops(years, farmerDays);
  const crop = crops.find((c) => c.id === input.crop) ?? crops[0]!;
  const guide = daysFor(crop, farmerDays);
  const days = input.days ?? clamp(guide.days!, DAYS_MIN, DAYS_MAX);
  const best = bestSowing(ffy, days)!;
  const sow = input.sow ?? best.sow;
  const rows = sowingCheck(ffy, sow, days);
  return { dates, crops, crop, fromFao: input.days === null && guide.source === "FAO", days, best, sow, rows, ok: rows.filter((r) => r.frost === null).length };
}

interface Props {
  ffy: FrostFreeYear[];
  lat: number;
  input: SowingInput;
  onChange: (next: SowingInput) => void;
  years: (string | null)[];
  farmerDays: FarmerDays;
}

export function SowingCheck({ ffy, lat, input, onChange, years, farmerDays }: Props) {
  const lang = useLang();
  const t = T[lang];
  const id = useId();
  const res = useMemo(() => resolveSowing(ffy, input, years, farmerDays), [ffy, input, years, farmerDays]);
  const months = useMemo(() => monthNames(lang), [lang]);
  const trackRef = useRef<HTMLDivElement>(null);
  // Drag: the middle of the bar moves the sowing date, the right end the days, the left end the sowing date with
  // the harvest kept. Keyboard and screen-reader users have the − / + buttons below, which do the same.
  const drag = useRef<{ mode: "move" | "start" | "end"; x: number; sow: number; days: number; width: number } | null>(null);

  if (!res) return <p>{t.noData}</p>;
  const { dates, crops, crop, days, best, sow, rows, ok, fromFao } = res;
  const d = (doy: number) => formatDoy(doy, lang);
  const set = (next: Partial<SowingInput>) => onChange({ ...input, ...next });
  const setSow = (v: number) => set({ sow: clamp(v, SOW_MIN, SOW_MAX) });
  const setDays = (v: number) => set({ days: clamp(v, DAYS_MIN, DAYS_MAX) });
  const x10 = outOf10(ok, rows.length);
  const safe = x10 >= SAFE_OF_10;
  const own = input.sow !== null;
  const harvest = sow + days;
  const cell = cellSizeKm(lat);
  const yearsWith = (f: "spring" | "autumn") => rows.filter((r) => r.frost === f).map((r) => r.year);

  const onBarDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    const track = trackRef.current;
    if (!track) return;
    const r = e.currentTarget.getBoundingClientRect();
    const edge = Math.min(24, r.width / 3);
    const mode = e.clientX - r.left < edge ? "start" : r.right - e.clientX < edge ? "end" : "move";
    drag.current = { mode, x: e.clientX, sow, days, width: track.getBoundingClientRect().width };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onBarMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const g = drag.current;
    if (!g) return;
    const delta = Math.round(((e.clientX - g.x) / g.width) * (AXIS_TO - AXIS_FROM));
    if (g.mode === "end") {
      const next = clamp(g.days + delta, DAYS_MIN, DAYS_MAX);
      if (next !== days) set({ days: next, sow });
      return;
    }
    if (g.mode === "move") {
      const next = clamp(g.sow + delta, SOW_MIN, SOW_MAX);
      if (next !== sow) set({ sow: next });
      return;
    }
    const end = g.sow + g.days;
    const next = clamp(g.sow + delta, Math.max(SOW_MIN, end - DAYS_MAX), Math.min(SOW_MAX, end - DAYS_MIN));
    if (next !== sow) set({ sow: next, days: end - next });
  };
  const onBarUp = () => { drag.current = null; };

  const step = (label: string, value: string, less: [string, () => void, boolean], more: [string, () => void, boolean]) => (
    <div className={styles.control}>
      <span>{label}</span>
      <span className={styles.stepper}>
        <button type="button" className={ui.icon} aria-label={less[0]} onClick={less[1]} disabled={less[2]}>−</button>
        <strong>{value}</strong>
        <button type="button" className={ui.icon} aria-label={more[0]} onClick={more[1]} disabled={more[2]}>+</button>
      </span>
    </div>
  );

  return (
    <div className={ui.stack}>
      <section className={`${ui.card} ${ui.stack}`} aria-labelledby={`${id}-h`}>
        <h2 className="sr-only">{t.title}</h2>
        {crops.length > 1 && (
          <div className={styles.crops} role="group" aria-label={t.crop}>
            <span className={ui.seg}>
              {crops.map((c) => (
                <button key={c.id} type="button" className={ui.segItem} aria-pressed={c.id === crop.id} onClick={() => onChange({ crop: c.id, sow: null, days: null })}>
                  {cropName(lang, c)}
                </button>
              ))}
            </span>
          </div>
        )}
        <div>
          <p className={ui.eyebrow}>{cropName(lang, crop)}{own ? "" : ` · ${t.best}`}</p>
          <h3 id={`${id}-h`} className={ui.answer}>{own ? t.mine(d(sow)) : t.from(d(best.from), d(best.to))}</h3>
        </div>
        <div className={styles.result} role="status">
          <Dots n={x10} />
          <p className={styles.odds}>{t.odds(x10)}</p>
          <p className={safe ? styles.safe : styles.risky}>{safe ? t.safe : own && ok < best.ok - 2 ? t.riskyDate : t.risky}</p>
        </div>
        <div aria-hidden="true">
          <div ref={trackRef} className={styles.track}>
            <span className={styles.risk} style={{ left: 0, width: `${pos(dates.spring9of10)}%` }} />
            <span className={styles.risk} style={{ left: `${pos(dates.autumn9of10)}%`, right: 0 }} />
            <span
              className={styles.window}
              style={{ left: `${pos(sow)}%`, width: `${pos(harvest) - pos(sow)}%` }}
              onPointerDown={onBarDown}
              onPointerMove={onBarMove}
              onPointerUp={onBarUp}
              onPointerCancel={onBarUp}
            >
              <i className={styles.grip} />
              <i className={`${styles.grip} ${styles.gripEnd}`} />
            </span>
          </div>
          <div className={styles.ticks}>
            {[91, 121, 152, 182, 213, 244, 274, 305].map((doy, i) => <span key={doy} style={{ left: `${pos(doy)}%` }}>{months[i + 3]}</span>)}
          </div>
          <div className={styles.legend}>
            <span><i className={styles.keyRisk} />{t.risk}</span>
            <span><i className={styles.keyWindow} />{t.window}</span>
          </div>
        </div>
        <div className={styles.controls} role="group" aria-label={t.tryDate}>
          <strong>{t.tryDate}</strong>
          {step(t.sow, d(sow), [t.earlier, () => setSow(sow - 1), sow <= SOW_MIN], [t.later, () => setSow(sow + 1), sow >= SOW_MAX])}
          {step(t.days, String(days), [t.fewer, () => setDays(days - 1), days <= DAYS_MIN], [t.more, () => setDays(days + 1), days >= DAYS_MAX])}
          <p className={ui.fine}>{harvest > 365 ? t.harvestLate : t.harvest(d(harvest))}. {fromFao && t.fao(days)}</p>
          {(own || input.days !== null) && (
            <button type="button" className={ui.quiet} onClick={() => set({ sow: null, days: null })}>{t.reset}</button>
          )}
        </div>
      </section>
      <p className={ui.fine}>{t.only}</p>
      <details>
        <summary>{t.details}</summary>
        <div className={ui.stack}>
          <dl className={styles.dates}>
            <div><dt>{t.spring}</dt><dd>{d(dates.springMedian)}</dd></div>
            <div><dt>{t.spring9} <Hint term="nineOfTen" /></dt><dd>{d(dates.spring9of10)}</dd></div>
            <div><dt>{t.autumn}</dt><dd>{d(dates.autumnMedian)}</dd></div>
            <div><dt>{t.autumn9}</dt><dd>{d(dates.autumn9of10)}</dd></div>
          </dl>
          <p>{t.count(ok, rows.length, `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}`)}</p>
          <dl className={styles.years}>
            <dt>{t.springYears}</dt><dd>{yearsWith("spring").join(", ") || t.none}</dd>
            <dt>{t.autumnYears}</dt><dd>{yearsWith("autumn").join(", ") || t.none}</dd>
          </dl>
          <p className={ui.fine}>{t.how(Math.round(cell.northSouth), Math.round(cell.eastWest))}</p>
        </div>
      </details>
    </div>
  );
}
