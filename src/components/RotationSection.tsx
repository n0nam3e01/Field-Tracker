"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CROP_GROUPS, CROPS, SOURCES, type Crop, type CropGroup, type SourceTag } from "@/lib/crops/crops";
import type { FrostFreeYear } from "@/lib/crops/frost";
import { nextSpring, planNext, tenOf, WATER_SAME_MM, type CropFit, type FarmerDays, type WaterWord } from "@/lib/crops/rotation";
import { cellSizeKm } from "@/lib/power/grid";
import type { PowerSeries } from "@/lib/power/types";
import { cropCase, optionText } from "@/lib/ai/plain";
import { buildFacts } from "@/lib/ai/summary";
import { copy, useLang } from "@/lib/i18n/lang";
import { cropName, placeLabel } from "@/lib/i18n/format";
import { Hint } from "./Hint";
import { RotationSummary } from "./RotationSummary";
import styles from "./RotationSection.module.css";
import ui from "./ui.module.css";

export const ROTATION_YEARS = 3;

export interface RotationInput {
  /** Crops of the last three years, oldest first. */
  years: (string | null)[];
  /** Days from sowing to harvest the farmer typed, by crop id. */
  days: FarmerDays;
}

const T = copy(
  {
    you: "What did you sow in the last 3 years?",
    choose: "Choose a crop",
    groups: { cereal: "Grain and buckwheat", oilseed: "Oil crops", legume: "Pulses and hay", other: "Root crops", fallow: "No crop" } as Record<CropGroup, string>,
    prompt: "Choose three crops, and you will see what to sow next. The same crop every year? Choose it three times.",
    noYear: "No complete year of temperature data here, so frost cannot be checked.",
    title: (y: number) => `What to sow in spring ${y}`,
    tip: "our tip",
    none: "The crops we can advise rarely beat the frost here",
    noneWhy: "Each of them makes it to harvest in fewer than 5 years out of 10. Ask an agronomist about the fastest varieties.",
    next: (c: string) => `When to sow ${c}`,
    compare: "Side by side",
    cols: ["Years it beats the frost", "Water needed", "Feeds the soil"],
    again: (y: number) => `again, as in ${y}`,
    ten: (x: number) => `${x} of 10`,
    w: { less: "less", "about the same": "the same", more: "more", unknown: "no data" } as Record<WaterWord, string>,
    adds: "can add", none2: "no", unknown: "no data",
    words: "How do they differ? In words, by AI",
    how: "How we choose",
    rules: "The rules",
    r1: "We advise only wheat and the crops FAO names for the north of Kazakhstan.",
    r2: "The field rests from relatives, because they share diseases. Canola comes back after 3 years, lentil after 2; we use 2 for every pulse.",
    r3: "Flax comes back after 3 years, and not straight after canola or potato.",
    r4: "Buckwheat does not go straight after pulses, canola or sunflower. Canola waits 3 years after sunflower and one after flax or pulses. Sunflower comes back after 3 years and not straight after canola: that is our choice.",
    r5: "Each option is good for something else. After two years of grain a break comes first; after a break, grain does. An option that makes it before frost clearly more often moves to the top. A crop that makes it less than 5 years out of 10 is not offered.",
    count: (p: string) => `Frost: we sow each crop on its best date, the same one as in “When to sow”, and count the years without frost until harvest (${p}, NASA POWER).`,
    facts: "Numbers for these crops",
    ripens: (a: number, b: number, d: number, own: boolean) => `ripens in ${a}–${b} days, we count ${d}${own ? " (your number)" : ""}`,
    water: (a: number, b: number) => `water ${a}–${b} mm a season`,
    n: (a: number, b: number) => `nitrogen ${a}–${b} kg per hectare`,
    waterNote: (mm: number) => `Water: a world guide for watered fields, good only for comparing crops. A difference under ${mm} mm counts as “the same”.`,
    nk: "What we don't know",
    nks: (cell: string) => ["Your soil, pests, weeds, equipment, prices and buyers.", "The days and the nitrogen are from Canada (Saskatchewan, Ontario), not from Kazakhstan. Check them for your varieties.", `The weather is for about ${cell}, not your field. Many crops survive a light frost.`],
    src: (tag: string, title: string) => `Source ${tag}: ${title}`,
    km: "km",
  },
  {
    you: "Что вы сеяли последние 3 года?",
    choose: "Выберите культуру",
    groups: { cereal: "Зерновые и крупяные", oilseed: "Масличные", legume: "Бобовые и травы", other: "Корнеплоды и картофель", fallow: "Без культуры" } as Record<CropGroup, string>,
    prompt: "Выберите три культуры, и вы увидите, что посеять дальше. Каждый год одна и та же культура? Выберите её три раза.",
    noYear: "Здесь нет полного года данных о температуре, проверить заморозки нельзя.",
    title: (y: number) => `Что посеять весной ${y} года`,
    tip: "наш совет",
    none: "Культуры, которые мы советуем, здесь редко успевают до заморозка",
    noneWhy: "Каждая успевает меньше чем в 5 годах из 10. Спросите агронома о самых быстрых сортах.",
    next: (c: string) => `Когда сеять: ${c}`,
    compare: "Сравните",
    cols: ["Успевает до заморозка, лет", "Воды нужно", "Азот в почву"],
    again: (y: number) => `снова, как в ${y}`,
    ten: (x: number) => `${x} из 10`,
    w: { less: "меньше", "about the same": "столько же", more: "больше", unknown: "нет данных" } as Record<WaterWord, string>,
    adds: "может дать", none2: "нет", unknown: "нет данных",
    words: "Чем они отличаются? Словами, пишет ИИ",
    how: "Как мы выбираем",
    rules: "Правила",
    r1: "Советуем только пшеницу и культуры, которые FAO называет для севера Казахстана.",
    r2: "Поле отдыхает от родственных культур: болезни у них общие. Рапс возвращаем через 3 года, чечевицу через 2; тот же срок берём для всех бобовых.",
    r3: "Лён возвращаем через 3 года и не ставим сразу после рапса или картофеля.",
    r4: "Гречиху не ставим сразу после бобовых, рапса и подсолнечника. Рапс ждёт 3 года после подсолнечника и год после льна и бобовых. Подсолнечник возвращаем через 3 года и не ставим сразу после рапса: так решили мы сами.",
    r5: "Каждый вариант хорош для своего. После двух лет зерновых первым идёт перерыв, после перерыва — зерновые. Вариант, который заметно чаще успевает до заморозка, поднимается наверх. Культуру, которая успевает меньше 5 лет из 10, не советуем.",
    count: (p: string) => `Заморозки: сеем каждую культуру в её лучший день, тот же, что в «Когда сеять», и считаем годы без заморозка до уборки (${p}, NASA POWER).`,
    facts: "Цифры по этим культурам",
    ripens: (a: number, b: number, d: number, own: boolean) => `созревает за ${a}–${b} дней, считаем ${d}${own ? " (ваше число)" : ""}`,
    water: (a: number, b: number) => `вода ${a}–${b} мм за сезон`,
    n: (a: number, b: number) => `азот ${a}–${b} кг на гектар`,
    waterNote: (mm: number) => `Вода — мировой справочник для поливных полей, годится только для сравнения культур. Разницу меньше ${mm} мм считаем «столько же».`,
    nk: "Чего мы не знаем",
    nks: (cell: string) => ["Вашу почву, вредителей, сорняки, технику, цены и покупателей.", "Сроки созревания и азот — из Канады (Саскачеван, Онтарио), а не из Казахстана. Сверьте их со своими сортами.", `Погода — по участку около ${cell}, а не по вашему полю. Многие культуры переносят лёгкий заморозок.`],
    src: (tag: string, title: string) => `Источник ${tag}: ${title}`,
    km: "км",
  },
  {
    you: "Соңғы 3 жылда не ектіңіз?",
    choose: "Дақылды таңдаңыз",
    groups: { cereal: "Дәнді және жарма", oilseed: "Майлы", legume: "Бұршақ және шөп", other: "Тамыржемістер мен картоп", fallow: "Дақылсыз" } as Record<CropGroup, string>,
    prompt: "Үш дақылды таңдаңыз, сонда әрі қарай не егу керегін көресіз. Жыл сайын бір дақыл ма? Оны үш рет таңдаңыз.",
    noYear: "Мұнда температураның толық бір жылдық дерегі жоқ, үсікті тексеру мүмкін емес.",
    title: (y: number) => `${y} жылдың көктемінде не егу керек`,
    tip: "біздің кеңес",
    none: "Біз ұсынатын дақылдар мұнда үсікке дейін сирек үлгереді",
    noneWhy: "Әрқайсысы 10 жылдың 5 жылынан азында үлгереді. Агрономнан ең тез пісетін сорттарды сұраңыз.",
    next: (c: string) => `Қашан егу: ${c}`,
    compare: "Салыстырыңыз",
    cols: ["Үсікке дейін үлгеретін жыл", "Қажет су", "Азот қосады"],
    again: (y: number) => `қайтадан, ${y} жылғыдай`,
    ten: (x: number) => `10-нан ${x}`,
    w: { less: "азырақ", "about the same": "бірдей", more: "көбірек", unknown: "дерек жоқ" } as Record<WaterWord, string>,
    adds: "мүмкін", none2: "жоқ", unknown: "дерек жоқ",
    words: "Айырмашылығы неде? Сөзбен, ЖИ жазады",
    how: "Қалай таңдаймыз",
    rules: "Ережелер",
    r1: "Тек бидай мен FAO Қазақстанның солтүстігі үшін атаған дақылдарды ұсынамыз.",
    r2: "Алқап туыс дақылдардан дем алады: олардың аурулары ортақ. Рапсты 3 жылдан, жасымықты 2 жылдан кейін қайтарамыз; барлық бұршаққа осы мерзімді аламыз.",
    r3: "Зығырды 3 жылдан кейін қайтарамыз, рапс не картоптан кейін бірден екпейміз.",
    r4: "Қарақұмықты бұршақ, рапс және күнбағыстан кейін бірден екпейміз. Рапс күнбағыстан кейін 3 жыл, зығыр мен бұршақтан кейін бір жыл күтеді. Күнбағысты 3 жылдан кейін қайтарамыз және рапстан кейін бірден екпейміз: мұны өзіміз шештік.",
    r5: "Әр нұсқаның өз пайдасы бар. Екі жыл дәнді дақылдан кейін алдымен үзіліс, үзілістен кейін дәнді дақыл тұрады. Үсікке дейін анағұрлым жиі үлгеретін нұсқа жоғары көтеріледі. 10 жылдың 5-інен аз үлгеретін дақылды ұсынбаймыз.",
    count: (p: string) => `Үсік: әр дақылды ең жақсы күні егеміз («Қашан егу» бөліміндегі күн) және жинауға дейін үсіксіз жылдарды санаймыз (${p}, NASA POWER).`,
    facts: "Осы дақылдардың сандары",
    ripens: (a: number, b: number, d: number, own: boolean) => `${a}–${b} күнде піседі, есепте ${d}${own ? " (сіздің саныңыз)" : ""}`,
    water: (a: number, b: number) => `су маусымына ${a}–${b} мм`,
    n: (a: number, b: number) => `азот гектарына ${a}–${b} кг`,
    waterNote: (mm: number) => `Су — суармалы алқаптарға арналған әлемдік анықтамалық, тек дақылдарды салыстыруға жарайды. ${mm} мм-ден аз айырма «бірдей» деп саналады.`,
    nk: "Біз не білмейміз",
    nks: (cell: string) => ["Топырағыңыз, зиянкестер, арамшөп, техника, баға және сатып алушылар.", "Пісу мерзімі мен азот — Канададан (Саскачеван, Онтарио), Қазақстаннан емес. Өз сорттарыңызбен салыстырыңыз.", `Ауа райы — шамамен ${cell} аумақ бойынша, алқабыңыз бойынша емес. Көп дақыл әлсіз үсікке шыдайды.`],
    src: (tag: string, title: string) => `Дереккөз ${tag}: ${title}`,
    km: "км",
  },
);

