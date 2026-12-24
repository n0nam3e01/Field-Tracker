import type { ThreatId } from "./threats";

/**
 * What a farmer can do about each threat. Every line paraphrases a source that was opened and read in full
 * (dates in ACTION_SOURCES); the exact quoted words are kept in `quote` so the paraphrase can be checked.
 */
export type ActionSourceTag = "A1" | "A2" | "A3";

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
  A3: {
    title: "FAO, Save and Grow, Farming systems fact sheet 10: Wheat, Farmers stop ploughing on Kazakhstani steppe",
    url: "https://openknowledge.fao.org/server/api/core/bitstreams/5726e489-0775-4724-8994-5cacefb5c158/content",
    read: "2026-12-24",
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

/* The lines below are shared by several causes on purpose: Tips shows each of them once. */
const STRAW: SourcedLine = {
  text: "Leave straw and stubble on the field. Covered soil loses less water to evaporation.",
  textRu: "Оставляйте на поле солому: под ней земля меньше сохнет.",
  textKk: "Сабанды алқапта қалдырыңыз. Жабылған топырақтан ылғал азырақ буланады.",
  source: "A1",
  quote: "inhibits the evaporation of soil moisture",
};
const SNOW: SourcedLine = {
  text: "Leave the stubble standing for winter. It holds the snow, and in spring that water goes into the soil. Snow is about 40% of a year's water here.",
  textRu: "Оставьте стерню (стебли после уборки) стоять на зиму. Она держит снег, и весной эта вода уходит в землю. Снег здесь даёт около 40 % воды за год.",
  textKk: "Аңызды (орғаннан кейінгі сабақтарды) қысқа тік күйінде қалдырыңыз. Ол қарды ұстайды, көктемде бұл су жерге сіңеді. Мұнда қар жылдық судың шамамен 40 %-ын береді.",
  source: "A3",
  quote: "winter snow accounts for around 40 percent of it […] Retaining the stubble of the previous wheat crop traps the snow which later melts into the soil.",
};
const NO_PLOUGH: SourcedLine = {
  text: "Try part of the land without ploughing. In the 2012 drought some farms in Kostanay region that do not plough and keep the straw still harvested 2 tonnes per hectare.",
  textRu: "Попробуйте часть земли не пахать. В засуху 2012 года некоторые хозяйства Костанайской области, которые не пашут и оставляют солому, всё равно собрали по 2 тонны с гектара.",
  textKk: "Жердің бір бөлігін жыртпай көріңіз. 2012 жылғы қуаңшылықта Қостанай облысында жер жыртпайтын және сабанын қалдыратын кейбір шаруашылықтар бәрібір гектарынан 2 тоннадан жинады.",
  source: "A3",
  quote: "some farmers in Kostanay province achieved yields in 2012 of 2 tonnes per hectare",
};
const OATS: SourcedLine = {
  text: "There was water in the soil. In such years oats can be sown instead of leaving land fallow: trials gave more grain from the same land.",
  textRu: "Влаги было достаточно. В такие годы вместо пара можно посеять овёс: в опытах с той же земли собрали больше зерна.",
  textKk: "Ылғал жеткілікті болды. Мұндай жылдары сүдігердің орнына сұлы егуге болады: тәжірибеде сол жерден көбірек астық жиналды.",
  source: "A3",
  quote: "growing oats in summer instead of leaving land fallow. With an oat crop, the total grain output from the same area of land increased by 37 percent",
};
/** After a season with plenty of water. */
export const WET_TIP = OATS;

interface Actions {
  doNow: SourcedLine[];
  askAgronomist: SourcedLine[];
}

const BY_CAUSE: Record<"dry" | "soil" | "frost", Actions> = {
  dry: {
    doNow: [SNOW, NO_PLOUGH],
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
    doNow: [SNOW, STRAW],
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

export const ACTIONS: Record<ThreatId, Actions> = {
  ...BY_CAUSE,
  rain: { ...BY_CAUSE.dry, doNow: [SNOW, STRAW] },
  heat: { ...BY_CAUSE.dry, doNow: [NO_PLOUGH, STRAW] },
};
