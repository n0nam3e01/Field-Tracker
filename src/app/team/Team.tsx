"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LangSwitch } from "@/components/LangSwitch";
import { copy, useLang } from "@/lib/i18n/lang";
// The look of /pitch, shared so the two pages never drift apart. Only what differs is in team.module.css.
import look from "../pitch/pitch.module.css";
import styles from "./team.module.css";

const SLIDES = ["start", "amir", "alinur", "team"] as const;

/** The two English lines are the team's own and stay English in every language. */
const TITLE = "Meet Our Team";
const MOTTO = "We turn ideas into technology.";

const T = copy(
  {
    open: "Open the app",
    openShort: "Open",
    about: "About the project",
    role: "Co-founder · Developer",
    amir: {
      name: "Amir Syzdykov",
      initials: "AS",
      lead: "Amir is a young developer and technology enthusiast who loves creating innovative digital products.",
      text: [
        "He builds projects on his own, explores modern technologies and looks for unconventional ways to solve practical problems. One of his projects is his own platform for learning Japanese, where he aims to make learning more accessible and interactive.",
        "Amir takes an active part in olympiads and hackathons, where he develops his skills in programming, teamwork and designing technology solutions. His main motivation is not just to study technologies, but to use them to bring his own ideas to life.",
      ],
    },
    alinur: {
      name: "Alinur Manasov",
      initials: "AM",
      lead: "Alinur is a developer interested in artificial intelligence, modern technologies and creating products that can solve real problems.",
      text: [
        "He works on his own projects, experiments with AI tools and develops software in different areas, from automation to interactive apps. Technology competitions and hackathons let him test ideas in practice, work on unusual problems and sharpen his engineering thinking.",
        "Alinur believes that every idea should have a practical use and the potential to grow further.",
      ],
    },
    team: "Our team",
    teamText: [
      "We are a team of young developers united by the drive to create technologies of practical value. We study modern tools on our own, develop our own products and look for new ways to solve today's problems.",
      "For us, hackathons and technology competitions are a chance to go beyond ordinary studies, test our ideas and turn them into working solutions. We see every project as an opportunity to learn, experiment and create something truly useful.",
    ],
    prev: "Previous slide",
    next: "Next slide",
    slides: "Slides",
  },
  {
    open: "Открыть приложение",
    openShort: "Открыть",
    about: "О проекте",
    role: "Сооснователь · Разработчик",
    amir: {
      name: "Амир Сыздыков",
      initials: "АС",
      lead: "Амир — молодой разработчик и технологический энтузиаст, увлечённый созданием инновационных цифровых продуктов.",
      text: [
        "Он самостоятельно разрабатывает проекты, исследует современные технологии и ищет нестандартные подходы к решению практических задач. Среди его проектов — собственная платформа для изучения японского языка, в которой он стремится сделать образовательный процесс более доступным и интерактивным.",
        "Амир активно участвует в олимпиадах и хакатонах, где развивает навыки разработки, командной работы и проектирования технологических решений. Его главная мотивация — не просто изучать технологии, а применять их для воплощения собственных идей.",
      ],
    },
    alinur: {
      name: "Алинур Манасов",
      initials: "АМ",
      lead: "Алинур — разработчик, интересующийся искусственным интеллектом, современными технологиями и созданием продуктов, способных решать реальные проблемы.",
      text: [
        "Он работает над собственными проектами, экспериментирует с AI-инструментами и разрабатывает программные решения в различных направлениях — от автоматизации до интерактивных приложений. Участие в технологических соревнованиях и хакатонах позволяет ему проверять идеи на практике, работать над нестандартными задачами и совершенствовать инженерное мышление.",
        "Алинур придерживается подхода, при котором каждая идея должна иметь практическое применение и потенциал для дальнейшего развития.",
      ],
    },
    team: "Наша команда",
    teamText: [
      "Мы — команда молодых разработчиков, объединённых стремлением создавать технологии, которые имеют практическую ценность. Мы самостоятельно изучаем современные инструменты, разрабатываем собственные продукты и ищем новые способы решения актуальных задач.",
      "Для нас хакатоны и технологические соревнования — это возможность выйти за рамки привычного обучения, проверить свои идеи и превратить их в работающие решения. Мы рассматриваем каждый проект как возможность учиться, экспериментировать и создавать что-то действительно полезное.",
    ],
    prev: "Предыдущий слайд",
    next: "Следующий слайд",
    slides: "Слайды",
  },
  {
    open: "Қосымшаны ашу",
    openShort: "Ашу",
    about: "Жоба туралы",
    role: "Тең құрылтайшы · Әзірлеуші",
    amir: {
      name: "Амир Сыздыков",
      initials: "АС",
      lead: "Амир — инновациялық цифрлық өнімдер жасауға құмар жас әзірлеуші әрі технология энтузиасты.",
      text: [
        "Ол жобаларды өз бетінше әзірлейді, заманауи технологияларды зерттейді және практикалық міндеттерді шешудің тың жолдарын іздейді. Жобаларының бірі — жапон тілін үйренуге арналған өз платформасы, онда ол оқу үдерісін қолжетімді әрі интерактивті етуге тырысады.",
        "Амир олимпиадалар мен хакатондарға белсенді қатысып, әзірлеу, командада жұмыс істеу және технологиялық шешімдерді жобалау дағдыларын дамытады. Оның басты мотивациясы — технологияларды жай ғана зерттеу емес, оларды өз идеяларын жүзеге асыру үшін қолдану.",
      ],
    },
    alinur: {
      name: "Алинур Манасов",
      initials: "АМ",
      lead: "Алинур — жасанды интеллектке, заманауи технологияларға және нақты мәселелерді шеше алатын өнімдер жасауға қызығатын әзірлеуші.",
      text: [
        "Ол өз жобаларымен жұмыс істейді, ЖИ құралдарымен тәжірибе жасайды және автоматтандырудан интерактивті қосымшаларға дейін түрлі бағытта бағдарламалық шешімдер әзірлейді. Технологиялық жарыстар мен хакатондарға қатысу оған идеяларды іс жүзінде тексеруге, стандартты емес міндеттермен жұмыс істеуге және инженерлік ойлауын жетілдіруге мүмкіндік береді.",
        "Алинур әр идеяның практикалық қолданысы және әрі қарай даму әлеуеті болуы керек деп санайды.",
      ],
    },
    team: "Біздің команда",
    teamText: [
      "Біз — практикалық құндылығы бар технологиялар жасауға ұмтылған жас әзірлеушілер командасымыз. Заманауи құралдарды өз бетімізше үйренеміз, өз өнімдерімізді әзірлейміз және өзекті міндеттерді шешудің жаңа жолдарын іздейміз.",
      "Біз үшін хакатондар мен технологиялық жарыстар — үйреншікті оқу шеңберінен шығып, идеяларымызды тексеріп, оларды жұмыс істейтін шешімдерге айналдыру мүмкіндігі. Әр жобаны үйренуге, тәжірибе жасауға және шынымен пайдалы нәрсе жасауға мүмкіндік деп білеміз.",
    ],
    prev: "Алдыңғы слайд",
    next: "Келесі слайд",
    slides: "Слайдтар",
  },
);

