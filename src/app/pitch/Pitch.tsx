"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { LangSwitch } from "@/components/LangSwitch";
import { daysWord, fullDate } from "@/lib/i18n/format";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import type { SeasonSummary, ThreatId, ThreatResult } from "@/lib/indices/threats";
import { LAND_SOURCES, REGION_LAND } from "@/lib/land/kz";
import { TeamSlides } from "../team/Team";
import { followScroll, STEP } from "./phone";
import styles from "./pitch.module.css";

export interface PitchFacts {
  summary: SeasonSummary;
  dataEnd: string;
}

/* The frost dates in problemText (10 April 1995, 1 June 1985) are also from that station, see "Range of the last spring frost" there. */
/** Longest dry spell of 1991 at the Kustanai weather station, days (data/stations/README.md, NOAA GHCN-Daily). */
const STATION_1991 = 78;
/** Arable land of the two regions whose figure the report gives (Akmola, North Kazakhstan), million ha. */
const ARABLE_MLN = Math.round(((REGION_LAND.akmola.arable ?? 0) + (REGION_LAND["north-kazakhstan"].arable ?? 0)) / 1000);

const SLIDES = ["start", "problem", "people", "answers", "trust", "plans", "meet", "amir", "alinur", "team", "open"] as const;
const SHOTS = ["season", "crops", "sowing"] as const;

