"use client";

import { useState, type ReactNode } from "react";
import { copy, useLang } from "@/lib/i18n/lang";
import { fullDate } from "@/lib/i18n/format";
import { formatWindow } from "@/lib/indices/format";
import { valueScale } from "@/lib/indices/risk";
import type { SeasonSummary, ThreatResult } from "@/lib/indices/threats";
import {
  LEVEL_WORD, seasonVerdict, threatTitle, threatValueParts, threatVerdict, Tips, usualText, VerdictIcon,
} from "./ThreatCard";
import styles from "./SeasonTab.module.css";
import ui from "./ui.module.css";

const T = copy(
  {
    season: "Season",
    prev: "Previous season",
    next: "Next season",
    backTo: (y: number) => `Back to ${y}`,
    easier: "easier", harder: "harder", thisYear: "this season", usual: "usual", worse: "worse than usual",
    source: (win: string, year: number, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}, data to ${through}. This is the weather of the area, about ${ns} × ${ew} km, not of your field. It does not show the harvest.`,
    soFar: (d: string) => `The season is still running: counted to ${d}, may change.`,
    crops: "See what to sow next",
  },
  {
    season: "Сезон",
    prev: "Предыдущий сезон",
    next: "Следующий сезон",
    backTo: (y: number) => `Вернуться к ${y}`,
    easier: "легче", harder: "тяжелее", thisYear: "этот сезон", usual: "обычно", worse: "хуже обычного",
    source: (win: string, year: number, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}, данные по ${through}. Это погода округи, примерно ${ns} × ${ew} км, а не вашего поля. Урожай она не показывает.`,
    soFar: (d: string) => `Сезон ещё идёт: посчитано по ${d}, цифры могут измениться.`,
    crops: "Посмотреть, что сеять дальше",
  },
  {
    season: "Маусым",
    prev: "Алдыңғы маусым",
    next: "Келесі маусым",
    backTo: (y: number) => `${y} жылға оралу`,
    easier: "жеңіл", harder: "ауыр", thisYear: "осы маусым", usual: "әдетте", worse: "әдеттегіден нашар",
    source: (win: string, year: number, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}, деректердің соңғы күні: ${through}. Бұл — айналаның ауа райы, шамамен ${ns} × ${ew} км, алқабыңыздікі емес. Өнімді көрсетпейді.`,
    soFar: (d: string) => `Маусым әлі жүріп жатыр: ${d} дейін есептелді, сандар өзгеруі мүмкін.`,
    crops: "Әрі қарай не егу керегін көру",
  },
);

const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

export function Chevron({ left = false }: { left?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <polyline points={left ? "11,4 6,9 11,14" : "7,4 12,9 7,14"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The season answer: one verdict, three measures against this place's other seasons, and what to do. */
export function SeasonTab({
  summary, dataEnd, running, cellKm, onYear, onCrops, renderDetails,
}: {
  summary: SeasonSummary;
  dataEnd: string;
  running: boolean;
  cellKm: { northSouth: number; eastWest: number };
  onYear: (year: number) => void;
  onCrops: () => void;
  renderDetails: (threat: ThreatResult) => ReactNode;
}) {
  const lang = useLang();
  const t = T[lang];
  const [open, setOpen] = useState<ThreatResult["id"] | null>(null);
  const v = seasonVerdict(lang, summary.threats, summary);
  const { years, year } = summary;
  const at = years.indexOf(year);
  const latest = years[years.length - 1]!;
  const isLatest = year === latest;
  return (
    <div className={ui.stack}>
      <section className={`${ui.card} ${styles[`tone_${v.verdict}`]}`} aria-labelledby="season-verdict">
        <div className={styles.head} role="group" aria-label={t.season}>
          <label htmlFor="season-year" className="sr-only">{t.season}</label>
          <div className={styles.year}>
            <button type="button" className={ui.icon} aria-label={t.prev} aria-disabled={at <= 0 || undefined} onClick={() => at > 0 && onYear(years[at - 1]!)}><Chevron left /></button>
            <select id="season-year" className={ui.select} value={year} onChange={(e) => onYear(Number(e.target.value))}>
              {[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="button" className={ui.icon} aria-label={t.next} aria-disabled={isLatest || undefined} onClick={() => !isLatest && onYear(years[at + 1]!)}><Chevron /></button>
          </div>
        </div>
        {!isLatest && (
          <button type="button" className={`${ui.quiet} ${styles.back}`} onClick={() => { onYear(latest); document.getElementById("season-year")?.focus(); }}>{t.backTo(latest)}</button>
        )}
        <div className={`${styles.verdict} ${styles[v.verdict]}`}>
          <VerdictIcon verdict={v.verdict} />
          <div>
            <h2 id="season-verdict" className={ui.answer}>{v.title}</h2>
            <p className={ui.sub}>{v.text}</p>
          </div>
        </div>
        {running && <p className={ui.sub}>{t.soFar(fullDate(lang, dataEnd))}</p>}

        <div className={styles.legend} aria-hidden="true">
          <span><i className={styles.keyMark} />{t.thisYear}</span>
          <span><i className={styles.keyUsual} />{t.usual}</span>
          <span><i className={styles.keyBad} />{t.worse}</span>
        </div>
        <p className={styles.ends} aria-hidden="true"><span>← {t.easier}</span><span>{t.harder} →</span></p>
        <ul className={styles.rows}>
          {summary.threats.map((th) => {
            const verdict = threatVerdict(th, summary);
            const isOpen = open === th.id;
            const value = threatValueParts(lang, th);
            const scale = valueScale(th);
            return (
              <li key={th.id}>
                <button type="button" id={`threat-${th.id}`} className={styles.row} aria-expanded={isOpen} aria-controls={`threat-more-${th.id}`} onClick={() => setOpen(isOpen ? null : th.id)}>
                  <span className={styles.top}>
                    <span>{threatTitle(lang, th.id)}</span>
                    <span className={`${styles.chip} ${styles[verdict]}`}>{LEVEL_WORD[lang][verdict]}</span>
                    <span className={styles.chevron} aria-hidden="true" />
                  </span>
                  <span className={styles.mid}>
                    <span className={styles.value}>{value.value}<small>{"\u00a0"}{value.unit}</small></span>
                    <span className={styles.compare}>{usualText(lang, th)}</span>
                  </span>
                  <span className={styles.track} aria-hidden="true" data-marks>
                    <span className={`${styles.zone} ${styles.zone_watch}`} style={{ left: pct(scale.watchFrom), right: pct(1 - scale.unusualFrom) }} />
                    <span className={`${styles.zone} ${styles.zone_unusual}`} style={{ left: pct(scale.unusualFrom), right: 0 }} />
                    <span className={styles.usual} style={{ left: pct(scale.usual) }} />
                    <span className={styles.marker} style={{ left: `clamp(3px, ${pct(scale.marker)}, calc(100% - 3px))` }} />
                  </span>
                </button>
                <div id={`threat-more-${th.id}`} className={styles.more} hidden={!isOpen}>{isOpen && renderDetails(th)}</div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={ui.card}><Tips threats={summary.threats} summary={summary} latest={isLatest} /></div>

      <button type="button" className={`${ui.go} ${ui.wide}`} onClick={onCrops}>{t.crops}</button>
      <p className={ui.fine}>{t.source(formatWindow(summary.window, lang), year, fullDate(lang, dataEnd), Math.round(cellKm.northSouth), Math.round(cellKm.eastWest))}</p>
    </div>
  );
}
