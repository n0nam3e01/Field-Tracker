"use client";

import { Dots } from "./Dots";
import { Hint } from "./Hint";
import { useMemo, useState, type CSSProperties } from "react";
import { CROP_BY_ID, CROPS, SOURCES, type SourceTag } from "@/lib/crops/crops";
import type { FrostFreeYear } from "@/lib/crops/frost";
import { buildOptions, daysFor, WATER_SAME_MM, type CropFit, type FarmerDays, type OptionKind, type Priority, type RotationOption } from "@/lib/crops/rotation";
import { cellSizeKm } from "@/lib/power/grid";
import type { PowerSeries } from "@/lib/power/types";
import { PLAIN } from "@/lib/ai/plain";
import { buildFacts, pickSuggestion } from "@/lib/ai/summary";
import { RotationSummary } from "./RotationSummary";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import { cropName, kkOrdLoc, OPTION_DISPLAY_TITLE, outOf10, placeLabel, plural, WATER_WORD } from "@/lib/i18n/format";
import styles from "./RotationSection.module.css";
import ui from "./ui.module.css";

export const ROTATION_YEARS = 3;

export interface RotationInput {
  years: (string | null)[];
  priority: Priority;
  /** Days from sowing to harvest the farmer typed, by crop id. */
  days: FarmerDays;
}

