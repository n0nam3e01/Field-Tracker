"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { LangSwitch } from "@/components/LangSwitch";
import { seasonVerdict, usualOf } from "@/components/ThreatCard";
import { daysWord, fullDate, placeLabel } from "@/lib/i18n/format";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import type { SeasonSummary, ThreatId, ThreatResult } from "@/lib/indices/threats";
import { LAND_SOURCES, REGION_LAND } from "@/lib/land/kz";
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

const SLIDES = ["start", "rain", "problem", "people", "answers", "trust", "plans", "open"] as const;
const SHOTS = ["season", "crops", "sowing"] as const;

const T = copy(
  {
    open: "Open the app",
    openShort: "Open",
    how: "See how it works",
    title: "How the season went, what to sow and when",
    lead: "Field Tracker helps farmers in northern Kazakhstan. Pick your village and get the answer in plain words, from NASA weather data since 1981.",
    widget: (y: number) => `Season ${y}`,
    rain: "of rain in the season",
    usual: (v: string) => `usually ${v}`,
    rows: { dry: "Longest dry spell", heat: "Hot days", frost: "Days with frost" },
    source: (y: number) => `NASA POWER, 1 Apr – 30 Sep ${y}. Weather for an area about 55 km across.`,
    mm: "mm",
    problem: "You have to sow before you know the year",
    problemText: "From 1981 to 2006 the last spring frost at the Kostanay weather station came as early as 10 April (1995) and as late as 1 June (1985). Sow early, and frost can catch the young plants. Sow late, and the crop may not ripen before the autumn frost.",
    problemEnd: "NASA weather records are open to everyone. But they are tables of codes in English, and it is hard to tell from them what to sow and when.",
    chart: "Rain in the season near Kostanay, mm",
    row: (n: number) => `${n} seasons of rain near Kostanay`,
    rowText: "One column is the rain of one season. The taller the column, the more rain.",
    rowEnd: (times: number) => `A year later, about ${times} times more rain`,
    rowEndText: (y: number, a: number, b: number) => `${y}: ${a}\u00a0mm. ${y + 1}: ${b}\u00a0mm. Same place, same months.`,
    rowSource: "NASA POWER, 1 April – 30 September, 1981–2026",
    chartTitle: (y: number, a: number, b: number) => `${y}: ${a} mm of rain. A year later: ${b} mm.`,
    chartHelp: "Drag across the chart or use the arrow keys to see each year.",
    chartSource: "Rain: NASA POWER, 1 April – 30 September. Frost: NOAA GHCN-Daily, Kostanay station, 1981–2006.",
    people: "For a farmer with a phone in the field",
    needs: [
      ["Has never studied agronomy or worked with maps", "Plain words. A hard term has a “?” with an explanation."],
      ["The signal is weak out there", "A place you have opened before opens without internet."],
      ["Speaks Kazakh or Russian", "All answers come in Kazakh, Russian and English."],
      ["Checks advice with an agronomist", "One sheet to print: numbers, sources and questions to ask."],
    ],
    arable: (n: number) => `${n} million ha`,
    arableText: "of arable land in just two regions: Akmola and North Kazakhstan",
    landSource: "National environment report of Kazakhstan, 2022",
    answers: "Three questions, three screens",
    versus: "A forecast covers the next few days. Field Tracker shows how every season since 1981 went here, and helps you choose the crop and the sowing date.",
    shots: {
      season: ["How did the season go?", "Rain, dry spells, heat, frost and soil moisture: this season and what is usual here."],
      crops: ["What to sow?", "You enter the crops of the last three years. The app offers up to three crops and says what each is good for."],
      sowing: ["When to sow?", "The dates that most often gave no frost before harvest, counted over every year since 1981."],
    },
    shotNote: "Real screens of the app, near Kostanay. The crops of the last three years are an example.",
    alt: (q: string) => `App screen: ${q}`,
    trust: "The numbers can be checked",
    station: (y: number) => `The driest stretch of ${y} near Kostanay`,
    stationA: "NASA estimate",
    stationB: "weather station",
    stationText: "Both show the longest dry spell in 1991. That year they differ by 18 days, on average by about 5, so day counts are approximate. We have checked one station so far.",
    stationSource: "NASA POWER and NOAA GHCN-Daily, Kustanai station, 1981–2005.",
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
    finalText: "No sign-up. It takes one search by name.",
    foot: (d: string) => `Weather: NASA POWER, data through ${d}. The landscapes are drawn by code; they are not photographs. NASA does not endorse this project.`,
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
    widget: (y: number) => `Сезон ${y}`,
    rain: "дождя за сезон",
    usual: (v: string) => `обычно ${v}`,
    rows: { dry: "Дольше всего без дождя", heat: "Жаркие дни", frost: "Дни с заморозком" },
    source: (y: number) => `NASA POWER, 1 апреля – 30 сентября ${y}. Погода для округи шириной около 55 км.`,
    mm: "мм",
    problem: "Сеять пора, а\u00a0каким будет год, неизвестно",
    problemText: "С 1981 по 2006 год последний весенний заморозок на метеостанции Костанай бывал и 10\u00a0апреля (1995 год), и 1\u00a0июня (1985 год). Посеешь рано, и всходы может задеть мороз. Посеешь поздно, и урожай может не созреть до осенних заморозков.",
    problemEnd: "Данные NASA о погоде открыты для всех. Но это таблицы с кодами на английском: по ним трудно понять, что и когда сеять.",
    chart: "Дождь за сезон под Костанаем, мм",
    row: (n: number) => `${n} сезонов дождя под Костанаем`,
    rowText: "Один столб показывает дождь за один сезон. Чем выше столб, тем больше дождя.",
    rowEnd: (times: number) => `Через год дождя примерно в\u00a0${times}\u00a0раза больше`,
    rowEndText: (y: number, a: number, b: number) => `${y} год: ${a}\u00a0мм. ${y + 1} год: ${b}\u00a0мм. Место то же, месяцы те же.`,
    rowSource: "NASA POWER, 1 апреля – 30 сентября, 1981–2026",
    chartTitle: (y: number, a: number, b: number) => `${y} год: ${a} мм дождя. Через год: ${b} мм.`,
    chartHelp: "Проведите по графику или нажимайте стрелки, чтобы увидеть каждый год.",
    chartSource: "Дождь: NASA POWER, с 1 апреля по 30 сентября. Заморозки: NOAA GHCN-Daily, станция Костанай, 1981–2006.",
    people: "Для фермера с\u00a0телефоном в\u00a0поле",
    needs: [
      ["Не изучал агрономию и не работал с картами", "Простые слова. Рядом со сложным стоит «?» с объяснением."],
      ["В поле слабая связь", "Место, которое вы уже открывали, откроется без интернета."],
      ["Говорит на казахском или русском", "Все ответы есть на казахском, русском и английском."],
      ["Советуется с агрономом", "Один лист для печати: цифры, источники и вопросы."],
    ],
    arable: (n: number) => `${n} млн га`,
    arableText: "пашни только в двух областях: Акмолинской и\u00a0Северо-Казахстанской",
    landSource: "Национальный доклад о состоянии окружающей среды РК, 2022",
    answers: "Три вопроса, три экрана",
    versus: "Прогноз говорит о ближайших днях. Field Tracker показывает, каким здесь был каждый сезон с 1981 года, и помогает выбрать культуру и дату посева.",
    shots: {
      season: ["Каким был сезон?", "Дождь, дни без дождя, жара, заморозки и влажность почвы: этот сезон и как бывает обычно."],
      crops: ["Что сеять?", "Вы указываете, что сеяли последние три года. Приложение предлагает до трёх культур и говорит, чем полезна каждая."],
      sowing: ["Когда сеять?", "Даты, когда чаще всего удавалось обойтись без заморозков до уборки. Считаем по всем годам с 1981-го."],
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
    finalText: "Без регистрации. Нужно только найти село по названию.",
    foot: (d: string) => `Погода: NASA POWER, данные по ${d}. Пейзажи нарисованы кодом, это не фотографии. NASA не поддерживает и не одобряет этот проект.`,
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
    widget: (y: number) => `${y} жылғы маусым`,
    rain: "маусымдағы жаңбыр",
    usual: (v: string) => `әдетте ${v}`,
    rows: { dry: "Ең ұзақ жаңбырсыз кезең", heat: "Ыстық күндер", frost: "Үсікті күндер" },
    source: (y: number) => `NASA POWER, ${y} ж. 1 сәуір – 30 қыркүйек. Ені шамамен 55 км төңіректің ауа райы.`,
    mm: "мм",
    problem: "Егу керек, ал жылдың қандай болары белгісіз",
    problemText: "1981–2006 жылдары Қостанай метеостанциясында көктемгі соңғы үсік 10 сәуірде де (1995), 1\u00a0маусымда да (1985) болған. Ерте ексеңіз, көктеген егінді үсік шалуы мүмкін. Кеш ексеңіз, өнім күзгі үсікке дейін піспей қалуы мүмкін.",
    problemEnd: "NASA-ның ауа райы деректері бәріне ашық. Бірақ олар ағылшын тіліндегі кодты кестелер: олардан нені қашан егу керегін түсіну қиын.",
    chart: "Қостанай маңындағы маусымдық жаңбыр, мм",
    row: (n: number) => `Қостанай маңындағы ${n} маусымның жаңбыры`,
    rowText: "Бір баған бір маусымның жаңбырын көрсетеді. Баған неғұрлым биік болса, жаңбыр соғұрлым көп.",
    rowEnd: (times: number) => `Бір жылдан кейін жаңбыр шамамен ${times}\u00a0есе\u00a0көп`,
    rowEndText: (y: number, a: number, b: number) => `${y} жыл: ${a}\u00a0мм. ${y + 1} жыл: ${b}\u00a0мм. Жері де, айлары да бірдей.`,
    rowSource: "NASA POWER, 1 сәуір – 30 қыркүйек, 1981–2026",
    chartTitle: (y: number, a: number, b: number) => `${y} жыл: ${a} мм жаңбыр. Бір жылдан кейін: ${b} мм.`,
    chartHelp: "Әр жылды көру үшін саусағыңызды графиктің үстімен жүргізіңіз немесе бағыттауыш пернелерді басыңыз.",
    chartSource: "Жаңбыр: NASA POWER, 1 сәуір – 30 қыркүйек. Үсік: NOAA GHCN-Daily, Қостанай станциясы, 1981–2006.",
    people: "Далада телефон ұстаған фермерге",
    needs: [
      ["Агрономияны оқымаған, картамен жұмыс істемеген", "Қарапайым сөздер. Қиын сөздің жанында түсіндірмесі бар «?» тұр."],
      ["Далада байланыс әлсіз", "Бұрын ашқан жеріңіз интернетсіз ашылады."],
      ["Қазақша немесе орысша сөйлейді", "Барлық жауап қазақ, орыс және ағылшын тілдерінде бар."],
      ["Агрономмен ақылдасады", "Басып шығаратын бір парақ: сандар, дереккөздер, сұрақтар."],
    ],
    arable: (n: number) => `${n} млн га`,
    arableText: "егістік тек екі облыста: Ақмола мен Солтүстік Қазақстанда",
    landSource: "ҚР қоршаған ортаның жай-күйі туралы ұлттық баяндама, 2022",
    answers: "Үш сұрақ, үш экран",
    versus: "Болжам алдағы бірнеше күнді айтады. Field Tracker 1981 жылдан бергі әр маусымды көрсетіп, дақыл мен егу күнін таңдауға көмектеседі.",
    shots: {
      season: ["Маусым қандай болды?", "Жаңбыр, жаңбырсыз күндер, ыстық, үсік және топырақ ылғалы: осы маусым және әдеттегі жағдай."],
      crops: ["Не егу керек?", "Соңғы үш жылдың дақылдарын айтасыз. Қосымша үшке дейін дақыл ұсынып, әрқайсысының пайдасын айтады."],
      sowing: ["Қашан егу керек?", "Жинауға дейін үсік көбіне болмаған күндер. 1981 жылдан бергі барлық жыл бойынша есептейміз."],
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
    finalText: "Тіркелусіз. Ауылды атауы бойынша тапсаңыз болды.",
    foot: (d: string) => `Ауа райы: NASA POWER, соңғы дерек күні: ${d}. Пейзаждарды код салған, бұл фотосурет емес. NASA бұл жобаны қолдамайды және мақұлдамайды.`,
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

/** A landscape drawn in advance (WebGL, procedural): wide for computers, tall for phones. */
function Scene({ name, eager = false }: { name: "dawn" | "night" | "mist" | "cloud" | "noon" | "day"; eager?: boolean }) {
  return (
    <picture>
      <source media="(max-aspect-ratio: 1/1)" srcSet={`/pitch/${name}-tall.webp`} />
      <img className={styles.scene} src={`/pitch/${name}-wide.webp`} alt="" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} />
    </picture>
  );
}

function SeasonWidget({ summary, lang }: { summary: SeasonSummary; lang: Lang }) {
  const t = T[lang];
  const rain = threat(summary, "rain");
  const max = Math.max(...rain.history.map((h) => h.value));
  const verdict = seasonVerdict(lang, summary.threats, summary);
  const days = (v: number) => `${v}\u00a0${daysWord(lang, v)}`;
  return (
    <aside className={`${styles.glassDark} ${styles.widget}`} aria-label={t.widget(summary.year)}>
      <p className={styles.widgetTop}><strong>{placeLabel(lang, "kostanay", "Kostanay")}</strong><span>{t.widget(summary.year)}</span></p>
      <p className={styles.widgetBig}>{rain.ranking.value}<span>{t.mm}</span></p>
      <p className={styles.widgetSub}>{t.rain}, {t.usual(`${usualOf(rain)}\u00a0${t.mm}`)}</p>
      <div className={styles.spark} aria-hidden="true">
        {rain.history.map((h) => <i key={h.year} data-on={h.year === summary.year || undefined} style={{ height: `${(h.value / max) * 100}%` }} />)}
      </div>
      <p className={styles.sparkEnds} aria-hidden="true"><span>{rain.history[0]!.year}</span><span>{summary.year}</span></p>
      <p className={styles.widgetVerdict}>{verdict.title}</p>
      <dl className={styles.widgetRows}>
        {(["dry", "heat", "frost"] as const).map((id) => {
          const th = threat(summary, id);
          return (
            <div key={id}>
              <dt>{t.rows[id]}</dt>
              <dd><strong>{days(th.ranking.value)}</strong><span>{t.usual(String(usualOf(th)))}</span></dd>
            </div>
          );
        })}
      </dl>
      <p className={styles.widgetSource}>{t.source(summary.year)}</p>
    </aside>
  );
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
    <figure className={`${styles.glassDark} ${styles.panel} ${styles.chart}`}>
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
      <p className={styles.sourceDark}>{t.chartHelp} {t.chartSource}</p>
    </figure>
  );
}

/**
 * Which slide is on screen, and a jump to another one: buttons, left / right arrows, and PageUp / PageDown (what a
 * presenter's remote sends) on a computer when the slide fits the screen, so no text is ever skipped.
 */
function useSlides() {
  const [at, setAt] = useState(0);
  /** Set only by a jump, so a screen reader hears the slide after a button or key, not on every scroll. */
  const [said, setSaid] = useState("");
  /** The row of columns is hidden with reduced motion; the count then leaves it out. */
  const [all, setAll] = useState(true);
  const now = useRef(0);
  /** Where the last jump is heading, so quick presses during the smooth scroll add up. */
  const heading = useRef({ to: 0, until: 0 });
  const go = useCallback((i: number) => {
    const to = Math.min(SLIDES.length - 1, Math.max(0, i));
    const el = document.getElementById(SLIDES[to]!)!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The row of columns is several screens long: a jump goes to its end, past all the seasons.
    el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: SLIDES[to] === "rain" ? "end" : "start" });
    heading.current = { to, until: Date.now() + 700 };
    const skip = document.getElementById("rain")!.offsetHeight > 0 ? 0 : 1;
    setSaid(`${to + 1 - (to > 1 ? skip : 0)} / ${SLIDES.length - skip}. ${Array.from(el.querySelectorAll("h1, h2")).at(-1)?.textContent ?? ""}`);
  }, []);
  const step = useCallback((by: number) => {
    const from = Date.now() < heading.current.until ? heading.current.to : now.current;
    // The row of columns is a slide only where it is shown (not with reduced motion). Halfway along it, "next" goes to its end.
    const row = document.getElementById("rain")!;
    const shown = row.offsetHeight > 0;
    if (by > 0 && shown && SLIDES[from] === "rain" && heading.current.to !== from && row.getBoundingClientRect().bottom > window.innerHeight + 8) return go(from);
    go(from + by + (!shown && SLIDES[from + by] === "rain" ? by : 0));
  }, [go]);
  useEffect(() => {
    const els = SLIDES.map((id) => document.getElementById(id)!);
    const read = () => {
      const line = window.innerHeight * 0.45;
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      now.current = end ? els.length - 1 : els.reduce((n, el, k) => (el.offsetHeight > 0 && el.getBoundingClientRect().top <= line ? k : n), 0);
      if (Date.now() > heading.current.until) heading.current.to = -1;
      setAt(now.current);
      setAll(els[1]!.offsetHeight > 0);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const page = e.key === "PageDown" || e.key === "PageUp";
      if (!page && e.target instanceof Element && e.target.closest('[role="group"], [role="slider"]')) return;
      if (page && SLIDES[now.current] !== "rain" && (window.innerWidth < 1024 || els[now.current]!.offsetHeight > window.innerHeight + 8)) return;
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
  return { at, all, step, said };
}

/**
 * The same landscape, drawn live and moved by scrolling. The still pictures stay until the first frame is ready, and for
 * good where there is no WebGL, with reduced motion, with data saving, or on a device that cannot keep up.
 */
function useSteppe(rain: number[], low: number) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = page.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active), (prefers-reduced-data: reduce)");
    let stop: (() => void) | undefined;
    let gone = false;
    const off = () => { stop?.(); stop = undefined; delete root.dataset.live; };
    /** No live landscape: the slide with the columns goes away, and what the reader sees stays in place. */
    const still = () => {
      gone = true;
      off();
      const after = document.getElementById("problem")!, before = after.getBoundingClientRect().top;
      const reached = document.getElementById("rain")!.getBoundingClientRect().top <= 0;
      root.dataset.still = "";
      if (reached) window.scrollBy({ top: after.getBoundingClientRect().top - Math.min(0, before), behavior: "instant" });
      window.dispatchEvent(new Event("scroll"));
    };
    const on = async () => {
      if (calm.matches) return;
      const { mountSteppe } = await import("./steppe").catch(() => ({ mountSteppe: undefined }));
      if (gone || stop || calm.matches) return;
      if (!mountSteppe) return still();
      const row = document.getElementById("rain")!;
      const [a, b] = row.querySelectorAll<HTMLElement>("[data-label]");
      const amber = getComputedStyle(root);
      try {
        stop = mountSteppe({
          canvas: canvas.current!, rain,
          stops: SLIDES.map((id) => ({ id, el: document.getElementById(id)! })),
          marks: [{ index: low, label: a!, color: amber.getPropertyValue("--amber").trim() }, { index: low + 1, label: b!, color: amber.getPropertyValue("--rain-bright").trim() }],
          free: () => [
            Math.max(...Array.from(row.querySelectorAll<HTMLElement>("h2 + p"), (p) => p.parentElement!.offsetTop + p.parentElement!.offsetHeight)),
            row.querySelector<HTMLElement>("[data-source]")!.offsetTop,
          ],
          onRain: (q) => { const at = q > 0.62 ? "end" : "row"; if (row.dataset.at !== at) row.dataset.at = at; },
          onFail: still,
        });
        root.dataset.live = "";
      } catch {
        still(); // No WebGL here.
      }
    };
    const change = () => { if (calm.matches) off(); else void on(); };
    void on();
    calm.addEventListener("change", change);
    return () => { gone = true; calm.removeEventListener("change", change); off(); };
  }, [rain, low]);
  return { canvas, page };
}

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={back ? "M12 4 6 10l6 6" : "m8 4 6 6-6 6"} />
  </svg>
);

