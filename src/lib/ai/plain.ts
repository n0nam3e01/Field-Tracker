/**
 * Ready-made plain sentences about the options, built in code with correct grammar (Russian and Kazakh cases).
 * The page shows them and the AI summary may only join and shorten them, so both always say the same thing.
 */
import { outOf10, plural, type Lang } from "@/lib/i18n/format";
import type { CropFit, Goal, NextOption, NextPlan, WaterWord } from "@/lib/crops/rotation";

type Forms = { nom: string; gen: string; dat: string; abl?: string };
type Crop = { id: string; name: string; family?: string; nFixKgHa?: readonly [number, number] | null };

const EN: Record<string, string> = { rapeseed: "canola", maize: "maize", alfalfa: "alfalfa", fallow: "fallow" };

/** Crop names in the cases the sentences need. English uses the same word everywhere. */
const RU: Record<string, Forms> = {
  wheat: { nom: "яровая пшеница", gen: "яровой пшеницы", dat: "яровой пшенице" },
  barley: { nom: "ячмень", gen: "ячменя", dat: "ячменю" },
  oats: { nom: "овёс", gen: "овса", dat: "овсу" },
  triticale: { nom: "тритикале", gen: "тритикале", dat: "тритикале" },
  buckwheat: { nom: "гречиха", gen: "гречихи", dat: "гречихе" },
  millet: { nom: "просо", gen: "проса", dat: "просу" },
  sorghum: { nom: "сорго", gen: "сорго", dat: "сорго" },
  maize: { nom: "кукуруза", gen: "кукурузы", dat: "кукурузе" },
  flax: { nom: "лён", gen: "льна", dat: "льну" },
  rapeseed: { nom: "рапс", gen: "рапса", dat: "рапсу" },
  sunflower: { nom: "подсолнечник", gen: "подсолнечника", dat: "подсолнечнику" },
  mustard: { nom: "горчица", gen: "горчицы", dat: "горчице" },
  safflower: { nom: "сафлор", gen: "сафлора", dat: "сафлору" },
  pea: { nom: "горох", gen: "гороха", dat: "гороху" },
  lentil: { nom: "чечевица", gen: "чечевицы", dat: "чечевице" },
  chickpea: { nom: "нут", gen: "нута", dat: "нуту" },
  faba: { nom: "кормовые бобы", gen: "кормовых бобов", dat: "кормовым бобам" },
  bean: { nom: "фасоль", gen: "фасоли", dat: "фасоли" },
  soybean: { nom: "соя", gen: "сои", dat: "сое" },
  alfalfa: { nom: "люцерна", gen: "люцерны", dat: "люцерне" },
  potato: { nom: "картофель", gen: "картофеля", dat: "картофелю" },
  sugarbeet: { nom: "сахарная свёкла", gen: "сахарной свёклы", dat: "сахарной свёкле" },
  fallow: { nom: "пар", gen: "пара", dat: "пару" },
};
const KK: Record<string, Forms> = {
  wheat: { nom: "жаздық бидай", gen: "жаздық бидайдың", dat: "жаздық бидайға", abl: "жаздық бидайдан" },
  barley: { nom: "арпа", gen: "арпаның", dat: "арпаға", abl: "арпадан" },
  oats: { nom: "сұлы", gen: "сұлының", dat: "сұлыға", abl: "сұлыдан" },
  triticale: { nom: "тритикале", gen: "тритикаленің", dat: "тритикалеге", abl: "тритикаледен" },
  buckwheat: { nom: "қарақұмық", gen: "қарақұмықтың", dat: "қарақұмыққа", abl: "қарақұмықтан" },
  millet: { nom: "тары", gen: "тарының", dat: "тарыға", abl: "тарыдан" },
  sorghum: { nom: "қонақжүгері", gen: "қонақжүгерінің", dat: "қонақжүгеріге", abl: "қонақжүгеріден" },
  maize: { nom: "жүгері", gen: "жүгерінің", dat: "жүгеріге", abl: "жүгеріден" },
  flax: { nom: "зығыр", gen: "зығырдың", dat: "зығырға", abl: "зығырдан" },
  rapeseed: { nom: "рапс", gen: "рапстың", dat: "рапсқа", abl: "рапстан" },
  sunflower: { nom: "күнбағыс", gen: "күнбағыстың", dat: "күнбағысқа", abl: "күнбағыстан" },
  mustard: { nom: "қыша", gen: "қышаның", dat: "қышаға", abl: "қышадан" },
  safflower: { nom: "мақсары", gen: "мақсарының", dat: "мақсарыға", abl: "мақсарыдан" },
  pea: { nom: "бұршақ", gen: "бұршақтың", dat: "бұршаққа", abl: "бұршақтан" },
  lentil: { nom: "жасымық", gen: "жасымықтың", dat: "жасымыққа", abl: "жасымықтан" },
  chickpea: { nom: "ноқат", gen: "ноқаттың", dat: "ноқатқа", abl: "ноқаттан" },
  faba: { nom: "ат бұршақ", gen: "ат бұршақтың", dat: "ат бұршаққа", abl: "ат бұршақтан" },
  bean: { nom: "үрме бұршақ", gen: "үрме бұршақтың", dat: "үрме бұршаққа", abl: "үрме бұршақтан" },
  soybean: { nom: "соя", gen: "сояның", dat: "сояға", abl: "соядан" },
  alfalfa: { nom: "жоңышқа", gen: "жоңышқаның", dat: "жоңышқаға", abl: "жоңышқадан" },
  potato: { nom: "картоп", gen: "картоптың", dat: "картопқа", abl: "картоптан" },
  sugarbeet: { nom: "қант қызылшасы", gen: "қант қызылшасының", dat: "қант қызылшасына", abl: "қант қызылшасынан" },
  fallow: { nom: "сүрі жер", gen: "сүрі жердің", dat: "сүрі жерге", abl: "сүрі жерден" },
};