const yearsN = (lang: Lang, n: number) => plural(lang, n, lang === "en" ? ["year", "years"] : lang === "kk" ? ["жыл"] : ["года", "лет", "лет"]);
const daysN = (lang: Lang, n: number) => plural(lang, n, lang === "en" ? ["day", "days"] : lang === "kk" ? ["күн"] : ["дня", "дней", "дней"]);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const T = copy(
  {
    title: OPTION_DISPLAY_TITLE.en,
    source: (tag: string, title: string) => `Source ${tag}: ${title}`,
    days: "days",
    compare: "What to sow year after year (rotation)",
    noYear: "No complete year of temperature data here, so no season check.",
    currentRotation: "What you sow now",
    exampleSummary: "Choose your own crops above to get a short written summary.",
    year: (i: number) => `Year ${i}`,
    chooseCrop: "Choose a crop",
    mattersMost: "What matters most to you? It decides which 2 options we show.",
    optionalDays: "Days to harvest (optional)",
    howManyDays: "How many days to harvest?",
    filledFao: "From the FAO guide",
    changeThem: "Adjust for your varieties.",
    chooseLocation: "Choose a place first.",
    chooseEach: "Choose three crops, and the tip appears here. Sow the same every year? Choose it three times.",
    result: "In short",
    noAlt: "No other options for these crops. See Questions below.",
    oneAlt: "Only 1 other option for these crops.",
    questions: "Questions",
    ffQ: "How many days between frosts?",
    ffTypicalA: "Typically ",
    ffTypicalB: (med: number) => `${med} ${daysN("en", med)}`,
    ffTypicalC: (min: number, max: number, period: string) => ` (median), from ${min} to ${max} days (${period}, NASA POWER).`,
    ff9: (s: string, a: string) => ` In 9 of 10 years spring frosts ended by ${s} and autumn frosts began on or after ${a}.`,
    ffHow:
      "From the last day below 0 °C before 15 July to the first one on or after 15 July. Daily lowest air temperature at 2 m, averaged over the grid cell. Air frost over a wide area, not ground frost in your field.",
    ffNoFrost: (n: number, total: number) =>
      ` In ${n} of ${total} years there was no spring or no autumn frost; then we count from 1 January or to 31 December.`,
    daysQ: "Where do the days to harvest come from?",
    daysA1: "From FAO's global guide, which FAO calls a rough approximation; local values are better",
    daysA2: "Enter your varieties' days under “Days to harvest (optional)”. We then count past years with at least that many frost-free days.",
    waterQ: "Why no less-water option?",
    waterA:
      "Either no crop in our table needs less water (FAO) without repeating a shown option, or it was not among the two picked for your priority",
    fewerQ: "Why fewer than 3 options?",
    fewerA: "Our rules need FAO growing periods or water values; some crops in the list lack them",
    cropDataQ: "Where does the crop data come from?",
    read: "read",
    changeText: (i: number, to: string, from: string) => `Year ${i}: ${from} → ${to}`,
    chipFrost: (atMost: boolean, n: number, total: number) =>
      `Has time between frosts: ${atMost ? "at most " : ""}${outOf10(n, total)} years out of 10 (${n} of ${total})`,
    chipFrostUnknown: "Enough frost-free days: not known",
    chipWater: (w: keyof (typeof WATER_WORD)["en"]) =>
      ({ less: "Uses less water than now", "about the same": "Uses about the same water", more: "Uses more water than now", unknown: "Water use: not known" })[w],
    addsN: "May leave nitrogen in the soil",
    noN: "Leaves no nitrogen in the soil",
    // Says which rule the count uses, so it is not confused with "When to sow" (one fixed sowing date).
    tapOption: (period: string) =>
      `How we count: each year we sow right after that year's last spring frost and check every crop ripens before the first autumn frost. So this is higher than in \u201cWhen to sow\u201d, which uses one sowing date for all years. Frost: NASA POWER, ${period}. Crops: FAO guide (UN food agency)`,
    notUsed: (min: number, max: number, cur: string) => `Not used: enter whole days, ${min}–${max}. Still using ${cur}.`,
    noValue: "no value",
    faoGuide: (r: string, mine: boolean) => `FAO guide: ${r}${mine ? " · using your value" : ""}`,
    usingYours: "Your value (FAO lists no period)",
    noPeriod: "FAO lists no period; enter yours",
    wholeDays: (min: number, max: number) => `. Whole days, ${min}–⁠${max}.`,
    needs: (d: number, mine: boolean) => `, needs ${d} days (${mine ? "your value" : "FAO guide"})`,
    benefitLegume: (names: string) => `Includes a legume that fixes nitrogen (${names}). How much varies widely with growing conditions`,
    benefitWater: (to: string, from: string) => `${to} needs less water than ${from} (FAO values for irrigated crops)`,
    benefitRoots: "Mixes shallow and deep roots",
    byYear: "Crops by year",
    changed: " (changed)",
    why: "Why: ",
    whyCurrent: "This is your current order: the others are compared with it.",
    swap: (to: string, from: string, i: number) => `Year ${i}: ${from} → ${to}.`,
    reasonLegume: (to: string) => ` ${capitalize(to)} is a legume; it may add nitrogen to the soil.`,
    reasonWater: (to: string, from: string, less: boolean) =>
      less ? ` ${capitalize(to)} needs less water than ${from} (FAO).` : ` ${capitalize(to)} needs slightly less water than ${from} (FAO).`,
    reasonSeason: (to: string, from: string) => ` ${capitalize(to)} went without frost in more past years than ${from}.`,
    reasonFamily: (to: string) => ` Related crops came one after another here; ${to} is from another family.`,
    more: "More details",
    ruleLegume: "Our rule: where a cereal follows a cereal, put in a legume, which can add nitrogen to the soil.",
    ruleWater: "Our rule: swap the crop with the highest FAO water need for the lowest one in our table",
    ruleFamily: "Our rule: where a crop family follows itself, put in a crop from another family",
    ruleFamilyEnd: " Whether this helps against pests or disease is for your agronomist; we have no pest data.",
    ruleSeason: "Our rule: swap the crop with the fewest years without frost for the one with the most",
    legumesLeftOut: " (legumes left out; they have their own option)",
    factEvery: "Years without frost from sowing to harvest, all crops",
    factUnknown: "Unknown: no days to harvest for these crops",
    factAtMost: (n: number, total: number, period: string, names: string) => `At most ${n} of ${total} years (${period}); no data for ${names}`,
    factFits: (n: number, total: number, period: string) => `${n} of ${total} years (${period})`,
    hardest: (name: string) => `Takes longest to grow: ${name}`,
    longEnoughFor: (name: string) => `${capitalize(name)}: years without frost`,
    unknown: "Unknown",
    nOfYears: (n: number, total: number) => `${n} of ${total} years`,
    waterNeed: (pair: string | null) => `Water need${pair ? `: ${pair}` : " vs now"}`,
    vs: (a: string, b: string) => `${a} vs ${b}`,
    waterUnknown: "Unknown (no FAO value for one of them)",
    perSeason: "per season",
    irrigatedShort: "(FAO, for irrigated fields)",
    waterHow: (mm: number) =>
      `FAO values for irrigated crops, compared by the middle of each range; under ${mm} mm apart counts as “about the same” (our choice).`,
    addsNTitle: "May add nitrogen to the soil",
    yes: (names: string) => `Yes (${names})`,
    no: "No",
    caveat: "Frost here means air below 0 °C over the area (NASA POWER). Many crops survive a light frost.",
    evidence: "Where the numbers come from",
    faoPeriod: (r: string) => `FAO growing period ${r}`,
    noFaoPeriod: "no FAO growing period",
    usingDays: (d: number, mine: boolean, n: number, total: number) =>
      `With ${d} days (${mine ? "your value" : "shortest FAO value"}), there was no frost from sowing to harvest in ${n} of ${total} years (NASA POWER).`,
    waterIrrigated: (r: string) => `Water need ${r} per season, irrigated`,
    rooting: (r: string) => `Rooting depth ${r}`,
    sask: (name: string, pct: number, r: string) => `${name}: in Saskatchewan, Canada, ${pct}% of plant nitrogen comes from the air and ${r} is fixed`,
    benefits: "Possible benefits",
    noBenefit: "Our data show no benefit for this option.",
    notKnow: "What we don't know",
    nk1: "FAO values are rough global guides, not local measurements",
    nk2: "Nitrogen values are from Saskatchewan, Canada, not Kazakhstan. This stand-in is our choice and needs checking.",
    nk3: "No data on your soil, pests, diseases, prices, markets or equipment, so income cannot be compared.",
    nkWater: (names: string) => `No FAO water value for ${names}.`,
    nkDays: (names: string) => `No days to harvest for ${names}, so the frost check skips it. You can enter your own above.`,
    nk4: "Fitting between frosts does not mean a good crop: sowing date, soil moisture and heat matter too.",
    nkFallow: "We have read no source on the effects of fallow.",
    nkArea: (cell: string) => `Weather covers about ${cell}, not your field.`,
    ask: "Ask your agronomist",
    ask1: "How much frost your crops can take. We use 0 °C, which is strict for some.",
    ask2: "How many days to harvest your varieties need here.",
    ask3: "Which varieties and sowing dates fit your farm.",
    ask4: (what: string | null) => `Whether there is a market and a fair price for ${what ?? "these crops"} near you.`,
    ask5: "FAO water values are for irrigated crops. Use them only to compare crops.",
    mm: "mm",
    m: "m",
    kgNha: "kg N/ha",
  },
  {
    title: OPTION_DISPLAY_TITLE.ru,
    source: (tag: string, title: string) => `Источник ${tag}: ${title}`,
    days: "дней",
    compare: "Что сеять год за годом (севооборот)",
    noYear: "Здесь нет полного года данных о температуре, проверка сезона недоступна.",
    currentRotation: "Что вы сеете сейчас",
    exampleSummary: "Выберите свои культуры выше, чтобы получить короткую сводку.",
    year: (i: number) => `Год ${i}`,
    chooseCrop: "Выберите культуру",
    mattersMost: "Что для вас важнее? От этого зависит, какие 2 варианта мы покажем.",
    optionalDays: "Дней до уборки (необязательно)",
    howManyDays: "Сколько дней до уборки?",
    filledFao: "Взято из справочника FAO",
    changeThem: "Поправьте под свои сорта.",
    chooseLocation: "Сначала выберите место.",
    chooseEach: "Выберите три культуры, и здесь появится совет. Сеете каждый год одно и то же? Выберите её три раза.",
    result: "Коротко",
    noAlt: "Других вариантов для этих культур нет. Почему — в вопросах ниже.",
    oneAlt: "Для этих культур нашёлся только 1 другой вариант.",
    questions: "Вопросы",
    ffQ: "Сколько дней между заморозками?",
    ffTypicalA: "Обычно ",
    ffTypicalB: (med: number) => `${med} ${plural("ru", med, ["день", "дня", "дней"])}`,
    ffTypicalC: (min: number, max: number, period: string) => ` (медиана), от ${min} до ${max} ${daysN("ru", max)} (${period}, NASA POWER).`,
    ff9: (s: string, a: string) => ` В 9 годах из 10 весенние заморозки кончались не позже ${s}, а осенние начинались ${a} или позже.`,
    ffHow:
      "От последнего дня ниже 0 °C до 15 июля до первого такого дня 15 июля или позже. Суточный минимум температуры воздуха на высоте 2 м, в среднем по ячейке сетки. Это заморозок в воздухе над большой территорией, а не на почве вашего поля.",
    ffNoFrost: (n: number, total: number) =>
      ` В ${n} из ${total} ${yearsN("ru", total)} не было весеннего или осеннего заморозка; тогда считаем от 1 января или до 31 декабря.`,
    daysQ: "Откуда дни до уборки?",
    daysA1: "Из мирового справочника FAO; сама FAO называет его грубым и советует местные значения",
    daysA2: "Введите сроки своих сортов в «Дней до уборки (необязательно)». Тогда посчитаем, во скольких прошлых годах было не меньше стольких дней без заморозков.",
    waterQ: "Почему нет варианта «меньше воды»?",
    waterA:
      "Либо в нашей таблице нет культуры, которой по FAO нужно меньше воды, без повтора показанного варианта, либо этот вариант не вошёл в два под ваш выбор",
    fewerQ: "Почему вариантов меньше 3?",
    fewerA: "Нашим правилам нужны сроки роста или потребность в воде по FAO, а у части культур их нет",
    cropDataQ: "Откуда данные о культурах?",
    read: "прочитано",
    changeText: (i: number, to: string, from: string) => `Год ${i}: ${from} → ${to}`,
    chipFrost: (atMost: boolean, n: number, total: number) =>
      `Успевает между заморозками: ${atMost ? "не больше чем " : ""}${outOf10(n, total)} ${plural("ru", outOf10(n, total), ["год", "года", "лет"])} из 10 (${n} из ${total})`,
    chipFrostUnknown: "Хватает ли дней без заморозков: неизвестно",
    chipWater: (w: keyof (typeof WATER_WORD)["en"]) =>
      ({ less: "Пьёт меньше воды, чем сейчас", "about the same": "Пьёт примерно столько же воды", more: "Пьёт больше воды, чем сейчас", unknown: "Сколько воды пьёт: неизвестно" })[w],
    addsN: "Может оставить в почве азот",
    noN: "Азота в почве не оставляет",
    tapOption: (period: string) =>
      `Как считаем: в каждом году сеем сразу после последнего весеннего заморозка этого года и смотрим, успеет ли каждая культура до первого осеннего. Поэтому лет здесь больше, чем в «Когда сеять», где дата посева одна на все годы. Заморозки: NASA POWER, ${period}. Культуры: справочник FAO (ООН)`,
    notUsed: (min: number, max: number, cur: string) => `Не принято: целое число дней от ${min} до ${max}. Пока стоит ${cur}.`,
    noValue: "без значения",
    faoGuide: (r: string, mine: boolean) => `Справочник FAO: ${r}${mine ? " · стоит ваше значение" : ""}`,
    usingYours: "Ваше значение (у FAO срока нет)",
    noPeriod: "У FAO срока нет — введите свой",
    wholeDays: (min: number, max: number) => `. Целые дни, ${min}–⁠${max}.`,
    needs: (d: number, mine: boolean) => `, нужно ${d} ${plural("ru", d, ["день", "дня", "дней"])} (${mine ? "ваше значение" : "справочник FAO"})`,
    benefitLegume: (names: string) => `Есть бобовая, связывающая азот (${names}). Сколько — сильно зависит от условий`,
    benefitWater: (to: string, from: string) => `Культуре «${to}» по FAO нужно меньше воды, чем «${from}» (значения для полива)`,
    benefitRoots: "Чередует мелкие и глубокие корни",
    byYear: "Культуры по годам",
    changed: " (изменено)",
    why: "Почему: ",
    whyCurrent: "Это ваш нынешний порядок: с ним сравниваем остальные.",
    swap: (to: string, from: string, i: number) => `Год ${i}: ${from} → ${to}.`,
    reasonLegume: (to: string) => ` «${to}» — бобовая, может дать почве азот.`,
    reasonWater: (to: string, from: string, less: boolean) =>
      less ? ` Культуре «${to}» нужно меньше воды, чем «${from}» (FAO).` : ` Культуре «${to}» нужно чуть меньше воды, чем «${from}» (FAO).`,
    reasonSeason: (to: string, from: string) => ` «${to}»: лет без заморозка больше, чем у «${from}».`,
    reasonFamily: (to: string) => ` Здесь родственные культуры шли подряд; «${to}» — из другого семейства.`,
    more: "Подробнее",
    ruleLegume: "Наше правило: где зерновая идёт после зерновой, ставим бобовую — она может дать почве азот.",
    ruleWater: "Наше правило: культуру с наибольшей потребностью в воде по FAO меняем на самую экономную из нашей таблицы",
    ruleFamily: "Наше правило: где семейство культур идёт само за собой, ставим культуру другого семейства",
    ruleFamilyEnd: " Поможет ли это от вредителей и болезней — решит агроном; данных о вредителях у нас нет.",
    ruleSeason: "Наше правило: культуру, у которой меньше всего лет без заморозка, меняем на ту, у которой их больше всего",
    legumesLeftOut: " (без бобовых — у них свой вариант)",
    factEvery: "Лет без заморозка от посева до уборки, все культуры",
    factUnknown: "Неизвестно: для этих культур нет дней до уборки",
    factAtMost: (n: number, total: number, period: string, names: string) =>
      `Не больше ${n} из ${total} ${yearsN("ru", total)} (${period}); нет данных для: ${names}`,
    factFits: (n: number, total: number, period: string) => `${n} из ${total} ${yearsN("ru", total)} (${period})`,
    hardest: (name: string) => `Дольше всех растёт: ${name}`,
    longEnoughFor: (name: string) => `${capitalize(name)}: лет без заморозка`,
    unknown: "Неизвестно",
    nOfYears: (n: number, total: number) => `${n} из ${total} ${yearsN("ru", total)}`,
    waterNeed: (pair: string | null) => `Нужно воды${pair ? `: ${pair}` : " по сравнению с текущим"}`,
    vs: (a: string, b: string) => `${a} / ${b}`,
    waterUnknown: "Неизвестно (у FAO нет значения для одной из культур)",
    perSeason: "за сезон",
    irrigatedShort: "(FAO, для поливных полей)",
    waterHow: (mm: number) =>
      `Значения FAO для поливных культур, сравниваем середины диапазонов; разница меньше ${mm} мм — «примерно столько же» (наш выбор).`,
    addsNTitle: "Может дать почве азот",
    yes: (names: string) => `Да (${names})`,
    no: "Нет",
    caveat: "Заморозок — воздух ниже 0 °C по округе (NASA POWER). Многие культуры переносят лёгкий заморозок.",
    evidence: "Откуда цифры",
    faoPeriod: (r: string) => `Срок роста по FAO ${r}`,
    noFaoPeriod: "у FAO нет срока роста",
    usingDays: (d: number, mine: boolean, n: number, total: number) =>
      `При ${d} ${plural("ru", d, ["дне", "днях", "днях"])} (${mine ? "ваше значение" : "минимум FAO"}) дней между заморозками хватило в ${n} из ${total} ${yearsN("ru", total)} (NASA POWER).`,
    waterIrrigated: (r: string) => `Вода ${r} за сезон при поливе`,
    rooting: (r: string) => `Глубина корней ${r}`,
    sask: (name: string, pct: number, r: string) => `${name}: в Саскачеване (Канада) ${pct}% азота растения — из воздуха, связывается ${r}`,
    benefits: "Возможная польза",
    noBenefit: "Наши данные не показывают пользы от этого варианта.",
    notKnow: "Чего мы не знаем",
    nk1: "Значения FAO — грубые мировые ориентиры, а не местные замеры",
    nk2: "Данные по азоту — из Саскачевана (Канада), а не из Казахстана. Это наша замена, её нужно проверить.",
    nk3: "Нет данных о вашей почве, вредителях, болезнях, ценах, рынках и технике, поэтому доход не сравнить.",
    nkWater: (names: string) => `Нет значения FAO по воде для: ${names}.`,
    nkDays: (names: string) => `Нет дней до уборки для: ${names}, поэтому проверка заморозков это пропускает. Можно ввести своё значение выше.`,
    nk4: "Успеть между заморозками — ещё не хороший урожай: важны и срок сева, и влага в почве, и жара.",
    nkFallow: "О влиянии пара мы источников не изучали.",
    nkArea: (cell: string) => `Погода — по участку около ${cell}, а не по вашему полю.`,
    ask: "Спросите агронома",
    ask1: "Какой заморозок выдерживают ваши культуры. Мы берём 0 °C — для некоторых это строго.",
    ask2: "Сколько дней до уборки нужно вашим сортам здесь.",
    ask3: "Какие сорта и сроки сева подходят вашему хозяйству.",
    ask4: (what: string | null) => `Есть ли рядом рынок и справедливая цена на ${what ? `культуру «${what}»` : "эти культуры"}.`,
    ask5: "Вода по FAO дана для поливных культур. Сравнивайте по ней только культуры между собой.",
    mm: "мм",
    m: "м",
    kgNha: "кг N/га",
  },
  {
    title: OPTION_DISPLAY_TITLE.kk,
    source: (tag: string, title: string) => `Дереккөз ${tag}: ${title}`,
    days: "күн",
    compare: "Жыл сайын не егу (ауыспалы егіс)",
    noYear: "Мұнда температура туралы толық бір жылдық дерек жоқ, маусымды тексеру мүмкін емес.",
    currentRotation: "Қазір не егесіз",
    exampleSummary: "Қысқаша қорытынды алу үшін жоғарыдан өз дақылдарыңызды таңдаңыз.",
    year: (i: number) => `${i}-жыл`,
    chooseCrop: "Дақылды таңдаңыз",
    mattersMost: "Сіз үшін не маңыздырақ? Қай 2 нұсқаны көрсететініміз осыған байланысты.",
    optionalDays: "Жинауға дейінгі күндер (міндетті емес)",
    howManyDays: "Жинауға дейін неше күн?",
    filledFao: "FAO анықтамалығынан алынды",
    changeThem: "Өз сорттарыңызға қарай түзетіңіз.",
    chooseLocation: "Алдымен орынды таңдаңыз.",
    chooseEach: "Үш дақылды таңдаңыз, кеңес осында шығады. Жыл сайын бір дақыл егесіз бе? Оны үш рет таңдаңыз.",
    result: "Қысқаша",
    noAlt: "Бұл дақылдар үшін басқа нұсқа жоқ. Неліктен — төмендегі сұрақтарда.",
    oneAlt: "Бұл дақылдар үшін тек 1 басқа нұсқа табылды.",
    questions: "Сұрақтар",
    ffQ: "Үсіктер арасында неше күн?",
    ffTypicalA: "Әдетте ",
    ffTypicalB: (med: number) => `${med} ${plural("kk", med, ["күн"])}`,
    ffTypicalC: (min: number, max: number, period: string) => ` (медиана), ${min}–${max} күн (${period}, NASA POWER).`,
    ff9: (s: string, a: string) => ` 10 жылдың 9-ында көктемгі үсіктердің ең кеш соңы — ${s}, ал күзгілердің ең ерте басы — ${a}.`,
    ffHow:
      "15 шілдеге дейінгі 0 °C-тан төмен соңғы күннен 15 шілдеде немесе одан кейінгі алғашқы осындай күнге дейін. 2 м биіктіктегі ауаның тәуліктік ең төмен температурасы, тор ұяшығы бойынша орташа. Бұл үлкен аумақ үстіндегі ауадағы үсік, сіздің алқаптың топырағындағы емес.",
    ffNoFrost: (n: number, total: number) =>
      ` ${total} жылдың ${n} жылында көктемгі немесе күзгі үсік болмады; онда есеп 1 қаңтардан басталады немесе 31 желтоқсанда аяқталады.`,
    daysQ: "Жинауға дейінгі күндер қайдан?",
    daysA1: "FAO әлемдік анықтамалығынан; FAO оны өзі шамамен деп атайды және жергілікті мәндерді ұсынады",
    daysA2: "Өз сорттарыңыздың мерзімін «Жинауға дейінгі күндер (міндетті емес)» өрісіне енгізіңіз. Сонда өткен жылдардың нешеуінде үсіксіз сонша күн болғанын есептейміз.",
    waterQ: "Неліктен «су азырақ» нұсқасы жоқ?",
    waterA:
      "Не біздің кестеде FAO бойынша суды азырақ қажет ететін, көрсетілген нұсқаны қайталамайтын дақыл жоқ, не бұл нұсқа сіздің таңдауыңызға сай екі нұсқаға кірмеді",
    fewerQ: "Неліктен нұсқа 3-тен аз?",
    fewerA: "Біздің ережелерге FAO бойынша өсу мерзімі немесе су қажеттілігі керек, ал кейбір дақылдарда олар жоқ",
    cropDataQ: "Дақылдар туралы деректер қайдан?",
    read: "оқылды",
    changeText: (i: number, to: string, from: string) => `${i}-жыл: ${from} → ${to}`,
    chipFrost: (atMost: boolean, n: number, total: number) =>
      `Үсіктер арасында үлгереді: 10 жылдың ${atMost ? "ең көбі " : ""}${kkOrdLoc(outOf10(n, total))} (${total} жылдың ${n}-інде)`,
    chipFrostUnknown: "Үсіксіз күндер жете ме: белгісіз",
    chipWater: (w: keyof (typeof WATER_WORD)["en"]) =>
      ({ less: "Қазіргіден су азырақ", "about the same": "Су шамамен бірдей", more: "Қазіргіден су көбірек", unknown: "Су: белгісіз" })[w],
    addsN: "Топыраққа азот бере алады",
    noN: "Азот қоспайды",
    tapOption: (period: string) =>
      `Үсіксіз күндер: соңғы үсіктен кейін бірден егілсе, көктемгі соңғы және күзгі алғашқы үсік арасындағы аралық әр дақылға жеткен жылдар. Үсіктер: NASA POWER, ${period}. Дақылдар: FAO анықтамалығы (БҰҰ)`,
    notUsed: (min: number, max: number, cur: string) => `Қабылданбады: ${min}–${max} аралығындағы бүтін күн санын енгізіңіз. Қазір қолданылатыны: ${cur}.`,
    noValue: "мәнсіз",
    faoGuide: (r: string, mine: boolean) => `FAO анықтамалығы: ${r}${mine ? " · сіздің мәніңіз қолданылады" : ""}`,
    usingYours: "Сіздің мәніңіз (FAO-да мерзім жоқ)",
    noPeriod: "FAO-да мерзім жоқ — өзіңіздікін енгізіңіз",
    wholeDays: (min: number, max: number) => `. Бүтін күндер, ${min}–⁠${max}.`,
    needs: (d: number, mine: boolean) => `, ${d} ${plural("kk", d, ["күн"])} керек (${mine ? "сіздің мәніңіз" : "FAO анықтамалығы"})`,
    benefitLegume: (names: string) => `Азот байланыстыратын бұршақ тұқымдас бар (${names}). Қаншалықты — жағдайға қатты байланысты`,
    benefitWater: (to: string, from: string) => `FAO бойынша «${to}» дақылына «${from}» дақылынан су азырақ керек (суармалы мәндер)`,
    benefitRoots: "Таяз және терең тамырларды алмастырады",
    byYear: "Жылдар бойынша дақылдар",
    changed: " (өзгертілді)",
    why: "Неліктен: ",
    whyCurrent: "Бұл қазір егетініңіз. Басқа нұсқаларды осымен салыстырамыз.",
    swap: (to: string, from: string, i: number) => `${i}-жыл: ${from} → ${to}.`,
    reasonLegume: (to: string) => ` «${to}» — бұршақ тұқымдас, топыраққа азот бере алады.`,
    reasonWater: (to: string, from: string, less: boolean) =>
      less ? ` «${to}» дақылына «${from}» дақылынан су азырақ керек (FAO).` : ` «${to}» дақылына «${from}» дақылынан су сәл азырақ керек (FAO).`,
    reasonSeason: (to: string, from: string) => ` «${to}»: үсіксіз жылдары «${from}» дақылынан көбірек.`,
    reasonFamily: (to: string) => ` Мұнда туыс дақылдар қатар келді; «${to}» — басқа тұқымдастан.`,
    more: "Толығырақ",
    ruleLegume: "Біздің ереже: дәнді дақылдан кейін дәнді келетін жерге бұршақ тұқымдас қоямыз — ол топыраққа азот бере алады.",
    ruleWater: "Біздің ереже: FAO бойынша суды ең көп қажет ететін дақылды кестеміздегі ең үнемдісіне ауыстырамыз",
    ruleFamily: "Біздің ереже: бір тұқымдас өзінен кейін келетін жерге басқа тұқымдас дақыл қоямыз",
    ruleFamilyEnd: " Бұл зиянкестер мен аурулардан көмектесе ме — агроном шешеді; бізде зиянкестер туралы дерек жоқ.",
    ruleSeason: "Біздің ереже: үсіксіз жылдары ең аз дақылды үсіксіз жылдары ең көп дақылға ауыстырамыз",
    legumesLeftOut: " (бұршақ тұқымдастарсыз — оларға бөлек нұсқа бар)",
    factEvery: "Егуден жинауға дейін үсіксіз жылдар, барлық дақыл",
    factUnknown: "Белгісіз: бұл дақылдар үшін жинауға дейінгі күндер жоқ",
    factAtMost: (n: number, total: number, period: string, names: string) =>
      `${total} жылдың ең көбі ${n} жылында (${period}); деректер жоқ: ${names}`,
    factFits: (n: number, total: number, period: string) => `${total} жылдың ${n} жылында (${period})`,
    hardest: (name: string) => `Ең ұзақ өседі: ${name}`,
    longEnoughFor: (name: string) => `${capitalize(name)}: үсіксіз күндер жетеді`,
    unknown: "Белгісіз",
    nOfYears: (n: number, total: number) => `${total} жылдың ${n} жылында`,
    waterNeed: (pair: string | null) => `Су қажеттілігі${pair ? `: ${pair}` : " қазіргімен салыстырғанда"}`,
    vs: (a: string, b: string) => `${a} / ${b}`,
    waterUnknown: "Белгісіз (FAO-да дақылдардың біреуіне мән жоқ)",
    perSeason: "маусымына",
    irrigatedShort: "(FAO, суармалы алқаптар үшін)",
    waterHow: (mm: number) =>
      `Суармалы дақылдарға арналған FAO мәндері, аралықтардың ортасын салыстырамыз; айырмашылық ${mm} мм-ден аз болса — «шамамен бірдей» (біздің таңдау).`,
    addsNTitle: "Топыраққа азот бере алады",
    yes: (names: string) => `Иә (${names})`,
    no: "Жоқ",
    caveat: "Үсік — аумақ бойынша 0 °C-тан төмен ауа (NASA POWER). Көптеген дақылдар әлсіз үсікке шыдайды.",
    evidence: "Сандар қайдан",
    faoPeriod: (r: string) => `FAO бойынша өсу мерзімі ${r}`,
    noFaoPeriod: "FAO-да өсу мерзімі жоқ",
    usingDays: (d: number, mine: boolean, n: number, total: number) =>
      `${d} ${plural("kk", d, ["күн"])} болғанда (${mine ? "сіздің мәніңіз" : "FAO минимумы"}) үсіктер арасындағы күндер ${total} жылдың ${n} жылында жетті (NASA POWER).`,
    waterIrrigated: (r: string) => `Суарғанда маусымына су ${r}`,
    rooting: (r: string) => `Тамыр тереңдігі ${r}`,
    sask: (name: string, pct: number, r: string) => `${name}: Саскачеванда (Канада) өсімдік азотының ${pct}%-ы ауадан, ${r} байланысады`,
    benefits: "Ықтимал пайда",
    noBenefit: "Біздің деректер бойынша пайданы көрсету мүмкін емес.",
    notKnow: "Біз не білмейміз",
    nk1: "FAO мәндері — жергілікті өлшем емес, шамамен алынған әлемдік бағдарлар",
    nk2: "Азот деректері Қазақстаннан емес, Саскачеваннан (Канада) алынған. Бұл біздің алмастыруымыз, оны тексеру керек.",
    nk3: "Топырағыңыз, зиянкестер, аурулар, бағалар, нарықтар және техника туралы деректер жоқ, сондықтан табысты салыстыру мүмкін емес.",
    nkWater: (names: string) => `Су бойынша FAO мәні жоқ: ${names}.`,
    nkDays: (names: string) => `Жинауға дейінгі күндер жоқ: ${names}, сондықтан үсік тексерісі оны өткізіп жібереді. Жоғарыда өз мәніңізді енгізуге болады.`,
    nk4: "Үсіктер арасында үлгеру — әлі жақсы өнім емес: егу мерзімі де, топырақ ылғалы да, ыстық та маңызды.",
    nkFallow: "Сүдігердің әсері туралы дереккөздерді біз зерттемедік.",
    nkArea: (cell: string) => `Ауа райы — шамамен ${cell} аумақ бойынша, сіздің алқабыңыз бойынша емес.`,
    ask: "Агрономнан сұраңыз",
    ask1: "Дақылдарыңыз қандай үсікке шыдайды. Біз 0 °C аламыз — кейбіреулері үшін бұл қатаң.",
    ask2: "Мұнда сорттарыңызға жинауға дейін неше күн керек.",
    ask3: "Шаруашылығыңызға қандай сорттар мен егу мерзімдері сай келеді.",
    ask4: (what: string | null) => `Жақын жерде ${what ? `«${what}» дақылына` : "бұл дақылдарға"} нарық және әділ баға бар ма.`,
    ask5: "FAO бойынша су суармалы дақылдар үшін берілген. Ол бойынша тек дақылдарды өзара салыстырыңыз.",
    mm: "мм",
    m: "м",
    kgNha: "кг N/га",
  },
);


