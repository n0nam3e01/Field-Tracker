import { useState } from "react";
import { median, type Level } from "@/lib/indices/rank";
import { Hint } from "./Hint";
import { LOWER_IS_WORSE, type SeasonSummary, type ThreatResult } from "@/lib/indices/threats";
import { formatDoy, type FrostDates } from "@/lib/crops/frostDates";
import { ACTION_SOURCES, ACTIONS, WET_TIP, type ActionSourceTag, type SourcedLine } from "@/lib/indices/actions";
import { formatWindow } from "@/lib/indices/format";
import { GRID_LAT_DEG, GRID_LON_DEG } from "@/lib/power/grid";
import type { PowerSeries } from "@/lib/power/types";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import { daysWord, kkOrdLoc, outOf10 } from "@/lib/i18n/format";
import styles from "./ThreatCard.module.css";
import ui from "./ui.module.css";

/**
 * What the farmer reads on each row: the level, plus "better" for a season that was clearly milder than usual
 * (mirror of the "worse" cut-off: at least 3 of 4 other seasons were strictly worse; ties do not count).
 */
export type Verdict = Level | "better";

export const LEVEL_WORD: Record<Lang, Record<Verdict, string>> = {
  en: { unusual: "Much worse than usual", watch: "Worse than usual", normal: "As usual", better: "Better than usual" },
  ru: { unusual: "Намного хуже обычного", watch: "Хуже обычного", normal: "Как обычно", better: "Лучше обычного" },
  kk: { unusual: "Әдеттегіден әлдеқайда нашар", watch: "Әдеттегіден нашар", normal: "Әдеттегідей", better: "Әдеттегіден жақсы" },
};

/** Plain meaning of each level, said next to the level word and in the headline. Same cut-offs as the words. */
export const LEVEL_PHRASE: Record<Lang, Record<Level, string>> = {
  // "normal" only means "not among the worst 25%", so it also covers unusually good seasons: say "not worse".
  en: { unusual: "much worse than usual", watch: "worse than usual", normal: "as usual or better" },
  ru: { unusual: "намного хуже обычного", watch: "хуже обычного", normal: "как обычно или лучше" },
  kk: { unusual: "әдеттегіден әлдеқайда нашар", watch: "әдеттегіден нашар", normal: "әдеттегідей не жақсырақ" },
};

interface Copy {
  title: string;
  /** Definition shown below the measured value. */
  description: string;
  compare: string;
  /** This season was the mildest since the first year ("Never shorter"). */
  best: string;
  /** This season was the harshest since the first year. */
  worst: string;
  howWeKnow: (seasonWindow: string) => string;
  parameter: string;
  /** Unit for the history chart and the median line; a function so Russian can decline "days". */
  unit: (v: number) => string;
  /** Unit after "about N" (Russian genitive: «около 21 дня»); defaults to unit. */
  unitAbout?: (v: number) => string;
  /** Unit after "to N" in a range ("до 21 дня", "до 25 дней"); same as unit in English. */
  unitUpto: (v: number) => string;
  /** Unit as a column or axis label, without a number ("days", "дней"). */
  unitLabel: string;
  /** What rank 1 means. */
  rankOne: string;
  /** Text next to the big number. */
  metricUnit: (v: number) => string;
  format: (v: number) => string;
  /** Data source line under the number. */
  provenance: string;
  /** Extra "How we know" text about where the values come from. */
  dataNote?: string;
  /** Short note right after the value in the row, e.g. that it is a model estimate. */
  valueNote?: string;
}

/** GWETROOT runs from 0 (dry) to 1 (saturated); on screen it is a percentage, rounded to a whole number. */
const soilPercent = (v: number) => String(Math.round(v * 100));