const T = copy(
  {
    open: "Open the app",
    openShort: "Open",
    how: "See how it works",
    title: "How the season went, what to sow and when",
    lead: "Field Tracker helps farmers in northern Kazakhstan. Pick your village and get the answer in plain words, from NASA weather data since 1981.",
    mm: "mm",
    problem: "You have to sow before you know the year",
    problemText: "From 1981 to 2006 the last spring frost at the Kostanay weather station came as early as 10 April (1995) and as late as 1 June (1985). Frost can kill the shoots of an early field, and a late one may not ripen before autumn.",
    problemEnd: "NASA publishes its weather records for free, as tables of codes in English. It is hard to tell from them what to sow and when, and a forecast covers only the next few days.",
    chart: "Rain in the season near Kostanay, mm",
    chartTitle: (y: number, a: number, b: number) => `${y}: ${a} mm of rain. A year later: ${b} mm.`,
    chartHelp: "Drag across the chart or use the arrow keys to see each year.",
    chartSource: "Rain: NASA POWER, 1 April – 30 September. Frost: NOAA GHCN-Daily, Kostanay station, 1981–2006.",
    people: "For a farmer with a phone in the field",
    needs: [
      ["Has never studied agronomy or worked with maps", "We write in plain words and put a “?” with an explanation next to every hard term."],
      ["The signal is weak out there", "A place you have opened before opens without internet."],
      ["Speaks Kazakh or Russian", "All answers come in Kazakh, Russian and English."],
      ["Checks advice with an agronomist", "The app prints one sheet with the numbers, their sources and questions to ask."],
    ],
    arable: (n: number) => `${n} million ha`,
    arableText: "of arable land in just two regions: Akmola and North Kazakhstan",
    landSource: "National environment report of Kazakhstan, 2022",
    answers: "What the app answers",
    shots: {
      season: ["How did the season go?", "How much rain, heat, frost and soil moisture there was, and how many days in a row had no rain. Next to each number is what is usual here since 1981."],
      crops: ["What to sow?", "Enter what you sowed in the last three years. The app offers up to three crops and explains what each is good for."],
      sowing: ["When to sow?", "The dates after which frost before harvest was rarest. The app works them out from every year since 1981."],
    },
    shotNote: "Real screens of the app, near Kostanay. The crops of the last three years are an example.",
    alt: (q: string) => `App screen: ${q}`,
    trust: "The numbers can be checked",
    station: (y: number) => `Longest dry spell near Kostanay, ${y}`,
    stationA: "NASA estimate",
    stationB: "weather station",
    stationText: "Both show the longest dry spell in 1991. That year they differ by 18 days, on average by about 5, so day counts are approximate. We have checked one station so far.",
    stationSource: "NASA POWER and NOAA GHCN-Daily, Kostanay station, 1981–2005.",
    rules: "The app chooses crops by fixed rules. AI only retells the result in simple words.",
    limits: "What the app cannot do",
    limitList: [
      "See the weather over one field: this is a NASA estimate for an area about 55 km across, not a measurement in the field.",
      "Predict the harvest, the damage or the price.",
      "Know your variety: days to harvest come mostly from Canadian guides until you enter your own.",
      "Replace an agronomist: no agronomist has checked our rules yet.",
    ],
    plans: "What comes next",
    plansText: "First we check the advice with an agronomist and farmers, then we add more.",
    steps: [
      ["Works now", ["Three questions answered for any place in the north", "Three languages", "Saved places without internet", "A sheet for the agronomist"]],
      ["Next step", ["An agronomist checks the crop rules", "Farmers try the app on their own phones", "Days to harvest for varieties grown in Kazakhstan", "Checks against more weather stations", "A native speaker checks the Kazakh text"]],
      ["Later", ["The state of your own field from satellite pictures", "Soil types", "Other regions of Kazakhstan"]],
    ],
    final: "See how the season went in your village",
    finalText: "Search for it by name. You do not need an account.",
    foot: (d: string) => `Weather: NASA POWER, data through ${d}. NASA does not endorse this project.`,
    prev: "Previous slide",
    next: "Next slide",
    slides: "Slides",
  },
  {
    open: "Открыть приложение",
    openShort: "Открыть",
    how: "Как это работает",
    title: "Каким был сезон, что сеять и когда",
    lead: "Field Tracker помогает фермеру на севере Казахстана. Выберите своё село и получите ответ простыми словами, по данным NASA о погоде с 1981 года.",
    mm: "мм",
    problem: "Сеять пора, а\u00a0каким будет год, неизвестно",
    problemText: "С 1981 по 2006 год последний весенний заморозок на метеостанции Костанай бывал и 10\u00a0апреля (1995 год), и 1\u00a0июня (1985 год). Ранние всходы может побить мороз, а поздние посевы могут не созреть до осени.",
    problemEnd: "NASA бесплатно публикует свои данные о погоде, но это таблицы с кодами на английском. По ним трудно понять, что и когда сеять, а прогноз говорит только о ближайших днях.",
    chart: "Дождь за сезон под Костанаем, мм",
    chartTitle: (y: number, a: number, b: number) => `${y} год: ${a} мм дождя. Через год: ${b} мм.`,
    chartHelp: "Проведите по графику или нажимайте стрелки, чтобы увидеть каждый год.",
    chartSource: "Дождь: NASA POWER, с 1 апреля по 30 сентября. Заморозки: NOAA GHCN-Daily, станция Костанай, 1981–2006.",
    people: "Для фермера с\u00a0телефоном в\u00a0поле",
    needs: [
      ["Не изучал агрономию и не работал с картами", "Пишем простыми словами, а рядом с каждым сложным термином ставим «?» с объяснением."],
      ["В поле слабая связь", "Место, которое вы уже открывали, откроется без интернета."],
      ["Говорит по‑казахски или по‑русски", "Все ответы есть на казахском, русском и английском."],
      ["Советуется с агрономом", "Приложение печатает один лист: на нём цифры, источники и вопросы к агроному."],
    ],
    arable: (n: number) => `${n} млн га`,
    arableText: "пашни только в двух областях: Акмолинской и\u00a0Северо-Казахстанской",
    landSource: "Национальный доклад о состоянии окружающей среды РК, 2022",
    answers: "На что отвечает приложение",
    shots: {
      season: ["Каким был сезон?", "Сколько было дождя, жары, заморозков и влаги в почве, сколько дней подряд не было дождя. Рядом с каждым числом стоит, как здесь бывает обычно с 1981 года."],
      crops: ["Что сеять?", "Укажите, что вы сеяли последние три года. Приложение предложит до трёх культур и объяснит, чем полезна каждая."],
      sowing: ["Когда сеять?", "Даты посева, после которых заморозки до уборки бывали реже всего. Приложение считает их по всем годам с 1981-го."],
    },
    shotNote: "Настоящие экраны приложения, Костанай. Культуры за три года взяты для примера.",
    alt: (q: string) => `Экран приложения: ${q}`,
    trust: "Цифры можно проверить",
    station: (y: number) => `Дольше всего без дождя под Костанаем, ${y} год`,
    stationA: "расчёт NASA",
    stationB: "метеостанция",
    stationText: "И NASA, и метеостанция показывают: дольше всего без дождя было в 1991 году. В тот год они расходятся на 18 дней, в среднем примерно на 5, поэтому число дней примерное. Пока проверили одну станцию.",
    stationSource: "NASA POWER и NOAA GHCN-Daily, станция Костанай, 1981–2005.",
    rules: "Культуры приложение выбирает по заданным правилам. ИИ только пересказывает результат простыми словами.",
    limits: "Чего приложение не умеет",
    limitList: [
      "Видеть погоду над одним полем: это расчёт NASA для округи шириной около 55 км, а не замер на поле.",
      "Предсказывать урожай, ущерб или цены.",
      "Знать ваш сорт: дни до уборки взяты в основном из канадских справочников, пока вы не введёте свои.",
      "Заменить агронома: наши правила агроном ещё не проверял.",
    ],
    plans: "Что дальше",
    plansText: "Сначала проверим советы с агрономом и фермерами, потом добавим новое.",
    steps: [
      ["Уже работает", ["Ответы на три вопроса для любого места на севере", "Три языка", "Сохранённые места без интернета", "Лист для агронома"]],
      ["Следующий шаг", ["Агроном проверит правила выбора культур", "Фермеры попробуют приложение на своих телефонах", "Дни до уборки для сортов, которые сеют в Казахстане", "Сверка с другими метеостанциями", "Носитель языка проверит казахский текст"]],
      ["Потом", ["Состояние вашего поля по снимкам со спутника", "Типы почвы", "Другие области Казахстана"]],
    ],
    final: "Посмотрите, каким был сезон у вашего села",
    finalText: "Найдите его по названию. Регистрироваться не нужно.",
    foot: (d: string) => `Погода: NASA POWER, данные по ${d}. NASA не поддерживает и не одобряет этот проект.`,
    prev: "Предыдущий слайд",
    next: "Следующий слайд",
    slides: "Слайды",
  },
  {
    open: "Қосымшаны ашу",
    openShort: "Ашу",
    how: "Қалай жұмыс істейді",
    title: "Маусым қандай болды, не егу керек және қашан",
    lead: "Field Tracker Қазақстанның солтүстігіндегі фермерге көмектеседі. Ауылыңызды таңдап, NASA-ның 1981 жылдан бергі ауа райы деректері бойынша қарапайым сөзбен жауап аласыз.",
    mm: "мм",
    problem: "Егу керек, ал жылдың қандай болары белгісіз",
    problemText: "1981–2006 жылдары Қостанай метеостанциясында көктемгі соңғы үсік 10 сәуірде де (1995), 1\u00a0маусымда да (1985) болған. Ерте шыққан көкті үсік шалуы мүмкін, ал кеш егілген егін күзге дейін піспей қалуы мүмкін.",
    problemEnd: "NASA ауа райы деректерін тегін жариялайды, бірақ олар ағылшын тіліндегі кодты кестелер. Олардан нені қашан егу керегін түсіну қиын, ал болжам алдағы бірнеше күнді ғана айтады.",
    chart: "Қостанай маңындағы маусымдық жаңбыр, мм",
    chartTitle: (y: number, a: number, b: number) => `${y} жыл: ${a} мм жаңбыр. Бір жылдан кейін: ${b} мм.`,
    chartHelp: "Әр жылды көру үшін саусағыңызды графиктің үстімен жүргізіңіз немесе бағыттауыш пернелерді басыңыз.",
    chartSource: "Жаңбыр: NASA POWER, 1 сәуір – 30 қыркүйек. Үсік: NOAA GHCN-Daily, Қостанай станциясы, 1981–2006.",
    people: "Далада телефон ұстаған фермерге",
    needs: [
      ["Агрономияны оқымаған, картамен жұмыс істемеген", "Қарапайым сөзбен жазамыз, әр қиын сөздің жанына түсіндірмесі бар «?» қоямыз."],
      ["Далада байланыс әлсіз", "Бұрын ашқан жеріңіз интернетсіз ашылады."],
      ["Қазақша немесе орысша сөйлейді", "Барлық жауап қазақ, орыс және ағылшын тілдерінде бар."],
      ["Агрономмен ақылдасады", "Қосымша бір парақ басып шығарады: онда сандар, дереккөздер және агрономға сұрақтар бар."],
    ],
    arable: (n: number) => `${n} млн га`,
    arableText: "егістік тек екі облыста: Ақмола мен Солтүстік Қазақстанда",
    landSource: "ҚР қоршаған ортаның жай-күйі туралы ұлттық баяндама, 2022",
    answers: "Қосымша неге жауап береді",
    shots: {
      season: ["Маусым қандай болды?", "Жаңбыр, ыстық, үсік және топырақ ылғалы қанша болды, қатарынан неше күн жаңбыр жаумады. Әр санның жанында 1981 жылдан бергі әдеттегі жағдай тұр."],
      crops: ["Не егу керек?", "Соңғы үш жылдың дақылдарын айтасыз. Қосымша үшке дейін дақыл ұсынып, әрқайсысының пайдасын айтады."],
      sowing: ["Қашан егу керек?", "Осы күндері егілсе, жинауға дейін үсік ең сирек болған. Қосымша оларды 1981 жылдан бергі барлық жыл бойынша есептейді."],
    },
    shotNote: "Қосымшаның нағыз экрандары, Қостанай. Үш жылдың дақылдары мысал ретінде алынған.",
    alt: (q: string) => `Қосымша экраны: ${q}`,
    trust: "Сандарды тексеруге болады",
    station: (y: number) => `Қостанай маңындағы ең ұзақ жаңбырсыз кезең, ${y} жыл`,
    stationA: "NASA есебі",
    stationB: "метеостанция",
    stationText: "Екі дереккөз де ең ұзақ жаңбырсыз кезең 1991 жылы болғанын көрсетеді. Сол жылы айырма 18 күн, орташа алғанда 5 күндей, сондықтан күн саны шамамен алынған. Әзірге бір станция тексерілді.",
    stationSource: "NASA POWER және NOAA GHCN-Daily, Қостанай станциясы, 1981–2005.",
    rules: "Қосымша дақылдарды белгіленген ережелер бойынша таңдайды. ЖИ нәтижені қарапайым сөзбен ғана айтып береді.",
    limits: "Қосымша не істей алмайды",
    limitList: [
      "Бір алқаптың ауа райын көре алмайды: бұл ені шамамен 55 км төңірекке арналған NASA есебі, алқаптағы өлшем емес.",
      "Өнімді, шығынды немесе бағаны болжай алмайды.",
      "Сортыңызды білмейді: өз мәніңізді енгізгенше жинауға дейінгі күндер негізінен канадалық анықтамалықтан алынады.",
      "Агрономды алмастырмайды: ережелерімізді агроном әлі тексерген жоқ.",
    ],
    plans: "Әрі қарай не болады",
    plansText: "Алдымен кеңестерді агроном және фермерлермен тексереміз, содан кейін жаңасын қосамыз.",
    steps: [
      ["Қазір жұмыс істейді", ["Солтүстіктегі кез келген жер үшін үш сұраққа жауап", "Үш тіл", "Сақталған жерлер интернетсіз", "Агрономға арналған парақ"]],
      ["Келесі қадам", ["Агроном дақыл таңдау ережелерін тексереді", "Фермерлер қосымшаны өз телефонында сынайды", "Қазақстанда егілетін сорттардың жинауға дейінгі күндері", "Басқа метеостанциялармен салыстыру", "Қазақша мәтінді тіл иесі тексереді"]],
      ["Кейін", ["Спутник суреттері бойынша өз алқабыңыздың күйі", "Топырақ түрлері", "Қазақстанның басқа облыстары"]],
    ],
    final: "Ауылыңызда маусым қандай болғанын көріңіз",
    finalText: "Оны атауы бойынша табыңыз. Тіркелудің қажеті жоқ.",
    foot: (d: string) => `Ауа райы: NASA POWER, соңғы дерек күні: ${d}. NASA бұл жобаны қолдамайды және мақұлдамайды.`,
    prev: "Алдыңғы слайд",
    next: "Келесі слайд",
    slides: "Слайдтар",
  },
);

