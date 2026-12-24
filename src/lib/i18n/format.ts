/** Language helpers with no React: plurals, locales, and Russian names for data that is stored in English. */
export type Lang = "en" | "ru" | "kk";

export const LOCALE: Record<Lang, string> = { en: "en-GB", ru: "ru-RU", kk: "kk-KZ" };

/**
 * Picks the word form for a count. English: [one, other]. Russian: [one, few, many], e.g. ["день", "дня", "дней"].
 * Uses Intl.PluralRules, so 21 is "one" and 11 is "many" in Russian.
 */
/**
 * "N years out of 10" for n of total, rounded but never overstated: below 10 while any year failed, and at least 1
 * while any year counted, so "10 out of 10" always means every year and "0" means none.
 */
export function outOf10(n: number, total: number): number {
  if (total <= 0) return 0;
  const x = Math.round((n / total) * 10);
  if (n < total && x >= 10) return 9;
  if (n > 0 && x === 0) return 1;
  return x;
}

/** Kazakh locative of an ordinal 0–10 ("10 жылдың 9-ында"): the suffix follows the number word's last sound. */
export function kkOrdLoc(x: number): string {
  const sfx: Record<number, string> = { 0: "-інде", 1: "-інде", 2: "-сінде", 3: "-інде", 4: "-інде", 5: "-інде", 6: "-сында", 7: "-сінде", 8: "-інде", 9: "-ында", 10: "-ында" };
  return `${x}${sfx[x] ?? "-інде"}`;
}

export function plural(lang: Lang, n: number, forms: readonly string[]): string {
  // Kazakh: a noun after a number stays singular ("5 күн"), so one form is enough.
  if (lang === "kk") return forms[0]!;
  const rule = new Intl.PluralRules(LOCALE[lang]).select(n);
  if (lang === "en") return rule === "one" ? forms[0]! : forms[1]!;
  if (!Number.isInteger(n)) return forms[1]!; // "2,5 дня"
  return rule === "one" ? forms[0]! : rule === "few" ? forms[1]! : forms[2]!;
}

/** Days word: "1 day" / "5 days", "1 день" / "2 дня" / "5 дней". */
export const daysWord = (lang: Lang, n: number) =>
  plural(lang, n, lang === "en" ? ["day", "days"] : lang === "kk" ? ["күн"] : ["день", "дня", "дней"]);
/** Years word. */
export const yearsWord = (lang: Lang, n: number) =>
  plural(lang, n, lang === "en" ? ["year", "years"] : lang === "kk" ? ["жыл"] : ["год", "года", "лет"]);

/** Kazakh month names. Many browsers have no Kazakh date data (they print "M05"), so these are written out. */
const KK_MONTHS = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
const KK_MONTHS_SHORT = ["қаң", "ақп", "нау", "сәу", "мам", "мау", "шіл", "там", "қыр", "қаз", "қар", "жел"];

/** "1 Apr" / "1 апреля" / "1 сәуір" for a UTC date. */
export function dayMonth(lang: Lang, d: Date): string {
  if (lang === "kk") return `${d.getUTCDate()} ${KK_MONTHS[d.getUTCMonth()]}`;
  const s = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: lang === "en" ? "short" : "long", timeZone: "UTC" }).format(d);
  // en-GB writes September as "Sept"; the page uses "Sep".
  return lang === "en" ? s.replace("Sept", "Sep") : s;
}

/** "15 Jul 2026" / "15 июля 2026" for an ISO date; the Russian "г." is dropped, it doubled the full stop at sentence ends. */
export function fullDate(lang: Lang, iso: string): string {
  if (lang === "kk") {
    const d = new Date(`${iso}T00:00:00Z`);
    return `${d.getUTCFullYear()} ж. ${d.getUTCDate()} ${KK_MONTHS[d.getUTCMonth()]}`;
  }
  return new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: lang === "en" ? "short" : "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  ).replace(/\s?г\.$/, "");
}

/** Short month names, January first: "Jan" / "янв". */
const RU_MONTHS_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"] as const;

export function monthNames(lang: Lang): string[] {
  if (lang === "kk") return [...KK_MONTHS_SHORT];
  // Fixed 3-letter Russian names: Intl gives 4 letters for some months ("февр", "сент"), which overlap in the 12-column table.
  if (lang === "ru") return [...RU_MONTHS_SHORT];
  const f = new Intl.DateTimeFormat(LOCALE[lang], { month: "short", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) => f.format(new Date(Date.UTC(2001, i, 15))).replace(".", "").replace("Sept", "Sep"));
}

/** Russian names of the demo places, by id. Labels and regions in the data file stay English. */
export const PLACE_RU: Record<string, { label: string; region: string }> = {
  // Kept as short as the English labels, so the place buttons keep the same size in both languages.
  astana: { label: "Астана", region: "Акмолинская обл." },
  kokshetau: { label: "Кокшетау", region: "Акмолинская обл." },
  kostanay: { label: "Костанай", region: "Костанайская обл." },
  petropavl: { label: "Петропавловск", region: "Северо-Казахст. обл." },
  field: { label: "Ваше поле", region: "" },
};

