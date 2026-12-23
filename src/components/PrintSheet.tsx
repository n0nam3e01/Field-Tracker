"use client";

import { useMemo } from "react";
import type { FrostFreeYear } from "@/lib/crops/frost";
import { formatDoy } from "@/lib/crops/frostDates";
import { buildOptions, type RotationOption } from "@/lib/crops/rotation";
import { CROP_BY_ID, SOURCES } from "@/lib/crops/crops";
import { formatWindow } from "@/lib/indices/format";
import type { SeasonSummary } from "@/lib/indices/threats";
import { cellSizeKm } from "@/lib/power/grid";
import type { PowerSeries } from "@/lib/power/types";
import { copy, useLang } from "@/lib/i18n/lang";
import { cropName, fullDate, OPTION_DISPLAY_TITLE, placeLabel, yearsRu } from "@/lib/i18n/format";
import { LEVEL_WORD, seasonHeadline, threatCompareText, threatTitle, threatValueText, threatVerdict } from "./ThreatCard";
import type { RotationInput } from "./RotationSection";
import { resolveSowing, type SowingInput } from "./SowingCheck";
import styles from "./PrintSheet.module.css";

/** Dates and names for the sources list, all read from the series and SOURCES, already formatted. */
interface SourceDates {
  start: string;
  end: string;
  downloaded: string;
  models: string;
  /** Download date of the soil moisture when it differs from the weather download, else null. */
  soilDownloaded: string | null;
  soil: boolean;
  live: string | null;
  fao: string;
  sask: string;
}

