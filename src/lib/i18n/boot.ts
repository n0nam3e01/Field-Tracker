/** Plain module (no "use client"), so the server layout can read the boot script as a string. */
export const LANG_KEY = "ft:lang";

/**
 * Runs in <head> before the page paints, so <html lang> is right on first load.
 * A saved choice wins. With no saved choice, a Kazakh browser gets Kazakh and a Russian browser Russian
 * (the app is for northern Kazakhstan); every other browser gets English. The page itself is served in
 * Russian, the language of most farmers here, so on a slow line they never see another one first.
 */
export const LANG_BOOT_SCRIPT = `try{var s=localStorage.getItem("${LANG_KEY}");var l=((navigator.languages&&navigator.languages[0])||navigator.language||"").toLowerCase();var v=s==="ru"||s==="kk"||s==="en"?s:/^kk\\b/.test(l)?"kk":/^ru\\b/.test(l)?"ru":"en";document.documentElement.lang=v}catch(e){}`;
