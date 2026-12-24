import type { ThreatId } from "./threats";

/**
 * What a farmer can do about each threat. Every line paraphrases a source that was opened and read in full
 * on 2026-11-14; the exact quoted words are kept in `quote` so the paraphrase can be checked.
 */
export type ActionSourceTag = "A1" | "A2";

export const ACTION_SOURCES: Record<ActionSourceTag, { title: string; url: string; read: string }> = {
  A1: {
    title: "FAO, Conservation Agriculture: Soil organic cover",
    url: "https://www.fao.org/conservation-agriculture/in-practice/soil-organic-cover/en",
    read: "2026-11-14",
  },
  A2: {
    title: "FAO, Frost Protection: fundamentals, practice and economics, Chapter 8: Appropriate technologies",
    url: "https://www.fao.org/4/y7223e/y7223e0e.htm",
    read: "2026-11-14",
  },
};

export interface SourcedLine {
  text: string;
  /** The same line in Russian, translated from `text` (not from the source). */
  textRu: string;
  /** The same line in Kazakh, translated from `text`. */
  textKk: string;
  source: ActionSourceTag;
  quote: string;
}

/*
 * dry.doNow[0] and soil.doNow[0] are the same line on purpose (same A1 quote, same text): ActionsNow shows it once
 * when both rows are worse than usual. Little rain and heat dry the soil too, so they share the dry-spell lines.
 */

interface Actions {
  doNow: SourcedLine[];
  askAgronomist: SourcedLine[];
}

const BY_CAUSE: Record<"dry" | "soil" | "frost", Actions> = {
  dry: {
    doNow: [
      {
        text: "Leave straw and stubble on the field. Covered soil loses less water to evaporation.",
        textRu: "Оставляйте на поле солому и стерню (пеньки стеблей после уборки): под ними земля меньше сохнет.",
        textKk: "Сабан мен аңызды алқапта қалдырыңыз. Жабылған топырақтан ылғал азырақ буланады.",
        source: "A1",
        quote: "inhibits the evaporation of soil moisture",
      },
      {
        text: "More cover means more rain soaks in instead of running off.",
        textRu: "Чем лучше почва укрыта, тем больше дождя впитывается, а не стекает.",
        textKk: "Топырақ неғұрлым жақсы жабылса, жаңбыр соғұрлым көп сіңеді, ағып кетпейді.",
        source: "A1",
        quote: "The percentage of rainwater that infiltrates the soil depends on the amount of soil cover provided.",
      },
    ],
    askAgronomist: [
      {
        text: "A crop sown after harvest to cover the soil also drinks soil water. Is it worth it on your farm in dry years?",
        textRu: "Если после уборки посеять культуру, чтобы укрыть землю, она тоже пьёт влагу из почвы. Сеять ли её у вас в сухие годы?",
        textKk: "Жинаудан кейінгі жамылғы дақылдар топырақ ылғалын жұмсайды. Құрғақ жылдары мұны сізде жасау тиімді ме?",
        source: "A1",
        quote: "Cover crops are grown during fallow periods, between harvest and planting of commercial crops",
      },
    ],
  },
  soil: {
    doNow: [
      {
        text: "Leave straw and stubble on the field. Covered soil loses less water to evaporation.",
        textRu: "Оставляйте на поле солому и стерню (пеньки стеблей после уборки): под ними земля меньше сохнет.",
        textKk: "Сабан мен аңызды алқапта қалдырыңыз. Жабылған топырақтан ылғал азырақ буланады.",
        source: "A1",
        quote: "inhibits the evaporation of soil moisture",
      },
    ],
    askAgronomist: [
      {
        text: "A crop sown after harvest to cover the soil also drinks soil water. Is it worth it on your farm when the soil is dry?",
        textRu: "Если после уборки посеять культуру, чтобы укрыть землю, она тоже пьёт влагу из почвы. Сеять ли её у вас, когда почва сухая?",
        textKk: "Жинаудан кейінгі жамылғы дақылдар топырақ ылғалын жұмсайды. Топырақ құрғақ кезде мұны сізде жасау тиімді ме?",
        source: "A1",
        quote: "Cover crops are grown during fallow periods, between harvest and planting of commercial crops",
      },
    ],
  },
  frost: {
    doNow: [
      {
        text: "Sow after the spring frosts are over. See “When to sow” for this place.",
        textRu: "Сейте, когда весенние заморозки уже прошли. Лучшие даты для вашего места — во вкладке «Когда сеять».",
        textKk: "Көктемгі үсік өткен соң егіңіз. Осы жерге лайықты күндер — «Қашан егу» бөлімінде.",
        source: "A2",
        quote: "planting annual crops after the probability of frost has diminished in the spring",
      },
      {
        text: "Choose frost-tolerant varieties.",
        textRu: "Выбирайте морозоустойчивые сорта.",
        textKk: "Үсікке төзімді сорттарды таңдаңыз.",
        source: "A2",
        quote: "selecting varieties that are frost tolerant",
      },
      {
        text: "Cold air flows downhill and pools in low spots. Pick higher ground and don't block its way down.",
        textRu: "Холодный воздух стекает вниз и стоит в низинах. Выбирайте места повыше и не загораживайте ему путь вниз.",
        textKk: "Беткейдің жоғарғы жағын таңдаңыз. Суық ауа тұрып қалатын кедергілерді алып тастаңыз.",
        source: "A2",
        quote:
          "Site selection of frost-free sites (e.g. upper hill slopes are better). / Removing obstacles that cause ponding of cold air is usually also cost-effective.",
      },
    ],
    askAgronomist: [
      {
        text: "Which local varieties tolerate frost? How late can you sow and still harvest before autumn frost?",
        textRu: "Какие местные сорта переносят заморозки? Как поздно можно сеять, чтобы убрать до осенних заморозков?",
        textKk: "Қандай жергілікті сорттар үсікке шыдайды? Күзгі үсікке дейін жинап үлгеру үшін қаншалықты кеш егуге болады?",
        source: "A2",
        quote: "Late planting to avoid sensitive stages during frost periods",
      },
    ],
  },
};

export const ACTIONS: Record<ThreatId, Actions> = { ...BY_CAUSE, rain: BY_CAUSE.dry, heat: BY_CAUSE.dry };
