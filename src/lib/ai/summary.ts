/**
 * Plain-language comparison of the options for next spring, written by Gemini.
 *
 * Grounding rule: the app chooses the crops by named rules (lib/crops/rotation.ts) and writes the reasons; Gemini only
 * retells them and says who each option suits. The answer is rejected if it has a number, a crop, a source or a link that
 * is not in the facts, or if it leaves out an option. The table on the page stays the reference.
 */
import { SOURCES, type SourceTag } from "@/lib/crops/crops";
import type { NextPlan } from "@/lib/crops/rotation";
import type { Lang } from "@/lib/i18n/format";
import { cropCase, optionText, PLAIN } from "./plain";

export interface OptionFacts {
  crop: string;
  /** True for the one option the app advises. */
  isTheTip: boolean;
  /** What in the last three years speaks for it. */
  history: string | null;
  /** Ready-made plain sentences with correct grammar. null = nothing known, so nothing may be said. */
  why: string;
  frost: string;
  water: string | null;
  caution: string | null;
  /** Who should take it. */
  chooseIf: string;
  sources: string[];
}

export interface SummaryFacts {
  /** Language the summary is written in. The facts are already in this language. */
  language: Lang;
  place: string;
  weatherPeriod: string;
  nextSpring: number;
  options: OptionFacts[];
  /** The tip as an instruction, and how to start. */
  sow: string;
  firstStep: string;
  before: string;
  sources: { tag: string; title: string }[];
  limits: string[];
}

const TAGS = ["NASA POWER", "C1", "C3", "C5", "C6", "C8"] as const;

/** Builds the facts from the same plan the page shows. */
export function buildFacts(plan: NextPlan, period: string, place: string, lang: Lang): SummaryFacts {
  return {
    language: lang,
    place,
    weatherPeriod: period,
    nextSpring: plan.year,
    options: plan.options.map((o, i) => {
      const s = optionText(lang, o, plan);
      const reason = o.goal === "soil" || (o.goal === "grain" && plan.repeat.crop.nFixKgHa) ? "C3" : o.goal === "fast" ? (o.fit.crop.days?.source ?? "C5") : "C6";
      return {
        crop: cropCase(lang, o.fit.crop, "nom"),
        isTheTip: i === 0,
        history: s.situation,
        why: s.why,
        frost: s.frost,
        water: s.water,
        caution: s.caution,
        chooseIf: s.chooseIf,
        sources: ["NASA POWER", reason, ...(s.water ? ["C1"] : [])],
      };
    }),
    sow: plan.options[0] ? PLAIN[lang].sow(plan.year, plan.options[0].fit.crop) : "",
    firstStep: plan.options[0] ? PLAIN[lang].tryIt(plan.year, plan.options[0].fit.crop) : "",
    before: PLAIN[lang].before,
    ...buildFixedParts(lang),
  };
}

/** The only sources the summary may cite, and the stated limits. The server always uses these, not the client's. */
export function buildFixedParts(lang: Lang = "en"): Pick<SummaryFacts, "sources" | "limits"> {
  return {
    // Source tags stay the same in all languages; the checker matches them exactly.
    sources: TAGS.map((tag) => ({ tag, title: tag === "NASA POWER" ? "NASA POWER daily minimum air temperature at 2 m (frost years)" : SOURCES[tag as SourceTag].title })),
    limits:
      lang === "kk"
        ? ["Ауа райы сіздің бір алқабыңыз емес, үлкен аумақ бойынша.", "Топырағыңыз, зиянкестер, баға мен өнім туралы дерек жоқ."]
        : lang === "ru"
          ? ["Погода — по большой округе, а не по вашему полю.", "О вашей почве, вредителях, ценах и урожае данных нет."]
          : ["The weather is for a wide area, not your one field.", "There is no data on your soil, pests, prices or harvest."],
  };
}

