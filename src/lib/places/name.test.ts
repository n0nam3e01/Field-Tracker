import { describe, expect, it } from "vitest";
import { cleanPlaceName } from "./name";
import { findSettlements, type Settlement } from "./search";

describe("place name from a shared link", () => {
  it("keeps Russian and Kazakh letters and drops markup", () => {
    expect(cleanPlaceName("Фёдоровка")).toBe("Фёдоровка");
    expect(cleanPlaceName("Қостанай")).toBe("Қостанай");
    expect(cleanPlaceName("<b>Есиль</b> 2")).toBe("bЕсильb 2");
    expect(cleanPlaceName(null)).toBe("");
  });
});

describe("findSettlements", () => {
  const P = (id: number, en: string, ru: string): Settlement => ({ id, en, ru, kk: ru, lat: 53, lon: 63, region: "kostanay" });
  const places = [P(1, "Fedorovka", "Фёдоровка"), P(2, "Akmurza", "Akmurza"), P(3, "Kostanay", "Костанай")];
  it("finds a village listed only in Latin letters", () => {
    expect(findSettlements(places, "Акмурза")).toEqual({ places: [places[1]], exact: true });
  });
  it("ignores the word for village", () => {
    expect(findSettlements(places, "село Фёдоровка").places).toEqual([places[0]]);
    expect(findSettlements(places, "с. Костанай").places).toEqual([places[2]]);
  });
  it("offers near misses as not exact", () => {
    expect(findSettlements(places, "Федаровка")).toEqual({ places: [places[0]], exact: false });
    expect(findSettlements(places, "Ыыыыыы")).toEqual({ places: [], exact: true });
  });
});
