"use client";

import { setLang, useLang, type Lang } from "@/lib/i18n/lang";
import { Switch } from "./Switch";

const OPTIONS: { value: Lang; label: string; name: string; lang: string }[] = [
  { value: "en", label: "EN", name: "English", lang: "en" },
  { value: "ru", label: "RU", name: "Русский", lang: "ru" },
  { value: "kk", label: "KZ", name: "Қазақша", lang: "kk" },
];

/** EN | RU | KZ. */
export function LangSwitch() {
  const lang = useLang();
  return <Switch label={lang === "ru" ? "Язык" : lang === "kk" ? "Тіл" : "Language"} options={OPTIONS} value={lang} onChange={setLang} />;
}
