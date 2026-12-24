/**
 * Plain-language summary of the rotation comparison, written by Gemini.
 *
 * Grounding rule: Gemini only rewrites facts the app has already computed and shows on the cards.
 * The facts go in as JSON; the answer is rejected if it contains any number that is not in that JSON,
 * a web link, or a source that is not in the facts' source list. The cards stay the source of truth.
 */
import { SOURCES, type SourceTag } from "@/lib/crops/crops";
import type { Priority, RotationOption } from "@/lib/crops/rotation";
import { cropName, OPTION_DISPLAY_TITLE, WATER_WORD, yearsRu, type Lang } from "@/lib/i18n/format";
import { cropCase, PLAIN } from "./plain";
import { erodedArableShare, KZ_DEGRADED_SHARE_2019, LAND_SOURCES, PLACE_REGION, REGION_LAND } from "@/lib/land/kz";

export interface OptionFacts {
  title: string;
  cropsByYear: string[];
  change: string | null;
  yearsEveryCropFitsBetweenFrosts: string;
  /** For an alternative: the new crop's and the replaced crop's own frost-free fit. */
  changedCropFit: string | null;
  faoWaterNeedVsCurrent: string | null;
  faoWaterNeedRanges: string[];
  includesNitrogenFixingLegume: boolean;
  unknowns: string[];
  /** Ready-made plain sentences (correct grammar, same facts as above) for the option line. */
  plain: { whatChanges: string; frost: string | null; water: string | null; nitrogen: string | null };
}

/**
 * The option the "Advice" line points to, chosen by a fixed team rule in code (pickSuggestion), not by the AI.
 * option is null when no alternative matches the farmer's priority.
 */
export interface SuggestionFacts {
  option: string | null;
  /** Plain reasons, already in the summary language, each backed by the option's own facts. */
  reasons: string[];
  /** Frost-free fit of the suggested option compared with the current rotation. */
  frostFitComparedWithNow: "more" | "same" | "fewer" | "unknown" | null;
  /** The rule, so the AI can say why this option and not another. */
  rule: string;
  /** True when the farmer's current rotation already has a legume (pea, lentil or chickpea). */
  currentHasLegume: boolean;
  /** Ready-made plain sentences for the advice line, in the order to use them. */
  plain: {
    priority: string;
    why: string[];
    nitrogenMeans: string | null;
    frost: string | null;
    howToTry: string | null;
    /** Said when the current rotation already has a legume; null otherwise. */
    alreadyLegume: string | null;
  };
  /** The limit to name in the last line: water figures when the priority is water, else the weather area. */
  mainLimit: string;
}

export interface SummaryFacts {
  /** Language the summary is written in. The facts' own labels are already in this language. */
  language: Lang;
  place: string;
  weatherPeriod: string;
  farmerPriority: string;
  options: OptionFacts[];
  suggestion?: SuggestionFacts;
  sources: { tag: string; title: string }[];
  limits: string[];
  /** Official region-wide land condition (thousand ha, as of 1 Nov 2022) for demo places; absent for a drawn field. */
  landCondition?: {
    region: string;
    asOf: string;
    erodedArableLandThousandHa: number;
    erodedArableShareOfArablePercent: number | null;
    slightlyErodedArableThousandHa: number;
    mediumAndStronglyErodedArableThousandHa: number;
    erodedFarmlandThousandHa: number;
    kazakhstanDegradedLandPercent2019: number;
  };
}

/** Land-condition facts for a demo place's region, or undefined. Same figures as the Season tab's land block. */
export function landFacts(placeId: string, lang: Lang): SummaryFacts["landCondition"] {
  const id = PLACE_REGION[placeId];
  if (!id) return undefined;
  const r = REGION_LAND[id];
  return {
    region: lang === "ru" ? r.nameRu : lang === "kk" ? r.nameKk : r.name,
    asOf: "2022-11-01",
    erodedArableLandThousandHa: r.erodedArable,
    erodedArableShareOfArablePercent: erodedArableShare(r),
    slightlyErodedArableThousandHa: r.erodedArableSlight,
    mediumAndStronglyErodedArableThousandHa: r.erodedArableStrong,
    erodedFarmlandThousandHa: r.erodedAgri,
    kazakhstanDegradedLandPercent2019: KZ_DEGRADED_SHARE_2019,
  };
}