// While another page is taking over, the slides are already gone and a last scroll event can still arrive.
const slideEls = () => SLIDES.map((id) => document.getElementById(id)).filter((el) => el !== null);

/** Which slide is on screen, and a jump to another one: buttons, left / right arrows, PageUp / PageDown when the slide fits the screen. */
function useSlides() {
  const [at, setAt] = useState(0);
  /** Set only by a jump, so a screen reader hears the slide after a button or key, not on every scroll. */
  const [said, setSaid] = useState("");
  /** Where the last jump is heading, so quick presses during the smooth scroll add up. */
  const heading = useRef({ to: 0, until: 0 });
  const seen = useCallback(() => {
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) return SLIDES.length - 1;
    return slideEls().reduce((n, el, i) => (el.getBoundingClientRect().top <= window.innerHeight * 0.45 ? i : n), 0);
  }, []);
  const step = useCallback((by: number) => {
    const from = Date.now() < heading.current.until ? heading.current.to : seen();
    const to = Math.min(SLIDES.length - 1, Math.max(0, from + by));
    const el = slideEls()[to]!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.ceil(el.getBoundingClientRect().top + window.scrollY), behavior: calm ? "auto" : "smooth" });
    heading.current = { to, until: Date.now() + 700 };
    setSaid(`${to + 1} / ${SLIDES.length}. ${el.querySelector("h1, h2")?.textContent ?? ""}`);
  }, [seen]);
  useEffect(() => {
    const read = () => setAt(seen());
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const page = e.key === "PageDown" || e.key === "PageUp";
      // A slide longer than the screen scrolls as usual, so no text is skipped.
      if (page && (window.innerWidth < 1024 || (slideEls()[seen()]?.offsetHeight ?? 0) > window.innerHeight + 8)) return;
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
  }, [seen, step]);
  return { at, step, said };
}

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={back ? "M12 4 6 10l6 6" : "m8 4 6 6-6 6"} />
  </svg>
);

