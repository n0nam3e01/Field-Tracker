"use client";

import { useEffect, useState } from "react";
import { timeLimit } from "@/lib/timeout";
import type { SummaryFacts } from "@/lib/ai/summary";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import styles from "./RotationSection.module.css";

const T = copy(
  {
    httpError: (status: number) => `The summary could not be made (HTTP ${status}).`,
    noService: "Could not reach the summary service. Check your internet connection.",
    title: "Summary",
    writing: "Writing a short summary. It usually takes a few seconds.",
    factsBelow: "The table above has all the facts.",
    tryAgain: "Try again",
    label: (model: string, created: string) =>
      `Written by AI (Google ${model})${created ? `, ${created}` : ""} from the table above. Every number is checked against our facts. The table is the reference.`,
  },
  {
    httpError: (status: number) => `Сводку не удалось составить (HTTP ${status}).`,
    noService: "Не удалось связаться со службой сводки. Проверьте подключение к интернету.",
    title: "Кратко",
    writing: "Пишем короткую сводку. Обычно это несколько секунд.",
    factsBelow: "Все факты есть в таблице выше.",
    tryAgain: "Попробовать снова",
    label: (model: string, created: string) =>
      `Написано ИИ (Google ${model})${created ? `, ${created}` : ""} по таблице выше. Каждое число сверено с нашими данными. Главное — таблица.`,
  },
  {
    httpError: (status: number) => `Қорытынды жасалмады (HTTP ${status}).`,
    noService: "Қорытынды қызметіне қосылу мүмкін болмады. Интернетті тексеріңіз.",
    title: "Қысқаша",
    writing: "Қысқа қорытынды жазылып жатыр. Әдетте бірнеше секунд алады.",
    factsBelow: "Барлық деректер жоғарыдағы кестеде бар.",
    tryAgain: "Қайталау",
    label: (model: string, created: string) =>
      `ЖИ жазған (Google ${model})${created ? `, ${created}` : ""}, жоғарыдағы кесте бойынша. Әр сан деректерімізбен тексерілді. Негізгісі — кесте.`,
  },
);

type State =
  | { s: "idle" }
  | { s: "loading" }
  | { s: "error"; message: string }
  | { s: "done"; text: string; model: string; created: string };

/** The advice line of the summary, in each language. */
const ADVICE = /^(Advice|Совет|Кеңес)\s*:/;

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
      set({ s: "error", message: (lang === "en" && data.error) || t.httpError(res.status) });
      return;
    }
    const done = { s: "done" as const, text: data.text, model: data.model ?? "Gemini", created: data.created ?? "" };
    cache.set(key, done);
    set(done);
  } catch {
    set({ s: "error", message: t.noService });
  }
}

/** AI summary of the rotation facts, made automatically. Optional: the cards below never depend on it. */
export function RotationSummary({ facts }: { facts: SummaryFacts }) {
  const lang = useLang();
  const t = T[lang];
  const factsLang = facts.language;
  const key = JSON.stringify(facts);
  const [state, setState] = useState<{ key: string; st: State }>({ key, st: { s: "idle" } });
  const st: State = cache.get(key) ?? (state.key === key ? state.st : { s: "idle" });

  const run = () => void requestSummary(key, factsLang, (st) => setState({ key, st }));

  // Runs by itself once the farmer has filled in the rotation; waits a moment so quick changes send one request.
  const idle = st.s === "idle";
  useEffect(() => {
    if (!idle) return;
    const timer = setTimeout(() => void requestSummary(key, factsLang, (st) => setState({ key, st })), 800);
    return () => clearTimeout(timer);
  }, [key, idle, factsLang]);

  const lines = st.s === "done" ? st.text.split("\n").map((l) => l.trim()).filter(Boolean) : [];
  // Keep the answer's order ("In short", the option lines, "Advice", …); consecutive "- " lines form one list.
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
      {(st.s === "idle" || st.s === "loading") && <p className={styles.muted}>{t.writing}</p>}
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
                {b.lines.map((l, j) => <li key={j}>{l}</li>)}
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