/** Line starts per language; the page highlights the first one. */
const LINES = {
  en: { tip: "Our tip:", choose: "How to choose:", before: "Before you decide:" },
  ru: { tip: "Совет:", choose: "Как выбрать:", before: "Перед решением:" },
  kk: { tip: "Кеңес:", choose: "Қалай таңдау керек:", before: "Шешім алдында:" },
} as const;

/** The advice line of the summary, in every language. */
export const ADVICE = /^(Our tip|Совет|Кеңес)\s*:/;

const LANGUAGE_RULES: Record<Lang, string> = {
  en: "Write in plain English.",
  ru: `Write the whole answer in simple, warm Russian, to the farmer as "вы". Keep the case endings of the ready-made sentences. Never write "севооборот", "вегетация", "азотфиксатор", "медиана", "бобовая культура", "FAO", or an arrow. Years out of ten: "9 лет из 10".`,
  kk: `Write the whole answer in simple, warm Kazakh (Cyrillic), to the farmer as "сіз". Keep the case endings of the ready-made sentences. Never write "вегетация", "медиана", "FAO", or an arrow. Years out of ten: "10 жылдың 9 жылында".`,
};

export function systemPrompt(lang: Lang): string {
  const l = LINES[lang];
  return `You help a farmer in northern Kazakhstan choose what to sow next spring. The farmer has no training in agronomy and reads on a phone. An app has already looked at the last three crops on the field and at past weather, and picked up to three different crops. Each is good for something else. The farmer can see a table with the numbers. Your job is what a table cannot do: say in a few warm sentences how the options DIFFER.

Facts
- Use only the JSON. No other crops, numbers, dates, prices, yields, diseases or advice, even if you know them.
- Copy numbers exactly. Do not calculate, round or use percentages.
- Every text in the JSON is a finished, correct sentence. Build your lines from them: join and shorten, but keep the word endings and do not change what they claim. Keep words like "can", "some", "usually".
- null means unknown. Say nothing about it.
- The tip is the option with "isTheTip": true. Do not argue for a different one.
- Never promise a better harvest or more money.

Write exactly these lines, no empty lines between them:
1. "${l.tip}" then "sow", then the tip's "history" if not null, then its "why". At most four short sentences.
2. For every option, the tip included, one line that starts with "- ", the crop's name and a colon. For the tip: only its "frost", and "water" and "caution" if not null. For the others: "why" first, because it is what sets them apart, then "frost", "water" and "caution" if not null. Shorten "frost" when the line already names the crop. End the line with that option's "sources" in one bracket, for example [NASA POWER, C6].
3. "${l.choose}" then the "chooseIf" sentences of all options, in the same order.
4. "${l.before}" then "before", then "firstStep".

Style
- Talk like a neighbour: short active sentences, under 15 words, one idea each. Crop names in lower case inside a sentence.
- No headings, bold, links or greetings. At most 150 words.
- Brackets only at the end of the "- " lines.
- Every line is in the language named below. Never leave an English word in a Russian or Kazakh answer, and start each sentence with a capital letter.

Language
- ${LANGUAGE_RULES[lang]}`;
}

export function userPrompt(facts: SummaryFacts): string {
  return `Facts (JSON):\n${JSON.stringify(facts, null, 2)}`;
}

/**
 * Small clean-ups the model gets wrong now and then: the same source bracket written twice on a line
 * ("… [NASA POWER, C1]. [NASA POWER, C1]"), a space before a full stop, a bracket on the advice line.
 */
export function tidySummary(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .split("\n")
    .map((line) =>
      line
        .replace(/(\[[^\]]+\])(\.?)(?:\s*\1(\.?))+/g, (_m, tag: string, p1: string, p2: string) => tag + (p1 || p2))
        // "- flax: Flax makes it…" says the name twice.
        .replace(/^- ([^:]+): (.+)$/u, (all, name: string, rest: string) => {
          if (!rest.toLowerCase().startsWith(`${name.toLowerCase()} `)) return all;
          const said = rest.slice(name.length + 1);
          return `- ${name}: ${said.charAt(0).toUpperCase()}${said.slice(1)}`;
        })
        .replace(/\s+\./g, ".")
        .replace(/^((?:Our tip|Совет|Кеңес)\s*:.*?)\s*\[[^\]]+\]\s*$/, "$1"),
    )
    .join("\n");
}

