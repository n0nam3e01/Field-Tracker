"use client";

import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import { fullDate, LOCALE } from "@/lib/i18n/format";
import { erodedArableShare, KZ_DEGRADED_SHARE_2019, LAND_SOURCES, PLACE_REGION, REGION_LAND, type LandSourceTag, type RegionId } from "@/lib/land/kz";
import styles from "./ThreatCard.module.css";

const num = (lang: Lang, v: number) => v.toLocaleString(LOCALE[lang], { maximumFractionDigits: 2 });

/** Region name as it reads inside the title ("Land in …" / «Земли …»: Russian needs the genitive). Display only. */
const REGION_TITLE: Record<RegionId, Record<Lang, string>> = {
  akmola: { en: "Akmola region", ru: "Акмолинской области", kk: "Ақмола облысының" },
  kostanay: { en: "Kostanay region", ru: "Костанайской области", kk: "Қостанай облысының" },
  "north-kazakhstan": { en: "North Kazakhstan region", ru: "Северо-Казахстанской области", kk: "Солтүстік Қазақстан облысының" },
};

const T = copy(
  {
    title: (region: string) => `Land in ${region}`,
    leadShare: (share: string) => `About ${share}% of the region's cropland is eroded`,
    leadHa: (eroded: string) => `${eroded} thousand ha of the region's cropland is eroded`,
    asOfCalc: "our calculation from official data, 1 November 2022",
    asOf: "official data, 1 November 2022",
    notYours: "Whole region, not your field.",
    more: "More",
    official: "Source: Ministry of Ecology national report, as of 1 November 2022.",
    arable: (eroded: string, share: string | null, arable: string | null) =>
      `Eroded cropland: ${eroded} thousand ha${share && arable ? `, about ${share}% of ${arable} thousand ha of cropland (our calculation)` : ""}.`,
    degree: (slight: string, strong: string) => `Mostly slight: ${slight} thousand ha slight, ${strong} thousand ha medium or strong.`,
    farmland: (all: string, water: string, wind: string) =>
      `All eroded farmland: ${all} thousand ha (by water ${water}, by wind ${wind}).`,
    national: (pct: string) => `All of Kazakhstan: ${pct}% of land degraded (2019).`,
    source: (tag: string, title: string) => `Source ${tag}: ${title}`,
  },
  {
    title: (region: string) => `Земли ${region}`,
    leadShare: (share: string) => `Около ${share}% пашни области — с эрозией`,
    leadHa: (eroded: string) => `${eroded} тыс. га пашни области — с эрозией`,
    asOfCalc: "наш расчёт по официальным данным на 1 ноября 2022 г.",
    asOf: "официальные данные на 1 ноября 2022 г.",
    notYours: "Это вся область, а не ваше поле.",
    more: "Подробнее",
    official: "Источник: национальный доклад Минэкологии, на 1 ноября 2022 г.",
    arable: (eroded: string, share: string | null, arable: string | null) =>
      `Пашня с эрозией: ${eroded} тыс. га${share && arable ? `, около ${share}% из ${arable} тыс. га пашни (наш расчёт)` : ""}.`,
    degree: (slight: string, strong: string) => `В основном слабая: ${slight} тыс. га слабая, ${strong} тыс. га средняя или сильная.`,
    farmland: (all: string, water: string, wind: string) =>
      `Все с/х угодья с эрозией: ${all} тыс. га (смыв водой ${water}, выдувание ветром ${wind}).`,
    national: (pct: string) => `Весь Казахстан: ${pct}% земель деградировано (2019).`,
    source: (tag: string, title: string) => `Источник ${tag}: ${title}`,
  },
  {
    title: (region: string) => `${region} жерлері`,
    leadShare: (share: string) => `Облыс егістігінің шамамен ${share}%-ы эрозияға ұшыраған`,
    leadHa: (eroded: string) => `Облыс егістігінің ${eroded} мың га-сы эрозияға ұшыраған`,
    asOfCalc: "2022 жылғы 1 қарашадағы ресми деректер бойынша біздің есеп",
    asOf: "2022 жылғы 1 қарашадағы ресми деректер",
    notYours: "Бұл бүкіл облыс, сіздің алқабыңыз емес.",
    more: "Толығырақ",
    official: "Дереккөз: Экология министрлігінің ұлттық баяндамасы, 2022 жылғы 1 қараша.",
    arable: (eroded: string, share: string | null, arable: string | null) =>
      `Эрозияға ұшыраған егістік: ${eroded} мың га${share && arable ? `, ${arable} мың га егістіктің шамамен ${share}%-ы (біздің есеп)` : ""}.`,
    degree: (slight: string, strong: string) => `Көбіне әлсіз: ${slight} мың га әлсіз, ${strong} мың га орташа немесе күшті.`,
    farmland: (all: string, water: string, wind: string) =>
      `Эрозияға ұшыраған барлық а/ш алқаптары: ${all} мың га (сумен шайылған ${water}, желмен ұшқан ${wind}).`,
    national: (pct: string) => `Бүкіл Қазақстан: жердің ${pct}%-ы тозған (2019).`,
    source: (tag: string, title: string) => `Дереккөз ${tag}: ${title}`,
  },
);