const COPY: Record<Lang, Record<ThreatResult["id"], Copy>> = {
  en: {
    rain: {
      title: "Rain in the season",
      description: "All rain and snow from the start to the end of the season. We count only little rain as worse; too much can hurt too.",
      compare: "it rained this little or less",
      best: "Never more", worst: "Never this little",
      howWeKnow: (w) => `Sum of daily precipitation (rain and melted snow) over ${w}, in mm. One mm is one litre per square metre.`,
      parameter: "PRECTOTCORR (corrected precipitation)",
      unit: () => "mm", unitUpto: () => "mm", unitLabel: "mm", rankOne: "driest season", metricUnit: () => "mm",
      format: formatNum, provenance: "NASA POWER",
    },
    dry: {
      title: "Longest dry spell",
      description: "Most days in a row with almost no rain or snow.",
      compare: "the dry spell was this long or longer",
      best: "Never shorter",
      worst: "Never this long",
      howWeKnow: (w) =>
        `CDD index (ETCCDI): most days in a row with under 1 mm of rain or snow. Counted only inside the season (${w}), so dry spells are cut at its edges.`,
      parameter: "PRECTOTCORR (corrected precipitation)",
      unit: (v) => daysWord("en", v),
      unitUpto: (v) => daysWord("en", v),
      unitLabel: "days",
      rankOne: "longest dry spell",
      metricUnit: (v) => daysWord("en", v),
      format: formatNum,
      provenance: "NASA POWER",
    },
    heat: {
      title: "Hot days",
      description: "Days when the air rose above 30 °C.",
      compare: "there were this many hot days or more",
      best: "Never fewer", worst: "Never this many",
      howWeKnow: (w) => `Days with a maximum above 30 °C, inside the season (${w}). We chose 30 °C; it is not a crop-damage threshold.`,
      parameter: "T2M_MAX (daily maximum air temperature at 2 m)",
      unit: (v) => daysWord("en", v), unitUpto: (v) => daysWord("en", v), unitLabel: "days", rankOne: "most hot days", metricUnit: (v) => daysWord("en", v),
      format: formatNum, provenance: "NASA POWER",
    },
    frost: {
      title: "Frost days",
      description: "Days when the air fell below 0 °C.",
      compare: "there were this many frost days or more",
      best: "Never fewer",
      worst: "Never this many",
      howWeKnow: (w) =>
        `FD index (ETCCDI): days with a minimum temperature below 0 °C. Counted only inside the season (${w}).`,
      parameter: "T2M_MIN (daily minimum air temperature at 2 m)",
      unit: (v) => daysWord("en", v),
      unitUpto: (v) => daysWord("en", v),
      unitLabel: "days",
      rankOne: "most frost days",
      metricUnit: (v) => daysWord("en", v),
      format: formatNum,
      provenance: "NASA POWER",
    },
    soil: {
      title: "Soil moisture",
      description: "How wet the soil was at root depth: 0% is dry, 100% is full of water.",
      compare: "the soil was this dry or drier",
      best: "Never wetter",
      worst: "Never this dry",
      howWeKnow: (w) =>
        `Average NASA POWER root-zone soil wetness (GWETROOT) over ${w}. A model estimate (MERRA-2), not a field measurement. Lower counts as worse.`,
      parameter: "GWETROOT (root zone soil wetness, 0 to 1, unitless)",
      unit: () => "%",
      unitUpto: () => "%",
      unitLabel: "%",
      rankOne: "driest soil",
      metricUnit: () => "%",
      format: soilPercent,
      provenance: "NASA POWER · Model estimate",
      valueNote: "estimate",
      dataNote: "It does not show how much water your crop can use. A soil test or moisture probe does.",
    },
  },
  ru: {
    rain: {
      title: "Дождь за сезон",
      description: "Весь дождь и снег с начала до конца сезона. Хуже мы считаем только нехватку дождя; слишком много воды тоже вредит.",
      compare: "дождя было столько же или меньше",
      best: "Больше не было ни разу", worst: "Так мало не было ни разу",
      howWeKnow: (w) => `Сумма осадков по дням (дождь и растаявший снег) за ${w}, в мм. Один мм — это литр воды на квадратный метр.`,
      parameter: "PRECTOTCORR (осадки с поправкой)",
      unit: () => "мм", unitUpto: () => "мм", unitLabel: "мм", rankOne: "самый сухой сезон", metricUnit: () => "мм",
      format: formatNumRu, provenance: "NASA POWER",
    },
    dry: {
      title: "Дольше всего без дождя",
      description: "Самый долгий период почти без дождя и снега.",
      compare: "период без дождя был таким же или длиннее",
      best: "Короче не было ни разу",
      worst: "Так долго без дождя не было ни разу",
      howWeKnow: (w) =>
        `Индекс CDD (ETCCDI): больше всего дней подряд с осадками меньше 1 мм. Считается только внутри сезона (${w}).`,
      parameter: "PRECTOTCORR (скорректированные осадки)",
      unit: (v) => daysWord("ru", v),
      unitAbout: (v) => (!Number.isInteger(v) || (v % 10 === 1 && v % 100 !== 11) ? "дня" : "дней"),
      unitUpto: daysUptoRu,
      unitLabel: "дней",
      rankOne: "дольше всего без дождя",
      metricUnit: (v) => daysWord("ru", v),
      format: formatNumRu,
      provenance: "NASA POWER",
    },
    heat: {
      title: "Жаркие дни",
      description: "Дни, когда воздух нагревался выше 30 °C.",
      compare: "жарких дней было столько же или больше",
      best: "Меньше не было ни разу", worst: "Столько не было ни разу",
      howWeKnow: (w) => `Дни с максимумом выше 30 °C внутри сезона (${w}). Порог 30 °C выбрали мы; это не порог вреда посевам.`,
      parameter: "T2M_MAX (самая высокая за сутки температура воздуха на высоте 2 м)",
      unit: (v) => daysWord("ru", v), unitAbout: daysUptoRu, unitUpto: daysUptoRu, unitLabel: "дней", rankOne: "больше всего жарких дней", metricUnit: (v) => daysWord("ru", v),
      format: formatNumRu, provenance: "NASA POWER",
    },
    frost: {
      title: "Дни с заморозком",
      description: "Дни, когда воздух опускался ниже 0 °C.",
      compare: "дней с заморозком было столько же или больше",
      best: "Меньше не было ни разу",
      worst: "Столько дней с заморозком не было ни разу",
      howWeKnow: (w) =>
        `Индекс FD (ETCCDI): дни, когда минимум температуры ниже 0 °C. Считается только внутри сезона (${w}).`,
      parameter: "T2M_MIN (суточный минимум температуры воздуха на высоте 2 м)",
      unit: (v) => daysWord("ru", v),
      unitAbout: (v) => (!Number.isInteger(v) || (v % 10 === 1 && v % 100 !== 11) ? "дня" : "дней"),
      unitUpto: daysUptoRu,
      unitLabel: "дней",
      rankOne: "больше всего дней с заморозками",
      metricUnit: (v) => daysWord("ru", v),
      format: formatNumRu,
      provenance: "NASA POWER",
    },
    soil: {
      title: "Влажность почвы",
      description: "Насколько влажной была почва у корней: 0 % — сухая, 100 % — полна воды.",
      compare: "почва была такой же сухой или суше",
      best: "Влажнее не было ни разу",
      worst: "Так сухо не было ни разу",
      howWeKnow: (w) =>
        `Средняя влажность почвы у корней по NASA POWER (GWETROOT) за ${w}. Это модельная оценка (MERRA-2), а не замер в поле. Меньше — хуже.`,
      parameter: "GWETROOT (влажность почвы в корневом слое, от 0 до 1, без единиц)",
      unit: () => "%",
      unitUpto: () => "%",
      unitLabel: "%",
      rankOne: "самая сухая почва",
      metricUnit: () => "%",
      format: soilPercent,
      provenance: "NASA POWER · Модельная оценка",
      valueNote: "оценка",
      dataNote: "Это не показывает, сколько воды может взять культура. Это покажет анализ почвы или датчик влажности в поле.",
    },
  },
  kk: {
    rain: {
      title: "Маусымдағы жаңбыр",
      description: "Маусым басынан аяғына дейінгі бүкіл жаңбыр мен қар. Тек жаңбырдың аздығын нашар деп санаймыз; судың тым көп болуы да зиян.",
      compare: "жаңбыр осынша немесе одан аз болды",
      best: "Бұдан көп болған емес", worst: "Мұндай аз болған емес",
      howWeKnow: (w) => `${w} аралығындағы күнделікті жауын-шашын (жаңбыр мен еріген қар) қосындысы, мм. Бір мм — бір шаршы метрге бір литр су.`,
      parameter: "PRECTOTCORR (түзетілген жауын-шашын)",
      unit: () => "мм", unitUpto: () => "мм", unitLabel: "мм", rankOne: "ең құрғақ маусым", metricUnit: () => "мм",
      format: formatNumRu, provenance: "NASA POWER",
    },
    dry: {
      title: "Ең ұзақ жаңбырсыз кезең",
      description: "Жаңбыр мен қар дерлік болмаған ең ұзақ кезең.",
      compare: "жаңбырсыз кезең дәл осындай немесе ұзағырақ болды",
      best: "Бұдан қысқа болған емес",
      worst: "Мұндай ұзақ жаңбырсыз кезең болған емес",
      howWeKnow: (w) =>
        `CDD индексі (ETCCDI): жауын-шашын 1 мм-ден аз болған қатарынан ең көп күн. Тек маусым ішінде есептеледі (${w}).`,
      parameter: "PRECTOTCORR (түзетілген жауын-шашын)",
      unit: (v) => daysWord("kk", v),
      unitUpto: (v) => daysWord("kk", v),
      unitLabel: "күн",
      rankOne: "ең ұзақ жаңбырсыз",
      metricUnit: (v) => daysWord("kk", v),
      format: formatNumRu,
      provenance: "NASA POWER",
    },
    heat: {
      title: "Ыстық күндер",
      description: "Ауа 30 °C-тан жоғары қызған күндер.",
      compare: "ыстық күндер осынша немесе одан көп болды",
      best: "Бұдан аз болған емес", worst: "Мұндай көп болған емес",
      howWeKnow: (w) => `Маусым ішінде (${w}) ең жоғары температурасы 30 °C-тан асқан күндер. 30 °C шегін біз таңдадық; бұл егінге зиян шегі емес.`,
      parameter: "T2M_MAX (2 м биіктіктегі тәуліктік ең жоғары ауа температурасы)",
      unit: (v) => daysWord("kk", v), unitUpto: (v) => daysWord("kk", v), unitLabel: "күн", rankOne: "ыстық күн ең көп", metricUnit: (v) => daysWord("kk", v),
      format: formatNumRu, provenance: "NASA POWER",
    },
    frost: {
      title: "Үсікті күндер",
      description: "Ауа 0 °C-тан төмен түскен күндер.",
      compare: "үсікті күндер дәл сонша немесе көп болды",
      best: "Бұдан аз болған емес",
      worst: "Мұнша үсікті күн болған емес",
      howWeKnow: (w) =>
        `FD индексі (ETCCDI): ең төмен температура 0 °C-тан төмен болған күндер. Тек маусым ішінде есептеледі (${w}).`,
      parameter: "T2M_MIN (2 м биіктіктегі ауаның тәуліктік ең төмен температурасы)",
      unit: (v) => daysWord("kk", v),
      unitUpto: (v) => daysWord("kk", v),
      unitLabel: "күн",
      rankOne: "үсікті күндер ең көп",
      metricUnit: (v) => daysWord("kk", v),
      format: formatNumRu,
      provenance: "NASA POWER",
    },
    soil: {
      title: "Топырақ ылғалдылығы",
      description: "Тамыр маңындағы топырақ қаншалықты ылғалды болды: 0 % — құрғақ, 100 % — суға толы.",
      compare: "топырақ дәл осындай құрғақ немесе құрғағырақ болды",
      best: "Бұдан ылғалды болған емес",
      worst: "Мұндай құрғақ болған емес",
      howWeKnow: (w) =>
        `NASA POWER бойынша тамыр маңындағы топырақтың орташа ылғалдылығы (GWETROOT), ${w}. Бұл модельдік баға (MERRA-2), алқаптағы өлшем емес. Аз болса — нашар.`,
      parameter: "GWETROOT (тамыр қабатындағы топырақ ылғалдылығы, 0-ден 1-ге дейін, бірліксіз)",
      unit: () => "%",
      unitUpto: () => "%",
      unitLabel: "%",
      rankOne: "ең құрғақ топырақ",
      metricUnit: () => "%",
      format: soilPercent,
      provenance: "NASA POWER · Модельдік бағалау",
      valueNote: "бағалау",
      dataNote: "Бұл дақыл қанша су ала алатынын көрсетпейді. Мұны топырақ талдауы немесе алқаптағы ылғал датчигі көрсетеді.",
    },
  },
};

