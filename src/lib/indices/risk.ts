import { CUTOFFS, type Level, type Ranking } from "./rank";

/**
 * Where a season sits on the risk diagram, from 0 (milder than every other season here) to 1 (as bad as or worse
 * than none of them, i.e. the worst on record). Made only from the existing ranking; nothing new is computed.
 */
export function riskPosition(r: Ranking): number {
  return 1 - r.asBadOrWorse / r.pastCount;
}

/**
 * Zone edges on the same 0–1 scale, taken from the level cut-offs, so the drawn zones and the level words always
 * agree: "unusual" = worst 10% of other seasons, "watch" = worst 25%.
 */
export const ZONES = { watchFrom: 1 - CUTOFFS.watch, unusualFrom: 1 - CUTOFFS.unusual } as const;

/** Zone of a position, with inclusive edges (same rule as rankHigherIsWorse: share <= cut-off). */
export function zoneOf(position: number): Level {
  // A small tolerance so 1 - 0.1 and 1 - k/n compare the same way the share does.
  const eps = 1e-9;
  if (position >= ZONES.unusualFrom - eps) return "unusual";
  if (position >= ZONES.watchFrom - eps) return "watch";
  return "normal";
}

/**
 * Marker position kept inside the zone of the ranking's level, so the marker can never sit in a zone that
 * disagrees with the word next to it (the level always comes from the ranking, not from the drawing).
 */
export function markerPosition(r: Ranking): number {
  const p = riskPosition(r);
  const [lo, hi] = r.level === "unusual" ? [ZONES.unusualFrom, 1] : r.level === "watch" ? [ZONES.watchFrom, ZONES.unusualFrom] : [0, ZONES.watchFrom];
  const pad = 0.004;
  return Math.min(Math.max(p, lo + (r.level === "normal" ? 0 : pad)), hi - (r.level === "unusual" ? 0 : pad));
}
