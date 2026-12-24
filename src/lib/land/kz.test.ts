import { describe, expect, it } from "vitest";
import { erodedArableShare, PLACE_REGION, REGION_LAND } from "./kz";

describe("official land figures", () => {
  it("match the rows of Table 5.4 in the 2022 national report", () => {
    // data/land/README.md: "Акмолинская 571,6 562 9,6 - 352,2 351,3 0,9 - 317,9 34,3" etc.
    const a = REGION_LAND.akmola, k = REGION_LAND.kostanay, n = REGION_LAND["north-kazakhstan"];
    expect([a.erodedAgri, a.erodedAgriWater, a.erodedAgriWind, a.erodedArable, a.erodedArableSlight, a.erodedArableStrong]).toEqual([571.6, 562, 9.6, 352.2, 317.9, 34.3]);
    expect([k.erodedAgri, k.erodedAgriWater, k.erodedAgriWind, k.erodedArable, k.erodedArableSlight, k.erodedArableStrong]).toEqual([769.9, 158.7, 611.2, 93.5, 77.5, 16]);
    expect([n.erodedAgri, n.erodedAgriWater, n.erodedArable, n.erodedArableSlight, n.erodedArableStrong]).toEqual([56, 56, 28, 23.7, 4.3]);
  });
  it("parts add up to the totals", () => {
    for (const r of Object.values(REGION_LAND)) {
      expect(Math.round((r.erodedAgriWater + r.erodedAgriWind) * 10) / 10).toBe(r.erodedAgri);
      expect(Math.round((r.erodedArableSlight + r.erodedArableStrong) * 10) / 10).toBe(r.erodedArable);
    }
  });
  it("computes the eroded share of arable land only where the report gives arable area", () => {
    expect(erodedArableShare(REGION_LAND.akmola)).toBe(5.8); // 352.2 / 6087.5
    expect(erodedArableShare(REGION_LAND["north-kazakhstan"])).toBe(0.6); // 28 / 4959.5
    expect(erodedArableShare(REGION_LAND.kostanay)).toBeNull();
  });
  it("maps every demo place to a region", () => {
    expect(Object.keys(PLACE_REGION).sort()).toEqual(["astana", "kokshetau", "kostanay", "petropavl"]);
  });
});