/** The crop in a case; falls back to the English name (lower case) for a crop missing from the tables. */
export function cropCase(lang: Lang, crop: Crop, c: keyof Forms): string {
  if (lang === "en") return EN[crop.id] ?? crop.name.toLowerCase();
  const t = (lang === "ru" ? RU : KK)[crop.id];
  return t?.[c] ?? t?.nom ?? crop.name.toLowerCase();
}

/** Russian feminine names change after "sow" / "take"; the rest keep their first form. */
const RU_ACC: Record<string, string> = { wheat: "яровую пшеницу", buckwheat: "гречиху", lentil: "чечевицу" };
const acc = (c: Crop) => RU_ACC[c.id] ?? cropCase("ru", c, "nom");

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Sentences per language. What each claim rests on: cereal diseases and the break: C6; nitrogen: C3;
 * buckwheat in heat and frost: C5, C8. "Can", "part of", "usually" stay: the sources say it of some diseases and fields.
 */
export const PLAIN = {
  en: {
    goal: (g: Goal, rested: boolean) => ({ grain: "Back to grain", oil: rested ? "One more year off grain" : "A year off grain", soil: "Food for the soil", fast: "Ripens fast" })[g],
    why: (g: Goal, to: Crop, last: Crop, days: number, alone: boolean) =>
      g === "oil" ? `Some grain diseases stay in the straw and soil. They do not harm ${cropCase("en", to, "nom")}, and ${last.family === "cereal" ? "a year" : "one more year"} without grain usually leaves fewer of them.`
      : g === "soil" ? `${cap(cropCase("en", to, "nom"))} can add nitrogen to the soil. Nitrogen is food for the next crop. Less of it stays if you harvest the grain.`
      : g === "grain" ? (last.nFixKgHa
        ? `${cap(cropCase("en", last, "nom"))} can leave nitrogen in the soil, and ${cropCase("en", to, "nom")} will use it.`
        : `The field has had a break from grain, so there is usually less disease for ${cropCase("en", to, "nom")}.`)
      : `${cap(cropCase("en", to, "nom"))} ripens in about ${days} days${alone ? "" : ", sooner than the other options"}.`,
    frost: (to: Crop, x: number, last: Crop, y: number | null) =>
      `${cap(cropCase("en", to, "nom"))} makes it to harvest before frost ${x} ${plural("en", x, ["year", "years"])} out of 10${y === null || last.id === to.id ? "" : y === x ? `, the same as ${cropCase("en", last, "nom")}` : `, ${cropCase("en", last, "nom")} ${y} out of 10`}.`,
    water: (to: Crop, last: Crop, w: WaterWord) =>
      w === "less" ? `It needs less water than ${cropCase("en", last, "nom")}.` : w === "more" ? `It needs more water than ${cropCase("en", last, "nom")}.`
      : w === "about the same" ? `It needs about as much water as ${cropCase("en", last, "nom")}.` : null,
    also: (crops: Crop[]) => `For the same goal: ${crops.map((c) => cropCase("en", c, "nom")).join(", ")}.`,
    caution: { buckwheat: "Buckwheat does not like frost at any age, or heat and dry air in flower." } as Partial<Record<string, string>>,
    grainYears: (n: number) => `Grain has grown here for ${n} years in a row.`,
    noPulse: "There have been no pulses here for 3 years.",
    sow: (year: number, to: Crop) => `Sow ${cropCase("en", to, "nom")} in spring ${year}.`,
    chooseIf: (g: Goal, to: Crop, rested: boolean) => `${{ oil: rested ? "If you want one more year off grain" : "If the field is tired of grain", soil: "If you want to feed the soil", grain: "If you want to go back to grain", fast: "If you are afraid of being late for the frost" }[g]}, take ${cropCase("en", to, "nom")}.`,
    before: "Talk to an agronomist. The weather here is for a wide area, not your field.",
    tryIt: (year: number, to: Crop) => `Try ${cropCase("en", to, "nom")} on one field first in ${year}.`,
  },
  ru: {
    goal: (g: Goal, rested: boolean) => ({ grain: "Вернуться к зерновым", oil: rested ? "Ещё год без зерновых" : "Год без зерновых", soil: "Питание для почвы", fast: "Быстро созревает" })[g],
    why: (g: Goal, to: Crop, last: Crop, days: number, alone: boolean) =>
      g === "oil" ? `Часть болезней зерновых остаётся в соломе и почве. ${cap(cropCase("ru", to, "dat"))} они не вредят, а ${last.family === "cereal" ? "за год" : "ещё за год"} без зерновых их обычно становится меньше.`
      : g === "soil" ? `${cap(cropCase("ru", to, "nom"))} может добавить в почву азот. Азот — это питание для следующей культуры. Если убрать урожай на зерно, азота останется меньше.`
      : g === "grain" ? (last.nFixKgHa
        ? `После ${cropCase("ru", last, "gen")} в почве может остаться азот, и он достанется ${cropCase("ru", to, "dat")}.`
        : `Поле отдохнуло от зерновых, поэтому болезней для ${cropCase("ru", to, "gen")} в нём обычно меньше.`)
      : `${cap(cropCase("ru", to, "nom"))} созревает примерно за ${days} ${plural("ru", days, ["день", "дня", "дней"])}${alone ? "" : ", быстрее других вариантов"}.`,
    frost: (to: Crop, x: number, last: Crop, y: number | null) =>
      `${cap(cropCase("ru", to, "nom"))} успевает до заморозка ${x} ${plural("ru", x, ["год", "года", "лет"])} из 10${y === null || last.id === to.id ? "" : y === x ? `, как и ${cropCase("ru", last, "nom")}` : `, ${cropCase("ru", last, "nom")} — ${y} из 10`}.`,
    water: (to: Crop, last: Crop, w: WaterWord) =>
      w === "less" ? `Воды нужно меньше, чем ${cropCase("ru", last, "dat")}.` : w === "more" ? `Воды нужно больше, чем ${cropCase("ru", last, "dat")}.`
      : w === "about the same" ? `Воды нужно примерно столько же, сколько ${cropCase("ru", last, "dat")}.` : null,
    also: (crops: Crop[]) => `Для того же ${crops.length > 1 ? "подойдут" : "подойдёт"} ${crops.map((c) => cropCase("ru", c, "nom")).join(" и ")}.`,
    caution: { buckwheat: "Гречиха боится заморозка в любом возрасте, а в цвету — жары и сухого воздуха." } as Partial<Record<string, string>>,
    grainYears: (n: number) => `${n === 3 ? "Три" : "Два"} года подряд здесь были зерновые.`,
    noPulse: "Три года здесь не было бобовых.",
    sow: (year: number, to: Crop) => `Весной ${year} года посейте ${acc(to)}.`,
    chooseIf: (g: Goal, to: Crop, rested: boolean) => `${{ oil: rested ? "Если хотите ещё год без зерновых" : "Если поле устало от зерновых", soil: "Если хотите подкормить почву", grain: "Если хотите вернуться к зерновым", fast: "Если боитесь не успеть до заморозка" }[g]}, берите ${acc(to)}.`,
    before: "Поговорите с агрономом. Погода здесь по большой округе, а не по вашему полю.",
    tryIt: (year: number, to: Crop) => `Весной ${year} года начните с одного поля: посейте там ${acc(to)}.`,
  },
  kk: {
    goal: (g: Goal, rested: boolean) => ({ grain: "Дәнді дақылға қайту", oil: rested ? "Дәнді дақылсыз тағы бір жыл" : "Дәнді дақылсыз бір жыл", soil: "Топыраққа қорек", fast: "Тез піседі" })[g],
    why: (g: Goal, to: Crop, last: Crop, days: number, alone: boolean) =>
      g === "oil" ? `Дәнді дақыл ауруларының бір бөлігі сабан мен топырақта қалады. Олар ${cropCase("kk", to, "dat")} зиян келтірмейді, ал дәнді дақылсыз ${last.family === "cereal" ? "бір" : "тағы бір"} жылда әдетте азаяды.`
      : g === "soil" ? `${cap(cropCase("kk", to, "nom"))} топыраққа азот қоса алады. Азот — келесі дақылға қорек. Дәнін жинап алсаңыз, азот азырақ қалады.`
      : g === "grain" ? (last.nFixKgHa
        ? `${cap(cropCase("kk", last, "abl"))} кейін топырақта азот қалуы мүмкін, ол ${cropCase("kk", to, "dat")} тиеді.`
        : `Алқап дәнді дақылдан дем алды, сондықтан онда ${cropCase("kk", to, "dat")} қауіпті аурулар әдетте азырақ.`)
      : `${cap(cropCase("kk", to, "nom"))} шамамен ${days} күнде піседі${alone ? "" : ", басқа нұсқалардан тезірек"}.`,
    frost: (to: Crop, x: number, last: Crop, y: number | null) =>
      `${cap(cropCase("kk", to, "nom"))} үсікке дейін 10 жылдың ${x} жылында үлгереді${y === null || last.id === to.id ? "" : y === x ? `, ${cropCase("kk", last, "nom")} да сондай` : `, ${cropCase("kk", last, "nom")} — ${y} жылында`}.`,
    water: (to: Crop, last: Crop, w: WaterWord) =>
      w === "less" ? `Оған ${cropCase("kk", last, "abl")} су азырақ керек.` : w === "more" ? `Оған ${cropCase("kk", last, "abl")} су көбірек керек.`
      : w === "about the same" ? `Оған су ${cropCase("kk", last, "dat")} керектей шамада қажет.` : null,
    also: (crops: Crop[]) => `Сол мақсатқа жарайды: ${crops.map((c) => cropCase("kk", c, "nom")).join(", ")}.`,
    caution: { buckwheat: "Қарақұмық кез келген жаста үсіктен, гүлдегенде ыстық пен құрғақ ауадан қорқады." } as Partial<Record<string, string>>,
    grainYears: (n: number) => `Мұнда қатарынан ${n} жыл дәнді дақыл өсті.`,
    noPulse: "Мұнда 3 жыл бұршақ тұқымдас дақыл болмады.",
    sow: (year: number, to: Crop) => `${year} жылдың көктемінде ${cropCase("kk", to, "nom")} егіңіз.`,
    chooseIf: (g: Goal, to: Crop, rested: boolean) => `${{ oil: rested ? "Дәнді дақылсыз тағы бір жыл керек болса" : "Алқап дәнді дақылдан шаршаса", soil: "Топырақты қоректендіргіңіз келсе", grain: "Дәнді дақылға қайтқыңыз келсе", fast: "Үсікке дейін үлгермеуден қорықсаңыз" }[g]}, ${cropCase("kk", to, "nom")} таңдаңыз.`,
    before: "Агрономмен сөйлесіңіз. Ауа райы сіздің алқабыңыз емес, үлкен аумақ бойынша.",
    tryIt: (year: number, to: Crop) => `${year} жылдың көктемінде бір алқаптан бастаңыз: сол жерге ${cropCase("kk", to, "nom")} егіңіз.`,
  },
};

