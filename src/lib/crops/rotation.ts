import { CROP_BY_ID, CROPS, mid, typicalDays, type Crop, type Family } from "./crops";
import { bestSowing, type FrostFreeYear } from "./frost";
import { outOf10 } from "@/lib/i18n/format";

/** Days from sowing to harvest entered by the farmer, by crop id. They override the guide value. */
export type FarmerDays = Readonly<Record<string, number>>;

export interface CropFit {
  crop: Crop;
  /** Days from sowing to harvest used for the check. null if neither the farmer nor a source gives one. */
  days: number | null;
  daysSource: "farmer" | "guide" | null;
  /** Years with no frost from sowing to harvest, sown on this crop's best single date (bestSowing). null if unknown. */
  fitsYears: number | null;
  /** That best sowing date (day of year). null if `days` is null or there are no years. */
  sow: number | null;
  totalYears: number;
}

/** Why a crop is offered. One goal per option, so the options always differ in what they are good for. */
export type Goal = "grain" | "oil" | "soil" | "fast";
export type WaterWord = "less" | "about the same" | "more" | "unknown";

export interface NextOption {
  goal: Goal;
  fit: CropFit;
  /** FAO water need compared with last year's crop (midpoints of the FAO ranges). "unknown" if either has no FAO value. */
  water: WaterWord;
  /** Other crops that serve the same goal and pass the same rules, best first. */
  also: CropFit[];
}

export interface NextPlan {
  /** The spring the advice is for. */
  year: number;
  /** Crops of the three years before it, oldest first. */
  history: Crop[];
  /** Last year's crop sown again: the yardstick the options are compared with. */
  repeat: CropFit;
  /** Up to 3 options; the first is the tip. Empty when no advised crop makes it here at least MIN_TEN years out of 10. */
  options: NextOption[];
}

/** Difference of FAO range midpoints (mm) below which two crops count as "about the same". Team choice. */
export const WATER_SAME_MM = 25;
/** "Ripens fastest" must beat every other option by at least this many days. Team choice. */
export const FAST_BY_DAYS = 10;
/** A crop that beats the frost less often than this (years out of 10) is not offered. Team choice. */
export const MIN_TEN = 5;
const MAX_OPTIONS = 3;

/** The farmer's value if given, else a middling variety of the guide (typicalDays), else null. */
export function daysFor(crop: Crop, days: FarmerDays): { days: number | null; source: CropFit["daysSource"] } {
  if (crop.group === "fallow") return { days: null, source: null };
  const own = days[crop.id];
  if (own !== undefined) return { days: own, source: "farmer" };
  const d = typicalDays(crop);
  return d === null ? { days: null, source: null } : { days: d, source: "guide" };
}

export function fitOf(id: string, ffy: FrostFreeYear[], days: FarmerDays = {}): CropFit {
  const crop = CROP_BY_ID[id];
  if (!crop) throw new Error(`Unknown crop "${id}"`);
  const d = daysFor(crop, days);
  const best = d.days !== null ? bestSowing(ffy, d.days) : null;
  return { crop, days: d.days, daysSource: d.source, fitsYears: best?.ok ?? null, sow: best?.sow ?? null, totalYears: ffy.length };
}

export const tenOf = (f: CropFit): number | null => (f.fitsYears === null ? null : outOf10(f.fitsYears, f.totalYears));

/** Next spring after the data ends: autumn data already belongs to the finished season. */
export const nextSpring = (seriesEnd: string): number => Number(seriesEnd.slice(0, 4)) + (Number(seriesEnd.slice(5, 7)) >= 7 ? 1 : 0);

/**
 * Years a field should be free of a family before it comes back, as far as three past years can show it.
 * Brassicas 3–4 years because of blackleg [C6]; flax at least 3 [C7]; lentil a 2-year break [C6], which we use for
 * every pulse (our choice). Sunflower 3 is our choice too: sclerotinia stays in the soil for years [C6, C9]. The rest: not right after itself.
 */
const BREAK_YEARS: Partial<Record<Family, number>> = { brassica: 3, flax: 3, aster: 3, legume: 2 };

/**
 * Years to wait after another family. Flax: not straight after brassicas or potato [C7]. Buckwheat: not straight after
 * beans, canola or sunflower, which share white mould [C8]. Canola: 3 years after sunflower, 1 after pulses and flax [C9].
 * Sunflower straight after canola: our choice, for the same mould.
 */
const WAIT_AFTER: Partial<Record<Family, Partial<Record<Family, number>>>> = {
  flax: { brassica: 1, potato: 1 },
  buckwheat: { legume: 1, brassica: 1, aster: 1 },
  brassica: { aster: 3, legume: 1, flax: 1 },
  aster: { brassica: 1 },
};

