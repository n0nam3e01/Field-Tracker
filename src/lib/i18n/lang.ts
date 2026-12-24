"use client";

import { useSyncExternalStore } from "react";

import type { Lang } from "./format";

/** Interface language. English by default, Russian or Kazakh for a ru / kk browser (see boot.ts); a choice is remembered in this browser (same pattern as the theme). */
export type { Lang };

import { LANG_KEY } from "./boot";

export { LANG_KEY };
export const LANG_EVENT = "ft-langchange";


export function currentLang(): Lang {
  if (typeof document === "undefined") return "ru";
  const l = document.documentElement.lang;
  return l === "ru" || l === "kk" ? l : "en";
}

export function setLang(lang: Lang): void {
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage can be blocked (private mode); the language still applies for this visit.
  }
  window.dispatchEvent(new Event(LANG_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(LANG_EVENT, onChange);
  return () => window.removeEventListener(LANG_EVENT, onChange);
}

/** The current language; Russian on the server and during hydration (see boot.ts), the saved choice right after. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, currentLang, () => "ru" as Lang);
}

/** Copy for every language; the Russian and Kazakh objects must have exactly the English shape. */
export function copy<T>(en: T, ru: NoInfer<T>, kk: NoInfer<T>): Record<Lang, T> {
  return { en, ru, kk };
}
