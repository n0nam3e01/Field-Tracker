/** Light / dark theme follows the phone or computer setting (there is no switch in the app). */

/** Fired on window after the theme changes, so code that reads CSS variables (the map) can refresh. */
export const THEME_EVENT = "ft-themechange";

/**
 * Runs in <head> before the page paints: sets data-theme="dark" when the system prefers dark, and keeps
 * following the system setting while the page is open.
 */
export const THEME_BOOT_SCRIPT = `try{var m=window.matchMedia("(prefers-color-scheme: dark)");var a=function(){var r=document.documentElement;if(m.matches)r.dataset.theme="dark";else delete r.dataset.theme;window.dispatchEvent(new Event("${THEME_EVENT}"))};a();m.addEventListener("change",a)}catch(e){}`;