/** Whether the break rules allow this crop after these three years (oldest first). */
export function allowedNext(crop: Crop, history: Crop[]): boolean {
  const within = (family: Family, years: number) => history.slice(-years).some((h) => h.family === family);
  if (within(crop.family, BREAK_YEARS[crop.family] ?? 1)) return false;
  return !Object.entries(WAIT_AFTER[crop.family] ?? {}).some(([family, years]) => within(family as Family, years));
}

function compareWater(from: Crop, to: Crop): WaterWord {
  if (!from.waterMm || !to.waterMm) return "unknown";
  const d = mid(to.waterMm) - mid(from.waterMm);
  return Math.abs(d) < WATER_SAME_MM ? "about the same" : d < 0 ? "less" : "more";
}

const GOAL_FILTER: Record<Goal, (c: Crop) => boolean> = {
  grain: (c) => c.family === "cereal",
  oil: (c) => c.group === "oilseed",
  soil: (c) => c.nFixKgHa !== null,
  fast: () => true,
};

/**
 * On a tie in frost-free years, the order inside a goal. Grain: wheat, the main crop here. Oil: flax is on both of
 * Saskatchewan's lists of crops that cereal root diseases do not use, canola and sunflower on one each [C6].
 * Soil: pea usually fixes more nitrogen than lentil [C3].
 */
const TIE = ["wheat", "oats", "flax", "rapeseed", "sunflower", "pea", "lentil", "buckwheat"];

/** Which goal matters most after these three years. */
function goalOrder(history: Crop[]): Goal[] {
  const [, prev, last] = history as [Crop, Crop, Crop];
  const had = (f: (c: Crop) => boolean) => history.some(f);
  const noLegume = !had((c) => c.family === "legume");
  const rest: Goal[] = noLegume ? ["soil", "oil", "fast"] : ["oil", "soil", "fast"];
  // The field has had its break from grain, so grain (the main crop here) comes back first.
  if (last.family !== "cereal") return ["grain", ...rest];
  // Grain after grain: the break matters most, and an oilseed gives it.
  if (prev.family === "cereal") return ["oil", "soil", "fast"];
  return rest;
}

/**
 * What to sow next spring after the three past years. Only crops named for northern Kazakhstan are advised, each has
 * to pass the break rules, and each option serves a different goal. Inside a goal the crop with the most years without
 * frost wins (in years out of 10), ties by TIE. The goal order is moved only by frost: an option that clearly makes it
 * more often here (2 or more years out of 10) goes before the first one.
 */
export function planNext(historyIds: string[], year: number, ffy: FrostFreeYear[], days: FarmerDays = {}): NextPlan {
  const history = historyIds.map((id) => {
    const c = CROP_BY_ID[id];
    if (!c) throw new Error(`Unknown crop "${id}"`);
    return c;
  });
  const last = history[history.length - 1]!;
  const candidates = CROPS.filter((c) => c.advised && allowedNext(c, history))
    .map((c) => fitOf(c.id, ffy, days))
    .filter((f) => (tenOf(f) ?? 0) >= MIN_TEN);
  const rank = (a: CropFit, b: CropFit) => tenOf(b)! - tenOf(a)! || TIE.indexOf(a.crop.id) - TIE.indexOf(b.crop.id);
  const options: NextOption[] = [];
  for (const goal of goalOrder(history)) {
    const used = new Set(options.map((o) => o.fit.crop.family));
    const pool = candidates.filter((f) => GOAL_FILTER[goal](f.crop) && !used.has(f.crop.family));
    if (goal === "fast") pool.sort((a, b) => tenOf(b)! - tenOf(a)! || a.days! - b.days!);
    else pool.sort(rank);
    if (!pool.length || (goal === "fast" && options.some((o) => o.fit.days! - pool[0]!.days! < FAST_BY_DAYS))) continue;
    options.push({ goal, fit: pool[0]!, water: compareWater(last, pool[0]!.crop), also: goal === "fast" ? [] : pool.slice(1) });
    if (options.length === MAX_OPTIONS) break;
  }
  const best = options.reduce((m, o, i) => (tenOf(o.fit)! > tenOf(options[m]!.fit)! ? i : m), 0);
  if (best > 0 && tenOf(options[best]!.fit)! - tenOf(options[0]!.fit)! >= 2) options.unshift(...options.splice(best, 1));
  return { year, history, repeat: fitOf(last.id, ffy, days), options };
}