/** Same short option titles as on the cards, so the summary and the cards name options the same way. */
const TITLE = OPTION_DISPLAY_TITLE;

/** Priority values stay English in both languages: the system prompt compares against these exact words. */
const PRIORITY: Record<Priority, string> = { soil: "Improve soil", water: "Save water" };

const W = {
  en: {
    change: (i: number, to: string, from: string) => `Year ${i}: ${from} → ${to}`,
    fits: (atMost: boolean, n: number, total: number, by: string) => `${atMost ? "at most " : ""}${n} of ${total} years, limited by ${by}`,
    nOf: (n: number, total: number) => `${n} of ${total} years`,
    unknown: "unknown",
    noPeriod: (n: string) => `No FAO growing period for ${n}`,
    noWater: (n: string) => `No FAO water value for ${n}`,
    mm: "mm",
    rsN: "can add nitrogen to the soil",
    rsWater: "needs less water than now",
    rsFit: (n: number, total: number, now: number) => `no frost from sowing to harvest in ${n} of ${total} years (now ${now} of ${total})`,
    ruleSoil: "Priority 'Improve soil': the option that can add nitrogen; if several, the one with the most years without frost.",
    ruleWater: "Priority 'Save water': the option that needs less water than now; if several, the one with the most years without frost.",
    ruleGain: "No option matches the priority; this one has more years without frost than now and does not need more water.",
    ruleNone: "No option matches the priority, so the advice is to keep the current rotation and check it with an agronomist.",
  },
  ru: {
    change: (i: number, to: string, from: string) => `Год ${i}: ${from} → ${to}`,
    fits: (atMost: boolean, n: number, total: number, by: string) => `${atMost ? "не более " : ""}${n} из ${total} ${yearsRu(total)}, ограничивает: ${by}`,
    nOf: (n: number, total: number) => `${n} из ${total} ${yearsRu(total)}`,
    unknown: "неизвестно",
    noPeriod: (n: string) => `Нет периода вегетации FAO для: ${n}`,
    noWater: (n: string) => `Нет значения FAO по воде для: ${n}`,
    mm: "мм",
    rsN: "может добавить азот в почву",
    rsWater: "нужно меньше воды, чем сейчас",
    rsFit: (n: number, total: number, now: number) => `заморозка от посева до уборки не было в ${n} из ${total} ${yearsRu(total)} (сейчас ${now} из ${total})`,
    ruleSoil: "Приоритет «Улучшить почву»: вариант, который может добавить азот; если таких несколько — тот, где больше лет без заморозка.",
    ruleWater: "Приоритет «Сэкономить воду»: вариант, которому нужно меньше воды, чем сейчас; если таких несколько — тот, где больше лет без заморозка.",
    ruleGain: "Под приоритет не подходит ни один вариант; у этого больше лет без заморозка, чем сейчас, и воды нужно не больше.",
    ruleNone: "Ни один вариант не подходит под приоритет, поэтому совет — оставить текущий севооборот и обсудить его с агрономом.",
  },
  kk: {
    change: (i: number, to: string, from: string) => `${i}-жыл: ${from} → ${to}`,
    fits: (atMost: boolean, n: number, total: number, by: string) => `${total} жылдың ${atMost ? "ең көбі " : ""}${n} жылында, шектейтін: ${by}`,
    nOf: (n: number, total: number) => `${total} жылдың ${n} жылында`,
    unknown: "белгісіз",
    noPeriod: (n: string) => `FAO өсу кезеңі жоқ: ${n}`,
    noWater: (n: string) => `FAO су мәні жоқ: ${n}`,
    mm: "мм",
    rsN: "топыраққа азот бере алады",
    rsWater: "қазіргіден су азырақ керек",
    rsFit: (n: number, total: number, now: number) => `${total} жылдың ${n} жылында егуден жинауға дейін үсік болмады (қазір ${total} жылдың ${now} жылында)`,
    ruleSoil: "«Топырақты жақсарту» басымдығы: топыраққа азот бере алатын нұсқа; бірнешеу болса — үсіксіз жылдары көбірек болғаны.",
    ruleWater: "«Суды үнемдеу» басымдығы: қазіргіден су азырақ керек нұсқа; бірнешеу болса — үсіксіз жылдары көбірек болғаны.",
    ruleGain: "Басымдыққа сай нұсқа жоқ; бұл нұсқаның үсіксіз жылдары қазіргіден көп және су көбірек керек емес.",
    ruleNone: "Басымдыққа сай нұсқа жоқ, сондықтан кеңес — қазіргі ауыспалы егісті қалдырып, агрономмен талқылау.",
  },
};

