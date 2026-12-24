import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PowerSeries } from "@/lib/power/types";
import { rankHigherIsWorse } from "./rank";
import { markerPosition, riskPosition, valueScale, ZONES, zoneOf } from "./risk";
import { summarizeSeason } from "./threats";

const load = (id: string) => JSON.parse(readFileSync(new URL(`../../../public/data/${id}.json`, import.meta.url), "utf8")) as PowerSeries;

describe("risk diagram positions", () => {
  it("zone edges come from the level cut-offs", () => {
    expect(ZONES.watchFrom).toBeCloseTo(0.75);
    expect(ZONES.unusualFrom).toBeCloseTo(0.9);
  });

  it("edges are inclusive, like the level rule", () => {
    // 1 of 10 as bad or worse = share 0.1 = unusual; 3 of 12 = 0.25 = watch.
    const past10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const r10 = rankHigherIsWorse(10, past10);
    expect(r10.level).toBe("unusual");
    expect(zoneOf(riskPosition(r10))).toBe("unusual");
    const past12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const r12 = rankHigherIsWorse(10, past12);
    expect(r12.level).toBe("watch");
    expect(zoneOf(riskPosition(r12))).toBe("watch");
  });

  // Every season at every cached place: the drawn zone always matches the level word.
  for (const id of ["astana", "kokshetau", "kostanay", "petropavl"]) {
    it(`${id}: zone matches level for every season and threat`, () => {
      const s = load(id);
      const years = summarizeSeason(s)!.years;
      for (const y of years) {
        for (const th of summarizeSeason(s, y)!.threats) {
          expect(zoneOf(riskPosition(th.ranking))).toBe(th.ranking.level);
          const m = markerPosition(th.ranking);
          expect(m).toBeGreaterThanOrEqual(0);
          expect(m).toBeLessThanOrEqual(1);
          expect(zoneOf(m)).toBe(th.ranking.level);
          // The drawn scale is in the measure's own units: ordered edges, and the mark in the zone its word names.
          const v = valueScale(th);
          expect(v.watchFrom).toBeLessThanOrEqual(v.unusualFrom);
          expect(v.usual).toBeLessThanOrEqual(v.watchFrom);
          const zone = v.marker >= v.unusualFrom ? "unusual" : v.marker >= v.watchFrom ? "watch" : "normal";
          expect(zone).toBe(th.ranking.level);
        }
      }
    });
  }

  it("Kostanay 2026 is normal on all three, 1998 is watch / unusual / unusual", () => {
    const s = load("kostanay");
    const old = (x: NonNullable<ReturnType<typeof summarizeSeason>>) => x.threats.filter((t) => ["dry", "frost", "soil"].includes(t.id));
    const now = summarizeSeason(s, 2026)!;
    expect(old(now).map((t) => t.ranking.asBadOrWorse)).toEqual([34, 45, 34]);
    expect(old(now).map((t) => t.ranking.level)).toEqual(["normal", "normal", "normal"]);
    expect(riskPosition(old(now)[1]!.ranking)).toBe(0);
    const y98 = summarizeSeason(s, 1998)!;
    expect(old(y98).map((t) => t.ranking.level)).toEqual(["watch", "unusual", "unusual"]);
    expect(old(y98).map((t) => t.ranking.asBadOrWorse)).toEqual([10, 3, 4]);
  });
});