const x10 = (f: CropFit) => (f.fitsYears === null ? null : outOf10(f.fitsYears, f.totalYears));

/** What in the last three years put this option forward, or null when its own reason already says it. */
function situation(lang: Lang, o: NextOption, plan: NextPlan): string | null {
  const p = PLAIN[lang];
  const back = [...plan.history].reverse();
  const grain = back.findIndex((c) => c.family !== "cereal");
  const run = grain < 0 ? back.length : grain;
  if (o.goal === "oil" && run >= 2) return p.grainYears(run);
  return o.goal === "soil" && !back.some((c) => c.family === "legume") ? p.noPulse : null;
}

/** All sentences about one option, in the order they are shown. */
export function optionText(lang: Lang, o: NextOption, plan: NextPlan) {
  const p = PLAIN[lang];
  const to = o.fit.crop;
  const last = plan.repeat.crop;
  const rested = last.family !== "cereal";
  return {
    goal: p.goal(o.goal, rested),
    situation: situation(lang, o, plan),
    why: p.why(o.goal, to, last, o.fit.days!, plan.options.length === 1),
    frost: p.frost(to, x10(o.fit)!, last, x10(plan.repeat)),
    water: p.water(to, last, o.water),
    caution: p.caution[to.id] ?? null,
    chooseIf: p.chooseIf(o.goal, to, rested),
    also: o.also.length ? p.also(o.also.map((a) => a.crop)) : null,
  };
}