function Src({ tag }: { tag: LandSourceTag }) {
  const lang = useLang();
  const s = LAND_SOURCES[tag];
  return (
    <a href={`#src-${tag}`} className={styles.src} aria-label={T[lang].source(tag, lang === "en" ? s.title : s.titleRu)}>
      [{tag}]
    </a>
  );
}

/** Official land-condition figures for the region of the chosen place: one plain line, the rest under "More". */
export function LandCondition({ placeId }: { placeId: string }) {
  const lang = useLang();
  const t = T[lang];
  const regionId = PLACE_REGION[placeId];
  if (!regionId) return null; // regional figures are known only for the saved towns
  const r = REGION_LAND[regionId];
  const share = erodedArableShare(r);
  const n = (v: number) => num(lang, v);
  return (
    <section className={styles.actionsNow} aria-labelledby="land-condition">
      <h3 id="land-condition" className={styles.actionsTitle}>
        {t.title(REGION_TITLE[regionId][lang])}
      </h3>
      <p className={styles.compare}>
        {share === null ? t.leadHa(n(r.erodedArable)) : t.leadShare(n(share))} ({share === null ? t.asOf : t.asOfCalc}{" "}
        <Src tag="L1" />
        ). {t.notYours}
      </p>
      <details className={styles.details}>
        <summary>{t.more}</summary>
        <p>{t.official}</p>
        <ul>
          <li>
            {t.arable(n(r.erodedArable), share === null ? null : n(share), r.arable === null ? null : n(r.arable))} <Src tag="L1" />
          </li>
          <li>
            {t.degree(n(r.erodedArableSlight), n(r.erodedArableStrong))} <Src tag="L1" />
          </li>
          <li>
            {t.farmland(n(r.erodedAgri), n(r.erodedAgriWater), n(r.erodedAgriWind))} <Src tag="L1" />
          </li>
          <li>
            {t.national(n(KZ_DEGRADED_SHARE_2019))} <Src tag="L2" />
          </li>
        </ul>
      </details>
    </section>
  );
}

/** Source list for the Sources tab. */
export function LandSources({ readLabel }: { readLabel: string }) {
  const lang = useLang();
  return (
    <ul>
      {(Object.keys(LAND_SOURCES) as LandSourceTag[]).map((tag) => {
        const s = LAND_SOURCES[tag];
        return (
          <li key={tag} id={`src-${tag}`}>
            [{tag}]{" "}
            <a href={s.url} target="_blank" rel="noreferrer">
              {lang === "en" ? s.title : s.titleRu}
            </a>
            , {s.publisher}, {readLabel} {fullDate(lang, s.read)}.
            {tag === "L3" &&
              (lang === "kk"
                ? " Тек анықтама үшін, нәтижелерде қолданылмайды: мәндер жылдар бойы қайталанады, Қостанай облысы бойынша 2023 жылы түсіндірмесіз секіріс, 2025 жыл — жаңа ішінара зерттеу."
                : lang === "ru"
                ? " Только для справки, в результатах не используется: значения годами повторяются, по Костанайской области скачок в 2023 году без объяснения, 2025 год — новое частичное обследование."
                : " Reference only, not used in results: values repeat for years, Kostanay jumps in 2023 without explanation, 2025 is a new partial survey.")}
          </li>
        );
      })}
    </ul>
  );
}