/** Plain sentences for one option, from the same numbers the card shows. */
function optionPlain(o: RotationOption, lang: Lang): OptionFacts["plain"] {
  const p = PLAIN[lang];
  const fy = fitYears(o);
  const whatChanges = o.change
    ? p.change(o.change.index + 1, o.change.to.crop, o.change.from.crop)
    : p.current(o.evaluation.crops.map((c) => cropCase(lang, c, "nom")));
  return {
    whatChanges,
    frost: fy ? p.frost(fy.n, fy.total) : null,
    water: o.change ? p.water(o.change.to.crop, o.change.from.crop, o.water) : null,
    nitrogen: o.change && o.change.to.crop.group === "legume" ? p.nitrogen(o.change.to.crop) : null,
  };
}

/** Years in which every crop of the option had no frost from sowing to harvest (the card's number), or null if unknown. */
function fitYears(o: RotationOption): { n: number; total: number } | null {
  const known = o.evaluation.fits.filter((f) => f.fitsYears !== null);
  if (!known.length || o.evaluation.fits.some((f) => f.fitsYears === null && f.crop.group !== "fallow")) return null;
  const worst = known.reduce((a, b) => (b.fitsYears! < a.fitsYears! ? b : a));
  return { n: worst.fitsYears!, total: worst.totalYears };
}

/** Fewest years without frost among the option's crops that have growing days (the number the table shows). */
function worstFit(o: RotationOption): number | null {
  const known = o.evaluation.fits.flatMap((f) => (f.fitsYears === null ? [] : [f.fitsYears]));
  return known.length ? Math.min(...known) : null;
}

/** Better than now on frost and not thirstier: advised even when it does not match the priority. */
function isGain(o: RotationOption, now: number | null): boolean {
  const n = worstFit(o);
  return o.kind !== "current" && n !== null && now !== null && n > now && (o.water === "less" || o.water === "about the same");
}

/**
 * Team rule for the summary's advice line (not an agronomic recommendation): among the alternatives, take the ones
 * that match the farmer's priority (soil: can add nitrogen; water: needs less water than now), then the one with the
 * most years without frost. If none matches, an option that is plainly better than now (more years without frost and
 * not more water) is taken, so the advice never says "keep it" next to a table that shows something better.
 * Returns the index into options, or null.
 */
export function pickSuggestion(options: RotationOption[], priority: Priority): number | null {
  // Soil: the change itself must put a legume in. An option that only keeps the farmer's own legume adds nothing for soil.
  const fits = (o: RotationOption) =>
    o.kind !== "current" && (priority === "soil" ? o.change?.to.crop.group === "legume" : o.water === "less");
  let best: number | null = null;
  options.forEach((o, i) => {
    if (!fits(o)) return;
    if (best === null || (fitYears(o)?.n ?? -1) > (fitYears(options[best]!)?.n ?? -1)) best = i;
  });
  if (best !== null) return best;
  const now = worstFit(options[0]!);
  const total = options[0]!.evaluation.fits[0]?.totalYears ?? 0;
  // When the present crops are caught by frost in most years, any clear way out is worth showing, even if the water
  // need of the new crop is not known or higher (the text says so).
  const failing = now !== null && now < total / 2;
  options.forEach((o, i) => {
    if (!(failing ? o.kind !== "current" && (worstFit(o) ?? -1) > now! : isGain(o, now))) return;
    if (best === null || worstFit(o)! > worstFit(options[best]!)!) best = i;
  });
  return best;
}

