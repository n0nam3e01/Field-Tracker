"use client";

import { useEffect, useState } from "react";
import type { SummaryFacts } from "@/lib/ai/summary";
import { copy, useLang, type Lang } from "@/lib/i18n/lang";
import styles from "./RotationSection.module.css";

const T = copy(
  {
    httpError: (status: number) => `The summary could not be made (HTTP ${status}).`,
    noService: "Could not reach the summary service. Check your internet connection.",
    title: "Summary",
    writing: "Writing a short summary of the options below…",
    label: (model: string, created: string) =>
      `Written by AI (Google ${model})${created ? `, ${created}` : ""} from the cards below. Every number is checked against the cards. The cards are the reference.`,
  },
  {
    httpError: (status: number) => `Сводку не удалось составить (HTTP ${status}).`,
    noService: "Не удалось связаться со службой сводки. Проверьте подключение к интернету.",
    title: "Кратко",
    writing: "Пишем короткую сводку по вариантам ниже…",
    label: (model: string, created: string) =>
      `Написано ИИ (Google ${model})${created ? `, ${created}` : ""} по карточкам ниже. Каждое число сверено с карточками. Карточки — главный источник.`,
  },
  {
    httpError: (status: number) => `Қорытынды жасалмады (HTTP ${status}).`,
    noService: "Қорытынды қызметіне қосылу мүмкін болмады. Интернетті тексеріңіз.",
    title: "Қысқаша",
    writing: "Төмендегі нұсқалар бойынша қысқа қорытынды жазылып жатыр…",
    label: (model: string, created: string) =>
      `ЖИ жазған (Google ${model})${created ? `, ${created}` : ""}, төмендегі карточкалар бойынша. Әр сан карточкалармен тексерілді. Негізгі дереккөз — карточкалар.`,
  },
);

type State =
  | { s: "idle" }
  | { s: "loading" }
  | { s: "error"; message: string }
  | { s: "done"; text: string; model: string; created: string };

/** The advice line of the summary, in each language. */
const ADVICE = /^(Advice|Совет|Кеңес)\s*:/;
/** The closing "talk to an agronomist" line, in each language. */
const BEFORE = /^(Before you decide|Перед решением|Шешім алдында)\s*:/;

// One request per set of facts per page visit.
const cache = new Map<string, Extract<State, { s: "done" }>>();

async function requestSummary(key: string, lang: Lang, set: (st: State) => void): Promise<void> {
  const t = T[lang];
  set({ s: "loading" });
  try {
    const res = await fetch("api/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: key });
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

  // Runs by itself once the farmer has filled in the rotation; waits a moment so quick changes send one request.
  const idle = st.s === "idle";
  useEffect(() => {
    if (!idle) return;
    const timer = setTimeout(() => void requestSummary(key, factsLang, (st) => setState({ key, st })), 800);
    return () => clearTimeout(timer);
  }, [key, idle, factsLang]);

  // Only the advice and the "talk to an agronomist" line are shown: the other lines repeated the option cards
  // right below. The whole answer is still checked number by number on the server.
  // Markdown marks ("- ", "**") are removed first, so "**Advice:**" still counts as the advice line.
  const lines =
    st.s === "done"
      ? st.text
          .split("\n")
          .map((l) => l.replace(/\*\*/g, "").replace(/^[-*\s]+/, "").trim())
          .filter((l) => ADVICE.test(l) || BEFORE.test(l))
      : [];

  // Optional: if the service is unreachable (no internet at a demo) or the answer has no advice line, the box is
  // left out; the cards hold every fact.
  if (st.s === "error" || (st.s === "done" && lines.length === 0)) return null;

  return (
    <section className={styles.aiBox} aria-labelledby="ai-summary-title" aria-busy={st.s === "loading"} aria-live="polite">
      <h4 id="ai-summary-title" className={styles.aiTitle}>{t.title}</h4>
      {(st.s === "idle" || st.s === "loading") && <p className={styles.muted}>{t.writing}</p>}
      {st.s === "done" && (
        <>
          {lines.map((l, i) => (
            // The advice line stands out: it is the one thing a farmer should take away.
            <p key={i} className={ADVICE.test(l) ? styles.aiAdvice : undefined}>
              {l}
            </p>
          ))}
          <p className={styles.aiLabel}>{t.label(st.model, st.created)}</p>
        </>
      )}
    </section>
  );
}