/** Kazakh names of the demo places, by id. */
export const PLACE_KK: Record<string, { label: string; region: string }> = {
  astana: { label: "Астана", region: "Ақмола обл." },
  kokshetau: { label: "Көкшетау", region: "Ақмола обл." },
  kostanay: { label: "Қостанай", region: "Қостанай обл." },
  petropavl: { label: "Петропавл", region: "Солтүстік Қаз. обл." },
  field: { label: "Сіздің алқабыңыз", region: "" },
};
const PLACE_BY_LANG: Partial<Record<Lang, Record<string, { label: string; region: string }>>> = { ru: PLACE_RU, kk: PLACE_KK };

export function placeLabel(lang: Lang, id: string, fallback: string): string {
  // A found village or "My location" keeps its own name; only an unnamed own field becomes "Your field".
  if (id === "field" && fallback !== "Your field") return fallback;
  return PLACE_BY_LANG[lang]?.[id]?.label ?? fallback;
}
export function placeRegion(lang: Lang, id: string, fallback: string): string {
  return PLACE_BY_LANG[lang]?.[id]?.region ?? fallback;
}

/** Russian crop names, by crop id. */
export const CROP_RU: Record<string, string> = {
  wheat: "Яровая пшеница",
  barley: "Ячмень",
  oats: "Овёс",
  millet: "Просо",
  flax: "Лён",
  rapeseed: "Рапс / канола",
  sunflower: "Подсолнечник",
  pea: "Горох полевой",
  lentil: "Чечевица",
  chickpea: "Нут",
  fallow: "Пар (без культуры)",
};

/** Kazakh crop names, by crop id. */
export const CROP_KK: Record<string, string> = {
  wheat: "Жаздық бидай",
  barley: "Арпа",
  oats: "Сұлы",
  millet: "Тары",
  flax: "Зығыр",
  rapeseed: "Рапс / канола",
  sunflower: "Күнбағыс",
  pea: "Егістік бұршақ",
  lentil: "Жасымық",
  chickpea: "Ноқат",
  fallow: "Сүдігер (дақылсыз)",
};

export function cropName(lang: Lang, crop: { id: string; name: string }): string {
  return lang === "ru" ? (CROP_RU[crop.id] ?? crop.name) : lang === "kk" ? (CROP_KK[crop.id] ?? crop.name) : crop.name;
}

/** Titles of the rotation options, shared by the cards and the AI summary facts so both name options the same way. */
export const OPTION_TITLE: Record<Lang, Record<"current" | "legume" | "water" | "season" | "family", string>> = {
  en: {
    current: "Your current rotation",
    legume: "Add a legume (a pea-type crop)",
    water: "A crop that needs less water",
    season: "A crop that more often has time to grow between frosts",
    family: "Break a run of one crop family",
  },
  ru: {
    current: "Ваш текущий севооборот",
    legume: "Добавить бобовую (горох и похожие)",
    water: "Культура, которой нужно меньше воды",
    season: "Культура, которая чаще успевает вырасти между заморозками",
    family: "Прервать повтор одного семейства культур",
  },
  kk: {
    current: "Қазіргі ауыспалы егісіңіз",
    legume: "Бұршақ тұқымдас дақыл қосу (бұршақ т.б.)",
    water: "Суды азырақ қажет ететін дақыл",
    season: "Үсіктер арасында жиі өсіп үлгеретін дақыл",
    family: "Бір тұқымдас дақылдарды қатар екпеу",
  },
};

/** Russian "years" after "из N": 1 год, 2 года, 5 лет (genitive after "из" is the same as these forms). */
export const yearsRu = (n: number) => plural("ru", n, ["года", "лет", "лет"]);

/** Water comparison words for the rotation cards. */
export const WATER_WORD: Record<Lang, Record<"less" | "about the same" | "more" | "unknown", string>> = {
  en: { less: "less", "about the same": "about the same", more: "more", unknown: "unknown" },
  ru: { less: "меньше", "about the same": "примерно столько же", more: "больше", unknown: "неизвестно" },
  kk: { less: "азырақ", "about the same": "шамамен бірдей", more: "көбірек", unknown: "белгісіз" },
};

/**
 * Plain option titles for the screen and the print sheet. OPTION_TITLE above stays as it is, because buildFacts
 * sends it to the AI summary and those facts must not change.
 */
export const OPTION_DISPLAY_TITLE: Record<Lang, Record<keyof (typeof OPTION_TITLE)["en"], string>> = {
  en: {
    current: "As now",
    legume: "Add a legume (pea)",
    water: "Needs less water",
    season: "Fits between frosts more often",
    family: "No related crops in a row",
  },
  ru: {
    current: "Как сейчас",
    legume: "Добавить бобовую (горох)",
    water: "Нужно меньше воды",
    season: "Чаще хватает дней без заморозков",
    family: "Без родственных культур подряд",
  },
  kk: {
    current: "Қазіргідей",
    legume: "Бұршақ тұқымдас дақыл қосу",
    water: "Су азырақ керек",
    season: "Үсіксіз күндер жиірек жетеді",
    family: "Туыс дақылдарды қатар екпеу",
  },
};
