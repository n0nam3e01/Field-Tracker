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
/** Covers every guide value in the crop table. */
export const DAYS_MIN = 60;
export const DAYS_MAX = 220;
/** The timeline shows 1 Apr – 30 Nov, whole months. */
const AXIS_FROM = 91;
const AXIS_TO = 334;
/** First day of April … November. */
const MONTHS = [91, 121, 152, 182, 213, 244, 274, 305];
/** "Usually frost-free" when at least 9 years out of 10 had no frost: the same cut-off as the frost dates. */
const SAFE_OF_10 = 9;

const T = copy(
  {
    title: "When to sow",
    best: "Least frost if sown",
    least: "No good dates. The least bad:",
    noDate: "Such a long variety does not make it here",
    from: (a: string, b: string) => (a === b ? `around ${a}` : `${a} – ${b}`),
    mine: (d: string) => `If you sow on ${d}`,
    odds: (x: number) => `Then ${x} year${x === 1 ? "" : "s"} out of 10 pass without frost right up to harvest.`,
    safe: "Usually without frost.",
    risky: (x: number) => `In the other ${x}, frost still comes. A faster variety lowers the risk.`,
    howLong: "How many days does your variety grow?",
    nDays: (n: number) => `${n} ${daysWord("en", n)}`,
    advised: "our tip",
    forExample: "You have not chosen your crops yet, so here is spring wheat.",
    bestBand: "Best to sow",
    riskyDate: "Frost risk is higher on this date.",
    never: "This does not work: every past year had a frost before harvest.",
    only: "This looks only at frost in past years. Soil moisture, heat and your variety matter too: ask an agronomist.",
    sow: "Sowing",
    days: "Days to harvest",
    harvest: (d: string) => `Harvest about ${d}`,
    harvestLate: "Harvest after 31 December",
    guide: (n: number, a: number, b: number) => `Varieties ripen in ${a}–${b} days, we took the middle: ${n}. If yours differs, choose its days.`,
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
    least: "Хороших дат нет. Наименее рискованные:",
    noDate: "С таким сроком здесь не успеть",
    from: (a: string, b: string) => (a === b ? `около ${a}` : `${a} – ${b}`),
    mine: (d: string) => `Если сеять ${d}`,
    odds: (x: number) => `Тогда ${x} ${plural("ru", x, ["год", "года", "лет"])} из 10 ${x === 1 ? "проходит" : "проходят"} без заморозка до самой уборки.`,
    safe: "Обычно без заморозка.",
    risky: (x: number) => `В остальные ${x} заморозок всё же приходит. Сорт, который зреет быстрее, снизит риск.`,
    howLong: "За сколько дней созревает ваш сорт?",
    nDays: (n: number) => `${n} ${daysWord("ru", n)}`,
    advised: "совет",
    forExample: "Своих культур вы ещё не выбрали, поэтому здесь яровая пшеница.",
    bestBand: "Лучше сеять",
    riskyDate: "С этой датой риск заморозка выше.",
    never: "Так не успеть: каждый прошлый год заморозок приходил до уборки.",
    only: "Здесь учтены только заморозки прошлых лет. Важны ещё влага в почве, жара и ваш сорт: спросите агронома.",
    sow: "Посев",
    days: "Дней до уборки",
    harvest: (d: string) => `Уборка примерно ${d}`,
    harvestLate: "Уборка позже 31 декабря",
    guide: (n: number, a: number, b: number) => `Разные сорта созревают за ${a}–${b} дней, мы взяли середину: ${n}. Если у вашего срок другой, выберите его.`,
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
    least: "Жақсы күн жоқ. Қаупі ең азы:",
    noDate: "Мұндай мерзіммен мұнда үлгеру мүмкін емес",
    from: (a: string, b: string) => (a === b ? `шамамен ${a}` : `${a} – ${b}`),
    mine: (d: string) => `Егу күні: ${d}`,
    odds: (x: number) => `Сонда 10 жылдың ${kkOrdLoc(x)} жинауға дейін үсік болмайды.`,
    safe: "Әдетте үсіксіз.",
    risky: (x: number) => `Қалған ${x} жылда үсік бәрібір келеді. Тезірек пісетін сорт қауіпті азайтады.`,
    howLong: "Сортыңыз неше күнде піседі?",
    nDays: (n: number) => `${n} күн`,
    advised: "кеңес",
    forExample: "Дақылдарыңызды әлі таңдамадыңыз, сондықтан мұнда жаздық бидай.",
    bestBand: "Егуге жақсы",
    riskyDate: "Бұл күні үсік қаупі жоғарырақ.",
    never: "Бұлай үлгеру мүмкін емес: өткен әр жылы жинауға дейін үсік болған.",
    only: "Мұнда тек өткен жылдардағы үсік ескерілген. Топырақ ылғалы, ыстық және сортыңыз да маңызды: агрономнан сұраңыз.",
    sow: "Егу",
    days: "Жинауға дейінгі күн",
    harvest: (d: string) => `Жинау: шамамен ${d}`,
    harvestLate: "Жинау 31 желтоқсаннан кейін",
    guide: (n: number, a: number, b: number) => `Әр сорт ${a}–${b} күнде піседі, біз ортасын алдық: ${n}. Сортыңыздікі басқа болса, соны таңдаңыз.`,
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
  /** Crop to check; null = the first crop of the rotation that has a growing time. */
  crop: string | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pos = (doy: number) => ((clamp(doy, AXIS_FROM, AXIS_TO) - AXIS_FROM) / (AXIS_TO - AXIS_FROM)) * 100;

/** Crops of the rotation that can be checked (each once) and the advised one (extra), or spring wheat, the main crop here, when none can. */
export function sowingCrops(years: (string | null)[], days: FarmerDays, extra: string | null = null): Crop[] {
  const list = [...new Set([...years, extra])].flatMap((id) => (id && daysFor(CROP_BY_ID[id]!, days).days !== null ? [CROP_BY_ID[id]!] : []));
  return list.length ? list : [CROP_BY_ID.wheat!];
}

/** Everything the block, the print sheet and the share link need; one method (bestSowing) for all of them. */
export function resolveSowing(ffy: FrostFreeYear[], input: SowingInput, years: (string | null)[], farmerDays: FarmerDays) {
  const dates = frostDates(ffy);
  if (!dates) return null;
  const crops = sowingCrops(years, farmerDays, input.crop);
  const crop = crops.find((c) => c.id === input.crop) ?? crops[0]!;
  const guide = daysFor(crop, farmerDays);
  const days = clamp(guide.days!, DAYS_MIN, DAYS_MAX);
  const best = bestSowing(ffy, days)!;
  const sow = input.sow ?? best.sow;
  const rows = sowingCheck(ffy, sow, days);
  return { dates, crops, crop, fromGuide: guide.source === "guide", days, best, sow, rows, ok: rows.filter((r) => r.frost === null).length };
}

interface Props {
  ffy: FrostFreeYear[];
  lat: number;
  input: SowingInput;
  onChange: (next: SowingInput) => void;
  years: (string | null)[];
  farmerDays: FarmerDays;
  /** The days of the farmer's variety: one value for the whole site, "What to sow" counts with it too. null = FAO guide. */
  onDays: (cropId: string, days: number | null) => void;
}

/** One-tap answers to "how long does your variety grow?". */
const QUICK_DAYS = [90, 100, 110, 120];

export function SowingCheck({ ffy, lat, input, onChange, years, farmerDays, onDays }: Props) {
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
  const { dates, crops, crop, days, best, sow, rows, ok, fromGuide } = res;
  const d = (doy: number) => formatDoy(doy, lang);
  const short = (doy: number) => {
    const day = new Date(Date.UTC(2001, 0, Math.min(doy, 365)));
    const m = months[day.getUTCMonth()]!;
    return `${day.getUTCDate()} ${m === "май" ? "мая" : m}`; // the only short Russian name that changes after a number
  };
  const set = (next: Partial<SowingInput>) => onChange({ ...input, ...next });
  const setSow = (v: number) => set({ sow: clamp(v, SOW_MIN, SOW_MAX) });
  // New days have a new best date, unless the farmer is holding a date of their own.
  const setDays = (v: number) => onDays(crop.id, clamp(v, DAYS_MIN, DAYS_MAX));
  const picked = years.some((y) => y !== null && y !== "fallow");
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
      if (next !== days) { setSow(sow); setDays(next); }
      return;
    }
    if (g.mode === "move") {
      const next = clamp(g.sow + delta, SOW_MIN, SOW_MAX);
      if (next !== sow) set({ sow: next });
      return;
    }
    const end = g.sow + g.days;
    const next = clamp(g.sow + delta, Math.max(SOW_MIN, end - DAYS_MAX), Math.min(SOW_MAX, end - DAYS_MIN));
    if (next !== sow) { setSow(next); setDays(end - next); }
  };
  const onBarUp = () => { drag.current = null; };

  const step = (label: string, value: string, less: [string, () => void, boolean], more: [string, () => void, boolean]) => (
    <div className={styles.control}>
      <span>{label}</span>
      <span className={styles.stepper}>
        <button type="button" className={ui.icon} aria-label={less[0]} aria-disabled={less[2] || undefined} onClick={() => !less[2] && less[1]()}>−</button>
        <output aria-live="polite">{value}</output>
        <button type="button" className={ui.icon} aria-label={more[0]} aria-disabled={more[2] || undefined} onClick={() => !more[2] && more[1]()}>+</button>
      </span>
    </div>
  );

  return (
    <div className={ui.stack}>
      <section className={`${ui.card} ${ui.stack}`} aria-labelledby={`${id}-h`}>
        <h2 className="sr-only">{t.title}</h2>
        {crops.length > 1 && (
          <div className={styles.crops} role="group" aria-label={t.crop}>
            {crops.map((c) => (
                <button key={c.id} type="button" className={ui.segItem} aria-pressed={c.id === crop.id} onClick={() => onChange({ crop: c.id, sow: null })}>
                  {cropName(lang, c)}{years.includes(c.id) ? "" : ` · ${t.advised}`}
                </button>
            ))}
          </div>
        )}
        <div className={styles.daysBox} role="group" aria-labelledby={`${id}-d`}>
          <strong id={`${id}-d`}>{t.howLong}</strong>
          <div className={styles.quick}>
            {QUICK_DAYS.map((n) => <button key={n} type="button" className={ui.segItem} aria-pressed={days === n} onClick={() => setDays(n)}>{n}</button>)}
            <span className={styles.stepper}>
              <button type="button" className={ui.icon} aria-label={t.fewer} aria-disabled={days <= DAYS_MIN || undefined} onClick={() => days > DAYS_MIN && setDays(days - 1)}>−</button>
              <output aria-live="polite">{t.nDays(days)}</output>
              <button type="button" className={ui.icon} aria-label={t.more} aria-disabled={days >= DAYS_MAX || undefined} onClick={() => days < DAYS_MAX && setDays(days + 1)}>+</button>
            </span>
          </div>
          {fromGuide && crop.days && <p className={ui.fine}>{t.guide(days, crop.days.range[0], crop.days.range[1])}</p>}
        </div>
        <div>
          {!picked && !input.crop && <p className={ui.fine}>{t.forExample}</p>}
          <p className={ui.eyebrow}>{crops.length > 1 ? "" : `${cropName(lang, crop)}. `}{own || best.ok === 0 ? "" : outOf10(best.ok, best.total) < 5 ? t.least : t.best}</p>
          <h3 id={`${id}-h`} tabIndex={-1} className={ui.answer}>{best.ok === 0 ? t.noDate : own ? t.mine(d(sow)) : t.from(d(best.from), d(best.to))}</h3>
        </div>
        <div className={styles.result} role="status">
          <Dots n={x10} />
          <p className={styles.odds}>{t.odds(x10)}</p>
          <p className={safe ? styles.safe : undefined}>{safe ? t.safe : ok === 0 ? t.never : own && ok < best.ok - 2 ? t.riskyDate : t.risky(10 - x10)}</p>
        </div>
        <div aria-hidden="true">
          <div ref={trackRef} className={styles.track} data-marks>
            <span className={styles.risk} style={{ left: 0, width: `${pos(dates.spring9of10)}%` }} />
            <span className={styles.risk} style={{ left: `${pos(dates.autumn9of10)}%`, right: 0 }} />
            {best.ok > 0 && <span className={styles.best} style={{ left: `${pos(best.from)}%`, width: `${Math.max(pos(best.to) - pos(best.from), 1.5)}%` }} />}
            <span
              className={styles.window}
              style={{ left: `${pos(sow)}%`, width: `${pos(harvest) - pos(sow)}%` }}
              onPointerDown={onBarDown}
              onPointerMove={onBarMove}
              onPointerUp={onBarUp}
              onPointerCancel={onBarUp}
            >
              <i className={styles.grip} />
              <b>{short(sow)}</b>
              <b>{short(harvest)}</b>
              <i className={`${styles.grip} ${styles.gripEnd}`} />
            </span>
          </div>
          <div className={styles.ticks}>
            {MONTHS.map((doy, i) => <span key={doy} style={{ width: `${pos((MONTHS[i + 1] ?? AXIS_TO + 1)) - pos(doy)}%` }}>{months[i + 3]}</span>)}
          </div>
          <div className={styles.legend}>
            <span><i className={styles.keyBest} />{t.bestBand}</span>
            <span><i className={styles.keyRisk} />{t.risk}</span>
            <span><i className={styles.keyWindow} />{t.window}</span>
          </div>
        </div>
        <div className={styles.controls} role="group" aria-label={t.tryDate}>
          <strong>{t.tryDate}</strong>
          {step(t.sow, d(sow), [t.earlier, () => setSow(sow - 1), sow <= SOW_MIN], [t.later, () => setSow(sow + 1), sow >= SOW_MAX])}
          <p className={ui.fine}>{harvest > 365 ? t.harvestLate : t.harvest(d(harvest))}. {own && t.odds(x10)}</p>
          {own && (
            <button type="button" className={ui.quiet} onClick={() => { set({ sow: null }); document.getElementById(`${id}-h`)?.focus(); }}>{t.reset}</button>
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