const T = copy(
  {
    title: "Field Tracker: for your agronomist",
    place: (name: string, lat: number, lon: number) =>
      `${name}, ${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"} ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}`,
    afterYear: "after 31 Dec",
    about: (d: string) => `about ${d}`,
    printed: (d: string, through: string) => `Printed ${d}. Weather data through ${through}.`,
    area: (ns: number, ew: number) => `Weather: average over about ${ns} × ${ew} km around the point (NASA POWER), not this field.`,
    season: (win: string, year: number) => `Season ${win} ${year}`,
    colRow: "What",
    colValue: "This season",
    colLevel: "Vs. this place since 1981",
    sowTitle: "When to sow",
    spring: (med: string, p9: string) => `Last spring frost: usually by ${med}; in 9 of 10 years by ${p9}.`,
    autumn: (med: string, p9: string) => `First autumn frost: usually after ${med}; in 9 of 10 years after ${p9}.`,
    sowResult: (sow: string, days: number, harvest: string, ok: number, total: number, period: string) =>
      `Sow ${sow}, ${days} days to harvest (${harvest}): no frost in ${ok} of ${total} years (${period}).`,
    rotTitle: "Crop rotations compared",
    fits: (n: number | null, total: number, atMost: boolean) =>
      n === null ? "Days between frosts: not known" : `Enough days for every crop: ${atMost ? "up to " : ""}${n} of ${total} years`,
    water: { less: "Less water than now", "about the same": "Same water as now", more: "More water than now", unknown: "Water need: not known" },
    n: (yes: boolean): string => (yes ? "Adds nitrogen (legume)" : "No added nitrogen"),
    askTitle: "Questions to ask",
    asks: [
      "Is 0 °C the right frost limit for these varieties? Many survive a light frost.",
      "How many days to harvest do your varieties need here?",
      "Which sowing dates and varieties suit this farm and soil?",
      "Is there a nearby market and fair price for these crops?",
    ],
    limitsTitle: "What this tool does not know",
    limits: [
      "Your field itself: soil, yield, pests, prices.",
      "Weather is a NASA estimate for a wide area, not a station in your field.",
      "“Much worse than usual” compares with this place, it does not mean crops were damaged.",
      "Only past years are counted. Not a forecast.",
    ],
    sourcesTitle: "Sources",
    sources: (s: SourceDates): string[] => [
      `NASA POWER (power.larc.nasa.gov), NASA model estimate for the area around the point (${s.models}): daily minimum temperature and rainfall (T2M_MIN, PRECTOTCORR)${s.soil ? ", root-zone soil moisture (GWETROOT)" : ""}, ${s.start} to ${s.end}. Downloaded ${s.downloaded}${s.soilDownloaded ? ` (soil moisture ${s.soilDownloaded})` : ""}${s.live ? `; the latest days fetched ${s.live}` : ""}.`,
      `FAO Crop Water Information: crop growing days and water need (guide values), checked ${s.fao}.`,
      `Government of Saskatchewan: nitrogen legumes and pulses can add to soil, checked ${s.sask}.`,
    ],
    link: "Reopen this view:",
  },
  {
    title: "Field Tracker: для агронома",
    place: (name: string, lat: number, lon: number) =>
      `${name}, ${Math.abs(lat).toFixed(2).replace(".", ",")}° ${lat < 0 ? "ю. ш." : "с. ш."} ${Math.abs(lon).toFixed(2).replace(".", ",")}° ${lon < 0 ? "з. д." : "в. д."}`,
    afterYear: "позже 31 декабря",
    about: (d: string) => `примерно ${d}`,
    printed: (d: string, through: string) => `Распечатано ${d}. Данные о погоде по ${through}.`,
    area: (ns: number, ew: number) => `Погода — среднее по округе около ${ns} × ${ew} км вокруг точки (NASA POWER), а не по этому полю.`,
    season: (win: string, year: number) => `Сезон ${win} ${year}`,
    colRow: "Что",
    colValue: "Этот сезон",
    colLevel: "Против этого места с 1981 года",
    sowTitle: "Когда сеять",
    spring: (med: string, p9: string) => `Последний весенний заморозок: обычно до ${med}; в 9 годах из 10 — до ${p9}.`,
    autumn: (med: string, p9: string) => `Первый осенний заморозок: обычно после ${med}; в 9 годах из 10 — после ${p9}.`,
    sowResult: (sow: string, days: number, harvest: string, ok: number, total: number, period: string) =>
      `Посев ${sow}, ${days} дн. до уборки (${harvest}): без заморозков в ${ok} из ${total} ${yearsRu(total)} (${period}).`,
    rotTitle: "Сравнение севооборотов",
    fits: (n: number | null, total: number, atMost: boolean) =>
      n === null ? "Дни между заморозками: неизвестно" : `Дней хватает всем культурам: ${atMost ? "не больше чем в " : "в "}${n} из ${total} ${yearsRu(total)}`,
    water: { less: "Меньше воды, чем сейчас", "about the same": "Воды столько же", more: "Больше воды, чем сейчас", unknown: "Потребность в воде: неизвестно" },
    n: (yes: boolean) => (yes ? "Даёт азот (бобовая)" : "Азот не даёт"),
    askTitle: "Что спросить",
    asks: [
      "Верна ли граница заморозка 0 °C для этих сортов? Многие переносят лёгкий заморозок.",
      "Сколько дней до уборки нужно вашим сортам здесь?",
      "Какие сроки сева и сорта подходят хозяйству и почве?",
      "Есть ли рядом сбыт и честная цена?",
    ],
    limitsTitle: "Чего этот инструмент не знает",
    limits: [
      "Ваше поле: почва, урожай, вредители, цены.",
      "Погода — расчёт NASA для большой округи, а не метеостанция на поле.",
      "«Намного хуже обычного» — сравнение с этим местом, а не «посевы пострадали».",
      "Считаются только прошлые годы. Это не прогноз.",
    ],
    sourcesTitle: "Источники",
    sources: (s: SourceDates) => [
      `NASA POWER (power.larc.nasa.gov), расчёт NASA по модели для округи вокруг точки (${s.models}): минимальная температура и осадки по дням (T2M_MIN, PRECTOTCORR)${s.soil ? ", влажность почвы у корней (GWETROOT)" : ""}, с ${s.start} по ${s.end}. Загружено ${s.downloaded}${s.soilDownloaded ? ` (влажность почвы — ${s.soilDownloaded})` : ""}${s.live ? `; последние дни подгружены ${s.live}` : ""}.`,
      `FAO Crop Water Information (ФАО ООН): сколько дней растут культуры и сколько воды им нужно (справочно), проверено ${s.fao}.`,
      `Правительство Саскачевана: сколько азота могут дать бобовые, проверено ${s.sask}.`,
    ],
    link: "Открыть снова:",
  },
  {
    title: "Field Tracker: агрономға",
    place: (name: string, lat: number, lon: number) =>
      `${name}, ${Math.abs(lat).toFixed(2).replace(".", ",")}° ${lat < 0 ? "о. е." : "с. е."} ${Math.abs(lon).toFixed(2).replace(".", ",")}° ${lon < 0 ? "б. б." : "ш. б."}`,
    afterYear: "31 желтоқсаннан кейін",
    about: (d: string) => `шамамен ${d}`,
    printed: (d: string, through: string) => `Басып шығарылған күні: ${d}. Ауа райының соңғы дерек күні: ${through}.`,
    area: (ns: number, ew: number) => `Ауа райы — нүкте маңындағы шамамен ${ns} × ${ew} км аумақтың орташасы (NASA POWER), осы алқап бойынша емес.`,
    season: (win: string, year: number) => `${year} маусымы, ${win}`,
    colRow: "Не",
    colValue: "Осы маусым",
    colLevel: "1981 жылдан бергі осы орынмен салыстырғанда",
    sowTitle: "Қашан егу керек",
    spring: (med: string, p9: string) => `Көктемгі соңғы үсік: әдетте — ${med}; 10 жылдың 9-ында ең кеші — ${p9}.`,
    autumn: (med: string, p9: string) => `Күзгі алғашқы үсік: әдетте — ${med}; 10 жылдың 9-ында ең ерте — ${p9}.`,
    sowResult: (sow: string, days: number, harvest: string, ok: number, total: number, period: string) =>
      `Егу: ${sow}, жинауға дейін ${days} күн (${harvest}): ${total} жылдың ${ok} жылында үсік болмады (${period}).`,
    rotTitle: "Ауыспалы егістерді салыстыру",
    fits: (n: number | null, total: number, atMost: boolean) =>
      n === null ? "Үсіктер арасындағы күндер: белгісіз" : `Барлық дақылға күн жетеді: ${total} жылдың ${atMost ? "ең көбі " : ""}${n} жылында`,
    water: { less: "Қазіргіден су азырақ", "about the same": "Су шамамен бірдей", more: "Қазіргіден су көбірек", unknown: "Су қажеттілігі: белгісіз" },
    n: (yes: boolean) => (yes ? "Азот береді (бұршақ тұқымдас)" : "Азот бермейді"),
    askTitle: "Не сұрау керек",
    asks: [
      "0 °C үсік шегі бұл сорттар үшін дұрыс па? Көбі әлсіз үсікке шыдайды.",
      "Мұнда сорттарыңызға жинауға дейін неше күн керек?",
      "Шаруашылық пен топыраққа қандай егу мерзімі мен сорттар сай келеді?",
      "Жақын жерде өткізу нарығы мен әділ баға бар ма?",
    ],
    limitsTitle: "Бұл құрал не білмейді",
    limits: [
      "Сіздің алқабыңыз: топырақ, өнім, зиянкестер, бағалар.",
      "Ауа райы — алқаптағы метеостанция емес, үлкен аумаққа арналған NASA есебі.",
      "«Әдеттегіден әлдеқайда нашар» — осы жермен салыстыру, «егін зақымданды» емес.",
      "Тек өткен жылдар есептеледі. Бұл болжам емес.",
    ],
    sourcesTitle: "Дереккөздер",
    sources: (s: SourceDates) => [
      `NASA POWER (power.larc.nasa.gov), нүкте маңындағы аумаққа арналған NASA модельдік есебі (${s.models}): күн сайынғы ең төмен температура мен жауын-шашын (T2M_MIN, PRECTOTCORR)${s.soil ? ", тамыр маңындағы топырақ ылғалы (GWETROOT)" : ""}, кезең: ${s.start} – ${s.end}. Жүктелген күні: ${s.downloaded}${s.soilDownloaded ? ` (топырақ ылғалы — ${s.soilDownloaded})` : ""}${s.live ? `; соңғы күндер қосылған күні: ${s.live}` : ""}.`,
      `FAO Crop Water Information (БҰҰ ФАО): дақылдардың өсу күндері және су қажеттілігі (анықтамалық), тексерілді ${s.fao}.`,
      `Саскачеван үкіметі: бұршақ тұқымдастар қанша азот бере алады, тексерілді ${s.sask}.`,
    ],
    link: "Қайта ашу:",
  },
);

