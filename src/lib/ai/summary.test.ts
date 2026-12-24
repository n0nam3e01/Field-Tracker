import { describe, expect, it } from "vitest";
import { buildFixedParts, checkSummary, joinDigitGroups, type SummaryFacts } from "./summary";
import { daysWord, plural } from "@/lib/i18n/format";

const facts: SummaryFacts = {
  language: "en",
  place: "Near Kostanay",
  weatherPeriod: "1981–2025",
  nextSpring: 2027,
  options: [
    { crop: "flax", isTheTip: true, history: null, why: "Some grain diseases stay in the straw.", frost: "Flax makes it before frost 9 years out of 10.", water: null, caution: null, chooseIf: "If the field is tired of grain, take flax.", sources: ["NASA POWER", "C6"] },
  ],
  sow: "Sow flax in spring 2027.",
  before: "Talk to an agronomist.",
  firstStep: "Try flax on one field first in 2027.",
  ...buildFixedParts(),
};
const good = "Our tip: flax in 2027.\n- flax: 9 years out of 10 [NASA POWER, C6].";

describe("checkSummary", () => {
  it("passes a summary that only reuses numbers, crops and sources from the facts", () => {
    expect(checkSummary(good, facts)).toEqual([]);
    expect(checkSummary(good.replace(", C6]", "; C6, C3]"), facts)).toEqual([]);
  });
  it("rejects a new number, a new crop, a link and an unknown source", () => {
    expect(checkSummary(good + " Yield up 15%.", facts)[0]).toMatch(/numbers not in the facts: 15/);
    expect(checkSummary(good + " Or sow peas.", facts)[0]).toMatch(/crop that is not in the facts: peas/);
    const p = checkSummary(good + " See [Wikipedia] and https://example.com", facts).join(" ");
    expect(p).toMatch(/web link/);
    expect(p).toMatch(/unknown sources: Wikipedia/);
  });
  it("rejects wrong odds, odds in words, a turned tip, promises and a lost option line", () => {
    expect(checkSummary(good.replace("9 years", "8 years"), facts).join()).toMatch(/wrong or no odds for flax/);
    expect(checkSummary(good.replace("9 years", "6 years"), facts).join()).toMatch(/not in the facts: 6/); // C6 is a tag, not a number
    expect(checkSummary(good.replace("9 years out of 10", "nine years out of ten"), facts).join()).toMatch(/words instead of digits/);
    expect(checkSummary(good + " You will earn more.", facts).join()).toMatch(/yield or money/);
    expect(checkSummary(good.replace("flax in", "canola, not flax, in"), facts).join()).toMatch(/does not name the tip/);
    expect(checkSummary(good.split("\n")[0]!, facts).join()).toMatch(/leaves out an option/);
  });
  it("rejects an empty answer", () => {
    expect(checkSummary("  ", facts)).toEqual(["is empty"]);
  });
  it("joins digit groups written with a space, so 1 000 counts as 1000", () => {
    expect(joinDigitGroups("600-1 000 мм")).toBe("600-1000 мм");
    expect(joinDigitGroups("41 из 45 лет")).toBe("41 из 45 лет");
  });
  it("keeps the source tags the same in all languages", () => {
    expect(buildFixedParts("ru").sources).toEqual(buildFixedParts("en").sources);
  });
});

describe("plural", () => {
  it("picks Russian forms by the last digits", () => {
    expect([1, 2, 5, 11, 21, 22, 25].map((n) => daysWord("ru", n))).toEqual(["день", "дня", "дней", "дней", "день", "дня", "дней"]);
    expect(plural("en", 1, ["year", "years"])).toBe("year");
    expect(plural("en", 2, ["year", "years"])).toBe("years");
  });
});