function Src({ tag }: { tag: SourceTag }) {
  const lang = useLang();
  return (
    <a href={`#src-${tag}`} className={styles.src} aria-label={T[lang].source(tag, SOURCES[tag].title)}>
      [{tag}]
    </a>
  );
}

// Word joiner after the dash and a no-break space before the unit keep "120–150 days" on one line.
const range = (r: readonly [number, number], unit: string) => `${r[0]}–\u2060${r[1]}\u00a0${unit}`;

const B = copy(
  {
    you: "What did you sow in the last 3 years?",
    advice: "Our tip",
    gain: (to: string, n: number, from: string, now: number) => `${to} gets to harvest before frost ${n} years out of 10, ${from} ${now} out of 10.`,
    waterUnknown: "How much water it needs compared with now, we do not know.",
    same: (x: string) => `${x} for every option`,
    allFallow: "Choose at least one crop, not only fallow.",
    keep: "Keep your rotation as it is",
    keepWhy: "Our rules found no swap that is better without making something worse. Ask an agronomist before changing it.",
    now: "Now",
    onYear: (i: number) => `in year ${i}`,
    was: (c: string) => `instead of ${c}`,
    compare: "Compare",
    frost: "Years without frost, sowing to harvest",
    outOf: (x: number, atMost: boolean) => `${atMost ? "up to " : ""}${x} of 10`,
    water: "Water needed",
    w: { less: "less", "about the same": "same", more: "more", unknown: "not known" } as Record<RotationOption["water"], string>,
    base: "as now",
    soil: "Nitrogen for the soil",
    adds: "may add", none: "no",
    unknown: "not known",
    how: (period: string) => `Each crop is sown on its best date for frost, the same one as in “When to sow”; the crop with the fewest good years sets the number. NASA POWER, ${period}; growing days and water: FAO guide, the shortest growing time.`,
    moreAll: "Why this way, in detail",
    words: "Explain it in words (written by AI)",
    next: (crop: string | null) => (crop ? `When to sow ${crop}` : "When to sow"),
  },
  {
    you: "Что вы сеяли последние 3 года?",
    advice: "Наш совет",
    gain: (to: string, n: number, from: string, now: number) => `${to} успевает до заморозка ${n} ${plural("ru", n, ["год", "года", "лет"])} из 10, ${from} — ${now} из 10.`,
    waterUnknown: "Сколько воды ей нужно по сравнению с нынешней, мы не знаем.",
    same: (x: string) => `${x} у всех вариантов`,
    allFallow: "Выберите хотя бы одну культуру, не только пар.",
    keep: "Оставьте севооборот как есть",
    keepWhy: "По нашим правилам нет замены, которая что-то улучшает и ничего не ухудшает. Прежде чем менять, спросите агронома.",
    now: "Сейчас",
    onYear: (i: number) => `на ${i}-й год`,
    was: (c: string) => `сейчас там ${c}`,
    compare: "Сравнение",
    frost: "Лет без заморозка от посева до уборки",
    outOf: (x: number, atMost: boolean) => `${atMost ? "до " : ""}${x} из 10`,
    water: "Воды нужно",
    w: { less: "меньше", "about the same": "столько же", more: "больше", unknown: "неизвестно" } as Record<RotationOption["water"], string>,
    base: "как сейчас",
    soil: "Азот в почву",
    adds: "может дать", none: "нет",
    unknown: "неизвестно",
    how: (period: string) => `Каждую культуру сеем в её лучший по заморозкам день — тот же, что в «Когда сеять». Число задаёт культура, у которой хороших лет меньше всего. NASA POWER, ${period}; срок роста (самый короткий) и вода — справочник FAO.`,
    moreAll: "Почему так, подробно",
    words: "Объяснить словами (пишет ИИ)",
    next: (crop: string | null) => (crop ? `Когда сеять: ${crop}` : "Когда сеять"),
  },
  {
    you: "Соңғы 3 жылда не ектіңіз?",
    advice: "Біздің кеңес",
    gain: (to: string, n: number, from: string, now: number) => `${to} үсікке дейін 10 жылдың ${n} жылында үлгереді, ${from} — ${now} жылында.`,
    waterUnknown: "Қазіргімен салыстырғанда қанша су керегін білмейміз.",
    same: (x: string) => `Барлық нұсқада ${x}`,
    allFallow: "Сүдігерден басқа кемінде бір дақыл таңдаңыз.",
    keep: "Ауыспалы егісті сол күйінде қалдырыңыз",
    keepWhy: "Ережелеріміз бойынша бір нәрсені жақсартып, ештеңені нашарлатпайтын ауыстыру жоқ. Өзгертпес бұрын агрономнан сұраңыз.",
    now: "Қазір",
    onYear: (i: number) => `${i}-жылы`,
    was: (c: string) => `қазір онда ${c}`,
    compare: "Салыстыру",
    frost: "Егуден жинауға дейін үсіксіз жылдар",
    outOf: (x: number, atMost: boolean) => `${atMost ? "≤ " : ""}${x}/10`,
    water: "Қажет су",
    w: { less: "азырақ", "about the same": "бірдей", more: "көбірек", unknown: "белгісіз" } as Record<RotationOption["water"], string>,
    base: "қазіргідей",
    soil: "Топыраққа азот",
    adds: "бере алады", none: "жоқ",
    unknown: "белгісіз",
    how: (period: string) => `Әр дақыл үсік бойынша ең жақсы күні егіледі — «Қашан егу» бөліміндегі күн. Санды жақсы жылдары ең аз дақыл анықтайды. NASA POWER, ${period}; өсу мерзімі (ең қысқасы) мен су — FAO анықтамалығы.`,
    moreAll: "Неге бұлай, толығырақ",
    words: "Сөзбен түсіндіру (ЖИ жазады)",
    next: (crop: string | null) => (crop ? `Қашан егу: ${crop}` : "Қашан егу"),
  },
);

