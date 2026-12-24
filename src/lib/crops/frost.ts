import type { PowerSeries } from "@/lib/power/types";

const DAY_MS = 86_400_000;

export interface FrostFreeYear {
  year: number;
  /** Day of year (1-based) of the last day with Tmin < 0 °C before 15 July, or null if there was none. */
  lastSpringFrost: number | null;
  /** Day of year of the first day with Tmin < 0 °C from 15 July on, or null if none in the data. */
  firstAutumnFrost: number | null;
  /**
   * Days strictly between the two frosts. With no spring frost the season is counted from 1 January,
   * with no autumn frost to 31 December.
   */
  frostFreeDays: number;
}

export interface SowingYear {
  year: number;
  /** "spring": a frost on or after the sowing day; "autumn": a frost before the crop's days are over; null: no frost in them. */
  frost: "spring" | "autumn" | null;
}

/**
 * For a sowing day of year and a number of days the crop needs, which years had no frost (T2M_MIN < 0 °C) on any
 * of those `days` days, starting on the sowing day (sowDoy … sowDoy + days − 1). This matches the rotation check,
 * where a crop of N days fits a year with at least N frost-free days: sown the day after the last spring frost,
 * it fits exactly when frostFreeDays >= days. The harvest day (sowDoy + days) itself may have a frost.
 * Uses the per-year last spring and first autumn frost, so it is only exact for a sowing day before 15 July
 * (the spring/autumn split in frostFreeByYear). Days of year count from 1 January of each year, so in leap
 * years a date after 28 Feb is one calendar day earlier.
 */
export function sowingCheck(ffy: FrostFreeYear[], sowDoy: number, days: number): SowingYear[] {
  const lastGrowingDay = sowDoy + days - 1;
  return ffy.map((y) => ({
    year: y.year,
    frost:
      y.lastSpringFrost !== null && y.lastSpringFrost >= sowDoy
        ? "spring"
        : y.firstAutumnFrost !== null && y.firstAutumnFrost <= lastGrowingDay
          ? "autumn"
          : null,
  }));
}

/** Sowing dates the app considers: 1 April to 30 June (day of year, non-leap). */
export const SOW_MIN = 91;
export const SOW_MAX = 181;

/** Team choice: a date with up to 2 fewer frost-free years than the best one counts as "nearly as good". */
const NEAR_BEST_YEARS = 2;

export interface BestSowing {
  /** Day of year. One date for every year, as a farmer would have to choose it in advance. */
  sow: number;
  /** Dates around `sow` that are nearly as good (at most NEAR_BEST_YEARS fewer frost-free years), first and last. */
  from: number;
  to: number;
  /** Years with no frost from sowing to harvest when sown on that date. */
  ok: number;
  total: number;
}

/**
 * The single sowing date with the most past years without frost from sowing to harvest. Used everywhere (crop
 * comparison, "When to sow", print sheet, AI facts), so the same crop never gets two different counts.
 * Several dates can tie: the middle of the longest run of tied dates is taken, as it is the furthest from both frosts.
 */
export function bestSowing(ffy: FrostFreeYear[], days: number): BestSowing | null {
  if (!ffy.length) return null;
  const counts: number[] = [];
  for (let d = SOW_MIN; d <= SOW_MAX; d++) counts.push(sowingCheck(ffy, d, days).filter((r) => r.frost === null).length);
  const ok = Math.max(...counts);
  let best = { from: 0, len: 0 };
  for (let i = 0; i < counts.length; ) {
    let j = i;
    while (j < counts.length && counts[j] === ok) j++;
    if (j - i > best.len) best = { from: i, len: j - i };
    i = Math.max(j, i + 1);
  }
  const mid = best.from + Math.floor((best.len - 1) / 2);
  let from = mid;
  let to = mid;
  // A date that failed in every past year is never "nearly as good".
  const enough = Math.max(1, ok - NEAR_BEST_YEARS);
  while (from > 0 && counts[from - 1]! >= enough) from--;
  while (to < counts.length - 1 && counts[to + 1]! >= enough) to++;
  return { sow: SOW_MIN + mid, from: SOW_MIN + from, to: SOW_MIN + to, ok, total: ffy.length };
}

const doy = (t: number, year: number) => Math.round((t - Date.UTC(year, 0, 1)) / DAY_MS) + 1;

/**
 * Frost-free season per year from daily minimum temperature (T2M_MIN < 0 °C counts as frost).
 * Mid-year split at 15 July is a team choice to separate spring and autumn frosts.
 * Years are used only if the whole year is in the data and has no fill values.
 */
export function frostFreeByYear(series: PowerSeries): FrostFreeYear[] {
  const t0 = Date.parse(`${series.start}T00:00:00Z`);
  const tEnd = Date.parse(`${series.end}T00:00:00Z`);
  const first = Number(series.start.slice(0, 4));
  const last = Number(series.end.slice(0, 4));
  const out: FrostFreeYear[] = [];
  for (let y = first; y <= last; y++) {
    const a = Date.UTC(y, 0, 1);
    const b = Date.UTC(y, 11, 31);
    if (a < t0 || b > tEnd) continue;
    const split = Date.UTC(y, 6, 15);
    let lastSpring: number | null = null;
    let firstAutumn: number | null = null;
    let complete = true;
    for (let t = a; t <= b; t += DAY_MS) {
      const v = series.tmin[Math.round((t - t0) / DAY_MS)];
      if (v === null || v === undefined) {
        complete = false;
        break;
      }
      if (v < 0) {
        if (t < split) lastSpring = doy(t, y);
        else if (firstAutumn === null) firstAutumn = doy(t, y);
      }
    }
    if (!complete) continue;
    out.push({
      year: y,
      lastSpringFrost: lastSpring,
      firstAutumnFrost: firstAutumn,
      frostFreeDays: (firstAutumn ?? doy(b, y) + 1) - (lastSpring ?? 0) - 1,
    });
  }
  return out;
}
