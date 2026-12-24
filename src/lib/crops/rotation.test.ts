import { describe, expect, it } from "vitest";
import type { PowerSeries } from "@/lib/power/types";
import { frostFreeByYear, type FrostFreeYear } from "./frost";
import { CROP_BY_ID, CROPS, SOURCES } from "./crops";
import { allowedNext, fitOf, nextSpring, planNext, type NextPlan } from "./rotation";

const ffy = (lengths: number[]): FrostFreeYear[] =>
  lengths.map((d, i) => ({ year: 2000 + i, lastSpringFrost: 120, firstAutumnFrost: 121 + d, frostFreeDays: d }));

describe("frostFreeByYear", () => {
  it("finds last spring and first autumn frost", () => {
    const days = 365; // 2021
    const tmin: (number | null)[] = Array(days).fill(5);
    tmin[99] = -1; // 10 Apr (doy 100)
    tmin[129] = -2; // 10 May (doy 130): last spring frost
    tmin[269] = -1; // 27 Sep (doy 270): first autumn frost
    tmin[300] = -5;
    const s = { start: "2021-01-01", end: "2021-12-31", tmin, tmax: [], prcp: [] } as unknown as PowerSeries;
    expect(frostFreeByYear(s)).toEqual([{ year: 2021, lastSpringFrost: 130, firstAutumnFrost: 270, frostFreeDays: 139 }]);
  });
  it("counts a year with no spring frost from 1 January and no autumn frost to 31 December", () => {
    const tmin: (number | null)[] = Array(365).fill(5);
    tmin[269] = -1; // only an autumn frost, doy 270
    const s = { start: "2021-01-01", end: "2021-12-31", tmin, tmax: [], prcp: [] } as unknown as PowerSeries;
    expect(frostFreeByYear(s)[0]).toEqual({ year: 2021, lastSpringFrost: null, firstAutumnFrost: 270, frostFreeDays: 269 });
    const warm = { ...s, tmin: Array(365).fill(5) } as unknown as PowerSeries;
    expect(frostFreeByYear(warm)[0]!.frostFreeDays).toBe(365);
  });
  it("skips incomplete years", () => {
    const s = { start: "2021-01-01", end: "2021-12-30", tmin: Array(364).fill(5), tmax: [], prcp: [] } as unknown as PowerSeries;
    expect(frostFreeByYear(s)).toEqual([]);
  });
});

const ids = (p: NextPlan) => p.options.map((o) => o.fit.crop.id);
const plan = (h: string, years = ffy([130, 140, 150]), days = {}) => planNext(h.split(","), 2027, years, days);
const HISTORIES = CROPS.flatMap((a) => CROPS.flatMap((b) => CROPS.map((c) => [a.id, b.id, c.id])));

describe("fitOf", () => {
  it("counts years with the crop's middle days, or the farmer's own", () => {
    const years = ffy([100, 109, 110, 130]);
    expect(fitOf("wheat", years)).toMatchObject({ days: 110, daysSource: "guide", fitsYears: 2 }); // middle of 97–122
    expect(fitOf("wheat", years, { wheat: 100 })).toMatchObject({ days: 100, daysSource: "farmer", fitsYears: 4 });
    expect(fitOf("alfalfa", years).fitsYears).toBeNull(); // perennial, no days
    expect(fitOf("fallow", years, { fallow: 10 }).days).toBeNull();
  });
});

describe("nextSpring", () => {
  it("is next year once the season is over", () => {
    expect([nextSpring("2026-12-20"), nextSpring("2027-03-01"), nextSpring("2027-07-01")]).toEqual([2027, 2027, 2028]);
  });
});

describe("planNext", () => {
  it("gives different tips for different fields, not always pea", () => {
    expect(ids(plan("wheat,wheat,wheat"))).toEqual(["flax", "pea", "buckwheat"]);
    expect(ids(plan("flax,wheat,wheat"))[0]).toBe("rapeseed"); // flax was there within 3 years
    expect(ids(plan("wheat,wheat,pea"))[0]).toBe("wheat"); // grain uses the nitrogen
    expect(ids(plan("wheat,flax,wheat"))[0]).toBe("pea"); // no pulse for three years
    const tips = new Set(HISTORIES.map((h) => ids(plan(h.join()))[0]));
    expect(tips.size).toBeGreaterThanOrEqual(4);
  });
  it("always has something besides pea, from different families, and keeps every break rule", () => {
    for (const h of HISTORIES) {
      const p = plan(h.join());
      expect(p.options.length, h.join()).toBeGreaterThanOrEqual(1);
      expect(ids(p), h.join()).not.toEqual(["pea"]);
      const fam = p.options.map((o) => o.fit.crop.family);
      expect(new Set(fam).size, h.join()).toBe(fam.length);
      for (const c of p.options.flatMap((o) => [o.fit, ...o.also]).map((f) => f.crop)) {
        expect(c.advised, `${h} ${c.id}`).toBe(true);
        expect(allowedNext(c, h.map((id) => CROP_BY_ID[id]!)), `${h} ${c.id}`).toBe(true);
        expect(c.family, h.join()).not.toBe(CROP_BY_ID[h[2]!]!.family);
      }
      const fast = p.options.find((o) => o.goal === "fast");
      if (fast) expect(p.options.every((o) => o === fast || o.fit.days! >= fast.fit.days! + 10), h.join()).toBe(true);
    }
  });
  it("moves up a crop that clearly makes it before frost more often", () => {
    expect(ids(plan("wheat,wheat,wheat", ffy([85, 90, 100, 105, 112])))[0]).toBe("buckwheat"); // flax 1 of 5, buckwheat 5 of 5
  });
  it("does not offer a crop that makes it less than 5 years out of 10", () => {
    expect(ids(plan("wheat,wheat,wheat", ffy([85, 88])))).toEqual(["buckwheat"]);
    expect(ids(plan("wheat,wheat,wheat", ffy([130, 140, 150]), { pea: 165, lentil: 165 }))).not.toContain("pea");
    expect(plan("wheat,wheat,wheat", ffy([60, 65])).options).toEqual([]);
  });
  it("keeps canola away from sunflower for 3 years, and from flax and pulses for one", () => {
    for (const h of ["sunflower,flax,wheat", "wheat,sunflower,wheat", "wheat,wheat,pea", "wheat,wheat,flax"])
      expect(plan(h).options.flatMap((o) => [o.fit, ...o.also]).map((f) => f.crop.id), h).not.toContain("rapeseed");
  });
  it("compares water with last year's crop, and says unknown without a FAO value", () => {
    const water = Object.fromEntries(plan("wheat,wheat,wheat").options.map((o) => [o.fit.crop.id, o.water]));
    expect(water).toEqual({ flax: "unknown", pea: "less", buckwheat: "unknown" });
  });
});

describe("crop table", () => {
  it("has a source for every number of days", () => {
    for (const c of CROPS) if (c.days) expect(SOURCES[c.days.source], c.id).toBeDefined();
  });
});
