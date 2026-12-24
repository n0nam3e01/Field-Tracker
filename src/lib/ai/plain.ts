/**
 * Ready-made plain sentences for the AI summary, built in code with correct grammar (Russian and Kazakh cases),
 * so the model only has to join them. Every sentence restates a fact the cards already show; nothing new is added.
 */
import { yearsRu, type Lang } from "@/lib/i18n/format";

type Forms = { nom: string; gen: string; dat: string; abl?: string };

/** Crop names in the cases the sentences need. English uses the same word everywhere. */
const RU: Record<string, Forms> = {
  wheat: { nom: "яровая пшеница", gen: "яровой пшеницы", dat: "яровой пшенице" },
  barley: { nom: "ячмень", gen: "ячменя", dat: "ячменю" },
  oats: { nom: "овёс", gen: "овса", dat: "овсу" },
  millet: { nom: "просо", gen: "проса", dat: "просу" },
  flax: { nom: "лён", gen: "льна", dat: "льну" },
  rapeseed: { nom: "рапс", gen: "рапса", dat: "рапсу" },
  sunflower: { nom: "подсолнечник", gen: "подсолнечника", dat: "подсолнечнику" },
  pea: { nom: "горох", gen: "гороха", dat: "гороху" },
  lentil: { nom: "чечевица", gen: "чечевицы", dat: "чечевице" },
  chickpea: { nom: "нут", gen: "нута", dat: "нуту" },
  fallow: { nom: "пар", gen: "пара", dat: "пару" },
};
const KK: Record<string, Forms> = {
  wheat: { nom: "жаздық бидай", gen: "жаздық бидайдың", dat: "жаздық бидайға", abl: "жаздық бидайдан" },
  barley: { nom: "арпа", gen: "арпаның", dat: "арпаға", abl: "арпадан" },
  oats: { nom: "сұлы", gen: "сұлының", dat: "сұлыға", abl: "сұлыдан" },
  millet: { nom: "тары", gen: "тарының", dat: "тарыға", abl: "тарыдан" },
  flax: { nom: "зығыр", gen: "зығырдың", dat: "зығырға", abl: "зығырдан" },
  rapeseed: { nom: "рапс", gen: "рапстың", dat: "рапсқа", abl: "рапстан" },
  sunflower: { nom: "күнбағыс", gen: "күнбағыстың", dat: "күнбағысқа", abl: "күнбағыстан" },
  pea: { nom: "бұршақ", gen: "бұршақтың", dat: "бұршаққа", abl: "бұршақтан" },
  lentil: { nom: "жасымық", gen: "жасымықтың", dat: "жасымыққа", abl: "жасымықтан" },
  chickpea: { nom: "ноқат", gen: "ноқаттың", dat: "ноқатқа", abl: "ноқаттан" },
  fallow: { nom: "сүдігер", gen: "сүдігердің", dat: "сүдігерге", abl: "сүдігерден" },
};

/** The crop in a case; falls back to the English name (lower case) for a crop missing from the tables. */
export function cropCase(lang: Lang, crop: { id: string; name: string }, c: keyof Forms): string {
  const t = lang === "ru" ? RU : lang === "kk" ? KK : null;
  return t?.[crop.id]?.[c] ?? t?.[crop.id]?.nom ?? crop.name.toLowerCase();
}

type Crop = { id: string; name: string };
type WaterWord = "less" | "about the same" | "more" | "unknown";