const threat = (s: SeasonSummary, id: ThreatId): ThreatResult => {
  const t = s.threats.find((x) => x.id === id);
  if (!t) throw new Error(`No "${id}" in the season summary.`);
  return t;
};

/** A phone built from plain boxes: a metal rim a few layers deep, side buttons, the camera cut-out and a status line. */
function Phone({ children, model }: { children: ReactNode; model?: Ref<HTMLDivElement> }) {
  return (
    <div className={styles.device}>
      <div className={styles.model} ref={model}>
        <div className={styles.rim} aria-hidden="true"><i /><i /><i /><i /><i /><i /><b className={styles.volume} /><b className={styles.lock} /></div>
        <div className={styles.body}>
          <div className={styles.screen}>
            {children}
            <div className={styles.status} aria-hidden="true">
              <span>9:41</span>
              <svg viewBox="0 0 66 14" fill="currentColor">
                <rect x="0" y="9" width="3" height="4" rx="1" /><rect x="5" y="6.5" width="3" height="6.5" rx="1" /><rect x="10" y="4" width="3" height="9" rx="1" /><rect x="15" y="1" width="3" height="12" rx="1" />
                <path d="M31 13l-2.3-2.7a3.5 3.5 0 0 1 4.6 0zM26.6 8a6.5 6.5 0 0 1 8.8 0l-1.5 1.7a4.2 4.2 0 0 0-5.8 0zM24 5a10.2 10.2 0 0 1 14 0l-1.4 1.6a8 8 0 0 0-11.2 0z" />
                <rect x="43.5" y="1.5" width="18.5" height="11" rx="3.2" fill="none" stroke="currentColor" opacity=".45" /><rect x="45" y="3" width="15.5" height="8" rx="2" /><rect x="63" y="5" width="1.5" height="4" rx=".75" opacity=".5" />
              </svg>
            </div>
            <span className={styles.island} aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Shot({ id, lang, eager = false }: { id: (typeof SHOTS)[number]; lang: Lang; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- images are served as they are (next.config.ts)
  return <img className={styles.shot} src={`/pitch/${id}-${lang}.webp`} width={780} height={1580} alt={T[lang].alt(T[lang].shots[id][0]!)} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} />;
}

const GRID = [100, 200, 300] as const;

function RainChart({ rain, low, next, lang }: { rain: ThreatResult; low: number; next: number; lang: Lang }) {
  const t = T[lang];
  const { history } = rain;
  const [at, setAt] = useState(low);
  const top = Math.max(...history.map((h) => h.value)) * 1.06;
  const shown = history[at]!;
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(history.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * history.length))));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: history.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.min(history.length - 1, Math.max(0, to)));
  };
  return (
    <figure className={styles.chart}>
      <h3>{t.chartTitle(history[low]!.year, history[low]!.value, history[next]!.value)}</h3>
      <figcaption className={styles.chartHead}>
        <span>{t.chart}</span>
        <strong>{shown.year}: {shown.value}&nbsp;{t.mm}</strong>
      </figcaption>
      <div className={styles.plotWrap}>
        {GRID.map((g) => <span key={g} className={styles.gridLine} aria-hidden="true" style={{ bottom: `${(g / top) * 100}%` }}><b>{g}</b></span>)}
        <div
          className={styles.plot} role="slider" tabIndex={0} aria-label={`${t.chart}. ${t.chartHelp}`}
          aria-valuemin={history[0]!.year} aria-valuemax={history[history.length - 1]!.year} aria-valuenow={shown.year} aria-valuetext={`${shown.year}: ${shown.value} ${t.mm}`}
          onPointerDown={point} onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons > 0) && point(e)} onKeyDown={key}
        >
          {history.map((h, i) => (
            <span key={h.year} className={styles.col} data-at={i === at || undefined} data-mark={i === low ? "low" : i === next ? "next" : undefined}>
              <i style={{ height: `${(h.value / top) * 100}%` }}></i>
            </span>
          ))}
        </div>
      </div>
      <div className={styles.years} aria-hidden="true">
        {[0, low, next, history.length - 1].map((i) => <span key={i} data-mark={i === low ? "low" : i === next ? "next" : undefined} style={{ left: `${((i + 0.5) / history.length) * 100}%` }}>{history[i]!.year}</span>)}
      </div>
      <p className={styles.source}>{t.chartHelp} {t.chartSource}</p>
    </figure>
  );
}