const NUMBER = /\d+(?:[.,]\d+)?/g;

/** Joins digit groups written with a space ("1 000", common in Russian) back into one number before checking. */
export function joinDigitGroups(text: string): string {
  return text.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, "$1");
}

/** How each crop can appear in a text, by word start. Only for checking the AI answer against the facts. */
const STEMS: Record<Lang, string[]> = {
  en: ["wheat", "barley", "oats?(?!\\p{L})", "triticale", "buckwheat", "millet", "sorghum", "maize|corn(?!\\p{L})", "flax|linseed", "canola|rapeseed", "sunflower", "mustard", "safflower", "peas?(?!\\p{L})", "lentil", "chickpea", "faba", "soy", "alfalfa", "potato", "sugar beet", "beans?(?!\\p{L})", "rye(?!\\p{L})"],
  ru: ["пшениц", "ячмен", "ов[её]с(?!\\p{L})|овс[ауе]", "тритикале", "гречих|гречк", "прос[оауе](?!\\p{L})|просом", "сорго", "кукуруз", "л[её]н(?!\\p{L})|льн", "рапс|канол", "подсолн", "горчиц", "сафлор", "горох", "чечевиц", "нут(?:а|у|ом|е)?(?!\\p{L})", "бобы|бобов(?!\\p{L})", "фасол", "со[яиеюй](?!\\p{L})", "люцерн", "картоф", "св[её]кл", "рож[ьи](?!\\p{L})", "вик[аиу](?!\\p{L})"],
  kk: ["бидай", "арпа", "сұлы", "тритикале", "қарақұмық", "тары(?!х)", "қонақжүгері", "жүгері", "зығыр", "рапс", "күнбағыс", "қыша", "мақсары", "бұршақ", "жасымық", "ноқат", "соя", "жоңышқа", "картоп", "қызылша"],
};

/** Talk of yields or money: the app has no data on either. */
const PROMISES: Record<Lang, RegExp> = {
  en: /yield|profit|income|earn|money|(?:bigger|better|higher|larger|richer) (?:harvest|crop)/i,
  ru: /урожайн|(?:больш\p{L}*|хорош\p{L}*|высок\p{L}*|богат\p{L}*) урож|прибыл|доход|заработ|выгод|деньг/iu,
  kk: /өнімділ|(?:мол|жақсы|жоғары) өнім|табыс|кіріс|ақша/iu,
};
/** Odds written with a number word ("nine out of ten") cannot be compared with the facts. */
const WORD_ODDS = /(?:one|two|three|four|five|six|seven|eight|nine|ten)(?: years?)? out of|(?:^|[^\p{L}])(?:один|два|три|четыре|пять|шесть|семь|восемь|девять|десять)(?: год| года| лет)? из /iu;

const numbers = (s: string) => (s.match(NUMBER) ?? []).map((n) => n.replace(",", "."));
/** The "x out of 10" values in a text, in order. */
const odds = (s: string) => [...s.matchAll(/(\d+)(?:\s+\p{L}+)?\s+(?:out of|из)\s+10|10\s+жылдың\s+(\d+)/gu)].map((m) => m[1] ?? m[2]!);

