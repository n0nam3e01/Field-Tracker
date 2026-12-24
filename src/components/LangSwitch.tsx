"use client";

import { setLang, useLang, type Lang } from "@/lib/i18n/lang";
import ui from "./ui.module.css";

const OPTIONS: { value: Lang; label: string; name: string }[] = [
  { value: "en", label: "EN", name: "English" },
  { value: "ru", label: "RU", name: "Русский" },
  { value: "kk", label: "KZ", name: "Қазақша" },
];

/** EN | RU | KZ. Flat on purpose: a setting must not outshine the result. */
export function LangSwitch() {
  const lang = useLang();
  return (
    <div role="group" aria-label={lang === "ru" ? "Язык" : lang === "kk" ? "Тіл" : "Language"} className={ui.seg}>
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" aria-pressed={lang === o.value} aria-label={`${o.label}, ${o.name}`} lang={o.value} className={ui.segItem} onClick={() => setLang(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