function Src({ tag }: { tag: SourceTag }) {
  const lang = useLang();
  return <a href={`#src-${tag}`} className={styles.src} aria-label={T[lang].src(tag, SOURCES[tag].title)}>[{tag}]</a>;
}

/** A disclosure that builds its content only while it is open: closed details cost nothing on a phone. */
function Lazy({ title, children }: { title: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{title}</summary>
      {open && <div>{children()}</div>}
    </details>
  );
}

interface Props {
  series: PowerSeries;
  ffy: FrostFreeYear[];
  input: RotationInput;
  onChange: (next: RotationInput) => void;
  /** Opens "When to sow" for this crop. */
  onSowing: (cropId: string) => void;
}

export function RotationSection({ series, ffy, input, onChange, onSowing }: Props) {
  const lang = useLang();
  const t = T[lang];
  const cn = (c: Crop) => cropName(lang, c);
  const { years, days } = input;
  const spring = nextSpring(series.end);
  const period = ffy.length ? `${ffy[0]!.year}–${ffy[ffy.length - 1]!.year}` : "";
  const key = years.every((y) => y !== null) ? years.join(",") : null;
  const plan = useMemo(() => (key && ffy.length ? planNext(key.split(","), spring, ffy, days) : null), [key, spring, ffy, days]);
  // The option being read. Belongs to these three crops: a new history starts at the tip again.
  const [seen, setSeen] = useState<{ key: string | null; crop: string } | null>(null);
  const at = plan ? Math.max(0, plan.options.findIndex((o) => seen?.key === key && o.fit.crop.id === seen.crop)) : 0;
  const option = plan?.options[at] ?? null;
  const text = plan && option ? optionText(lang, option, plan) : null;

  const last = plan?.repeat ?? null;
  const row = (f: CropFit, water: WaterWord | null, note: string | null, on: boolean) => {
    const x = tenOf(f);
    const y = last && tenOf(last);
    // No figure in the source is "no data", not "no": chickpea, beans and soybean are pulses too.
    const n = f.crop.nFixKgHa ? t.adds : f.crop.family === "legume" ? t.unknown : t.none2;
    return (
      <tbody key={`${f.crop.id}${note ? "-again" : ""}`} data-on={on || undefined}>
        <tr><th scope="rowgroup" colSpan={3}>{cn(f.crop)}{note && <small> {note}</small>}</th></tr>
        <tr>
        <td data-good={(water && x !== null && y !== null && x > y) || undefined}>{x === null ? t.unknown : t.ten(x)}</td>
        <td data-good={water === "less" || undefined} data-bad={water === "more" || undefined}>{water ? t.w[water] : "—"}</td>
        <td data-good={f.crop.nFixKgHa !== null || undefined}>{n}</td>
        </tr>
      </tbody>
    );
  };

  const cell = cellSizeKm(series.lat);
  const cellText = `${Math.round(cell.northSouth)} × ${Math.round(cell.eastWest)} ${t.km}`;

  return (
    <div className={ui.stack}>
      <section className={`${ui.card} ${ui.stack}`} aria-labelledby="rotations">
        <h2 id="rotations" className={styles.q}>{t.you} <Hint term="rotation" /></h2>
        <div className={styles.selects}>
          {years.map((v, i) => (
            <label key={i} className={styles.year}>
              <span>{spring - years.length + i}</span>
              <select className={ui.select} value={v ?? ""} onChange={(e) => onChange({ ...input, years: years.map((y, j) => (j === i ? e.target.value || null : y)) })}>
                <option value="">{t.choose}</option>
                {CROP_GROUPS.map((g) => (
                  <optgroup key={g} label={t.groups[g]}>
                    {CROPS.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{cn(c)}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          ))}
        </div>
      </section>

      {ffy.length === 0 && <p>{t.noYear}</p>}
      {ffy.length > 0 && !plan && <p className={styles.prompt}>{t.prompt}</p>}
      {plan && !option && (
        <section className={ui.card} aria-live="polite">
          <h3 className={ui.answer}>{t.none}</h3>
          <p className={ui.sub}>{t.noneWhy}</p>
        </section>
      )}
      {plan && option && text && last && (
        <>
          <section className={`${ui.card} ${ui.stack}`} aria-labelledby="next-title">
            <h3 id="next-title" className={styles.q}>{t.title(plan.year)}</h3>
            <div className={styles.options} role="group" aria-labelledby="next-title">
              {plan.options.map((o, i) => (
                <button key={o.fit.crop.id} type="button" className={styles.option} aria-pressed={i === at} onClick={() => setSeen({ key, crop: o.fit.crop.id })}>
                  <span className={styles.radio} aria-hidden="true" />
                  <span>
                    <b>{cn(o.fit.crop)}</b>
                    <small>{optionText(lang, o, plan).goal}</small>
                  </span>
                  {i === 0 && <em>{t.tip}</em>}
                </button>
              ))}
            </div>
            <div aria-live="polite" className={styles.reasons}>
              <p>{[text.situation, text.why].filter(Boolean).join(" ")}</p>
              <p>{[text.frost, text.water, text.caution].filter(Boolean).join(" ")}</p>
              {text.also && <p className={ui.fine}>{text.also}</p>}
            </div>
            <button type="button" className={`${ui.go} ${ui.wide}`} onClick={() => onSowing(option.fit.crop.id)}>{t.next(cropCase(lang, option.fit.crop, "nom"))}</button>
          </section>

          <section aria-labelledby="compare">
            <h3 id="compare" className={styles.q}>{t.compare}</h3>
            <table className={styles.board}>
              <thead><tr>{t.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              {plan.options.map((o, i) => row(o.fit, o.water, null, i === at))}
              {last.crop.group !== "fallow" && row(last, null, t.again(plan.year - 1), false)}
            </table>
          </section>

          {/* Asked for only when the farmer opens it. It retells the facts above and says who each option suits. */}
          <Lazy title={t.words}>{() => <RotationSummary facts={buildFacts(plan, period, placeLabel(lang, series.id, series.label), lang)} />}</Lazy>

          <Lazy title={t.how}>
            {() => (
              <div className={`${ui.stack} ${styles.how}`}>
                <h4>{t.rules}</h4>
                <ul>
                  <li>{t.r1} <Src tag="K1" /></li>
                  <li>{t.r2} <Src tag="C6" /></li>
                  <li>{t.r3} <Src tag="C7" /></li>
                  <li>{t.r4} <Src tag="C8" /> <Src tag="C9" /></li>
                  <li>{t.r5}</li>
                  <li>{t.count(period)}</li>
                </ul>
                <h4>{t.facts}</h4>
                <ul>
                  {[...plan.options.map((o) => o.fit), ...(plan.options.some((o) => o.fit.crop.id === last.crop.id) ? [] : [last])].map(({ crop: c, days: d, daysSource }) => (c.days || c.waterMm || c.nFixKgHa) && (
                    <li key={c.id}>
                      <b>{cn(c)}</b>
                      {c.days && d !== null && <>: {t.ripens(c.days.range[0], c.days.range[1], d, daysSource === "farmer")} <Src tag={c.days.source} /></>}
                      {c.waterMm && <>; {t.water(c.waterMm[0], c.waterMm[1])} <Src tag="C1" /></>}
                      {c.nFixKgHa && <>; {t.n(c.nFixKgHa[0], c.nFixKgHa[1])} <Src tag="C3" /></>}
                    </li>
                  ))}
                </ul>
                <p className={ui.fine}>{t.waterNote(WATER_SAME_MM)}</p>
                <h4>{t.nk}</h4>
                <ul>{t.nks(cellText).map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            )}
          </Lazy>
        </>
      )}
    </div>
  );
}
