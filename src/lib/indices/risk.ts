import { CUTOFFS, median, type Level, type Ranking } from "./rank";
import { LOWER_IS_WORSE, type ThreatResult } from "./threats";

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

export interface ValueScale {
  /** All 0–1, left = mildest season on record, right = harshest. */
  marker: number;
  usual: number;
  watchFrom: number;
  unusualFrom: number;
}

/**
 * The scale drawn on screen, in the measure's own units, so a value close to the usual one is drawn close to it (62 %
 * next to a usual 61 %). The zones start at the values where the level words start: the mildest value among the worst
 * 25% and 10% of the other seasons. The mark is kept in the zone of its level word when ties or gaps blur the edge.
 */
export function valueScale(th: ThreatResult): ValueScale {
  const sign = LOWER_IS_WORSE[th.id] ? -1 : 1;
  const cur = th.ranking.value * sign;
  const others = th.history.map((h) => h.value * sign).sort((a, b) => a - b);
  others.splice(others.indexOf(cur), 1);
  const lo = Math.min(cur, others[0]!);
  const span = Math.max(cur, others[others.length - 1]!) - lo || 1;
  const pos = (v: number) => (v - lo) / span;
  const edge = (share: number) => pos(others.find((v) => others.filter((o) => o >= v).length / others.length <= share) ?? lo + span);
  // The place's own middle value over all its seasons, the same for every year shown.
  const usual = pos(median(th.history.map((h) => h.value)) * sign);
  const watchFrom = Math.min(Math.max(edge(CUTOFFS.watch), usual), 0.96);
  const unusualFrom = Math.min(Math.max(edge(CUTOFFS.unusual), watchFrom + 0.01), 0.98);
  const [from, to] = th.ranking.level === "unusual" ? [unusualFrom, 1] : th.ranking.level === "watch" ? [watchFrom, unusualFrom - 0.005] : [0, watchFrom - 0.005];
  return { marker: Math.min(Math.max(pos(cur), from), to), usual, watchFrom, unusualFrom };
}