const UI = copy(
  {
    forThisPlace: (w: string) => `${w} for this place`,
    source: (tag: string, title: string) => `Source ${tag}: ${title}`,
    areaAverage: "Area average",
    compareSeasons: "Other seasons",
    rank: (r: number, of: number, tied: number, rankOne: string) =>
      `Rank ${r} of ${of} seasons${tied > 0 ? `, shared with ${tied} other${tied === 1 ? "" : "s"}` : ""} (1 = ${rankOne}).`,
    worse: (n: number, past: number, others: string, compare: string) => `In ${n} of ${past} other seasons (${others}) ${compare}.`,
    usually: (med: string) => `Usually about ${med} here.`,
    outOf10: (x: number, n: number, past: number) => (x === 0 ? `in no year (${n} of ${past})` : `in ${x} year${x === 1 ? "" : "s"} out of 10 (${n} of ${past})`),
    since: (first: number) => `since ${first}`,
    milder: (x: number) => `Milder than in ${x} year${x === 1 ? "" : "s"} out of 10.`,
    harsher: (x: number) => `Harder than in ${x} year${x === 1 ? "" : "s"} out of 10.`,
    spread: (_med: string, _medUnit: string, min: string, max: string, maxUnit: string) =>
      `Since 1981 it ranged from ${min} to ${max}${maxUnit ? " " + maxUnit : ""}.`,
    calmYear: (latest: boolean): string => (latest ? "Nothing urgent this season. For the future:" : "Nothing was urgent. For the future:"),
    medianNote: (others: string) =>
      `\u201cMiddle\u201d is the median of the ${others} seasons: the middle value when sorted. The range is lowest to highest.`,
    whatYouCanDo: "What you can do",
    frostDates: (period: string, sm: string, s9: string, am: string, a9: string) =>
      `Last spring frost: usually around ${sm}, by ${s9} in 9 of 10 years. First autumn frost: usually around ${am}, ${a9} or later in 9 of 10 years (NASA POWER, ${period}).`,
    frostDatesNote:
      "Frost day: air at 2\u00a0m (grid-cell average) below 0\u00a0\u00b0C. \u201cUsually\u201d is the median year. \u201cIn 9 of 10 years\u201d is the 90th percentile for spring, the 10th for autumn.",
    askAgronomist: "Ask your agronomist",
    howWeKnow: "How we know",
    moreAbout: "Details",
    tips: "What to do before spring",
    tipsPast: "What helps in such a year",
    because: (x: string) => `There was ${x}.`,
    calm: (latest: boolean): string => (latest ? "Nothing urgent this season." : "Nothing was urgent."),
    data: (param: string, lat: string, lon: string, start: string, end: string, dl: string, glat: number, glon: number) =>
      `Data: NASA POWER Daily API, ${param}, point ${lat}° N ${lon}° E, ${start} to ${end}, downloaded ${dl}. Grid cell ${glat}° × ${glon}°: the area around, not your field.`,
    colour:
      "Colour: compared with this place's seasons since 1981. Worst 10% is \u201cMuch worse than usual\u201d, worst 25% is \u201cWorse than usual\u201d. \u201cBetter than usual\u201d: at least 75% of the other seasons were worse. We chose these cut-offs; they are not a crop-damage threshold.",
    openYear: (y: number) => `Open ${y}`,
  },
  {
    forThisPlace: (w: string) => `${w} для этого места`,
    source: (tag: string, title: string) => `Источник ${tag}: ${title}`,
    areaAverage: "Среднее по местности",
    compareSeasons: "Другие сезоны",
    rank: (r: number, of: number, tied: number, rankOne: string) =>
      `Место ${r} из ${of} сезонов${tied > 0 ? `, наравне ещё с ${tied}` : ""} (1 = ${rankOne}).`,
    worse: (n: number, past: number, others: string, compare: string) => `В ${n} из ${past} других сезонов (${others}) ${compare}.`,
    usually: (med: string) => `Обычно здесь около ${med}.`,
    outOf10: (x: number, n: number, past: number) => (x === 0 ? `ни разу (${n} из ${past})` : `в ${x} ${x === 1 ? "году" : "годах"} из 10 (${n} из ${past})`),
    since: (first: number) => `с ${first} года`,
    milder: (x: number) => `Мягче, чем в ${x} ${x === 1 ? "году" : "годах"} из 10.`,
    harsher: (x: number) => `Тяжелее, чем в ${x} ${x === 1 ? "году" : "годах"} из 10.`,
    spread: (_med: string, _medUnit: string, min: string, max: string, maxUnit: string) =>
      `С 1981 года бывало от ${min} до ${max}${maxUnit ? " " + maxUnit : ""}.`,
    calmYear: (latest: boolean): string => (latest ? "В этом сезоне срочного ничего нет. Это на будущее:" : "Срочного ничего не было. Это на будущее:"),
    medianNote: (others: string) =>
      `«Середина» — медиана сезонов ${others}: значение посередине, если выстроить их по порядку. Диапазон — от наименьшего до наибольшего.`,
    whatYouCanDo: "Что можно сделать",
    frostDates: (period: string, sm: string, s9: string, am: string, a9: string) =>
      `Последний весенний заморозок: обычно около ${sm}, в 9 годах из 10 — не позже ${s9}. Первый осенний: обычно около ${am}, в 9 годах из 10 — ${a9} или позже (NASA POWER, ${period}).`,
    frostDatesNote:
      "День с заморозком: воздух на высоте 2 м (среднее по ячейке сетки) ниже 0 °C. «Обычно» — медианный год. «В 9 годах из 10» — 90-й процентиль для весны, 10-й для осени.",
    askAgronomist: "Спросите агронома",
    howWeKnow: "Откуда мы это знаем",
    moreAbout: "Подробнее",
    tips: "Что сделать к весне",
    tipsPast: "Что помогает в такой год",
    because: (x: string) => `Было так: ${x}.`,
    calm: (latest: boolean): string => (latest ? "Срочного ничего нет." : "Срочного ничего не было."),
    data: (param: string, lat: string, lon: string, start: string, end: string, dl: string, glat: number, glon: number) =>
      `Данные: NASA POWER Daily API, ${param}, точка ${lat}° с. ш. ${lon}° в. д., с ${start} по ${end}, загружено ${dl}. Ячейка сетки ${glat}° × ${glon}°: это местность вокруг, а не ваше поле.`,
    colour:
      "Цвет: сравнение с сезонами этого места с 1981 года. Худшие 10% — «Намного хуже обычного», худшие 25% — «Хуже обычного». «Лучше обычного» — хуже было не меньше чем в 75% других сезонов. Эти пороги выбрали мы; это не порог вреда посевам.",
    openYear: (y: number) => `Открыть ${y} год`,
  },
  {
    forThisPlace: (w: string) => `${w}, осы орын үшін`,
    source: (tag: string, title: string) => `Дереккөз ${tag}: ${title}`,
    areaAverage: "Аумақ бойынша орташа",
    compareSeasons: "Басқа маусымдар",
    rank: (r: number, of: number, tied: number, rankOne: string) =>
      `${of} маусымның ішінде ${r}-орын${tied > 0 ? `, тағы ${tied} маусыммен тең` : ""} (1 = ${rankOne}).`,
    worse: (n: number, past: number, others: string, compare: string) => `Басқа ${past} маусымның ${n} маусымында (${others}) ${compare}.`,
    usually: (med: string) => `Мұнда әдетте шамамен ${med}.`,
    outOf10: (x: number, n: number, past: number) => (x === 0 ? `бірде-бір жылда (${past}-тің ${n}-і)` : `10 жылдың ${kkOrdLoc(x)} (${past}-тің ${n}-і)`),
    since: (first: number) => `${first} жылдан бері`,
    milder: (x: number) => `10 жылдың ${x} жылынан жеңіл.`,
    harsher: (x: number) => `10 жылдың ${x} жылынан ауыр.`,
    spread: (_med: string, _medUnit: string, min: string, max: string, maxUnit: string) =>
      `1981 жылдан бері ${min}-ден ${max}${maxUnit ? " " + maxUnit : ""} дейін болған.`,
    calmYear: (latest: boolean): string => (latest ? "Бұл маусымда шұғыл ештеңе жоқ. Болашаққа:" : "Шұғыл ештеңе болмады. Болашаққа:"),
    medianNote: (others: string) =>
      `«Ортасы» — ${others} маусымдарының медианасы: оларды ретімен қойғандағы ортасындағы мән. Аралық — ең кішісінен ең үлкеніне дейін.`,
    whatYouCanDo: "Не істеуге болады",
    frostDates: (period: string, sm: string, s9: string, am: string, a9: string) =>
      `Көктемгі соңғы үсік: әдетте шамамен ${sm}, 10 жылдың 9-ында ең кеші — ${s9}. Күзгі алғашқы үсік: әдетте шамамен ${am}, 10 жылдың 9-ында ең ерте — ${a9} (NASA POWER, ${period}).`,
    frostDatesNote:
      "Үсікті күн: 2 м биіктіктегі ауа (тор ұяшығы бойынша орташа) 0 °C-тан төмен. «Әдетте» — медианалық жыл. «10 жылдың 9-ында» — көктем үшін 90-процентиль, күз үшін 10-процентиль.",
    askAgronomist: "Агрономнан сұраңыз",
    howWeKnow: "Мұны қайдан білеміз",
    moreAbout: "Толығырақ",
    tips: "Көктемге дейін не істеу керек",
    tipsPast: "Мұндай жылы не көмектеседі",
    because: (x: string) => `Болғаны: ${x}.`,
    calm: (latest: boolean): string => (latest ? "Шұғыл ештеңе жоқ." : "Шұғыл ештеңе болмады."),
    data: (param: string, lat: string, lon: string, start: string, end: string, dl: string, glat: number, glon: number) =>
      `Деректер: NASA POWER Daily API, ${param}, нүкте ${lat}° с. е. ${lon}° ш. б., кезең: ${start} – ${end}, жүктелген күні: ${dl}. Тор ұяшығы ${glat}° × ${glon}°: бұл айналадағы жер, сіздің алқабыңыз емес.`,
    colour:
      "Түс: осы орынның 1981 жылдан бергі маусымдарымен салыстыру. Ең нашар 10% — «Әдеттегіден әлдеқайда нашар», ең нашар 25% — «Әдеттегіден нашар». «Әдеттегіден жақсы» — басқа маусымдардың кемінде 75%-ы нашар болған. Бұл шектерді біз таңдадық; бұл егінге зиян шегі емес.",
    openYear: (y: number) => `${y} жылды ашу`,
  },
);