export function Pitch({ summary, dataEnd }: PitchFacts) {
  const lang = useLang();
  const t = T[lang];
  const { at, all, step, said } = useSlides();
  const rain = threat(summary, "rain");
  const dry1991 = threat(summary, "dry").history.find((h) => h.year === 1991)!.value;
  // The driest season that has a season after it, and that next season.
  const past = rain.history.slice(0, -1);
  const low = past.reduce((m, h, i) => (h.value < past[m]!.value ? i : m), 0);

  const values = useMemo(() => rain.history.map((h) => h.value), [rain]);
  const { canvas, page } = useSteppe(values, low);
  const [dry, wet] = [rain.history[low]!, rain.history[low + 1]!];

  return (
    <div className={styles.page} ref={page}>
      <canvas ref={canvas} className={styles.steppe} aria-hidden="true" />
      <header className={styles.nav}>
        <a href="#start" className={styles.brand} aria-label="Field Tracker">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--field-casing)" /><path d="M6 11 15 7l11 5-3 12-14 1z" fill="var(--field-line)" /><path d="M9.5 17.5 24.8 15M11.5 9 13 24.7" stroke="var(--field-casing)" strokeWidth="1.8" /></svg>
          <span>Field Tracker</span>
        </a>
        <div className={styles.pager} role="navigation" aria-label={t.slides}>
          <button type="button" onClick={() => step(-1)} aria-disabled={at === 0} aria-label={t.prev}><Arrow back /></button>
          <span>{at + (all || at === 0 ? 1 : 0)} / {SLIDES.length - (all ? 0 : 1)}</span>
          <button type="button" onClick={() => step(1)} aria-disabled={at === SLIDES.length - 1} aria-label={t.next}><Arrow /></button>
        </div>
        <LangSwitch />
        <Link href="/" className={styles.navOpen}><span className={styles.long}>{t.open}</span><span className={styles.short}>{t.openShort}</span></Link>
      </header>

      <main>
        <section id="start" className={`${styles.slide} ${styles.hero}`}>
          <Scene name="dawn" eager />
          <div className={styles.heroGrid}>
            <div className={styles.heroText}>
              <h1>{t.title}</h1>
              <p>{t.lead}</p>
              <div className={styles.actions}>
                <Link href="/" className={styles.primary}>{t.open}</Link>
                <a href="#answers" className={styles.secondaryDark}>{t.how}</a>
              </div>
            </div>
            <SeasonWidget summary={summary} lang={lang} />
          </div>
        </section>

        <section id="rain" className={styles.row} data-at="row">
          <div className={styles.rowStage}>
            <Scene name="night" />
            <div className={styles.rowText}>
              <h2>{t.row(rain.history.length)}</h2>
              <p>{t.rowText}</p>
            </div>
            <div className={styles.rowText}>
              <h2>{t.rowEnd(Math.round(wet.value / dry.value))}</h2>
              <p>{t.rowEndText(dry.year, dry.value, wet.value)}</p>
            </div>
            {[dry, wet].map((h) => <p key={h.year} className={styles.mark} data-label="" aria-hidden="true"><span><strong>{h.value}&nbsp;{t.mm}</strong>{h.year}</span></p>)}
            <p className={styles.rowSource} data-source>{t.rowSource}</p>
          </div>
        </section>

        <section id="problem" className={`${styles.slide} ${styles.scenic} ${styles.dark}`}>
          <Scene name="night" />
          <div className={styles.wrap}>
            <h2>{t.problem}</h2>
            <div className={styles.two}>
              <p>{t.problemText}</p>
              <p>{t.problemEnd}</p>
            </div>
            <RainChart rain={rain} low={low} next={low + 1} lang={lang} />
          </div>
        </section>

        <section id="people" className={`${styles.slide} ${styles.scenic}`}>
          <Scene name="mist" />
          <div className={`${styles.wrap} ${styles.people}`}>
            <div>
              <h2>{t.people}</h2>
              <p className={styles.land}><strong>{t.arable(ARABLE_MLN)}</strong><span>{t.arableText}</span></p>
              <a className={styles.landSource} href={LAND_SOURCES.L1.url} target="_blank" rel="noreferrer">{t.landSource}</a>
            </div>
            <dl className={`${styles.glassLight} ${styles.panel}`}>
              {t.needs.map(([who, what]) => <div key={who}><dt>{who}</dt><dd>{what}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="answers" className={`${styles.slide} ${styles.answers}`}>
          <div className={styles.wrap}>
            <div className={styles.two}>
              <h2>{t.answers}</h2>
              <p>{t.versus}</p>
            </div>
            <ol className={styles.shots}>
              {SHOTS.map((id) => (
                <li key={id}>
                  <div className={styles.shotText}><h3>{t.shots[id][0]}</h3><p>{t.shots[id][1]}</p></div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- images are served as they are (next.config.ts) */}
                  <div className={styles.phone}><img src={`/pitch/${id}-${lang}.webp`} width={780} height={1260} alt={t.alt(t.shots[id][0]!)} loading="lazy" /></div>
                </li>
              ))}
            </ol>
            <p className={styles.shotNote}>{t.shotNote}</p>
          </div>
        </section>

        <section id="trust" className={`${styles.slide} ${styles.scenic}`}>
          <Scene name="cloud" />
          <div className={`${styles.wrap} ${styles.trust}`}>
            <h2>{t.trust}</h2>
            <div className={`${styles.glassLight} ${styles.panel}`}>
              <h3>{t.station(1991)}</h3>
              <div className={styles.compare}>
                {([[t.stationA, dry1991], [t.stationB, STATION_1991]] as const).map(([name, v]) => (
                  <p key={name}><strong>{v}<small>{daysWord(lang, v)}</small></strong><i style={{ width: `${(v / STATION_1991) * 100}%` }} aria-hidden="true" /><span>{name}</span></p>
                ))}
              </div>
              <p>{t.stationText}</p>
              <p className={styles.source}>{t.stationSource}</p>
            </div>
            <div className={`${styles.glassLight} ${styles.panel}`}>
              <h3>{t.limits}</h3>
              <ul className={styles.rows}>{t.limitList.map((x) => <li key={x}>{x}</li>)}</ul>
              <p className={styles.rules}>{t.rules}</p>
            </div>
          </div>
        </section>

        <section id="plans" className={`${styles.slide} ${styles.scenic} ${styles.plans}`}>
          <Scene name="noon" />
          <div className={styles.wrap}>
            <h2>{t.plans}</h2>
            <p className={styles.plansText}>{t.plansText}</p>
            <ol className={styles.steps}>
              {t.steps.map(([name, items]) => (
                <li key={name as string} className={`${styles.glassLight} ${styles.panel}`}>
                  <h3>{name}</h3>
                  <ul className={styles.rows}>{(items as string[]).map((x) => <li key={x}>{x}</li>)}</ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="open" className={`${styles.slide} ${styles.scenic} ${styles.final}`}>
          <Scene name="day" />
          <div className={`${styles.glassLight} ${styles.finalCard}`}>
            <h2>{t.final}</h2>
            <p>{t.finalText}</p>
            <Link href="/" className={styles.primary}>{t.open}</Link>
            <footer>{t.foot(fullDate(lang, dataEnd))}</footer>
          </div>
        </section>
      </main>

      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