/** Every place a jump can land on: the top of each slide, and each question of the slide with the turning phone. */
function stops(): { slide: number; y: number; title: string }[] {
  return SLIDES.flatMap((id, slide) => {
    const el = document.getElementById(id)!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const titles = Array.from(el.querySelectorAll("h1, h2, [data-step] h3"), (h) => h.textContent ?? "");
    if (id !== "answers" || !el.closest("[data-fly]")) return [{ slide, y: top, title: titles[0] ?? "" }];
    const step = el.firstElementChild!.clientHeight * STEP;
    return SHOTS.map((_, k) => ({ slide, y: top + k * step, title: titles[k + 1] ?? "" }));
  });
}

/**
 * Which slide is on screen, and a jump to another one: buttons, left / right arrows, and PageUp / PageDown (what a
 * presenter's remote sends) on a computer when the slide fits the screen, so no text is ever skipped.
 */
function useSlides() {
  const [at, setAt] = useState(0);
  /** Set only by a jump, so a screen reader hears the slide after a button or key, not on every scroll. */
  const [said, setSaid] = useState("");
  /** Where the last jump is heading, so quick presses during the smooth scroll add up. */
  const heading = useRef({ to: 0, until: 0 });
  const step = useCallback((by: number) => {
    const all = stops();
    const seen = all.reduce((n, s, i) => (s.y <= window.scrollY + window.innerHeight * 0.45 ? i : n), 0);
    const from = Date.now() < heading.current.until ? heading.current.to : seen;
    const to = Math.min(all.length - 1, Math.max(0, from + by));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.ceil(all[to]!.y), behavior: calm ? "auto" : "smooth" });
    heading.current = { to, until: Date.now() + 700 };
    setSaid(`${all[to]!.slide + 1} / ${SLIDES.length}. ${all[to]!.title}`);
  }, []);
  useEffect(() => {
    const els = SLIDES.map((id) => document.getElementById(id)!);
    let now = 0;
    const read = () => {
      const line = window.innerHeight * 0.45;
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      now = end ? els.length - 1 : els.reduce((n, el, k) => (el.getBoundingClientRect().top <= line ? k : n), 0);
      setAt(now);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const page = e.key === "PageDown" || e.key === "PageUp";
      if (!page && e.target instanceof Element && e.target.closest('[role="group"], [role="slider"]')) return;
      const el = els[now]!;
      // The two slides with the phone are longer than the screen on purpose; their stage always fits it.
      const long = !(el.closest("[data-fly]") && (now === 0 || SLIDES[now] === "answers")) && el.offsetHeight > window.innerHeight + 8;
      if (page && (window.innerWidth < 1024 || long)) return;
      const by = e.key === "ArrowRight" || e.key === "PageDown" ? 1 : e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      step(by);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
      window.removeEventListener("keydown", onKey);
    };
  }, [step]);
  return { at, step, said };
}