interface Props {
  threat: ThreatResult;
  summary: SeasonSummary;
  series: PowerSeries;
  onPickYear: (year: number) => void;
  /** Frost dates for this place, shown on the frost card next to the sowing advice. */
  frostDates: FrostDates | null;
  frostPeriod: string;
}

function ActionSrc({ tag }: { tag: ActionSourceTag }) {
  const lang = useLang();
  return (
    <a href={`#src-${tag}`} className={styles.src} aria-label={UI[lang].source(tag, ACTION_SOURCES[tag].title)}>
      [{tag}]
    </a>
  );
}

export const threatTitle = (lang: Lang, id: ThreatResult["id"]) => COPY[lang][id].title;

/** The row's value with its unit and source, for the print sheet: "16 days (NASA POWER)". */
export function threatValueText(lang: Lang, threat: ThreatResult): string {
  const c = COPY[lang][threat.id];
  const v = threat.ranking.value;
  return `${c.format(v)} ${c.metricUnit(v)} (${c.provenance})`;
}

/** "29 of 45 other seasons (1981–2025) had a dry spell this long or longer." for the print sheet. */
export function threatCompareText(lang: Lang, threat: ThreatResult, summary: SeasonSummary): string {
  const r = threat.ranking;
  const c = COPY[lang][threat.id];
  const t = UI[lang];
  const { strictlyWorse, strictlyBetter, tied } = countOthers(threat, summary);
  const usual = usualOf(threat);
  const medUnit = (c.unitAbout ?? c.unit)(usual);
  const med = `${c.format(usual)}${medUnit ? " " + medUnit : ""}`;
  const since = t.since(summary.firstOtherYear);
  // The anchor first ("usually about 19 days"), then how rare this season was, in years out of 10.
  // "Never shorter / never this long" only when no other season had the same value (a shared record is not "never").
  if (strictlyBetter === 0 && tied === 0) return `${t.usually(med)} ${c.best} ${since}.`;
  if (strictlyWorse === 0 && tied === 0) return `${t.usually(med)} ${c.worst} ${since}.`;
  const verdict = threatVerdict(threat, summary);
  if (verdict === "better") return `${t.usually(med)} ${t.milder(outOf10(strictlyWorse, r.pastCount))}`;
  if (verdict !== "normal") return `${t.usually(med)} ${t.harsher(outOf10(strictlyBetter, r.pastCount))}`;
  return t.usually(med);
}