/** Builds the facts from the same option objects the cards render. */
export function buildFacts(
  options: RotationOption[],
  period: string,
  place: string,
  priority: Priority,
  lang: Lang = "en",
  placeId = "",
): SummaryFacts {
  const w = W[lang];
  const cn = (c: { id: string; name: string }) => cropName(lang, c);
  return {
    language: lang,
    place,
    weatherPeriod: period,
    farmerPriority: PRIORITY[priority],
    options: options.map((o) => {
      const ev = o.evaluation;
      const known = ev.fits.filter((f) => f.fitsYears !== null);
      const worst = known.length ? known.reduce((a, b) => (b.fitsYears! < a.fitsYears! ? b : a)) : null;
      const unknownFit = [...new Set(ev.fits.filter((f) => f.fitsYears === null && f.crop.group !== "fallow").map((f) => cn(f.crop)))];
      // Water ranges only for the swapped pair, so the summary does not repeat crops that stay the same.
      const crops = o.change ? [o.change.to.crop, o.change.from.crop].filter((c) => c.waterMm) : [];
      return {
        title: TITLE[lang][o.kind],
        cropsByYear: ev.crops.map(cn),
        change: o.change ? w.change(o.change.index + 1, cn(o.change.to.crop), cn(o.change.from.crop)) : null,
        yearsEveryCropFitsBetweenFrosts: worst ? w.fits(unknownFit.length > 0, worst.fitsYears!, worst.totalYears, cn(worst.crop)) : w.unknown,
        changedCropFit: o.change
          ? [o.change.to, o.change.from]
              .map((f) => `${cn(f.crop)} ${f.fitsYears === null ? w.unknown : w.nOf(f.fitsYears, f.totalYears)}`)
              .join(", ")
          : null,
        faoWaterNeedVsCurrent: o.kind === "current" ? null : WATER_WORD[lang][o.water],
        faoWaterNeedRanges: crops.map((c) => `${cn(c)} ${c.waterMm![0]}-${c.waterMm![1]} ${w.mm}`),
        includesNitrogenFixingLegume: ev.legumes.length > 0,
        plain: optionPlain(o, lang),
        unknowns: [
          ...unknownFit.map(w.noPeriod),
          ...[...new Set(ev.waterMissing.map(cn))].map(w.noWater),
        ],
      };
    }),
    suggestion: (() => {
      const i = pickSuggestion(options, priority);
      const matches = i !== null && (priority === "soil" ? options[i]!.change?.to.crop.group === "legume" : options[i]!.water === "less");
      const rule = i === null ? w.ruleNone : !matches ? w.ruleGain : priority === "soil" ? w.ruleSoil : w.ruleWater;
      const p = PLAIN[lang];
      const limits = buildFixedParts(lang).limits;
      const mainLimit = priority === "water" ? limits[1]! : limits[0]!;
      const curLegumes = options.find((x) => x.kind === "current")?.evaluation.legumes ?? [];
      const currentHasLegume = curLegumes.length > 0;
      const alreadyLegume = currentHasLegume ? p.alreadyLegume(curLegumes[0]!) : null;
      if (i === null)
        return {
          option: null, reasons: [], frostFitComparedWithNow: null, rule, mainLimit, currentHasLegume,
          plain: { priority: p.priority[priority], why: [], nitrogenMeans: null, frost: null, howToTry: null, alreadyLegume },
        };
      const o = options[i]!;
      const cur = options.find((x) => x.kind === "current");
      const a = fitYears(o);
      const b = cur ? fitYears(cur) : null;
      const reasons = [
        ...(o.evaluation.legumes.length > 0 ? [w.rsN] : []),
        ...(o.water === "less" ? [w.rsWater] : []),
        ...(a && b ? [w.rsFit(a.n, a.total, b.n)] : []),
      ];
      const cmp = a && b ? (a.n > b.n ? "more" : a.n === b.n ? "same" : "fewer") : "unknown";
      const op = optionPlain(o, lang);
      // The reason that matches the priority comes first.
      const why = (priority === "water" ? [op.water, op.nitrogen] : [op.nitrogen, op.water]).filter((x): x is string => !!x);
      return {
        option: TITLE[lang][o.kind],
        reasons,
        frostFitComparedWithNow: cmp,
        rule,
        mainLimit,
        currentHasLegume,
        plain: {
          priority: p.priority[priority],
          why,
          nitrogenMeans: o.change?.to.crop.group === "legume" ? p.nitrogenMeans : null,
          frost: cmp === "unknown" ? null : (p.frostCompare as Record<string, string>)[cmp] ?? null,
          howToTry: o.change ? p.howToTry(o.change.index + 1, o.change.to.crop, o.change.from.crop) : null,
          alreadyLegume,
        },
      };
    })(),
    ...buildFixedParts(lang),
    ...(landFacts(placeId, lang) ? { landCondition: landFacts(placeId, lang) } : {}),
  };
}