const PEOPLE = [{ id: "amir", back: look.onLake }, { id: "alinur", back: look.onPeach }] as const;

/** The four team slides. Inside /pitch they start with "meet" and leave the buttons to the slide that follows. */
export function TeamSlides({ embedded = false }: { embedded?: boolean }) {
  const t = T[useLang()];
  const Title = embedded ? "h2" : "h1";
  return (
    <>
      <section id={embedded ? "meet" : "start"} className={embedded ? `${look.slide} ${look.final} ${look.dark}` : `${look.hero} ${look.dark}`}>
        <div className={embedded ? `${look.wrap} ${styles.intro}` : look.heroStage}>
          <div className={look.heroText}><Title lang="en">{TITLE}</Title></div>
            <ul className={styles.names}>
              {PEOPLE.map(({ id }) => (
                <li key={id}>
                  <a href={`#${id}`}>
                    <span className={styles.mark} aria-hidden="true">{t[id].initials}</span>
                    <span><strong>{t[id].name}</strong><small>{t.role}</small></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {PEOPLE.map(({ id, back }) => (
          <section key={id} id={id} className={`${look.slide} ${back}`}>
            <div className={`${look.wrap} ${look.people}`}>
              <div>
                <span className={`${styles.mark} ${styles.big}`} aria-hidden="true">{t[id].initials}</span>
                <h2>{t[id].name}</h2>
                <p className={styles.role}>{t.role}</p>
              </div>
              <div className={styles.bio}>
                <p className={styles.lead}>{t[id].lead}</p>
                {t[id].text.map((x) => <p key={x}>{x}</p>)}
              </div>
            </div>
          </section>
        ))}

        <section id="team" className={`${look.slide} ${look.final} ${look.dark} ${styles.last}`}>
          <div className={look.wrap}>
            <h2>{t.team}</h2>
            <p className={styles.motto} lang="en">{MOTTO}</p>
            <div className={styles.story}>{t.teamText.map((x) => <p key={x}>{x}</p>)}</div>
            {!embedded && <div className={look.actions}>
              <Link href="/" className={`${look.primary} ${styles.open}`}>
                <span>{t.open}</span>
                <i aria-hidden="true"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 14 14 4M6 4h8v8" /></svg></i>
              </Link>
              <Link href="/pitch" className={look.secondary}>{t.about}</Link>
            </div>}
          </div>
        </section>
    </>
  );
}

export function Team() {
  const lang = useLang();
  const t = T[lang];
  const { at, step, said } = useSlides();

  return (
    <div className={`${look.page} ${styles.page}`}>
      <header className={look.nav}>
        <a href="#start" className={look.brand} aria-label="Field Tracker">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--field-casing)" /><path d="M6 11 15 7l11 5-3 12-14 1z" fill="var(--field-line)" /><path d="M9.5 17.5 24.8 15M11.5 9 13 24.7" stroke="var(--field-casing)" strokeWidth="1.8" /></svg>
          <span className={look.full}>Field Tracker</span><span className={look.abbr}>FT</span>
        </a>
        <div className={look.pager} role="navigation" aria-label={t.slides}>
          <button type="button" onClick={() => step(-1)} aria-disabled={at === 0} aria-label={t.prev}><Arrow back /></button>
          <span>{at + 1} / {SLIDES.length}</span>
          <button type="button" onClick={() => step(1)} aria-disabled={at === SLIDES.length - 1} aria-label={t.next}><Arrow /></button>
        </div>
        <LangSwitch />
        <Link href="/" className={look.navOpen}><span className={look.long}>{t.open}</span><span className={look.short}>{t.openShort}</span></Link>
      </header>

      <main>
        <TeamSlides />
      </main>

      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