/** The other seasons (the ones the ranking uses) that were strictly worse and strictly better than this one. */
function countOthers(threat: ThreatResult, summary: SeasonSummary): { strictlyWorse: number; strictlyBetter: number; tied: number } {
  const v = threat.ranking.value;
  const lowerIsWorse = LOWER_IS_WORSE[threat.id];
  const others = threat.history.filter((h) => h.year !== summary.year && h.year >= summary.firstOtherYear && h.year <= summary.lastOtherYear);
  const worse = others.filter((h) => (lowerIsWorse ? h.value < v : h.value > v)).length;
  const better = others.filter((h) => (lowerIsWorse ? h.value > v : h.value < v)).length;
  return { strictlyWorse: worse, strictlyBetter: better, tied: others.length - worse - better };
}

/** The level, or "better" when at least 3 in 4 of the other seasons were strictly worse (same 25% cut-off, mirrored). */
export function threatVerdict(threat: ThreatResult, summary: SeasonSummary): Verdict {
  const level = threat.ranking.level;
  if (level !== "normal") return level;
  const { strictlyWorse } = countOthers(threat, summary);
  return threat.ranking.pastCount > 0 && strictlyWorse / threat.ranking.pastCount >= 0.75 ? "better" : "normal";
}

/** The usual value of the place: the middle of all its seasons, so it does not change from year to year. */
export function usualOf(threat: ThreatResult): number {
  const m = median(threat.history.map((h) => h.value));
  return threat.id === "soil" ? m : Math.round(m); // whole days and millimetres: "270.5 mm" is false precision
}

