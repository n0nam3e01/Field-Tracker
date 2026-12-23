import { useState, type ReactNode } from "react";
import type { SeasonSummary, ThreatResult } from "@/lib/indices/threats";
import { formatWindow } from "@/lib/indices/format";
import { markerPosition, ZONES } from "@/lib/indices/risk";
import type { Level } from "@/lib/indices/rank";
import { copy, useLang } from "@/lib/i18n/lang";
import { fullDate } from "@/lib/i18n/format";
import { Hint } from "./Hint";
import { LEVEL_WORD, LevelIcon, seasonVerdict, threatCompareText, threatTitle, threatValueShort, threatVerdict } from "./ThreatCard";
import styles from "./RiskChart.module.css";

const T = copy(
  {
    title: (year: number) => `How season ${year} went`,
    subtitle: (first: number, last: number) => `Compared with this place's other seasons, ${first}–${last}.`,
    milder: "← easier season",
    harsher: "harder season →",
    legend: { normal: "As usual or better", watch: "Worse than usual: 2–3 years out of 10", unusual: "Much worse: 1 year out of 10 or less" } as Record<Level, string>,
    source: (_models: string, win: string, year: number, soFar: string | null, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}${soFar ? `, so far (to ${soFar})` : ""}, data to ${through}. Area about ${ns} × ${ew} km around the point, not your field. We chose where “as usual” ends; it is not a crop-damage threshold.`,
    soilNote: " Soil moisture is a model estimate.",
  },
  {
    title: (year: number) => `Каким был сезон ${year}`,
    subtitle: (first: number, last: number) => `По сравнению с другими сезонами этого места, ${first}–${last}.`,
    milder: "← сезон легче",
    harsher: "сезон тяжелее →",
    legend: { normal: "Как обычно или лучше", watch: "Хуже обычного: так бывает 2–3 года из 10", unusual: "Намного хуже: 1 год из 10 или реже" },
    source: (_models: string, win: string, year: number, soFar: string | null, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}${soFar ? `, пока (по ${soFar})` : ""}, данные по ${through.replace(/ г\.$/, "")}. Округа около ${ns} × ${ew} км вокруг точки, не ваше поле. Где кончается «как обычно», решили мы; это не порог вреда посевам.`,
    soilNote: " Влажность почвы — модельная оценка.",
  },
  {
    title: (year: number) => `${year} маусымы қандай болды`,
    subtitle: (first: number, last: number) => `Осы жердің басқа маусымдарымен салыстырғанда, ${first}–${last}.`,
    milder: "← маусым жеңіл",
    harsher: "маусым ауыр →",
    legend: { normal: "Әдеттегідей не жақсы", watch: "Әдеттегіден нашар: 10 жылдың 2–3-інде", unusual: "Әлдеқайда нашар: 10 жылдың 1-інде не сирек" },
    source: (_models: string, win: string, year: number, soFar: string | null, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}${soFar ? `, әзірге (соңғы дерек күні — ${soFar})` : ""}, соңғы дерек күні — ${through}. Нүкте айналасындағы шамамен ${ns} × ${ew} км аумақ, сіздің алқабыңыз емес. «Әдеттегідей» шегін біз таңдадық; бұл егінге зиян шегі емес.`,
    soilNote: " Топырақ ылғалдылығы — модельдік баға.",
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
  renderDetails,
}: {
  /** Model names behind the data, from the snapshot metadata (e.g. "MERRA2, GEOSIT"). */
  models: string;
  summary: SeasonSummary;
  /** Last day of data (YYYY-MM-DD). */
  dataEnd: string;
  /** Set while the season is still running: the date it is counted to. */
  soFar: string | null;
  cellKm: { northSouth: number; eastWest: number };
  /** What opens under a row when it is tapped: the measure's comparison, tips and method. */
  renderDetails: (threat: ThreatResult) => ReactNode;
}) {
  const lang = useLang();
  const [open, setOpen] = useState<ReadonlySet<ThreatResult["id"]>>(new Set());
  const toggle = (id: ThreatResult["id"]) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const t = T[lang];
  const { worst, text } = seasonVerdict(lang, summary.threats, summary);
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
          const isOpen = open.has(th.id);
          return (
            <li key={th.id} className={`${styles[level]} ${isOpen ? styles.open : ""}`}>
              <button
                type="button"
                className={styles.row}
                id={`threat-${th.id}`}
                aria-expanded={isOpen}
                aria-controls={`risk-more-${th.id}`}
                onClick={() => toggle(th.id)}
              >
                <span className={styles.rowHead}>
                  <LevelIcon level={level} />
                  <span className={styles.rowTitle}>
                    {threatTitle(lang, th.id)}
                    <span className={styles.value}>{threatValueShort(lang, th)}</span>
                    {/* The verdict sits under the value, so long words ("Намного хуже обычного") never squeeze the title. */}
                    <span className={styles.word}>{LEVEL_WORD[lang][threatVerdict(th, summary)]}</span>
                  </span>
                  <span className={styles.chevron} aria-hidden="true" />
                </span>
                <span className={styles.track} aria-hidden="true">
                  {zones.map((z) => (
                    <span key={z.level} className={`${styles.zone} ${styles[`zone_${z.level}`]}`} style={{ left: pct(z.from), width: pct(z.to - z.from) }} />
                  ))}
                  <span className={styles.marker} style={{ left: pct(markerPosition(th.ranking)) }} />
                </span>
                <span className={styles.compare}>{threatCompareText(lang, th, summary)}</span>
              </button>
              <div id={`risk-more-${th.id}`} className={styles.more} hidden={!isOpen}>
                {isOpen && renderDetails(th)}
              </div>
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
