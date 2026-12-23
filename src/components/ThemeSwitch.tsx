"use client";

import { useSyncExternalStore } from "react";
import { currentTheme, setTheme, THEME_EVENT, type Theme } from "@/lib/theme";
import { useLang } from "@/lib/i18n/lang";
import styles from "./ThemeSwitch.module.css";

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

/** One switch: a track with a sun and a moon, and a clear-glass knob that slides to the chosen side. */
export function ThemeSwitch() {
  const lang = useLang();
  const label = lang === "ru" ? "Тёмная тема" : lang === "kk" ? "Қараңғы тақырып" : "Dark theme";
  // The theme lives on <html data-theme>; "light" on the server, the real value after hydration.
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as Theme);
  const dark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={label}
      className={`${styles.track} ${styles.cool}`}
      data-on={dark || undefined}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <span className={styles.knob} aria-hidden="true" />
      <span className={`${styles.icon} ${styles.sun}`} aria-hidden="true">
        <SunIcon />
      </span>
      <span className={`${styles.icon} ${styles.moon}`} aria-hidden="true">
        <MoonIcon />
      </span>
    </button>
  );
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}