/** "usually 19 days", next to the value. */
export function usualText(lang: Lang, threat: ThreatResult): string {
  const c = COPY[lang][threat.id];
  const m = usualOf(threat);
  const n = `${c.format(m)}\u00a0${c.unit(m)}`;
  return lang === "ru" ? `обычно ${n}` : lang === "kk" ? `әдетте ${n}` : `usually ${n}`;
}

/** The value and its unit apart, so the screen can set the number large. */
export function threatValueParts(lang: Lang, threat: ThreatResult): { value: string; unit: string } {
  const c = COPY[lang][threat.id];
  return { value: c.format(threat.ranking.value), unit: c.metricUnit(threat.ranking.value) };
}

/**
 * What opens under a measure's row: the plain meaning, the comparison with other seasons, what to do,
 * and how it is measured.
 */
export function ThreatBody({ threat, summary, series, onPickYear, frostDates, frostPeriod }: Props) {
  const lang = useLang();
  const t = UI[lang];
  const actions = ACTIONS[threat.id];
  const c = COPY[lang][threat.id];
  const r = threat.ranking;
  const others = `${summary.firstOtherYear}–${summary.lastOtherYear}`;
  return (
        <div className={styles.itemBody}>
          <p className={styles.bodyLead}>
            {c.description}
          </p>
          <h4 className={styles.bodyTitle}>{t.compareSeasons}</h4>
          <SeasonHistory threat={threat} year={summary.year} copy={c} onPickYear={onPickYear} />
          <p className={styles.compare}>{threatCompareText(lang, threat, summary)}</p>
          <p className={styles.compare}>
            {t.spread(c.format(r.pastMedian), c.unit(r.pastMedian), c.format(r.pastMin), c.format(r.pastMax), c.unitUpto(r.pastMax))}
          </p>
          <details className={styles.details}>
            <summary>{t.howWeKnow}</summary>
            <p>
              {t.worse(r.asBadOrWorse, r.pastCount, others, c.compare)} {t.rank(threat.rank, threat.rankOf, threat.tiedWith, c.rankOne)} {t.medianNote(others)}
            </p>
            {threat.id === "frost" && frostDates && <p>{t.frostDatesNote}</p>}
            <p>{c.howWeKnow(formatWindow(summary.window, lang))}</p>
            {c.dataNote && <p>{c.dataNote}</p>}
            <p>
              {t.data(
                c.parameter,
                series.lat.toFixed(2),
                series.lon.toFixed(2),
                series.start,
                series.end,
                threat.id === "soil" && series.soilSource ? series.soilSource.downloaded : series.source.downloaded,
                GRID_LAT_DEG,
                GRID_LON_DEG,
              )}
            </p>
            <p>{t.colour}</p>
          <h4 className={styles.bodyTitle}>{t.askAgronomist}</h4>
          <ul className={styles.bodyList}>
            {actions.askAgronomist.map((a) => (
              <li key={a.text}>
                {lang === "ru" ? a.textRu : lang === "kk" ? a.textKk : a.text} <ActionSrc tag={a.source} />
              </li>
            ))}
          </ul>
          </details>
        </div>
  );
}

