import type { SeasonSummary, ThreatResult } from "@/lib/indices/threats";
import { formatWindow } from "@/lib/indices/format";
import { markerPosition, ZONES } from "@/lib/indices/risk";
import type { Level } from "@/lib/indices/rank";
import { copy, useLang } from "@/lib/i18n/lang";
import { fullDate } from "@/lib/i18n/format";
import { Hint } from "./Hint";
import { LEVEL_WORD, LevelIcon, seasonVerdict, threatCompareText, threatTitle } from "./ThreatCard";
import styles from "./RiskChart.module.css";

const T = copy(
  {
    title: (year: number) => `How season ${year} went`,
    subtitle: (first: number, last: number) => `Compared with this place's other seasons, ${first}–${last}.`,
    milder: "← milder",
    harsher: "harsher →",
    legend: { normal: "Normal", watch: "Watch: worst quarter", unusual: "Unusual: worst tenth" } as Record<Level, string>,
    open: "Tap a row for numbers and tips.",
    source: (models: string, win: string, year: number, soFar: string | null, through: string, ns: number, ew: number) =>
      `NASA POWER (${models}), ${win} ${year}${soFar ? `, so far (to ${soFar})` : ""}, data to ${through}. Area about ${ns} × ${ew} km around the point, not your field. We chose the zone limits; they are not a crop-damage threshold.`,
    soilNote: " Soil moisture is a model estimate.",
    notForecast: "This is the season's weather, not a forecast and not crop damage.",
  },
  {
    title: (year: number) => `Каким был сезон ${year}`,
    subtitle: (first: number, last: number) => `По сравнению с другими сезонами этого места, ${first}–${last}.`,
    milder: "← мягче",
    harsher: "тяжелее →",
    legend: { normal: "Норма", watch: "Внимание: худшая четверть", unusual: "Необычно: худшая десятая часть" },
    open: "Нажмите на строку, чтобы увидеть цифры и советы.",
    source: (models: string, win: string, year: number, soFar: string | null, through: string, ns: number, ew: number) =>
      `NASA POWER (${models}), ${win} ${year}${soFar ? `, пока (по ${soFar})` : ""}, данные по ${through}. Округа около ${ns} × ${ew} км вокруг точки, не ваше поле. Границы зон выбрали мы; это не порог вреда посевам.`,
    soilNote: " Влажность почвы — модельная оценка.",
    notForecast: "Это погода сезона, а не прогноз и не оценка вреда посевам.",
  },
  {
    title: (year: number) => `${year} маусымы қандай болды`,
    subtitle: (first: number, last: number) => `Осы жердің басқа маусымдарымен салыстырғанда, ${first}–${last}.`,
    milder: "← жеңілірек",
    harsher: "ауырырақ →",
    legend: { normal: "Қалыпты", watch: "Байқаңыз: ең нашар төрттен бір", unusual: "Әдеттен тыс: ең нашар оннан бір" },
    open: "Сандар мен кеңестерді көру үшін жолды басыңыз.",
    source: (models: string, win: string, year: number, soFar: string | null, through: string, ns: number, ew: number) =>
      `NASA POWER (${models}), ${win} ${year}${soFar ? `, әзірге (соңғы дерек күні — ${soFar})` : ""}, соңғы дерек күні — ${through}. Нүкте айналасындағы шамамен ${ns} × ${ew} км аумақ, сіздің алқабыңыз емес. Аймақ шектерін біз таңдадық; бұл егінге зиян шегі емес.`,
    soilNote: " Топырақ ылғалдылығы — модельдік баға.",
    notForecast: "Бұл маусымның ауа райы, болжам емес және егінге зиян бағасы емес.",
  },
);

/**
 * The risk diagram at the top of the Season tab: one track per measure, from milder (left) to harsher (right)
 * than this place's other seasons. Zones come from the level cut-offs (rank.ts CUTOFFS) and differ by texture
 * as well as colour; each row also has the level icon, the level word and a sentence with the real count.
 * The marker is the season's share of other seasons that were as bad or worse (threats.ts ranking).
 */
export function RiskChart({
  summary,
  dataEnd,
  soFar,
  cellKm,
  models,
  onOpen,
}: {
  /** Model names behind the data, from the snapshot metadata (e.g. "MERRA2, GEOSIT"). */
  models: string;
  summary: SeasonSummary;
  /** Last day of data (YYYY-MM-DD). */
  dataEnd: string;
  /** Set while the season is still running: the date it is counted to. */
  soFar: string | null;
  cellKm: { northSouth: number; eastWest: number };
  onOpen: (id: ThreatResult["id"]) => void;
}) {
  const lang = useLang();
  const t = T[lang];
  const { worst, text } = seasonVerdict(lang, summary.threats);
  const zones: { level: Level; from: number; to: number }[] = [
    { level: "normal", from: 0, to: ZONES.watchFrom },
    { level: "watch", from: ZONES.watchFrom, to: ZONES.unusualFrom },
    { level: "unusual", from: ZONES.unusualFrom, to: 1 },
  ];
  const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
  return (
    <section className={styles.card} aria-labelledby="risk-title">
      <h3 id="risk-title" className={`${styles.title} ${styles[worst]}`}>
        <LevelIcon level={worst} />
        <span>{t.title(summary.year)}</span>
      </h3>
      <p className={styles.verdict}>{text.charAt(0).toUpperCase() + text.slice(1)}</p>
      <p className={styles.subtitle}>{t.subtitle(summary.firstOtherYear, summary.lastOtherYear)}</p>
      <ol className={styles.rows}>
        {summary.threats.map((th) => {
          const level = th.ranking.level;
          return (
            <li key={th.id} className={styles[level]}>
              <button type="button" className={styles.row} onClick={() => onOpen(th.id)} aria-describedby="risk-open">
                <span className={styles.rowHead}>
                  <LevelIcon level={level} />
                  <span className={styles.rowTitle}>{threatTitle(lang, th.id)}</span>
                  <span className={styles.word}>{LEVEL_WORD[lang][level]}</span>
                </span>
                <span className={styles.track} aria-hidden="true">
                  {zones.map((z) => (
                    <span key={z.level} className={`${styles.zone} ${styles[`zone_${z.level}`]}`} style={{ left: pct(z.from), width: pct(z.to - z.from) }} />
                  ))}
                  <span className={styles.marker} style={{ left: pct(markerPosition(th.ranking)) }} />
                </span>
                <span className={styles.compare}>{threatCompareText(lang, th, summary)}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className={styles.axis} aria-hidden="true">
        <span>{t.milder}</span>
        <span>{t.harsher}</span>
      </p>
      <ul className={styles.legend}>
        {zones.map((z) => (
          <li key={z.level}>
            <span className={`${styles.swatch} ${styles[`zone_${z.level}`]}`} aria-hidden="true" />
            {t.legend[z.level]}
          </li>
        ))}
        <li>
          <Hint term="levels" />
        </li>
      </ul>
      <p id="risk-open" className={styles.note}>{t.open}</p>
      <p className={styles.note}>{t.notForecast}</p>
      <p className={styles.source}>
        {t.source(
          models,
          formatWindow(summary.window, lang),
          summary.year,
          soFar,
          fullDate(lang, dataEnd),
          Math.round(cellKm.northSouth),
          Math.round(cellKm.eastWest),
        )}
        {summary.threats.some((th) => th.id === "soil") && t.soilNote}
      </p>
    </section>
  );
}