/** The only sources the summary may cite, and the stated limits. The server always uses these, not the client's. */
export function buildFixedParts(lang: Lang = "en"): Pick<SummaryFacts, "sources" | "limits"> {
  return {
    // Source tags stay the same in both languages; the checker matches them exactly.
    sources: [
      { tag: "NASA POWER", title: "NASA POWER daily minimum air temperature at 2 m (frost years)" },
      ...(["C1", "C3"] as SourceTag[]).map((t) => ({ tag: t, title: SOURCES[t].title })),
      { tag: "L1", title: LAND_SOURCES.L1.title },
      { tag: "L2", title: LAND_SOURCES.L2.title },
    ],
    limits:
      lang === "kk"
        ? [
            "Ауа райы деректері сіздің бір алқабыңызды емес, үлкен аумақты сипаттайды.",
            "Су қажеттілігі — суармалы алқаптарға арналған шамамен алынған әлемдік анықтамалық мәндер, жергілікті сандар емес.",
            "Топырақ түрі, зиянкестер, бағалар және өнімділік туралы деректер жоқ.",
          ]
        : lang === "ru"
        ? [
            "Погодные данные описывают большую территорию, а не одно ваше поле.",
            "Потребность в воде — грубые мировые справочные значения для поливаемых полей, а не местные цифры.",
            "Нет данных о типе почвы, вредителях, ценах и урожайности.",
          ]
        : [
            "The weather data covers a wide area, not your one field.",
            "Water needs are rough world guide values for watered fields, not local numbers.",
            "No data on soil type, pests, prices or yields.",
          ],
  };
}

/** Extra system-prompt rules for a Russian answer. The English rules above still apply to content and format. */
export const RUSSIAN_RULES = `

Russian output:
- Write the whole answer in plain, warm, simple Russian, as for a neighbour who never studied agronomy: short sentences, everyday words, "вы". Ignore the "plain English" rule above; every other rule still applies.
- Line starts: "Коротко:", then the option lines starting with "- ", then "Совет:", then (if land facts exist) "Земли в области:", then "Перед решением:". No empty lines.
- The ready-made sentences in "plain" already have correct Russian cases; keep their case endings when you use them.
- Put an option title inside a sentence in «ёлочки». Never use arrows (→) or "год 2"; say "на 2-й год".
- Region in the right case: "в Костанайской области". Never "в месте Костанай"; say "у вас" or "под Костанаем".
- Write decimal numbers with a comma, same digits as in the JSON (93.5 → 93,5), and write "тыс. га" (not "тысяч гектаров"). Say "пашня, которую повредили ветер и вода", not "эродированная".
- Never write "вегетация", "FAO", "азотфиксатор", "медиана", "бобовая культура".
- Source tags stay exactly as in the JSON, in Latin letters, in square brackets, for example [NASA POWER, C1]. Never translate them.
- Example of the style only. N, M, K stand for numbers and <А>, <Б>, <В> for crops from the JSON; never copy these crops or numbers, take yours from the JSON:
Коротко: мы посмотрели погоду у вас с 1981 по 2025 год и проверили, хватает ли культурам тёплых дней без заморозков.
- Как сейчас: сейчас у вас <А>, потом <А>, потом <Б>. Заморозка от посева до уборки не было в N из M лет. [NASA POWER]
- <название варианта>: на 2-й год вместо <А> — <В>. <В> может добавить азот в почву. Заморозка от посева до уборки не было в K из M лет. [NASA POWER, C1, C3]
Совет: вам важна почва. Сначала присмотритесь к варианту с культурой <В>. Азот — это питание для следующей культуры. Попробуйте на одном поле: на 2-й год посейте <В> вместо <А>.
Перед решением: поговорите с агрономом. Погода здесь — по большой округе, а не по вашему полю.`;