/** Lets the phone follow the scroll. With reduced motion or on a very low screen the page stays a plain list. */
function usePhone() {
  const page = useRef<HTMLDivElement>(null);
  const heroPhone = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = page.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    // 100svh does not change when a phone hides its address bar, so the layout never swaps in the middle of a scroll.
    const ruler = document.createElement("div");
    ruler.style.cssText = "position:absolute;visibility:hidden;width:0;height:100svh";
    root.append(ruler);
    let stop: (() => void) | undefined;
    let flying = false;
    const set = () => {
      const fly = !calm.matches && ruler.offsetHeight >= 540;
      if (fly === flying) return;
      flying = fly;
      stop?.();
      stop = undefined;
      // The two layouts differ in length: keep the slide on screen where it was, also after opening a link to it.
      const slides = SLIDES.map((id) => document.getElementById(id)!);
      const here = slides.filter((el) => el.getBoundingClientRect().top <= window.innerHeight * 0.45).at(-1) ?? slides[0]!;
      const was = here.getBoundingClientRect().top;
      root.toggleAttribute("data-fly", fly);
      if (here !== slides[0]) window.scrollBy({ top: here.getBoundingClientRect().top - was, behavior: "instant" });
      if (!fly) return;
      const hero = document.getElementById("start")!, answers = document.getElementById("answers")!;
      stop = followScroll({
        hero, heroCopy: hero.querySelector<HTMLElement>("[data-copy]")!, heroPhone: heroPhone.current!,
        answers, phone: phone.current!, track: track.current!, texts: Array.from(answers.querySelectorAll<HTMLElement>("[data-step]")),
        tints: Array.from(answers.querySelectorAll<HTMLElement>("[data-tint]")),
      });
    };
    set();
    calm.addEventListener("change", set);
    window.addEventListener("resize", set);
    return () => {
      stop?.();
      root.removeAttribute("data-fly");
      ruler.remove();
      calm.removeEventListener("change", set);
      window.removeEventListener("resize", set);
    };
  }, []);
  return { page, heroPhone, phone, track };
}

