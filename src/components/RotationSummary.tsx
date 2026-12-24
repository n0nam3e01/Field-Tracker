"use client";

import { useEffect, useState } from "react";
import { timeLimit } from "@/lib/timeout";
import { ADVICE, type SummaryFacts } from "@/lib/ai/summary";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import styles from "./RotationSection.module.css";

const T = copy(
  {
    httpError: (status: number) => `The summary could not be made (HTTP ${status}).`,
    noService: "Could not reach the summary service. Check your internet connection.",
    title: "In short",
    off: "The AI is not switched on on this server.",
    writing: "Writing a short summary. It usually takes a few seconds.",
    factsBelow: "The tip and the table work without it.",
    tryAgain: "Try again",
    label: (model: string, created: string) =>
      `Written by AI (Google ${model})${created ? `, ${created}` : ""} from the facts on this page. Every number is checked against our facts. The table below is the reference.`,
  },
  {
    httpError: (status: number) => `Сводку не удалось составить (HTTP ${status}).`,
    noService: "Не удалось связаться со службой сводки. Проверьте подключение к интернету.",
    title: "Коротко",
    off: "На этом сервере ИИ не включён: не задан ключ Gemini.",
    writing: "Пишем короткую сводку. Обычно это несколько секунд.",
    factsBelow: "Совет и таблица работают и без неё.",
    tryAgain: "Попробовать снова",
    label: (model: string, created: string) =>
      `Написано ИИ (Google ${model})${created ? `, ${created}` : ""} по данным этой страницы. Каждое число сверено с ними. Главное — таблица ниже.`,
  },
  {
    httpError: (status: number) => `Қорытынды жасалмады (HTTP ${status}).`,
    noService: "Қорытынды қызметіне қосылу мүмкін болмады. Интернетті тексеріңіз.",
    title: "Қысқаша",
    off: "Бұл серверде ЖИ қосылмаған: Gemini кілті берілмеген.",
    writing: "Қысқа қорытынды жазылып жатыр. Әдетте бірнеше секунд алады.",
    factsBelow: "Кеңес пен кесте онсыз да жұмыс істейді.",
    tryAgain: "Қайталау",
    label: (model: string, created: string) =>
      `ЖИ жазған (Google ${model})${created ? `, ${created}` : ""}, осы беттегі деректер бойынша. Әр сан солармен тексерілді. Негізгісі — төмендегі кесте.`,
  },
);

/** A line with its source tags small and quiet at the end; the crop sources open in the source list. */
function Sourced({ text }: { text: string }) {
  const m = /^(.*?)\s*\[([^\]]+)\]\.?\s*$/.exec(text);
  if (!m) return text;
  const at = m[1]!.indexOf(":");
  const name = m[1]!.slice(0, at + 1);
  return (
    <>
      <b>{name.charAt(0).toUpperCase() + name.slice(1)}</b>{m[1]!.slice(at + 1)}{/[.!?]$/.test(m[1]!) ? " " : ". "}
      <small className={styles.aiTags}>
        {m[2]!.split(/[,;]/).map((x) => x.trim()).map((tag, i) => (
          <span key={tag}>{i > 0 && ", "}{/^C\d$/.test(tag) ? <a href={`#src-${tag}`}>{tag}</a> : tag}</span>
        ))}
      </small>
    </>
  );
}

type State =
  | { s: "idle" }
  | { s: "loading" }
  | { s: "error"; message: string }
  | { s: "done"; text: string; model: string; created: string };

// One request per set of facts per page visit.
const cache = new Map<string, Extract<State, { s: "done" }>>();

async function requestSummary(key: string, lang: Lang, set: (st: State) => void): Promise<void> {
  const t = T[lang];
  set({ s: "loading" });
  try {
    const res = await fetch("api/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, signal: timeLimit(25_000) });
    const data = (await res.json().catch(() => ({}))) as { text?: string; model?: string; created?: string; error?: string };
    if (!res.ok || !data.text) {
      // The server writes its errors in English; Russian shows its own plain message.
      set({ s: "error", message: res.status === 503 ? t.off : (lang === "en" && data.error) || t.httpError(res.status) });
      return;
    }
    const done = { s: "done" as const, text: data.text, model: data.model ?? "Gemini", created: data.created ?? "" };
    cache.set(key, done);
    set(done);
  } catch {
    set({ s: "error", message: t.noService });
  }
}

/** AI summary next to the tip, made automatically. Optional: the tip and the table never depend on it. */
export function RotationSummary({ facts }: { facts: SummaryFacts }) {
  const lang = useLang();
  const t = T[lang];
  const factsLang = facts.language;
  const key = JSON.stringify(facts);
  const [state, setState] = useState<{ key: string; st: State }>({ key, st: { s: "idle" } });
  const st: State = cache.get(key) ?? (state.key === key ? state.st : { s: "idle" });

  // A late answer about earlier crops is kept in the cache but never replaces the state of the crops shown now.
  const put = (st: State) => setState((now) => (st.s === "loading" || now.key === key ? { key, st } : now));
  const run = () => void requestSummary(key, factsLang, put);

  // Runs by itself once the farmer has filled in the rotation; waits a moment so quick changes send one request.
  const idle = st.s === "idle";
  useEffect(() => {
    if (!idle) return;
    const timer = setTimeout(() => void requestSummary(key, factsLang, (st) => setState((now) => (st.s === "loading" || now.key === key ? { key, st } : now))), 800);
    return () => clearTimeout(timer);
  }, [key, idle, factsLang]);

  const lines = st.s === "done" ? st.text.split("\n").map((l) => l.trim()).filter(Boolean) : [];
  // Keep the answer's order (the tip, the option lines, how to choose, …); consecutive "- " lines form one list.
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const l of lines) {
    const item = l.startsWith("- ");
    const last = blocks[blocks.length - 1];
    if (item && last?.list) last.lines.push(l.slice(2));
    else blocks.push({ list: item, lines: [item ? l.slice(2) : l] });
  }

  return (
    <section className={styles.aiBox} aria-labelledby="ai-summary-title" aria-busy={st.s === "loading"} aria-live="polite">
      <h4 id="ai-summary-title" className={styles.aiTitle}>{t.title}</h4>
      {(st.s === "idle" || st.s === "loading") && (
        <div className={styles.aiWait}>
          <p className={styles.muted}>{t.writing}</p>
          <span aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} />)}</span>
        </div>
      )}
      {st.s === "error" && (
        <div role="status">
          <p className={styles.muted}>{st.message} {t.factsBelow}</p>
          <button type="button" className={styles.aiButton} onClick={run}>
            {t.tryAgain}
          </button>
        </div>
      )}
      {st.s === "done" && (
        <>
          {blocks.map((b, i) =>
            b.list ? (
              <ul key={i} className={styles.aiList}>
                {b.lines.map((l, j) => <li key={j}><Sourced text={l} /></li>)}
              </ul>
            ) : (
              // The advice line stands out: it is the one thing a farmer should take away.
              <p key={i} className={ADVICE.test(b.lines[0]!) ? styles.aiAdvice : undefined}>
                {b.lines[0]}
              </p>
            ),
          )}
          <p className={styles.aiLabel}>{t.label(st.model, st.created)}</p>
        </>
      )}
    </section>
  );
}