export const KAZAKH_RULES = `

Kazakh output:
- Write the whole answer in plain, warm, simple Kazakh (Cyrillic), as for a neighbour who never studied agronomy: short sentences, everyday words, "сіз". Ignore the "plain English" rule above; every other rule still applies.
- Line starts: "Қысқаша:", then the option lines starting with "- ", then "Кеңес:", then (if land facts exist) "Облыстағы жерлер:", then "Шешім алдында:". No empty lines.
- The ready-made sentences in "plain" already have correct Kazakh case endings; keep them when you use them.
- Never use arrows (→). Use "сондықтан" only after the farmer's priority. Never use "себебі" between two reasons: write each reason as its own sentence.
- Spelling: "көктемгі үсік" (spring frost), "өткен жылдардағы", "сіздің жеріңіздегі". Crop names always lower case inside a sentence.
- Write decimal numbers with a comma, same digits as in the JSON (93.5 → 93,5). Say "желден және судан бүлінген егістік жер", not "эрозияға ұшыраған".
- Never write "вегетация", "FAO", "медиана".
- Source tags stay exactly as in the JSON, in Latin letters, in square brackets, for example [NASA POWER, C1]. Never translate them.
- Example of the style only. N, M, K stand for numbers and <А>, <Б>, <В> for crops from the JSON; never copy these crops or numbers, take yours from the JSON:
Қысқаша: біз сіздің жеріңіздегі 1981–2025 жылдардағы ауа райын қарап, дақылдарға үсіксіз жылы күндер жете ме, соны тексердік.
- Қазіргідей: қазір сізде <А>, содан кейін <А>, содан кейін <Б>. M жылдың N жылында егуден жинауға дейін үсік болмады. [NASA POWER]
- <нұсқа атауы>: 2-жылы <А> орнына <В> егіледі. <В> топыраққа азот бере алады. M жылдың K жылында егуден жинауға дейін үсік болмады. [NASA POWER, C1, C3]
Кеңес: сізге топырақ маңызды, сондықтан алдымен <В> нұсқасын қарап көріңіз. Азот — келесі дақылға қорек. Бір алқапта сынап көріңіз: 2-жылы <А> орнына <В> егіңіз.
Шешім алдында: агрономмен сөйлесіңіз. Мұндағы ауа райы сіздің алқабыңыз бойынша емес, үлкен аумақ бойынша.`;

export const SYSTEM_PROMPT = `You write a short, friendly summary for a farmer in northern Kazakhstan who has no technical background. The farmer chose their current crop rotation (which crop is on the field in each year) and what matters most to them. The app compared it with up to 2 other options using past weather at their place. Your job: say simply what was checked, what each option is and what it means for the farmer, and give one simple piece of advice with how to try it.

Truth rules (most important):
- Use only the facts in the JSON. Do not add facts, numbers, crops, dates, yields, harvest amounts, prices, profit, or anything else that is not in the JSON.
- Every number you write must appear in the JSON exactly as written there (a decimal comma instead of a point is fine). Do not calculate, round, add up, or convert numbers. No percentages.
- The JSON has ready-made plain sentences in "plain" fields. They are correct and grammatical. Build your lines from them: you may join them and shorten them, but do not change their meaning or what is compared with what.
- Crops: write only crops that appear in the JSON for that option. The examples in these instructions use placeholders like <new crop>, <А>, <В>; never copy a crop from an example.
- The advice comes only from "suggestion" in the JSON. Each reason is its own short sentence: never join two reasons with "because" or "so" as if one caused the other. Never promise a bigger harvest or more money. Use soft words such as "look at first", "could", "try it on one field".

What to write, in this order, with no empty lines:
1. A line starting "In short:" with one or two sentences in everyday words: we looked at the past weather here (say the years as "from 1981 to 2025" using "weatherPeriod") and checked whether the crops had enough warm days without frost.
2. One line per option, starting with "- ", the option title from the JSON and a colon. Then that option's "plain.whatChanges", then "plain.nitrogen" and "plain.water" if they are not null, then "plain.frost". At most 3 short sentences. Never write mm ranges, arrows (→) or the raw "change" text.
3. A line starting "Advice:". If "suggestion.option" is not null: start with "suggestion.plain.priority", say to look first at that option (name it by the new crop it puts in, taken from that option's "change"), give the first reason from "suggestion.plain.why", add "suggestion.plain.nitrogenMeans" if not null, add "suggestion.plain.frost" only if "frostFitComparedWithNow" is "fewer", and end with "suggestion.plain.howToTry". No source bracket on this line. If "suggestion.option" is null: start with "suggestion.plain.priority", then "suggestion.plain.alreadyLegume" if it is not null, then say none of the other options fits the priority better, so keeping the current crops is fine, and to check with an agronomist. Never recommend a crop the suggestion does not name. At most 4 short sentences, for example: "You want better soil. Look first at the <new crop> option. <New crop> can add nitrogen to the soil. Try it on one field: …"
4. If the JSON has "landCondition": one short line starting "Land in this region:" saying how much farmland in the region was damaged by wind and water (eroded arable land in thousand ha, or its share if not null), that it is for the whole region, not your field, with the tag [L1].
5. A last line starting "Before you decide:" that says to talk to an agronomist and names "suggestion.mainLimit" in simple words.

Style:
- Very plain English, as for a neighbour who never studied agronomy. Sentences under 15 words. Talk to the farmer as "you"; the crop is the subject of sentences about water and nitrogen.
- Never use "rotation index", "vegetation period", "FAO", "legume", "nitrogen-fixing", "parameter" or "median" outside option titles.
- Crop names in lower case inside a sentence. Numbers as digits, like "41 of 45 years".
- Sources: exactly one bracket at the very end of each option line with the tags you used, from the JSON "sources" list only, for example [NASA POWER, C1]. Square brackets are only for these tags. Never name any other source, website, study or organisation. Never write a web link.
- At most 160 words in total. No headings, no bold, no other markdown.`;

