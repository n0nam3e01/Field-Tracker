"use client";

import { copy, useLang } from "@/lib/i18n/lang";
import { fullDate } from "@/lib/i18n/format";
import { SOURCES as CROP_SOURCES, type SourceTag } from "@/lib/crops/crops";
import { ACTION_SOURCES, type ActionSourceTag } from "@/lib/indices/actions";
import type { MonthStrip as Strip } from "@/lib/indices/months";
import type { SeasonSummary } from "@/lib/indices/threats";
import type { PowerSeries } from "@/lib/power/types";
import { DataMethod } from "./DataMethod";
import { LandCondition, LandSources } from "./LandCondition";
import { MonthStrip } from "./MonthStrip";
import { PrintButton } from "./ShareBar";
import styles from "./Sources.module.css";
import ui from "./ui.module.css";

const T = copy(
  {
    intro: [
      "Weather and soil moisture: NASA POWER, NASA's daily estimate for the area since 1981.",
      "Crops: days to ripen, breaks and nitrogen come from farm agencies in Canada (Saskatchewan, Ontario); water and the crops for northern Kazakhstan from the UN food agency FAO.",
      "Land condition: Kazakhstan's national environment report and UN land data.",
    ],
    notKnow: "What we don't know",
    items: (ns: number, ew: number) => [
      `Your field. The numbers are averages over about ${ns} × ${ew} km, so a hollow, a slope or a lake nearby is not seen.`,
      "Measurements on your farm. The weather is a model estimate (MERRA-2 reanalysis), checked against one weather station (Kustanai).",
      "Harvest and crop damage. “Much worse than usual” is about the weather, not the crop.",
      "Soil type, pests, prices and markets: no data.",
      "The future. These are past seasons, not a forecast.",
    ],
    monthly: "A usual year by month",
    all: "All sources with links",
    read: "checked",
  },
  {
    intro: [
      "Погода и влага в почве: NASA POWER — расчёт NASA по округе за каждый день с 1981 года.",
      "Культуры: сроки, перерывы и азот — от сельхозведомств Канады (Саскачеван, Онтарио); вода и список культур для севера Казахстана — от FAO, продовольственной организации ООН.",
      "Состояние земель: национальный доклад Казахстана об окружающей среде и данные ООН.",
    ],
    notKnow: "Чего мы не знаем",
    items: (ns: number, ew: number) => [
      `Ваше поле. Цифры — среднее примерно по ${ns} × ${ew} км, поэтому низину, склон или озеро рядом не видно.`,
      "Замеры в вашем хозяйстве. Погода — модельная оценка (реанализ MERRA-2), сверена с одной метеостанцией (Кустанай).",
      "Урожай и вред посевам. «Намного хуже обычного» — это про погоду, а не про посевы.",
      "Тип почвы, вредители, цены и рынки: данных нет.",
      "Будущее. Это прошлые сезоны, а не прогноз.",
    ],
    monthly: "Обычный год по месяцам",
    all: "Все источники со ссылками",
    read: "проверено",
  },
  {
    intro: [
      "Ауа райы мен топырақ ылғалы: NASA POWER — NASA-ның 1981 жылдан бергі аумақ бойынша күнделікті есебі.",
      "Дақылдар: пісу мерзімі, үзіліс және азот — Канаданың ауыл шаруашылығы мекемелерінен (Саскачеван, Онтарио); су мен Қазақстанның солтүстігіне арналған тізім — БҰҰ-ның FAO ұйымынан.",
      "Жер жағдайы: Қазақстанның қоршаған орта туралы ұлттық баяндамасы және БҰҰ деректері.",
    ],
    notKnow: "Біз не білмейміз",
    items: (ns: number, ew: number) => [
      `Сіздің алқабыңыз. Сандар — шамамен ${ns} × ${ew} км орташасы, сондықтан маңдағы ойпат, беткей не көл көрінбейді.`,
      "Шаруашылығыңыздағы өлшемдер. Ауа райы — модельдік баға (MERRA-2 реанализі), бір метеостанциямен (Қостанай) салыстырылған.",
      "Өнім және егінге зиян. «Әдеттегіден әлдеқайда нашар» — ауа райы туралы, егін туралы емес.",
      "Топырақ түрі, зиянкестер, баға мен нарық: дерек жоқ.",
      "Болашақ. Бұл — өткен маусымдар, болжам емес.",
    ],
    monthly: "Айлар бойынша әдеттегі жыл",
    all: "Сілтемелері бар барлық дереккөз",
    read: "тексерілді",
  },
);

/** Everything for checking the numbers, in one place under the tabs. Built only when it is opened. */
export function Sources({ series, summary, strip, cellKm, onPrint }: {
  series: PowerSeries | null;
  summary: SeasonSummary | null;
  strip: Strip | null;
  cellKm: { northSouth: number; eastWest: number } | null;
  onPrint: (() => void) | null;
}) {
  const lang = useLang();
  const t = T[lang];
  const item = (tag: string, s: { title: string; url: string; read: string }) => (
    <li key={tag} id={`src-${tag}`}>
      [{tag}] <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>, {t.read} {fullDate(lang, s.read)}
    </li>
  );
  return (
    <div className={`${ui.stack} ${styles.box}`}>
      <ul>{t.intro.map((x) => <li key={x}>{x}</li>)}</ul>
      {cellKm && (
        <section>
          <h3>{t.notKnow}</h3>
          <ul>{t.items(Math.round(cellKm.northSouth), Math.round(cellKm.eastWest)).map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      )}
      {onPrint && <div><PrintButton onPrint={onPrint} /></div>}
      {strip && summary && (
        <details><summary>{t.monthly}</summary><MonthStrip strip={strip} window={summary.window} /></details>
      )}
      {series && <LandCondition placeId={series.id} />}
      <details data-sources>
        <summary>{t.all}</summary>
        <ul>
          {(Object.keys(ACTION_SOURCES) as ActionSourceTag[]).map((k) => item(k, ACTION_SOURCES[k]))}
          {(Object.keys(CROP_SOURCES) as SourceTag[]).map((k) => item(k, CROP_SOURCES[k]))}
        </ul>
        <LandSources readLabel={t.read} />
      </details>
      <DataMethod series={series} />
    </div>
  );
}
