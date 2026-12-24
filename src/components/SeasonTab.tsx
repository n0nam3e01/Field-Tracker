"use client";

import { useState, type ReactNode } from "react";
import { copy, useLang } from "@/lib/i18n/lang";
import { fullDate } from "@/lib/i18n/format";
import { formatWindow } from "@/lib/indices/format";
import { markerPosition, ZONES } from "@/lib/indices/risk";
import type { SeasonSummary, ThreatResult } from "@/lib/indices/threats";
import { Hint } from "./Hint";
import {
  ActionsNow, LEVEL_WORD, seasonVerdict, threatCompareText, threatTitle, threatValueParts, threatVerdict, VerdictIcon,
} from "./ThreatCard";
import styles from "./SeasonTab.module.css";
import ui from "./ui.module.css";

const T = copy(
  {
    season: "Season",
    prev: "Previous season",
    next: "Next season",
    backTo: (y: number) => `Back to ${y}`,
    key: "The further right the mark, the harder the season. The thin line is a usual year; stripes are worse than usual.",
    source: (win: string, year: number, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}, data to ${through}. This is the weather of the area, about ${ns} × ${ew} km, not of your field. It does not show the harvest.`,
    soFar: (d: string) => `The season is still running: counted to ${d}, may change.`,
    calm: (latest: boolean): string => (latest ? "Nothing urgent this season." : "Nothing was urgent that season."),
    calmMore: "For tips for the future, open any row above.",
    crops: "See what to sow next",
  },
  {
    season: "Сезон",
    prev: "Предыдущий сезон",
    next: "Следующий сезон",
    backTo: (y: number) => `Вернуться к ${y}`,
    key: "Чем правее отметка, тем тяжелее был сезон. Тонкая черта — обычный год, полосатая часть — хуже обычного.",
    source: (win: string, year: number, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}, данные по ${through}. Это погода округи, примерно ${ns} × ${ew} км, а не вашего поля. Урожай она не показывает.`,
    soFar: (d: string) => `Сезон ещё идёт: посчитано по ${d}, цифры могут измениться.`,
    calm: (latest: boolean): string => (latest ? "В этом сезоне срочного ничего нет." : "В том сезоне срочного ничего не было."),
    calmMore: "Советы на будущее — в любой строке выше, нажмите на неё.",
    crops: "Посмотреть, что сеять дальше",
  },
  {
    season: "Маусым",
    prev: "Алдыңғы маусым",
    next: "Келесі маусым",
    backTo: (y: number) => `${y} жылға оралу`,
    key: "Белгі оңға жақын болған сайын маусым ауырырақ. Жіңішке сызық — әдеттегі жыл, жолақты бөлік — әдеттегіден нашар.",
    source: (win: string, year: number, through: string, ns: number, ew: number) =>
      `NASA POWER, ${win} ${year}, деректердің соңғы күні: ${through}. Бұл — айналаның ауа райы, шамамен ${ns} × ${ew} км, алқабыңыздікі емес. Өнімді көрсетпейді.`,
    soFar: (d: string) => `Маусым әлі жүріп жатыр: ${d} дейін есептелді, сандар өзгеруі мүмкін.`,
    calm: (latest: boolean): string => (latest ? "Бұл маусымда шұғыл ештеңе жоқ." : "Ол маусымда шұғыл ештеңе болмады."),
    calmMore: "Болашаққа кеңестер жоғарыдағы кез келген жолда, оны басыңыз.",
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
  const worse = summary.threats.some((th) => th.ranking.level !== "normal");
  return (
    <div className={ui.stack}>
      <section className={ui.card} aria-labelledby="season-verdict">
        <div className={styles.head} role="group" aria-label={t.season}>
          <label htmlFor="season-year" className={ui.eyebrow}>{t.season}</label>
          <div className={styles.year}>
            <button type="button" className={ui.icon} aria-label={t.prev} disabled={at <= 0} onClick={() => onYear(years[at - 1]!)}><Chevron left /></button>
            <select id="season-year" className={ui.select} value={year} onChange={(e) => onYear(Number(e.target.value))}>
              {[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="button" className={ui.icon} aria-label={t.next} disabled={isLatest} onClick={() => onYear(years[at + 1]!)}><Chevron /></button>
          </div>
        </div>
        <div className={`${styles.verdict} ${styles[v.verdict]}`}>
          <VerdictIcon verdict={v.verdict} />
          <div>
            <h2 id="season-verdict" className={ui.answer}>{v.title}</h2>
            <p className={ui.sub}>{v.text}</p>
          </div>
        </div>
        {running && <p className={ui.sub}>{t.soFar(fullDate(lang, dataEnd))}</p>}

        <ul className={styles.rows}>
          {summary.threats.map((th) => {
            const verdict = threatVerdict(th, summary);
            const isOpen = open === th.id;
            const value = threatValueParts(lang, th);
            return (
              <li key={th.id}>
                <button type="button" id={`threat-${th.id}`} className={styles.row} aria-expanded={isOpen} aria-controls={`threat-more-${th.id}`} onClick={() => setOpen(isOpen ? null : th.id)}>
                  <span className={styles.top}><span>{threatTitle(lang, th.id)}</span><span className={styles.chevron} aria-hidden="true" /></span>
                  <span className={styles.mid}>
                    <span className={styles.value}>{value.value}<small>{"\u00a0"}{value.unit}</small></span>
                    <span className={`${styles.chip} ${styles[verdict]}`}>{LEVEL_WORD[lang][verdict]}</span>
                  </span>
                  <span className={styles.track} aria-hidden="true">
                    <span className={styles.zone} style={{ left: 0, width: pct(ZONES.watchFrom) }} />
                    <span className={`${styles.zone} ${styles.zone_watch}`} style={{ left: pct(ZONES.watchFrom), width: pct(ZONES.unusualFrom - ZONES.watchFrom) }} />
                    <span className={`${styles.zone} ${styles.zone_unusual}`} style={{ left: pct(ZONES.unusualFrom), width: pct(1 - ZONES.unusualFrom) }} />
                    <span className={styles.usual} />
                    <span className={styles.marker} style={{ left: `clamp(3px, ${pct(markerPosition(th.ranking))}, calc(100% - 3px))` }} />
                  </span>
                  <span className={styles.compare}>{threatCompareText(lang, th, summary)}</span>
                </button>
                <div id={`threat-more-${th.id}`} className={styles.more} hidden={!isOpen}>{isOpen && renderDetails(th)}</div>
              </li>
            );
          })}
        </ul>
        <p className={`${ui.fine} ${styles.key}`}>{t.key} <Hint term="levels" /></p>
      </section>

      {!isLatest && <button type="button" className={ui.quiet} onClick={() => onYear(latest)}>{t.backTo(latest)}</button>}

      {worse
        ? <div className={ui.card}><ActionsNow threats={summary.threats} year={year} latest={isLatest} /></div>
        : <p><strong>{t.calm(isLatest)}</strong> {t.calmMore}</p>}

      <button type="button" className={`${ui.go} ${ui.wide}`} onClick={onCrops}>{t.crops}</button>
      <p className={ui.fine}>{t.source(formatWindow(summary.window, lang), year, fullDate(lang, dataEnd), Math.round(cellKm.northSouth), Math.round(cellKm.eastWest))}</p>
    </div>
  );
}
