import type { Level } from "@/lib/indices/rank";
import { Hint } from "./Hint";
import type { Term } from "@/lib/i18n/glossary";
import type { SeasonSummary, ThreatResult } from "@/lib/indices/threats";
import { formatDoy, type FrostDates } from "@/lib/crops/frostDates";
import { ACTION_SOURCES, ACTIONS, type ActionSourceTag, type SourcedLine } from "@/lib/indices/actions";
import { formatWindow } from "@/lib/indices/format";
import { GRID_LAT_DEG, GRID_LON_DEG } from "@/lib/power/grid";
import type { PowerSeries } from "@/lib/power/types";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import { daysWord, kkOrdLoc, outOf10 } from "@/lib/i18n/format";
import styles from "./ThreatCard.module.css";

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
  /** Start of "as bad or worse in N years out of 10" ("As long or longer without rain in"). */
  sameOrWorse: string;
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

const COPY: Record<Lang, Record<ThreatResult["id"], Copy>> = {
  en: {
    dry: {
      title: "Longest dry spell",
      description: "Most days in a row with almost no rain or snow.",
      compare: "the dry spell was this long or longer",
      sameOrWorse: "A dry spell this long or longer came",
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
    frost: {
      title: "Frost days",
      description: "Days when the air fell below 0 °C.",
      compare: "there were this many frost days or more",
      sameOrWorse: "This many frost days or more came",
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
      description: "How wet the soil was at root depth.",
      compare: "the soil was this dry or drier",
      sameOrWorse: "Soil this dry or drier came",
      best: "Never wetter",
      worst: "Never this dry",
      howWeKnow: (w) =>
        `Average NASA POWER root-zone soil wetness (GWETROOT) over ${w}. A model estimate (MERRA-2), not a field measurement. Lower counts as worse.`,
      parameter: "GWETROOT (root zone soil wetness, 0 to 1, unitless)",
      unit: () => "",
      unitUpto: () => "",
      unitLabel: "scale 0–1",
      rankOne: "driest soil",
      metricUnit: () => "(0 = dry, 1 = soaked)",
      format: (v) => v.toFixed(2),
      provenance: "NASA POWER · Model estimate",
      valueNote: "estimate",
      dataNote: "It does not show how much water your crop can use. A soil test or moisture probe does.",
    },
  },
  ru: {
    dry: {
      title: "Дольше всего без дождя",
      description: "Самый долгий период почти без дождя и снега.",
      compare: "период без дождя был таким же или длиннее",
      sameOrWorse: "Так же долго или дольше без дождя было",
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
    frost: {
      title: "Дни с заморозком",
      description: "Дни, когда воздух опускался ниже 0 °C.",
      compare: "дней с заморозком было столько же или больше",
      sameOrWorse: "Столько же дней с заморозком или больше было",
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
      description: "Насколько влажной была почва у корней.",
      compare: "почва была такой же сухой или суше",
      sameOrWorse: "Так же сухо или суше было",
      best: "Влажнее не было ни разу",
      worst: "Так сухо не было ни разу",
      howWeKnow: (w) =>
        `Средняя влажность почвы у корней по NASA POWER (GWETROOT) за ${w}. Это модельная оценка (MERRA-2), а не замер в поле. Меньше — хуже.`,
      parameter: "GWETROOT (влажность почвы в корневом слое, от 0 до 1, без единиц)",
      unit: () => "",
      unitUpto: () => "",
      unitLabel: "шкала 0–1",
      rankOne: "самая сухая почва",
      metricUnit: () => "(0 — сухая, 1 — полна воды)",
      format: (v) => v.toFixed(2).replace(".", ","),
      provenance: "NASA POWER · Модельная оценка",
      valueNote: "оценка",
      dataNote: "Это не показывает, сколько воды может взять культура. Это покажет анализ почвы или датчик влажности в поле.",
    },
  },
  kk: {
    dry: {
      title: "Ең ұзақ жаңбырсыз кезең",
      description: "Жаңбыр мен қар дерлік болмаған ең ұзақ кезең.",
      compare: "жаңбырсыз кезең дәл осындай немесе ұзағырақ болды",
      sameOrWorse: "Осындай немесе ұзағырақ жаңбырсыз кезең болған жылдар",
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
    frost: {
      title: "Үсікті күндер",
      description: "Ауа 0 °C-тан төмен түскен күндер.",
      compare: "үсікті күндер дәл сонша немесе көп болды",
      sameOrWorse: "Үсікті күндер осынша немесе көп болған жылдар",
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
      description: "Тамыр маңындағы топырақ қаншалықты ылғалды болды.",
      compare: "топырақ дәл осындай құрғақ немесе құрғағырақ болды",
      sameOrWorse: "Осындай немесе құрғағырақ болған жылдар",
      best: "Бұдан ылғалды болған емес",
      worst: "Мұндай құрғақ болған емес",
      howWeKnow: (w) =>
        `NASA POWER бойынша тамыр маңындағы топырақтың орташа ылғалдылығы (GWETROOT), ${w}. Бұл модельдік баға (MERRA-2), алқаптағы өлшем емес. Аз болса — нашар.`,
      parameter: "GWETROOT (тамыр қабатындағы топырақ ылғалдылығы, 0-ден 1-ге дейін, бірліксіз)",
      unit: () => "",
      unitUpto: () => "",
      unitLabel: "0–1 шкаласы",
      rankOne: "ең құрғақ топырақ",
      metricUnit: () => "(0 — құрғақ, 1 — суға толы)",
      format: (v) => v.toFixed(2).replace(".", ","),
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
    actionsTitle: (latest: boolean, year: number) => (latest ? "Tips for this year" : `Tips after a season like ${year}`),
    actionsNone: (latest: boolean, year: number) =>
      `No extra tips: in ${latest ? "this season" : year} everything was as usual or better. General tips are in the rows above.`,
    data: (param: string, lat: string, lon: string, start: string, end: string, dl: string, glat: number, glon: number) =>
      `Data: NASA POWER Daily API, ${param}, point ${lat}° N ${lon}° E, ${start} to ${end}, downloaded ${dl}. Grid cell ${glat}° × ${glon}°: the area around, not your field.`,
    colour:
      "Colour: compared with this place's seasons since 1981. Worst 10% is \u201cMuch worse than usual\u201d, worst 25% is \u201cWorse than usual\u201d. \u201cBetter than usual\u201d: at least 75% of the other seasons were worse. We chose these cut-offs; they are not a crop-damage threshold.",
    historyCaption: (title: string, unit: string, year: number) => `${title}, ${unit}. One bar is one season; ${year} is highlighted. Tap a bar to open it.`,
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
    actionsTitle: (latest: boolean, year: number) => (latest ? "Советы на этот год" : `Советы после такого сезона, как ${year}`),
    actionsNone: (latest: boolean, year: number) =>
      `Особых советов нет: ${latest ? "в этом сезоне" : `в ${year} году`} всё было как обычно или лучше. Общие советы — в строках выше.`,
    data: (param: string, lat: string, lon: string, start: string, end: string, dl: string, glat: number, glon: number) =>
      `Данные: NASA POWER Daily API, ${param}, точка ${lat}° с. ш. ${lon}° в. д., с ${start} по ${end}, загружено ${dl}. Ячейка сетки ${glat}° × ${glon}°: это местность вокруг, а не ваше поле.`,
    colour:
      "Цвет: сравнение с сезонами этого места с 1981 года. Худшие 10% — «Намного хуже обычного», худшие 25% — «Хуже обычного». «Лучше обычного» — хуже было не меньше чем в 75% других сезонов. Эти пороги выбрали мы; это не порог вреда посевам.",
    historyCaption: (title: string, unit: string, year: number) => `${title}, ${unit}. Один столбик — один сезон; ${year} выделен. Нажмите на столбик, чтобы открыть его.`,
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
    actionsTitle: (latest: boolean, year: number) => (latest ? "Осы жылға кеңестер" : `${year} сияқты маусымнан кейінгі кеңестер`),
    actionsNone: (latest: boolean, year: number) =>
      `Ерекше кеңес жоқ: ${latest ? "осы маусымда" : `${year} жылы`} бәрі әдеттегідей не жақсырақ болды. Жалпы кеңестер — жоғарыдағы жолдарда.`,
    data: (param: string, lat: string, lon: string, start: string, end: string, dl: string, glat: number, glon: number) =>
      `Деректер: NASA POWER Daily API, ${param}, нүкте ${lat}° с. е. ${lon}° ш. б., кезең: ${start} – ${end}, жүктелген күні: ${dl}. Тор ұяшығы ${glat}° × ${glon}°: бұл айналадағы жер, сіздің алқабыңыз емес.`,
    colour:
      "Түс: осы орынның 1981 жылдан бергі маусымдарымен салыстыру. Ең нашар 10% — «Әдеттегіден әлдеқайда нашар», ең нашар 25% — «Әдеттегіден нашар». «Әдеттегіден жақсы» — басқа маусымдардың кемінде 75%-ы нашар болған. Бұл шектерді біз таңдадық; бұл егінге зиян шегі емес.",
    historyCaption: (title: string, unit: string, year: number) => `${title}, ${unit}. Бір баған — бір маусым; ${year} бөлектелген. Оны ашу үшін бағанды басыңыз.`,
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
  const medUnit = (c.unitAbout ?? c.unit)(r.pastMedian);
  const med = `${c.format(r.pastMedian)}${medUnit ? " " + medUnit : ""}`;
  const since = t.since(summary.firstOtherYear);
  // The anchor first ("usually about 19 days"), then how rare this season was, in years out of 10.
  // "Never shorter / never this long" only when no other season had the same value (a shared record is not "never").
  if (strictlyBetter === 0 && tied === 0) return `${t.usually(med)} ${c.best} ${since}.`;
  if (strictlyWorse === 0 && tied === 0) return `${t.usually(med)} ${c.worst} ${since}.`;
  return `${t.usually(med)} ${c.sameOrWorse} ${t.outOf10(outOf10(r.asBadOrWorse, r.pastCount), r.asBadOrWorse, r.pastCount)}.`;
}

/** The other seasons (the ones the ranking uses) that were strictly worse and strictly better than this one. */
function countOthers(threat: ThreatResult, summary: SeasonSummary): { strictlyWorse: number; strictlyBetter: number; tied: number } {
  const v = threat.ranking.value;
  const lowerIsWorse = threat.id === "soil";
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

/** Term behind the "?" next to each measure's name. */
const THREAT_TERM: Partial<Record<ThreatResult["id"], Term>> = { dry: "dry", soil: "soil" };

/** The value with its unit, as in the row: "16 days", "0.62 on a 0–1 scale". */
export function threatValueShort(lang: Lang, threat: ThreatResult): string {
  const c = COPY[lang][threat.id];
  const unit = c.unit(threat.ranking.value) || c.metricUnit(threat.ranking.value);
  return `${c.format(threat.ranking.value)} ${unit}`;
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
            {c.description}{THREAT_TERM[threat.id] && <> <Hint term={THREAT_TERM[threat.id]!} /></>}
          </p>
          <p className={styles.provenance}>
            {c.provenance} · {formatWindow(summary.window, lang)} {summary.year} · {t.areaAverage}
          </p>
          <h4 className={styles.bodyTitle}>{t.compareSeasons}</h4>
          <SeasonHistory history={threat.history} year={summary.year} copy={c} onPickYear={onPickYear} />
          <p className={styles.compare}>
            {t.spread(c.format(r.pastMedian), c.unit(r.pastMedian), c.format(r.pastMin), c.format(r.pastMax), c.unitUpto(r.pastMax))} <Hint term="middle" />
          </p>
          {/* Frost dates sit before the tips, so the frost tip's "row above" pointer is true here and in ActionsNow. */}
          {threat.id === "frost" && frostDates && (
            <p className={styles.compare}>
              {t.frostDates(
                frostPeriod,
                formatDoy(frostDates.springMedian, lang),
                formatDoy(frostDates.spring9of10, lang),
                formatDoy(frostDates.autumnMedian, lang),
                formatDoy(frostDates.autumn9of10, lang),
              )}
            </p>
          )}
          <h4 className={styles.bodyTitle}>{t.whatYouCanDo}</h4>
          {r.level === "normal" && <p className={styles.compare}>{t.calmYear(summary.year === summary.years[summary.years.length - 1])}</p>}
          <ul className={styles.bodyList}>
            {actions.doNow.map((a) => (
              <li key={a.text}>
                {lang === "ru" ? a.textRu : lang === "kk" ? a.textKk : a.text} <ActionSrc tag={a.source} />
              </li>
            ))}
          </ul>
          <h4 className={styles.bodyTitle}>{t.askAgronomist}</h4>
          <ul className={styles.bodyList}>
            {actions.askAgronomist.map((a) => (
              <li key={a.text}>
                {lang === "ru" ? a.textRu : lang === "kk" ? a.textKk : a.text} <ActionSrc tag={a.source} />
              </li>
            ))}
          </ul>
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
          </details>
        </div>
  );
}

/**
 * The first things to do, shown openly under the rows, only for threats that were worse than usual this season.
 * Same sourced lines as inside each row; nothing new is claimed here.
 */
export function ActionsNow({ threats, year, latest }: { threats: ThreatResult[]; year: number; latest: boolean }) {
  const lang = useLang();
  const t = UI[lang];
  const worse = threats.filter((th) => th.ranking.level !== "normal");
  return (
    <section className={styles.actionsNow} aria-labelledby="actions-now">
      <h3 id="actions-now" className={styles.actionsTitle}>{t.actionsTitle(latest, year)}</h3>
      {worse.length === 0 ? (
        <p className={styles.compare}>{t.actionsNone(latest, year)}</p>
      ) : (
        <ul className={styles.bodyList}>
          {tipsOnce(worse).map(({ line: a, ids }) => (
            <li key={`${a.source}-${a.quote}`}>
              <strong>{ids.map((id, i) => lowerAfterFirst(COPY[lang][id].title, i)).join(", ")}:</strong>{" "}
              {lang === "ru" ? a.textRu : lang === "kk" ? a.textKk : a.text} <ActionSrc tag={a.source} />
            </li>
          ))}
        </ul>
      )}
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

/** How often a season this bad or worse happened here: restates the 10% / 25% cut-offs in plain words. */
export const LEVEL_HOW_OFTEN: Record<Lang, Record<Level, string>> = {
  en: { unusual: "This bad or worse in at most 1 in 10 of the other seasons here.", watch: "This bad or worse in at most 1 in 4 of the other seasons here.", normal: "" },
  ru: { unusual: "Так плохо или хуже было не больше чем в 1 из 10 других сезонов здесь.", watch: "Так плохо или хуже было не больше чем в 1 из 4 других сезонов здесь.", normal: "" },
  kk: { unusual: "Мұндай немесе одан нашар мұндағы басқа маусымдардың ең көбі оннан бірінде болған.", watch: "Мұндай немесе одан нашар мұндағы басқа маусымдардың ең көбі төрттен бірінде болған.", normal: "" },
};

const ANSWER = copy(
  {
    title: "In short",
    season: (year: number) => `Season ${year}`,
    allNormal: (all: string) => `an ordinary season: ${all} as in most years here.`,
    good: (better: string, rest: boolean) => `a good season: ${better} better than usual${rest ? "; the rest as usual" : ""}.`,
    hard: (list: string) => `a harder season than usual: ${list}.`,
    sow: (p9: string, med: string) => `When to sow: in 9 years out of 10 there was no spring frost after ${p9}. Usually the last one is about ${med}.`,
    frostFree: (med: number, min: number, max: number) => `Days without frost: usually about ${med} (from ${min} to ${max} days).`,
    source: (period: string) => `NASA POWER, ${period}.`,
  },
  {
    title: "Коротко",
    season: (year: number) => `Сезон ${year}`,
    allNormal: (all: string) => `обычный сезон: ${all} — как в большинстве лет здесь.`,
    good: (better: string, rest: boolean) => `хороший сезон: ${better} — лучше обычного${rest ? ", остальное — как обычно" : ""}.`,
    hard: (list: string) => `сезон тяжелее обычного: ${list}.`,
    sow: (p9: string, med: string) => `Когда сеять: в 9 годах из 10 после ${p9} весенних заморозков не было. Обычно последний — около ${med}.`,
    frostFree: (med: number, min: number, max: number) => `Дней без заморозков: обычно около ${med} (от ${min} до ${max} ${daysWord("ru", max)}).`,
    source: (period: string) => `NASA POWER, ${period}.`,
  },
  {
    title: "Қысқаша",
    season: (year: number) => `${year} маусымы`,
    allNormal: (all: string) => `әдеттегі маусым: ${all} — мұндағы көп жылдардағыдай.`,
    good: (better: string, rest: boolean) => `жақсы маусым: ${better} — әдеттегіден жақсы${rest ? ", қалғаны әдеттегідей" : ""}.`,
    hard: (list: string) => `маусым әдеттегіден ауыр: ${list}.`,
    sow: (p9: string, med: string) => `Қашан егу: 10 жылдың 9-ында ${p9} кейін көктемгі үсік болмаған. Әдетте соңғысы — шамамен ${med}.`,
    frostFree: (med: number, min: number, max: number) => `Үсіксіз күндер: әдетте шамамен ${med} (ең азы ${min}, ең көбі ${max} күн).`,
    source: (period: string) => `NASA POWER, ${period}.`,
  },
);

/**
 * The answer first: three plain lines at the top of the Season tab, all from computed data — how the season went
 * (worst level, with how often that happens), when spring frosts end (9 of 10 years and usual), and frost-free days
 * (middle of all years, with range).
 */
/** The worst level of the season and one plain sentence about it, e.g. "frost days — much worse than usual." */
export function seasonVerdict(lang: Lang, threats: ThreatResult[], summary?: SeasonSummary): { worst: Level; text: string } {
  const order: Level[] = ["unusual", "watch", "normal"];
  const worst = order.find((l) => threats.some((th) => th.ranking.level === l)) ?? "normal";
  // Every row that is not normal, worst first, each with its own level phrase.
  const flagged = threats.filter((th) => th.ranking.level !== "normal").sort((x, y) => order.indexOf(x.ranking.level) - order.indexOf(y.ranking.level));
  const better = summary ? threats.filter((th) => threatVerdict(th, summary) === "better") : [];
  const a = ANSWER[lang];
  const text =
    worst !== "normal"
      ? a.hard(flagged.map((th) => `${lowerAfterFirst(COPY[lang][th.id].title, 1)} — ${LEVEL_PHRASE[lang][th.ranking.level]}`).join("; "))
      : better.length > 0
        ? a.good(better.map((th) => lowerAfterFirst(COPY[lang][th.id].title, 1)).join(", "), better.length < threats.length)
        : a.allNormal(threats.map((th) => lowerAfterFirst(COPY[lang][th.id].title, 1)).join(", "));
  return { worst, text };
}

type AnswerPart = "verdict" | "sow" | "frostFree";

export function SeasonAnswer({
  threats,
  year,
  latest,
  frostDates,
  frostFree,
  period,
  parts = ["verdict", "sow", "frostFree"],
}: {
  threats: ThreatResult[];
  year: number;
  latest: boolean;
  frostDates: FrostDates | null;
  frostFree: { median: number; min: number; max: number } | null;
  period: string;
  /** Which lines to show; the risk diagram now carries the verdict, so the Season tab shows the others separately. */
  parts?: AnswerPart[];
}) {
  const lang = useLang();
  const a = ANSWER[lang];
  const { worst, text } = seasonVerdict(lang, threats);
  const showSow = parts.includes("sow") && frostDates;
  const showFree = parts.includes("frostFree") && frostFree;
  // Nothing to say (e.g. too few full years for frost dates): no empty box.
  if (!parts.includes("verdict") && !showSow && !showFree) return null;
  return (
    <section className={styles.answer} aria-label={a.title}>
      <ul className={styles.answerList}>
        {parts.includes("verdict") && (
        <li className={`${styles.headlineItem} ${styles[worst]}`}>
          <LevelIcon level={worst} />
          <span>
            <strong>{a.season(year)}:</strong> {text}
            {worst !== "normal" && <span className={styles.howOften}> {LEVEL_HOW_OFTEN[lang][worst]}</span>}
          </span>
        </li>
        )}
        {showSow && (
          <li className={styles.answerItem}>
            {a.sow(formatDoy(frostDates.spring9of10, lang), formatDoy(frostDates.springMedian, lang))} <Hint term="nineOfTen" />
          </li>
        )}
        {showFree && <li className={styles.answerItem}>{a.frostFree(frostFree.median, frostFree.min, frostFree.max)} <Hint term="frostFree" /></li>}
      </ul>
      {(showSow || showFree) && <p className={styles.answerSource}>{a.source(period)}</p>}
    </section>
  );
}

/** The top of the Season tab: one short line per threat, "Title: plain meaning of its level", with the row's level icon. */
export function SeasonHeadlineList({ threats }: { threats: ThreatResult[] }) {
  const lang = useLang();
  return (
    <ul className={styles.headlineList}>
      {threats.map((th) => (
        <li key={th.id} className={`${styles.headlineItem} ${styles[th.ranking.level]}`}>
          <LevelIcon level={th.ranking.level} />
          <span>
            {COPY[lang][th.id].title}: <span className={styles.rowPhrase}>{LEVEL_PHRASE[lang][th.ranking.level]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * One bar per season, the shown season highlighted and labelled. Decorative for screen readers:
 * the same choice is in the season list above the cards, and the numbers are in the text.
 */
function SeasonHistory({
  history,
  year,
  copy: c,
  onPickYear,
}: {
  history: { year: number; value: number }[];
  year: number;
  copy: Copy;
  onPickYear: (y: number) => void;
}) {
  const lang = useLang();
  const max = Math.max(1, ...history.map((h) => h.value));
  const w = 100 / history.length;
  const first = history[0]?.year;
  const last = history[history.length - 1]?.year;
  return (
    <figure className={styles.history}>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={styles.historySvg} aria-hidden="true">
        {history.map((h, i) => {
          const hgt = (h.value / max) * 38;
          const active = h.year === year;
          return (
            <g key={h.year} className={styles.barHit} onClick={() => onPickYear(h.year)}>
              <title>{`${h.year}: ${c.format(h.value)} ${c.unit(h.value)}`}</title>
              <rect x={i * w} y={0} width={w} height={40} fill="transparent" />
              <rect
                x={i * w + w * 0.15}
                y={40 - Math.max(hgt, 0.6)}
                width={w * 0.7}
                height={Math.max(hgt, 0.6)}
                className={active ? styles.barActive : styles.bar}
              />
            </g>
          );
        })}
      </svg>
      <figcaption className={styles.historyCaption}>
        <span>{first}</span>
        <span>{UI[lang].historyCaption(c.title, c.unitLabel, year)}</span>
        <span>{last}</span>
      </figcaption>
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