interface Props {
  /** null while the place's data is loading or failed: the form stays, results wait. */
  series: PowerSeries | null;
  ffy: FrostFreeYear[];
  input: RotationInput;
  onChange: (next: RotationInput) => void;
  /** Opens "When to sow" for this crop (the advised one, if any). */
  onSowing: (cropId: string | null) => void;
}

/** A disclosure that builds its content only while it is open: closed details cost nothing on a phone. */
function Lazy({ title, children }: { title: string; children: () => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{title}</summary>
      {open && <div>{children()}</div>}
    </details>
  );
}

/** The crop with the fewest frost-free years sets the option's number; atMost when some crop has no growing days. */
function frostOf(o: RotationOption): { n: number; total: number; atMost: boolean } | null {
  const known = o.evaluation.fits.filter((f) => f.fitsYears !== null);
  if (!known.length) return null;
  return {
    n: Math.min(...known.map((f) => f.fitsYears!)),
    total: known[0]!.totalYears,
    atMost: o.evaluation.fits.some((f) => f.fitsYears === null && f.crop.group !== "fallow"),
  };
}

export function RotationSection({ series, ffy, input, onChange, onSowing }: Props) {
  const lang = useLang();
  const t = T[lang];
  const b = B[lang];
  const cn = (c: { id: string; name: string }) => cropName(lang, c);
  const { years, priority, days } = input;
  const setYears = (f: (ys: (string | null)[]) => (string | null)[]) => onChange({ ...input, years: f(years) });
  const period = ffy.length ? `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}` : "";
  const allFallow = years.every((y) => y === "fallow");
  const chosenKey = years.every((y) => y !== null) && !allFallow ? years.join(",") : null;
  const options = useMemo(() => (chosenKey && ffy.length ? buildOptions(chosenKey.split(","), priority, ffy, days) : null), [chosenKey, priority, ffy, days]);
  const pick = options ? pickSuggestion(options, priority) : null;
  const tip = pick === null ? null : options![pick]!;
  /** The next question is about the advised crop, when its growing days are known. */
  const sowCrop = tip?.change?.to.fitsYears != null ? tip.change.to.crop : null;
  const plain = PLAIN[lang];
  const cell = cellSizeKm(series?.lat ?? 0);
  const cellText = `${Math.round(cell.northSouth)} × ${Math.round(cell.eastWest)} ${lang === "en" ? "km" : "км"}`;
  const nameOf = (o: RotationOption) => (o.change ? `${cn(o.change.to.crop)} ${b.onYear(o.change.index + 1)}` : b.now);
  // Best frost number of the row gets the strong colour only when it really beats "now".
  const nowFrost = options ? frostOf(options[0]!) : null;

  const frostText = (o: RotationOption) => {
    const f = frostOf(o);
    return f ? b.outOf(outOf10(f.n, f.total), f.atMost) : b.unknown;
  };
  // Rows that differ come first; a row that is the same for all options takes one quiet line at the end.
  const sameFrost = options && options.length > 1 && options.every((o) => frostText(o) === frostText(options[0]!)) ? frostText(options[0]!) : null;
  const frostRows = options && (
    <tbody>
      <tr><th colSpan={options.length} scope="rowgroup">{b.frost}</th></tr>
      <tr>
        {options.map((o) => {
          const f = frostOf(o);
          const x = f ? outOf10(f.n, f.total) : 0;
          return (
            <td key={o.kind} data-good={(f && nowFrost && f.n > nowFrost.n) || undefined}>
              {f ? <><Dots n={x} small /><b>{b.outOf(x, f.atMost)}</b></> : b.unknown}
            </td>
          );
        })}
      </tr>
    </tbody>
  );

  return (
    <div className={ui.stack}>
      <section className={`${ui.card} ${ui.stack}`} aria-labelledby="rotations">
        <div>
          <h2 id="rotations" className={styles.q}>{b.you} <Hint term="rotation" /></h2>
        </div>
        <div className={styles.selects}>
          {years.map((v, i) => (
            <label key={i} className={styles.year}>
              <span>{t.year(i + 1)}</span>
              <select className={ui.select} value={v ?? ""} onChange={(e) => setYears((ys) => ys.map((y, j) => (j === i ? e.target.value || null : y)))}>
                <option value="">{t.chooseCrop}</option>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{cn(c)}</option>)}
              </select>
            </label>
          ))}
        </div>
      </section>

      {series && ffy.length === 0 && <p>{t.noYear}</p>}
      {series && !chosenKey && <p className={styles.prompt}>{allFallow ? b.allFallow : t.chooseEach}</p>}
      {options && (
        <>
          <section className={ui.card} aria-labelledby="tip" aria-live="polite">
            <p className={ui.eyebrow}>{b.advice}</p>
            <h3 id="tip" className={ui.answer}>{tip ? nameOf(tip) : b.keep}</h3>
            <p className={ui.sub}>
              {tip?.change
                ? [plain.howToTry(tip.change.index + 1, tip.change.to.crop, tip.change.from.crop),
                   tip.change.to.crop.group === "legume" ? `${plain.nitrogen(tip.change.to.crop)} ${plain.nitrogenMeans}` : null,
                   plain.water(tip.change.to.crop, tip.change.from.crop, tip.water),
tip.water === "unknown" ? b.waterUnknown : null,
                   tip.change.to.fitsYears !== null && tip.change.from.fitsYears !== null && tip.change.to.fitsYears !== tip.change.from.fitsYears
                     ? b.gain(cn(tip.change.to.crop), outOf10(tip.change.to.fitsYears, tip.change.to.totalYears), cn(tip.change.from.crop).toLowerCase(), outOf10(tip.change.from.fitsYears, tip.change.from.totalYears)) : null].filter(Boolean).join(" ")
                : b.keepWhy}
            </p>
          </section>

          <section aria-labelledby="compare">
            <h3 id="compare" className={styles.q}>{b.compare}</h3>
            <table className={styles.board} style={{ "--cols": options.length, "--tip": pick ?? -1 } as CSSProperties}>
              <thead>
                <tr>
                  {options.map((o) => (
                    <th key={o.kind} scope="col">
                      {o.change ? cn(o.change.to.crop) : b.now}
                      <small>{o.change ? b.onYear(o.change.index + 1) : years.map((id, k) => (k ? cn(CROP_BY_ID[id!]!).toLowerCase() : cn(CROP_BY_ID[id!]!))).join(", ")}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              {!sameFrost && frostRows}
              <tbody>
                <tr><th colSpan={options.length} scope="rowgroup">{b.water}</th></tr>
                <tr>
                  {options.map((o) => (
                    <td key={o.kind} data-good={(o.change && o.water === "less") || undefined} data-bad={(o.change && o.water === "more") || undefined}>
                      <b>{o.change ? b.w[o.water] : b.base}</b>
                    </td>
                  ))}
                </tr>
              </tbody>
              <tbody>
                <tr><th colSpan={options.length} scope="rowgroup">{b.soil}</th></tr>
                <tr>
                  {options.map((o) => (
                    <td key={o.kind} data-good={o.evaluation.legumes.length > 0 || undefined}>
                      <b>{o.evaluation.legumes.length ? b.adds : b.none}</b>
                    </td>
                  ))}
                </tr>
              </tbody>
              {sameFrost && (
                <tbody><tr><th colSpan={options.length} scope="rowgroup">{b.frost}: <b>{b.same(sameFrost)}</b></th></tr></tbody>
              )}
            </table>
          </section>

          <button type="button" className={`${ui.go} ${ui.wide}`} onClick={() => onSowing(sowCrop?.id ?? null)}>{b.next(sowCrop ? cn(sowCrop).toLowerCase() : null)}</button>

          <Lazy title={b.moreAll}>
            {() => (
              <div className={ui.stack}>
                <p>{b.how(period)}</p>
                {options.filter((o) => o.change).map((o) => (
                  <section key={o.kind}>
                    <h4 className={styles.optionName}>{nameOf(o)}</h4>
                    <OptionCard option={o} cellText={cellText} />
                  </section>
                ))}
                {/* The AI text only retells the facts above, so it is asked for only when the farmer opens it. */}
                {series && (
                  <Lazy title={b.words}>{() => <RotationSummary facts={buildFacts(options, period, placeLabel(lang, series.id, series.label), priority, lang, series.id)} />}</Lazy>
                )}
              </div>
            )}
          </Lazy>
        </>
      )}
    </div>
  );
}

function OptionCard({ option: o, cellText }: { option: RotationOption; cellText: string }) {
  const lang = useLang();
  const t = T[lang];
  const cn = (c: { id: string; name: string }) => cropName(lang, c);
  const ev = o.evaluation;
  const withPeriod = ev.fits.filter((f) => f.fitsYears !== null);
  const worst = withPeriod.length ? withPeriod.reduce((a, b) => (b.fitsYears! < a.fitsYears! || (b.fitsYears === a.fitsYears && (b.days ?? 0) > (a.days ?? 0)) ? b : a)) : null;
  const total = ev.fits[0]?.totalYears ?? 0;
  const unknownFit = [...new Set(ev.fits.filter((f) => f.fitsYears === null && f.crop.group !== "fallow").map((f) => cn(f.crop)))];
  const legume = ev.legumes.find((c) => c.nFixKgHa);
  const hasFallow = ev.crops.some((c) => c.group === "fallow");
  const to = o.change ? cn(o.change.to.crop) : "";
  const from = o.change ? cn(o.change.from.crop) : "";

  return (
    <article className={styles.card} aria-label={t.title[o.kind]}>
      <ol className={styles.sequence} aria-label={t.byYear}>
        {ev.crops.map((c, i) => {
          const changed = o.change?.index === i;
          return (
            <li key={i} className={changed ? styles.changed : undefined}>
              <span className={styles.yearNo}>{t.year(i + 1)}</span> {cn(c)}
              {changed && <span className={styles.changedTag}>{t.changed}</span>}
            </li>
          );
        })}
      </ol>

      <div className={styles.why}>
        <p>
          <strong>{t.why}</strong>
          {o.kind === "legume" && o.change && t.reasonLegume(to)}
          {o.kind === "water" && o.change && t.reasonWater(to, from, o.water === "less")}
          {o.kind === "season" && o.change && t.reasonSeason(to, from)}
          {o.kind === "family" && o.change && t.reasonFamily(to)}
        </p>
        <p className={ui.fine}>
          {o.kind === "legume" && t.ruleLegume}
          {o.kind === "water" && `${t.ruleWater}${o.legumesExcluded ? t.legumesLeftOut : ""}.`}
          {o.kind === "family" && `${t.ruleFamily}${o.legumesExcluded ? t.legumesLeftOut : ""}.${t.ruleFamilyEnd}`}
          {o.kind === "season" && `${t.ruleSeason}${o.legumesExcluded ? t.legumesLeftOut : ""}.`}
        </p>
      </div>

      <ul className={styles.fits}>
        {ev.fits.filter((f, i) => f.crop.group !== "fallow" && ev.fits.findIndex((g) => g.crop.id === f.crop.id) === i).map((f) => (
          <li key={f.crop.id}>
            <span>{cn(f.crop)}</span>
            <span>{f.fitsYears === null ? t.unknown : t.nOfYears(f.fitsYears, f.totalYears)}{f.days !== null && <>, {f.days} {t.days}</>}</span>
          </li>
        ))}
      </ul>

      <p className={styles.caveat}>
        {t.caveat}
      </p>

      <details className={styles.details}>
        <summary>{t.evidence}</summary>
        <ul>
          {ev.fits.filter((f, i) => f.crop.group !== "fallow" && ev.fits.findIndex((g) => g.crop.id === f.crop.id) === i).map((f) => (
            <li key={f.crop.id}>
              {cn(f.crop)}:{" "}
              {f.crop.growingDays ? <>{t.faoPeriod(range(f.crop.growingDays, t.days))} <Src tag="C1" />. </> : <>{t.noFaoPeriod} <Src tag="C1" />. </>}
              {f.days !== null && f.fitsYears !== null && <>{t.usingDays(f.days, f.daysSource === "farmer", f.fitsYears, f.totalYears)} </>}
              {f.crop.waterMm && <>{t.waterIrrigated(range(f.crop.waterMm, t.mm))} <Src tag="C1" />.</>}{" "}
              {f.crop.rootM && <>{t.rooting(range(f.crop.rootM, t.m))} <Src tag="C2" />.</>}
            </li>
          ))}
          {o.change?.to.crop.waterMm && o.change.from.crop.waterMm && <li>{t.waterHow(WATER_SAME_MM)}</li>}
          {legume && legume.nFixKgHa && (
            <li>
              {t.sask(cn(legume), legume.nFromAirPct ?? 0, range(legume.nFixKgHa, t.kgNha))} <Src tag="C3" />.
            </li>
          )}
        </ul>
      </details>

      <details className={styles.details}>
        <summary>{t.notKnow}</summary>
        <ul>
          <li>{t.nk1} <Src tag="C1" />.</li>
          <li>{t.nk2}</li>
          <li>{t.nk3}</li>
          {ev.waterMissing.length > 0 && <li>{t.nkWater([...new Set(ev.waterMissing.map(cn))].join(", "))}</li>}
          {unknownFit.length > 0 && <li>{t.nkDays(unknownFit.join(", "))}</li>}
          <li>{t.nk4}</li>
          {hasFallow && <li>{t.nkFallow}</li>}
          <li>{t.nkArea(cellText)}</li>
        </ul>
      </details>

      <details className={styles.details}>
        <summary>{t.ask}</summary>
        <ul>
          <li>{t.ask1}</li>
          <li>{t.ask2}</li>
          <li>{t.ask3}</li>
          <li>{t.ask4(o.change ? cn(o.change.to.crop) : null)}</li>
          <li>{t.ask5}</li>
        </ul>
      </details>
    </article>
  );
}

