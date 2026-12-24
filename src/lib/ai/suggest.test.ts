import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildOptions } from "@/lib/crops/rotation";
import { frostFreeByYear } from "@/lib/crops/frost";
import type { PowerSeries } from "@/lib/power/types";
import { buildFacts, pickSuggestion } from "./summary";

const series = JSON.parse(readFileSync("public/data/kostanay.json", "utf8")) as PowerSeries;
const ffy = frostFreeByYear(series);

describe("advice line facts (team rule, chosen in code)", () => {
  it("soil priority points to an option that can add nitrogen", () => {
    const opts = buildOptions(["wheat", "wheat", "barley"], "soil", ffy, {});
    const i = pickSuggestion(opts, "soil");
    expect(i).not.toBeNull();
    expect(opts[i!]!.evaluation.legumes.length).toBeGreaterThan(0);
    const f = buildFacts(opts, "1981–2025", "Kostanay", "soil", "en", "kostanay");
    expect(f.suggestion?.option).toBe(f.options[i!]!.title);
    expect(f.suggestion?.reasons).toContain("can add nitrogen to the soil");
  });
  it("water priority only points to an option that needs less water", () => {
    const opts = buildOptions(["wheat", "wheat", "barley"], "water", ffy, {});
    const i = pickSuggestion(opts, "water");
    if (i !== null) expect(opts[i]!.water).toBe("less");
  });
  const ROTATIONS = [
    ["wheat", "pea", "barley"],
    ["wheat", "wheat", "barley"],
    ["wheat", "barley", "pea"],
    ["pea", "wheat", "wheat"],
    ["wheat", "sunflower", "barley"],
    ["wheat", "lentil", "barley"],
  ];
  it("no option puts the same crop or two legumes next to each other (the rotation repeats)", () => {
    for (const cur of ROTATIONS)
      for (const p of ["soil", "water"] as const)
        for (const o of buildOptions(cur, p, ffy, {})) {
          if (!o.change) continue;
          const n = o.cropIds.length;
          const i = o.change.index;
          const to = o.change.to.crop;
          for (const j of [(i - 1 + n) % n, (i + 1) % n]) {
            const nb = o.evaluation.crops[j]!;
            expect(nb.id, `${cur.join("-")} ${p} ${o.kind}`).not.toBe(to.id);
            if (to.group === "legume") expect(nb.group, `${cur.join("-")} ${p} ${o.kind}`).not.toBe("legume");
          }
        }
  });
  it("soil advice puts a legume in, or else is plainly better than now", () => {
    const worst = (o: (typeof opts)[number]) => Math.min(...o.evaluation.fits.map((f) => f.fitsYears ?? Infinity));
    let opts: ReturnType<typeof buildOptions> = [];
    for (const cur of [...ROTATIONS, ["pea", "wheat", "rapeseed"], ["wheat", "wheat", "wheat"], ["pea", "wheat", "flax"]]) {
      opts = buildOptions(cur, "soil", ffy, {});
      const i = pickSuggestion(opts, "soil");
      const gain = opts.filter((o) => o.kind !== "current" && worst(o) > worst(opts[0]!) && (["less", "about the same"].includes(o.water) || worst(opts[0]!) < ffy.length / 2));
      if (i === null) expect(gain, cur.join("-")).toEqual([]);
      else if (opts[i]!.change?.to.crop.group !== "legume") expect(gain, cur.join("-")).toContain(opts[i]);
    }
  });
  it("tells the summary when the current rotation already has a legume", () => {
    const opts = buildOptions(["wheat", "pea", "barley"], "soil", ffy, {});
    expect(buildFacts(opts, "1981–2025", "Kostanay", "soil", "en", "kostanay").suggestion?.currentHasLegume).toBe(true);
    const opts2 = buildOptions(["wheat", "wheat", "barley"], "soil", ffy, {});
    expect(buildFacts(opts2, "1981–2025", "Kostanay", "soil", "en", "kostanay").suggestion?.currentHasLegume).toBe(false);
  });
  it("never suggests the current rotation", () => {
    for (const p of ["soil", "water"] as const) {
      const opts = buildOptions(["pea", "wheat", "barley"], p, ffy, {});
      const i = pickSuggestion(opts, p);
      if (i !== null) expect(opts[i]!.kind).not.toBe("current");
    }
  });
});