export function userPrompt(facts: SummaryFacts): string {
  return `Facts (JSON):\n${JSON.stringify(facts, null, 2)}`;
}

/**
 * Small clean-ups the model gets wrong now and then: the same source bracket written twice on a line
 * ("… [NASA POWER, C1]. [NASA POWER, C1]") and a space before a full stop. Changes no words or numbers.
 */
export function tidySummary(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line
        .replace(/(\[[^\]]+\])(\.?)(?:\s*\1(\.?))+/g, (_m, tag: string, p1: string, p2: string) => tag + (p1 || p2))
        .replace(/\s+\./g, ".")
        // The advice line carries no source bracket (its facts are on the option lines above).
        .replace(/^((?:Advice|Совет|Кеңес)\s*:.*?)\s*\[[^\]]+\]\s*$/, "$1"),
    )
    .join("\n");
}

const NUMBER = /\d+(?:[.,]\d+)?/g;

/** Joins digit groups written with a space ("1 000", common in Russian) back into one number before checking. */
export function joinDigitGroups(text: string): string {
  return text.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, "$1");
}

/** Returns a list of problems; empty means the summary passed. */
export function checkSummary(rawText: string, facts: SummaryFacts): string[] {
  const text = joinDigitGroups(rawText);
  const problems: string[] = [];
  const allowed = new Set((JSON.stringify(facts).match(NUMBER) ?? []).map((n) => n.replace(",", ".")));
  const extra = [...new Set((text.match(NUMBER) ?? []).map((n) => n.replace(",", ".")).filter((n) => !allowed.has(n)))];
  if (extra.length) problems.push(`numbers not in the facts: ${extra.join(", ")}`);
  if (/https?:\/\/|www\./i.test(text)) problems.push("contains a web link");
  const tags = new Set(facts.sources.map((s) => s.tag));
  // "[C1, C3]" and "[C1; NASA POWER]" cite several sources at once.
  const cited = [...text.matchAll(/\[([^\]]+)\]/g)].flatMap((m) => m[1]!.split(/[,;]/).map((t) => t.trim()));
  const unknown = cited.filter((t) => !tags.has(t));
  if (unknown.length) problems.push(`cites unknown sources: ${unknown.join(", ")}`);
  if (!text.trim()) problems.push("empty");
  return problems;
}

/** Light shape check for the request body on the server. */
export function isSummaryFacts(x: unknown): x is SummaryFacts {
  const f = x as Partial<SummaryFacts> | null;
  return (
    !!f && typeof f.place === "string" && typeof f.weatherPeriod === "string" && typeof f.farmerPriority === "string" &&
    Array.isArray(f.options) && f.options.length >= 1 && f.options.length <= 5 &&
    Array.isArray(f.sources) && Array.isArray(f.limits)
  );
}
