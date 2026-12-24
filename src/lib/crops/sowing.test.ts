import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PowerSeries } from "@/lib/power/types";
import { bestSowing, frostFreeByYear, sowingCheck, type FrostFreeYear } from "./frost";

const year = (y: number, lastSpringFrost: number | null, firstAutumnFrost: number | null): FrostFreeYear => ({
  year: y,
  lastSpringFrost,
  firstAutumnFrost,
  frostFreeDays: (firstAutumnFrost ?? 366) - (lastSpringFrost ?? 0) - 1,
});

describe("sowingCheck", () => {
  const ffy = [year(2001, 130, 260), year(2002, 150, 250), year(2003, null, null), year(2004, 120, 200)];

  it("marks a frost on or after the sowing day as spring, within the crop's days as autumn", () => {
    // Sow on day 140, 100 days: growing days 140–239.
    expect(sowingCheck(ffy, 140, 100)).toEqual([
      { year: 2001, frost: null },
      { year: 2002, frost: "spring" },
      { year: 2003, frost: null },
      { year: 2004, frost: "autumn" },
    ]);
  });

  it("counts the sowing day and the crop's last day, not the harvest day after it", () => {
    expect(sowingCheck([year(2001, 130, 260)], 130, 50)[0]!.frost).toBe("spring");
    // 129 frost-free days (131–259): a 129-day crop fits, a 130-day crop meets the frost on day 260.
    expect(sowingCheck([year(2001, 130, 260)], 131, 130)[0]!.frost).toBe("autumn");
    expect(sowingCheck([year(2001, 130, 260)], 131, 129)[0]!.frost).toBeNull();
  });
});

describe("sowingCheck agrees with the frost-free season (and the rotation check) on the cached NASA POWER data", () => {
  // Sown the day after the last spring frost, a crop of exactly frost-free days fits (as in rotation.ts); one more day does not.
  for (const id of ["astana", "kokshetau", "kostanay", "petropavl"]) {
    it(id, () => {
      const s = JSON.parse(readFileSync(new URL(`../../../public/data/${id}.json`, import.meta.url), "utf8")) as PowerSeries;
      const ffy = frostFreeByYear(s).filter((y) => y.lastSpringFrost !== null && y.firstAutumnFrost !== null);
      expect(ffy.length).toBeGreaterThan(40);
      for (const y of ffy) {
        const sow = y.lastSpringFrost! + 1;
        expect(sowingCheck([y], sow, y.frostFreeDays)[0]!.frost, `${y.year}`).toBeNull();
        expect(sowingCheck([y], sow, y.frostFreeDays + 1)[0]!.frost, `${y.year}`).toBe("autumn");
        expect(sowingCheck([y], y.lastSpringFrost!, 1)[0]!.frost, `${y.year}`).toBe("spring");
      }
    });
  }
});

describe("bestSowing with a very long variety", () => {
  const years: FrostFreeYear[] = [140, 150, 160].map((d, i) => ({ year: 2000 + i, lastSpringFrost: 130, firstAutumnFrost: 131 + d, frostFreeDays: d }));
  it("never counts a date that failed in every year as nearly as good", () => {
    for (const days of [150, 160]) {
      const b = bestSowing(years, days)!;
      for (let d = b.from; d <= b.to; d++) expect(sowingCheck(years, d, days).some((y) => y.frost === null), `${days} days, day ${d}`).toBe(true);
    }
    expect(bestSowing(years, 190)!.ok).toBe(0);
  });
});
