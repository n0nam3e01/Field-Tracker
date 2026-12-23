/** Light / dark theme: follows the phone or computer setting until the person picks one with the switch. */

export type Theme = "light" | "dark";

/** Where the person's choice is kept in this browser; absent means "follow the system". */
const THEME_KEY = "ft:theme";

/** Fired on window after the theme changes, so code that reads CSS variables (the map) can refresh. */
export const THEME_EVENT = "ft-themechange";

/**
 * Runs in <head> before the page paints: applies the saved choice, or the system setting when there is none, and
 * keeps following the system while the page is open until a choice is made. Storage can be blocked, so reading it
 * has its own try: the system theme must still apply then. data-theme-choice covers a choice that could not be saved.
 */
export const THEME_BOOT_SCRIPT = `try{var m=window.matchMedia("(prefers-color-scheme: dark)");var a=function(){var r=document.documentElement;var s=r.dataset.themeChoice||null;if(!s)try{s=localStorage.getItem("${THEME_KEY}")}catch(e){}if(s==="dark"||(s!=="light"&&m.matches))r.dataset.theme="dark";else delete r.dataset.theme;window.dispatchEvent(new Event("${THEME_EVENT}"))};a();m.addEventListener("change",a)}catch(e){}`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Applies the person's choice and remembers it in this browser. */
export function setTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  root.dataset.themeChoice = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked (private mode): the choice lasts until the page is closed.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}