/** The page's one call to action: a pill whose round arrow crosses to the other side on hover. */
const Open = ({ label }: { label: string }) => (
  <Link href="/" className={styles.primary}>
    <span>{label}</span>
    <i aria-hidden="true"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 14 14 4M6 4h8v8" /></svg></i>
  </Link>
);

/** Done, next, later: a tick, a half-filled circle, an empty circle. The word stands beside it. */
const Stage = ({ i }: { i: number }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    {i === 0 && <path d="m8 12.5 2.7 2.7L16 9.5" />}
    {i === 1 && <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />}
  </svg>
);

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={back ? "M12 4 6 10l6 6" : "m8 4 6 6-6 6"} />
  </svg>
);

export function Pitch({ summary, dataEnd }: PitchFacts) {
  const lang = useLang();
  const t = T[lang];
  const { at, step, said } = useSlides();
  const rain = threat(summary, "rain");
  const dry1991 = threat(summary, "dry").history.find((h) => h.year === 1991)!.value;
  // The driest season that has a season after it, and that next season.
  const past = rain.history.slice(0, -1);
  const low = past.reduce((m, h, i) => (h.value < past[m]!.value ? i : m), 0);

  const { page, heroPhone, phone, track } = usePhone();

  return (
    <div className={styles.page} ref={page}>
      <header className={styles.nav}>
        <a href="#start" className={styles.brand} aria-label="Field Tracker">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--field-casing)" /><path d="M6 11 15 7l11 5-3 12-14 1z" fill="var(--field-line)" /><path d="M9.5 17.5 24.8 15M11.5 9 13 24.7" stroke="var(--field-casing)" strokeWidth="1.8" /></svg>
          <span className={styles.full}>Field Tracker</span><span className={styles.abbr}>FT</span>
        </a>
        <div className={styles.pager} role="navigation" aria-label={t.slides}>
          <button type="button" onClick={() => step(-1)} aria-disabled={at === 0} aria-label={t.prev}><Arrow back /></button>
          <span>{at + 1} / {SLIDES.length}</span>
          <button type="button" onClick={() => step(1)} aria-disabled={at === SLIDES.length - 1} aria-label={t.next}><Arrow /></button>
        </div>
        <LangSwitch />
        <Link href="/" className={styles.navOpen}><span className={styles.long}>{t.open}</span><span className={styles.short}>{t.openShort}</span></Link>
      </header>

      <main>
        <section id="start" className={`${styles.hero} ${styles.dark}`}>
          <div className={styles.heroStage}>
            <div className={styles.heroText} data-copy>
              <h1>{t.title}</h1>
              <p>{t.lead}</p>
              <div className={styles.actions}>
                <Open label={t.open} />
                <a href="#answers" className={styles.secondary}>{t.how}</a>
              </div>
            </div>
            <Phone model={heroPhone}><Shot id="season" lang={lang} eager /></Phone>
          </div>
        </section>

        <section id="problem" className={`${styles.slide} ${styles.onSand}`}>
          <div className={styles.wrap}>
            <h2>{t.problem}</h2>
            <div className={styles.two}>
              <p>{t.problemText}</p>
              <p>{t.problemEnd}</p>
            </div>
            <RainChart rain={rain} low={low} next={low + 1} lang={lang} />
          </div>
        </section>

        <section id="people" className={`${styles.slide} ${styles.onLake}`}>
          <div className={`${styles.wrap} ${styles.people}`}>
            <div>
              <h2>{t.people}</h2>
              <p className={styles.land}><strong>{t.arable(ARABLE_MLN)}</strong><span>{t.arableText}</span></p>
              <a className={styles.landSource} href={LAND_SOURCES.L1.url} target="_blank" rel="noreferrer">{t.landSource}</a>
            </div>
            <dl>
              {t.needs.map(([who, what]) => <div key={who}><dt>{who}</dt><dd>{what}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="answers" className={`${styles.answers} ${styles.dark}`} style={{ "--steps": (SHOTS.length - 1) * STEP } as CSSProperties}>
          <div className={styles.stage}>
            <div className={styles.tint} data-tint aria-hidden="true" />
            <div className={styles.tint} data-tint aria-hidden="true" />
            <h2 className="sr-only">{t.answers}</h2>
            <ol className={styles.questions}>
              {SHOTS.map((id) => (
                <li key={id} data-step>
                  <h3>{t.shots[id][0]}</h3>
                  <p>{t.shots[id][1]}</p>
                  <div className={styles.own}><Phone><Shot id={id} lang={lang} /></Phone></div>
                </li>
              ))}
            </ol>
            <div className={styles.shared}>
              <Phone model={phone}><div className={styles.track} ref={track}>{SHOTS.map((id) => <Shot key={id} id={id} lang={lang} />)}</div></Phone>
            </div>
            <p className={styles.shotNote}>{t.shotNote}</p>
          </div>
        </section>

        <section id="trust" className={`${styles.slide} ${styles.onMist}`}>
          <div className={`${styles.wrap} ${styles.trust}`}>
            <h2>{t.trust}</h2>
            <div>
              <h3>{t.station(1991)}</h3>
              <div className={styles.compare}>
                {([[t.stationA, dry1991], [t.stationB, STATION_1991]] as const).map(([name, v]) => (
                  <p key={name}><strong>{v}<small>{daysWord(lang, v)}</small></strong><i style={{ width: `${(v / STATION_1991) * 100}%` }} aria-hidden="true" /><span>{name}</span></p>
                ))}
              </div>
              <p>{t.stationText}</p>
              <p className={styles.source}>{t.stationSource}</p>
            </div>
            <div>
              <h3>{t.limits}</h3>
              <ul className={styles.rows}>{t.limitList.map((x) => <li key={x}>{x}</li>)}</ul>
              <p className={styles.rules}>{t.rules}</p>
            </div>
          </div>
        </section>

        <section id="plans" className={`${styles.slide} ${styles.onPeach}`}>
          <div className={styles.wrap}>
            <h2>{t.plans}</h2>
            <p className={styles.plansText}>{t.plansText}</p>
            <ol className={styles.steps}>
              {t.steps.map(([name, items], i) => (
                <li key={name as string}>
                  <h3><Stage i={i} />{name}</h3>
                  <ul className={styles.rows}>{(items as string[]).map((x) => <li key={x}>{x}</li>)}</ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <TeamSlides embedded />

        <section id="open" className={`${styles.slide} ${styles.final} ${styles.dark}`}>
          <div className={styles.wrap}>
            <h2>{t.final}</h2>
            <p>{t.finalText}</p>
            <Open label={t.open} />
            <footer>{t.foot(fullDate(lang, dataEnd))}</footer>
          </div>
        </section>
      </main>

      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