/**
 * What to do, tied to what happened: up to three sourced tips for what was worse than usual; after a season with
 * plenty of water, how to use it; otherwise the one thing that pays every winter here (keeping the snow).
 */
export function Tips({ threats, summary, latest }: { threats: ThreatResult[]; summary: SeasonSummary; latest: boolean }) {
  const lang = useLang();
  const t = UI[lang];
  const worse = threats.filter((th) => th.ranking.level !== "normal");
  const wet = threats.some((th) => th.id === "rain" && threatVerdict(th, summary) === "better");
  const lines = worse.length ? tipsOnce(worse).map((x) => x.line).slice(0, 3) : [...(wet ? [WET_TIP] : []), ACTIONS.rain.doNow[0]!];
  return (
    <section aria-labelledby="tips">
      <h3 id="tips" className={styles.actionsTitle}>{latest ? t.tips : t.tipsPast}</h3>
      <p className={styles.calm}>{worse.length ? t.because(worse.map((th) => BAD[lang][th.id]).join(", ")) : t.calm(latest)}</p>
      <ul className={styles.bodyList}>
        {lines.map((a) => (
          <li key={a.text}>{lang === "ru" ? a.textRu : lang === "kk" ? a.textKk : a.text} <ActionSrc tag={a.source} /></li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Each tip once, with the rows it belongs to. The dry-spell and soil rows share the same sourced line (same quote),
 * so when both are worse it is shown once under both titles instead of twice.
 */
function tipsOnce(worse: ThreatResult[]): { line: SourcedLine; ids: ThreatResult["id"][] }[] {
  const out: { line: SourcedLine; ids: ThreatResult["id"][] }[] = [];
  for (const th of worse) {
    for (const line of ACTIONS[th.id].doNow) {
      const same = out.find((o) => o.line.source === line.source && o.line.quote === line.quote && o.line.text === line.text);
      if (same) same.ids.push(th.id);
      else out.push({ line, ids: [th.id] });
    }
  }
  return out;
}

/** Lower-case a title after the first in a list, so "Longest dry spell, soil moisture" reads as one phrase. */
function lowerAfterFirst(s: string, i: number): string {
  return i === 0 ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

/** One plain sentence with each threat and the plain meaning of its level, for the screen-reader status and the print sheet. */
export function seasonHeadline(lang: Lang, threats: ThreatResult[], summary?: SeasonSummary): string {
  const word = (th: ThreatResult) => (summary ? LEVEL_WORD[lang][threatVerdict(th, summary)].toLowerCase() : LEVEL_PHRASE[lang][th.ranking.level]);
  return threats.map((th, i) => `${lowerAfterFirst(COPY[lang][th.id].title, i)}: ${word(th)}`).join("; ") + ".";
}

/** What was bad or good, in two or three words, for the headline and lists. */
const BAD: Record<Lang, Record<ThreatResult["id"], string>> = {
  en: { rain: "little rain", dry: "a long dry spell", heat: "a lot of heat", frost: "many frosts", soil: "dry soil" },
  ru: { rain: "мало дождя", dry: "долго без дождя", heat: "много жары", frost: "много заморозков", soil: "сухая почва" },
  kk: { rain: "жаңбыр аз", dry: "ұзақ жаңбырсыз", heat: "ыстық көп", frost: "үсік көп", soil: "топырақ құрғақ" },
};
const GOOD: Record<Lang, Record<ThreatResult["id"], string>> = {
  en: { rain: "plenty of rain", dry: "no long dry spell", heat: "little heat", frost: "few frosts", soil: "moist soil" },
  ru: { rain: "много дождя", dry: "дождь шёл без долгих перерывов", heat: "мало жары", frost: "мало заморозков", soil: "влажная почва" },
  kk: { rain: "жаңбыр көп", dry: "жаңбыр ұзақ үзілмеген", heat: "ыстық аз", frost: "үсік аз", soil: "топырақ ылғалды" },
};
const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const VERDICT = copy(
  {
    severe: "A hard season for weather", hard: "Harder weather than usual", but: (x: string) => `Usual weather, but ${x}`, mild: "An easy season for weather", usual: "Usual weather for this area",
    bad: (x: string) => `${capFirst(x)}.`, good: (x: string) => `On the good side: ${x}.`, all: "Rain, heat, frost and soil moisture were as in most years here.", rest: "The rest was as usual.",
  },
  {
    severe: "Тяжёлый сезон по погоде", hard: "Погода тяжелее обычной", but: (x: string) => `Обычная погода, но ${x}`, mild: "Лёгкий сезон по погоде", usual: "Обычная погода для этих мест",
    bad: (x: string) => `${capFirst(x)}.`, good: (x: string) => `Из хорошего: ${x}.`, all: "Дождь, жара, заморозки и влага в почве — как в большинстве лет здесь.", rest: "Остальное — как обычно.",
  },
  {
    severe: "Ауа райы бойынша ауыр маусым", hard: "Ауа райы әдеттегіден ауыр", but: (x: string) => `Ауа райы әдеттегідей, бірақ ${x}`, mild: "Ауа райы бойынша жеңіл маусым", usual: "Бұл жерге тән ауа райы",
    bad: (x: string) => `${capFirst(x)}.`, good: (x: string) => `Жақсы жағы: ${x}.`, all: "Жаңбыр, ыстық, үсік және топырақ ылғалы — мұндағы көп жылдардағыдай.", rest: "Қалғаны әдеттегідей.",
  },
);

/**
 * The season in one line and what stands behind it (team rule, computed here, never by the AI). It names the weather,
 * never the harvest. Two or more bad measures make it "harder" ("hard season" if one of them is among the worst 10%);
 * a single bad one is named in the title; "milder" needs two good measures and no bad one, so one good number can
 * never hide a drought.
 */
export function seasonVerdict(lang: Lang, threats: ThreatResult[], summary: SeasonSummary): { verdict: Verdict; title: string; text: string } {
  const v = VERDICT[lang];
  const of = threats.map((th) => ({ id: th.id, verdict: threatVerdict(th, summary) }));
  const bad = of.filter((x) => x.verdict === "unusual" || x.verdict === "watch");
  const good = of.filter((x) => x.verdict === "better");
  const badText = bad.map((x) => BAD[lang][x.id]).join(", ");
  const goodText = good.map((x) => GOOD[lang][x.id]).join(", ");
  const extreme = bad.some((x) => x.verdict === "unusual");
  const rest = of.length > bad.length + good.length ? v.rest : "";
  const join = (...p: string[]) => p.filter(Boolean).join(" ");
  if (bad.length >= 2) return { verdict: extreme ? "unusual" : "watch", title: extreme ? v.severe : v.hard, text: join(v.bad(badText), goodText && v.good(goodText)) };
  if (bad.length === 1) return { verdict: "watch", title: v.but(badText), text: join(goodText && v.good(goodText), rest) };
  if (good.length >= 2) return { verdict: "better", title: v.mild, text: join(v.bad(goodText), rest) };
  return { verdict: "normal", title: v.usual, text: goodText ? join(v.good(goodText), rest) : v.all };
}

/**
 * One bar per season, the shown season highlighted. Bars are thinner than a finger, so the finger slides over the
 * chart, the nearest season is read out under it, and a button opens it. Decorative for screen readers: the season
 * list above offers the same choice.
 */
function SeasonHistory({ threat, year, copy: c, onPickYear }: { threat: ThreatResult; year: number; copy: Copy; onPickYear: (y: number) => void }) {
  const lang = useLang();
  const { history } = threat;
  const [at, setAt] = useState<number | null>(null);
  const values = history.map((h) => h.value);
  const max = Math.max(1, ...values);
  // Counts start at zero. Soil moisture never comes near zero, so its bars start just below the driest year.
  const min = Math.min(...values);
  const base = threat.id === "soil" ? min - (max - min) * 0.25 : 0;
  const height = (v: number) => ((v - base) / (max - base)) * 38;
  const w = 100 / history.length;
  const usual = 40 - height(usualOf(threat));
  const shown = at === null ? history.find((h) => h.year === year)! : history[at]!;
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(history.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * history.length))));
  };
  return (
    <figure className={styles.history} aria-hidden="true">
      <div className={styles.plot} onPointerDown={point} onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && point(e)}>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={styles.historySvg}>
          {history.map((h, i) => {
            const hgt = Math.max(height(h.value), 0.6);
            return <rect key={h.year} x={i * w + w * 0.15} y={40 - hgt} width={w * 0.7} height={hgt} className={h.year === year ? styles.barActive : i === at ? styles.barAt : styles.bar} />;
          })}
          <line x1={0} x2={100} y1={usual} y2={usual} className={styles.usualLine} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <figcaption className={styles.historyCaption}>
        <span>{history[0]!.year}</span>
        <strong>{shown.year}: {c.format(shown.value)} {c.unit(shown.value)}</strong>
        <span>{history[history.length - 1]!.year}</span>
      </figcaption>
      {shown.year !== year && <button type="button" tabIndex={-1} className={ui.quiet} onClick={() => onPickYear(shown.year)}>{UI[lang].openYear(shown.year)}</button>}
    </figure>
  );
}

/** Russian "до N дней": genitive singular after numbers ending in 1 (not 11), genitive plural otherwise. */
function daysUptoRu(v: number): string {
  return Number.isInteger(v) && v % 10 === 1 && v % 100 !== 11 ? "дня" : "дней";
}

/** Same as formatNum, with a decimal comma for Russian. */
function formatNumRu(n: number): string {
  return formatNum(n).replace(".", ",");
}

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** The level icon, plus an upward leaf-like arrow for "better", so good news does not look like "as usual". */
export function VerdictIcon({ verdict }: { verdict: Verdict }) {
  if (verdict !== "better") return <LevelIcon level={verdict} />;
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="M12 17V7.5M7.5 11.5 12 7l4.5 4.5" fill="none" stroke="var(--surface)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LevelIcon({ level }: { level: Level }) {
  // Shape differs by level so colour is never the only signal.
  const common = { width: 22, height: 22, viewBox: "0 0 24 24", "aria-hidden": true, className: styles.icon };
  if (level === "unusual") {
    return (
      <svg {...common}>
        <polygon points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8" fill="currentColor" />
        <rect x="11" y="6" width="2" height="8" fill="var(--surface)" />
        <rect x="11" y="16" width="2" height="2" fill="var(--surface)" />
      </svg>
    );
  }
  if (level === "watch") {
    return (
      <svg {...common}>
        <polygon points="12,2 23,21 1,21" fill="currentColor" />
        <rect x="11" y="9" width="2" height="6" fill="var(--surface)" />
        <rect x="11" y="17" width="2" height="2" fill="var(--surface)" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <polyline points="7,12.5 10.5,16 17,9" fill="none" stroke="var(--surface)" strokeWidth="2.2" />
    </svg>
  );
}