/** Returns a list of problems; empty means the summary passed. */
export function checkSummary(rawText: string, facts: SummaryFacts): string[] {
  const text = joinDigitGroups(rawText);
  if (!text.trim()) return ["is empty"];
  const problems: string[] = [];
  const { language, options } = facts;
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const bare = (s: string) => s.replace(/\[[^\]]*\]/g, ""); // source tags hold digits and Latin letters
  const factText = (o: OptionFacts) => [o.crop, o.history, o.why, o.frost, o.water, o.caution, o.chooseIf].filter(Boolean).join(" ");
  const all = [...options.map(factText), facts.sow, facts.firstStep, facts.before].join(" ");
  const start = (stem: string) => new RegExp(`(?<!\\p{L})(?:${stem})`, "iu");
  const stemOf = (crop: string) => STEMS[language].find((s) => start(s).test(crop));

  if (/https?:\/\/|www\./i.test(text)) problems.push("contains a web link");
  const tags = new Set(facts.sources.map((s) => s.tag));
  // "[C1, C3]" and "[C1; NASA POWER]" cite several sources at once.
  const cited = [...text.matchAll(/\[([^\]]+)\]/g)].flatMap((m) => m[1]!.split(/[,;]/).map((t) => t.trim()));
  const unknown = cited.filter((t) => !tags.has(t));
  if (unknown.length) problems.push(`cites unknown sources: ${unknown.join(", ")}`);

  // Numbers: those of the facts, without the source tags; on an option's line only that option's own.
  const optionLines = lines.filter((l) => l.startsWith("- "));
  const extra = (part: string, known: string) => { const ok = new Set(numbers(known)); return numbers(bare(part)).filter((n) => !ok.has(n)); };
  const wrong = new Set(lines.filter((l) => !l.startsWith("- ")).flatMap((l) => extra(l, all)));
  for (const o of options) {
    const stem = stemOf(o.crop);
    const own = optionLines.filter((l) => stem && start(stem).test(l.split(":")[0]!));
    if (own.length !== 1) problems.push(`leaves out an option or lists it twice: ${o.crop}`);
    for (const l of own) {
      extra(l, factText(o)).forEach((n) => wrong.add(n));
      const said = odds(l), fact = odds(o.frost);
      if (!said.length || said.some((x, i) => x !== fact[i])) problems.push(`gives wrong or no odds for ${o.crop}`);
    }
  }
  if (wrong.size) problems.push(`numbers not in the facts: ${[...wrong].join(", ")}`);
  if (WORD_ODDS.test(text)) problems.push("writes odds with words instead of digits");
  if (optionLines.length > options.length) problems.push("has lines for more options than there are");

  for (const stem of STEMS[language]) {
    const found = bare(text).match(start(stem));
    if (found && !start(stem).test(all)) problems.push(`names a crop that is not in the facts: ${found[0]}`);
  }
  const promise = bare(text).match(PROMISES[language]);
  if (promise) problems.push(`promises yield or money: ${promise[0]}`);

  // The first crop the tip line names has to be the tip, so "sow X, not Y" cannot turn it round.
  const tip = options.find((o) => o.isTheTip);
  const line = lines.find((l) => ADVICE.test(l));
  if (!line) problems.push(`has no line starting "${LINES[language].tip}"`);
  else if (tip) {
    const first = STEMS[language].map((s) => ({ s, at: line.search(start(s)) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0];
    if (first?.s !== stemOf(tip.crop)) problems.push(`does not name the tip (${tip.crop}) first in the "${LINES[language].tip}" line`);
  }
  // A Russian or Kazakh answer has Latin letters only in source tags and in names from the facts.
  if (language !== "en") {
    const latin = [...new Set(bare(text).match(/[A-Za-z]{2,}/g) ?? [])].filter((w) => !all.includes(w) && !facts.place.includes(w));
    if (latin.length) problems.push(`has English words: ${latin.join(", ")}`);
  }
  return problems;
}

/** Shape check for the request body on the server. */
export function isSummaryFacts(x: unknown): x is SummaryFacts {
  const f = x as Partial<SummaryFacts> | null;
  return (
    !!f && typeof f.place === "string" && typeof f.weatherPeriod === "string" && typeof f.nextSpring === "number" && typeof f.sow === "string" && typeof f.firstStep === "string" &&
    Array.isArray(f.options) && f.options.length >= 1 && f.options.length <= 3 &&
    f.options.every((o) => !!o && typeof o.crop === "string" && typeof o.why === "string" && typeof o.frost === "string")
  );
}
