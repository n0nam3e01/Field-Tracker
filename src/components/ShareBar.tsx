"use client";

import { useState } from "react";
import { copy, useLang } from "@/lib/i18n/lang";
import styles from "./ShareBar.module.css";
import ui from "./ui.module.css";

const T = copy(
  { send: "Send", copied: "Link copied", failed: "Copy this link:", print: "Print a page for the agronomist" },
  { send: "Отправить", copied: "Ссылка скопирована", failed: "Скопируйте ссылку:", print: "Распечатать страницу для агронома" },
  { send: "Жіберу", copied: "Сілтеме көшірілді", failed: "Сілтемені көшіріңіз:", print: "Агрономға арналған бетті басып шығару" },
);

/** Sends the verdict and a link that reopens this view: the phone's own share menu, or the clipboard on a computer. */
export function ShareButton({ url, text }: { url: string; text: string }) {
  const t = T[useLang()];
  // Tied to the link, so the message disappears as soon as the view changes.
  const [last, setLast] = useState<{ url: string; ok: boolean } | null>(null);
  const state = last?.url === url ? (last.ok ? "copied" : "failed") : "idle";
  const send = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Field Tracker", text, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // closed by the person
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setLast({ url, ok: true });
    } catch {
      setLast({ url, ok: false });
    }
  };
  return (
    <span className={styles.wrap}>
      <button type="button" className={`${ui.quiet} ${ui.withIcon}`} aria-disabled={!text || undefined} onClick={() => text && void send()}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v7h14v-7" />
        </svg>
        {t.send}
      </button>
      <span className={styles.status} role="status">{state === "copied" ? t.copied : state === "failed" ? t.failed : ""}</span>
      {state === "failed" && <input className={styles.url} readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label={t.failed} />}
    </span>
  );
}

export function PrintButton({ onPrint }: { onPrint: () => void }) {
  const t = T[useLang()];
  return <button type="button" className={ui.quiet} onClick={onPrint}>{t.print}</button>;
}