/** Sentence builders per language. */
export const PLAIN = {
  en: {
    current: (crops: string[]) => `You now grow ${crops.join(", then ")}.`,
    change: (year: number, to: Crop, from: Crop) => `In year ${year}, ${cropCase("en", to, "nom")} goes in instead of ${cropCase("en", from, "nom")}.`,
    frost: (n: number, total: number) => `No frost from sowing to harvest in ${n} of ${total} years.`,
    water: (to: Crop, from: Crop, w: WaterWord) =>
      w === "less" ? `${cap(cropCase("en", to, "nom"))} needs less water than ${cropCase("en", from, "nom")}.`
      : w === "more" ? `${cap(cropCase("en", to, "nom"))} needs more water than ${cropCase("en", from, "nom")}.`
      : w === "about the same" ? `${cap(cropCase("en", to, "nom"))} needs about the same water as ${cropCase("en", from, "nom")}.`
      : null,
    nitrogen: (to: Crop) => `${cap(cropCase("en", to, "nom"))} can add nitrogen to the soil.`,
    nitrogenMeans: "Nitrogen is food for the next crop on that field.",
    alreadyLegume: (c: Crop) => `You already grow ${cropCase("en", c, "nom")}, which can add nitrogen to the soil.`,
    priority: { soil: "You want better soil.", water: "You want to save water." },
    howToTry: (year: number, to: Crop, from: Crop) => `Try it on one field: in year ${year}, sow ${cropCase("en", to, "nom")} instead of ${cropCase("en", from, "nom")}.`,
    frostCompare: { more: "Frost got in the way less often than now.", same: "Frost got in the way as often as now.", fewer: "Frost got in the way a little more often than now." },
  },
  ru: {
    current: (crops: string[]) => `Сейчас у вас ${crops.join(", потом ")}.`,
    change: (year: number, to: Crop, from: Crop) => `На ${year}-й год вместо ${cropCase("ru", from, "gen")} — ${cropCase("ru", to, "nom")}.`,
    frost: (n: number, total: number) => `Заморозка от посева до уборки не было в ${n} из ${total} ${yearsRu(total)}.`,
    water: (to: Crop, from: Crop, w: WaterWord) =>
      w === "less" ? `${cap(cropCase("ru", to, "dat"))} нужно меньше воды, чем ${cropCase("ru", from, "dat")}.`
      : w === "more" ? `${cap(cropCase("ru", to, "dat"))} нужно больше воды, чем ${cropCase("ru", from, "dat")}.`
      : w === "about the same" ? `${cap(cropCase("ru", to, "dat"))} нужно примерно столько же воды, сколько ${cropCase("ru", from, "dat")}.`
      : null,
    nitrogen: (to: Crop) => `${cap(cropCase("ru", to, "nom"))} может добавить азот в почву.`,
    nitrogenMeans: "Азот — это питание для следующей культуры на этом поле.",
    alreadyLegume: (c: Crop) => `У вас уже есть ${cropCase("ru", c, "nom")}. Эта культура может добавить азот в почву.`,
    priority: { soil: "Вам важна почва.", water: "Вам важно сэкономить воду." },
    howToTry: (year: number, to: Crop, from: Crop) => `Попробуйте на одном поле: на ${year}-й год посейте ${cropCase("ru", to, "nom")} вместо ${cropCase("ru", from, "gen")}.`,
    frostCompare: { more: "Заморозки мешали реже, чем сейчас.", same: "Заморозки мешали так же часто, как сейчас.", fewer: "Заморозки мешали чуть чаще, чем сейчас." },
  },
  kk: {
    current: (crops: string[]) => `Қазір сізде ${crops.join(", содан кейін ")}.`,
    change: (year: number, to: Crop, from: Crop) => `${year}-жылы ${cropCase("kk", from, "gen")} орнына ${cropCase("kk", to, "nom")} егіледі.`,
    frost: (n: number, total: number) => `${total} жылдың ${n} жылында егуден жинауға дейін үсік болмады.`,
    water: (to: Crop, from: Crop, w: WaterWord) =>
      w === "less" ? `${cap(cropCase("kk", to, "dat"))} ${cropCase("kk", from, "abl")} су азырақ керек.`
      : w === "more" ? `${cap(cropCase("kk", to, "dat"))} ${cropCase("kk", from, "abl")} су көбірек керек.`
      : w === "about the same" ? `${cap(cropCase("kk", to, "nom"))} мен ${cropCase("kk", from, "nom")} дақылдарына су шамамен бірдей керек.`
      : null,
    nitrogen: (to: Crop) => `${cap(cropCase("kk", to, "nom"))} топыраққа азот бере алады.`,
    nitrogenMeans: "Азот — сол алқаптағы келесі дақылға қорек.",
    alreadyLegume: (c: Crop) => `Сізде қазір ${cropCase("kk", c, "nom")} бар, ол топыраққа азот бере алады.`,
    priority: { soil: "Сізге топырақ маңызды.", water: "Сізге суды үнемдеу маңызды." },
    howToTry: (year: number, to: Crop, from: Crop) => `Бір алқапта сынап көріңіз: ${year}-жылы ${cropCase("kk", from, "gen")} орнына ${cropCase("kk", to, "nom")} егіңіз.`,
    frostCompare: { more: "Үсік қазіргіден сирек кедергі болды.", same: "Үсік қазіргідей жиі кедергі болды.", fewer: "Үсік қазіргіден сәл жиірек кедергі болды." },
  },
};

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