interface Props {
  series: PowerSeries;
  summary: SeasonSummary;
  ffy: FrostFreeYear[];
  sowing: SowingInput;
  defaultDays: number;
  rotation: RotationInput;
  /** Address that reopens this view (same as "Copy link"). */
  url: string;
}

/** One printable page for the agronomist. Hidden on screen, the only thing shown when printing. */
export function PrintSheet({ series, summary, ffy, sowing, defaultDays, rotation, url }: Props) {
  const lang = useLang();
  const t = T[lang];
  const sow = useMemo(() => resolveSowing(ffy, sowing, defaultDays), [ffy, sowing, defaultDays]);
  // The starting example is not the farmer's rotation, so it is not printed as theirs.
  const chosenKey = !rotation.example && rotation.years.every((y) => y !== null) ? rotation.years.join(",") : null;
  const options: RotationOption[] | null = useMemo(
    () => (chosenKey && ffy.length ? buildOptions(chosenKey.split(","), rotation.priority, ffy, rotation.days) : null),
    [chosenKey, rotation.priority, rotation.days, ffy],
  );
  const period = ffy.length ? `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}` : "";
  const cell = cellSizeKm(series.lat);
  // The farmer's local calendar date (toISOString would give the UTC date, a day off around midnight in Kazakhstan).
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const isoDate = (s: string) => fullDate(lang, s.slice(0, 10));
  const sources = t.sources({
    start: isoDate(series.start),
    end: isoDate(series.end),
    downloaded: isoDate(series.source.downloaded),
    models: series.source.sources.filter((x) => x !== "POWER").join(", ") || "POWER",
    soil: !!series.soil,
    soilDownloaded:
      series.soil && series.soilSource && series.soilSource.downloaded !== series.source.downloaded ? isoDate(series.soilSource.downloaded) : null,
    live: series.liveUpdate ? isoDate(series.liveUpdate.downloaded) : null,
    fao: isoDate(SOURCES.C1.read),
    sask: [...new Set([SOURCES.C3.read, SOURCES.C4.read])].map(isoDate).join(", "),
  });

  return (
    <div className={`${styles.sheet} print-only`}>
      <h1>{t.title}</h1>
      <p>
        <strong>{t.place(placeLabel(lang, series.id, series.label), series.lat, series.lon)}</strong>
        <br />
        {t.printed(fullDate(lang, today), fullDate(lang, series.end))} {t.area(Math.round(cell.northSouth), Math.round(cell.eastWest))}
      </p>

      <h2>{t.season(formatWindow(summary.window, lang), summary.year)}</h2>
      <p>{seasonHeadline(lang, summary.threats, summary)}</p>
      <table>
        <thead>
          <tr>
            <th>{t.colRow}</th>
            <th>{t.colValue}</th>
            <th>{t.colLevel}</th>
          </tr>
        </thead>
        <tbody>
          {summary.threats.map((th) => (
            <tr key={th.id}>
              <td>{threatTitle(lang, th.id)}</td>
              <td>{threatValueText(lang, th)}</td>
              <td>
                <strong>{LEVEL_WORD[lang][threatVerdict(th, summary)]}.</strong> {threatCompareText(lang, th, summary)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {sow && (
        <>
          <h2>{t.sowTitle}</h2>
          <p>
            {t.spring(formatDoy(sow.dates.springMedian, lang), formatDoy(sow.dates.spring9of10, lang))}
            <br />
            {t.autumn(formatDoy(sow.dates.autumnMedian, lang), formatDoy(sow.dates.autumn9of10, lang))}
            <br />
            {t.sowResult(formatDoy(sow.sow, lang), sow.days, sow.sow + sow.days > 365 ? t.afterYear : t.about(formatDoy(sow.sow + sow.days, lang)), sow.ok, sow.rows.length, period)}
          </p>
        </>
      )}

      {options && (
        <>
          <h2>{t.rotTitle}</h2>
          <ol>
            {options.map((o) => {
              // Same rule as the chips on screen: the crop that fits in the fewest years; "up to" when a crop has no days.
              const crops = o.evaluation.fits.filter((f) => f.crop.group !== "fallow");
              const known = crops.filter((f) => f.fitsYears !== null).map((f) => f.fitsYears!);
              const worst = known.length ? Math.min(...known) : null;
              return (
                <li key={o.kind}>
                  <strong>{OPTION_DISPLAY_TITLE[lang][o.kind]}</strong>: {o.cropIds.map((id) => cropName(lang, CROP_BY_ID[id]!)).join(" → ")}
                  <br />
                  {t.fits(worst, ffy.length, known.length < crops.length)} · {o.kind === "current" ? "" : `${t.water[o.water]} · `}
                  {t.n(o.evaluation.legumes.length > 0)}
                </li>
              );
            })}
          </ol>
        </>
      )}

      <h2>{t.askTitle}</h2>
      <ul>
        {t.asks.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>

      <h2>{t.limitsTitle}</h2>
      <ul>
        {t.limits.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>

      <h2>{t.sourcesTitle}</h2>
      <ul>
        {sources.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      {url && (
        <p className={styles.link}>
          {t.link} {url}
        </p>
      )}
    </div>
  );
}
