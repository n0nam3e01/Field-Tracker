/** Offline town and village search over the GeoNames list in public/data/settlements.json. Names and coordinates only. */
export interface Settlement {
  id: number;
  en: string;
  ru: string;
  kk: string;
  lat: number;
  lon: number;
  region: "akmola" | "kostanay" | "north";
  alt?: string[];
  /** Nearest large town and the distance in km (rounded to 5), to tell villages with the same name apart. */
  near?: { en: string; ru: string; kk: string; km: number };
}

export interface SettlementFile {
  source: string;
  downloaded: string;
  count: number;
  places: Settlement[];
}

let cache: Promise<SettlementFile> | null = null;

/** Loads the list once per visit (about 400 kB), only when the farmer starts typing. */
export function loadSettlements(): Promise<SettlementFile> {
  cache ??= fetch("data/settlements.json").then((r) => {
    if (!r.ok) throw new Error(`Could not load the list of villages (HTTP ${r.status}).`);
    return r.json() as Promise<SettlementFile>;
  });
  cache.catch(() => {
    cache = null; // allow a retry
  });
  return cache;
}

/** Lower case, ё → е, apostrophes and accents dropped, so "Сарыколь", "Sarykol'" and "сарыкол" all match. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, "е")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'`ʼ"«»().-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Best matches first: name starts with the query, then a word starts with it, then it is contained. The list is sorted by population. */
export function searchSettlements(places: Settlement[], query: string, limit = 8): Settlement[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const scored: { p: Settlement; s: number; i: number }[] = [];
  places.forEach((p, i) => {
    const names = [p.ru, p.kk, p.en, ...(p.alt ?? [])].map(norm);
    let s = 0;
    for (const n of names) {
      if (n === q) s = Math.max(s, 4);
      else if (n.startsWith(q)) s = Math.max(s, 3);
      else if (n.split(" ").some((w) => w.startsWith(q))) s = Math.max(s, 2);
      else if (n.includes(q)) s = Math.max(s, 1);
    }
    if (s) scored.push({ p, s, i });
  });
  return scored.sort((a, b) => b.s - a.s || a.i - b.i).slice(0, limit).map((x) => x.p);
}

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  ә: "a", і: "i", ң: "n", ғ: "g", ү: "u", ұ: "u", қ: "k", ө: "o", һ: "h",
};
/** Rough Latin spelling, so "Акмурза" also finds the villages GeoNames lists only as "Akmurza". */
const toLatin = (s: string) => s.replace(/[а-яәіңғүұқөһ]/g, (c) => LATIN[c] ?? c);

/** True when a and b differ by at most `max` single-letter changes (insert, delete, replace). */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    if (Math.min(...next) > max) return false;
    row = next;
  }
  return row[b.length]! <= max;
}

/**
 * What the search field shows: exact matches first; else matches by the Latin spelling; else names one or two letters
 * away ("Федоравка"), marked exact: false so the screen can ask "did you mean".
 */
export function findSettlements(places: Settlement[], typed: string, limit = 6): { places: Settlement[]; exact: boolean } {
  // "село Боровское", "с. Боровское", "аул …": people type the kind of place too.
  const query = typed.trim().replace(/^(село|с|пос[её]лок|пос|п|аул|ауыл|деревня|дер|д|станция|ст|город|қала|г)\.?\s+/i, "");
  const direct = searchSettlements(places, query, limit);
  const latin = toLatin(norm(query));
  const spelled = latin === norm(query) ? [] : searchSettlements(places, latin, limit).filter((p) => !direct.includes(p));
  const all = [...direct, ...spelled].slice(0, limit);
  // Names known only in Latin letters go last: a Russian or Kazakh reader looks for their own spelling first.
  const latinOnly = (p: Settlement) => Number(!/[а-я]/i.test(p.ru));
  if (all.length) return { places: all.sort((a, b) => latinOnly(a) - latinOnly(b)), exact: true };
  const q = norm(query);
  if (q.length < 4) return { places: [], exact: true };
  const max = q.length >= 7 ? 2 : 1;
  const close = places.filter((p) => [p.ru, p.kk, p.en].map(norm).some((n) => within(q, n, max) || within(latin, n, max)));
  return { places: close.slice(0, limit), exact: close.length === 0 };
}

/** The other (often old) name that matched, when the shown name does not contain what was typed. */
export function matchedAlias(p: Settlement, shown: string, typed: string): string | null {
  const q = norm(typed);
  if (norm(shown).includes(q)) return null;
  return [p.ru, p.kk, ...(p.alt ?? [])].find((n) => n !== shown && norm(n).includes(q)) ?? null;
}
