import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planNext } from "@/lib/crops/rotation";
import { CROPS } from "@/lib/crops/crops";
import { frostFreeByYear } from "@/lib/crops/frost";
import { CROP_KK, CROP_RU, type Lang } from "@/lib/i18n/format";
import type { PowerSeries } from "@/lib/power/types";
import { cropCase, optionText } from "./plain";
import { buildFacts, checkSummary, isSummaryFacts, systemPrompt } from "./summary";

const ffy = frostFreeByYear(JSON.parse(readFileSync("public/data/kostanay.json", "utf8")) as PowerSeries);
const LANGS: Lang[] = ["en", "ru", "kk"];
/** What a good answer looks like: the facts' own sentences in the asked-for lines. */
const answer = (f: ReturnType<typeof buildFacts>, l: Lang) => {
  const [tip, choose, before] = { en: ["Our tip:", "How to choose:", "Before you decide:"], ru: ["Совет:", "Как выбрать:", "Перед решением:"], kk: ["Кеңес:", "Қалай таңдау керек:", "Шешім алдында:"] }[l] as [string, string, string];
  return [`${tip} ${f.options[0]!.crop}. ${f.options[0]!.why}`, ...f.options.map((o) => `- ${o.crop}: ${o.frost} [${o.sources.join(", ")}]`), `${choose} ${f.options.map((o) => o.crop).join(", ")}.`, `${before} ${f.limits[0]} ${f.firstStep}`].join("\n");
};

describe("facts for the AI summary", () => {
  it("carry the options in order, and an answer built from them passes the check, for every history and language", () => {
    for (const a of ["wheat", "flax", "potato"]) for (const b of ["wheat", "rapeseed", "fallow"]) for (const c of CROPS) for (const lang of LANGS) {
      const plan = planNext([a, b, c.id], 2027, ffy);
      const f = buildFacts(plan, "1981–2025", "Kostanay", lang);
      expect(isSummaryFacts(f)).toBe(true);
      expect(f.options.map((o) => o.isTheTip)).toEqual(f.options.map((_, i) => i === 0));
      expect(checkSummary(answer(f, lang), f), `${a},${b},${c.id} ${lang}`).toEqual([]);
    }
  });
  it("every crop has a name and its cases in Russian and Kazakh", () => {
    for (const c of CROPS) {
      expect(CROP_RU[c.id], c.id).toBeDefined();
      expect(CROP_KK[c.id], c.id).toBeDefined();
      for (const l of ["ru", "kk"] as const) for (const k of ["nom", "gen", "dat"] as const) expect(cropCase(l, c, k), c.id).toMatch(/[а-яёәғқңөұүһі]/i);
      expect(cropCase("kk", c, "abl")).toMatch(/[нт]ан$|[нтд][ае]н$/);
    }
  });
  it("rejects a crop nobody offered, a missing option and a different tip", () => {
    const f = buildFacts(planNext(["wheat", "wheat", "wheat"], 2027, ffy), "1981–2025", "Костанай", "ru");
    const ok = answer(f, "ru");
    expect(checkSummary(`${ok} Ещё можно посеять сою.`, f).join()).toMatch(/not in the facts: со/);
    expect(checkSummary(ok.replace(/гречих\S*/gi, "она"), f).join()).toMatch(/leaves out an option or lists it twice: гречиха/);
    expect(checkSummary(ok.replace("9 лет из 10, как", "10 лет из 10, как"), f).join()).toMatch(/odds for лён/);
    expect(checkSummary(ok.replace(/^Совет:.*$/m, "Совет: посейте горох."), f).join()).toMatch(/does not name the tip/);
    expect(checkSummary(`${ok} If важно, take её.`, f).join()).toMatch(/English words: If, take/);
    // Everyday words that only look like crops.
    expect(checkSummary(`${ok} Это просто, а поле ленту не любит.`, f)).toEqual([]);
  });
  it("the prompt names no crop itself, so the model cannot copy one", () => {
    for (const l of LANGS) expect(systemPrompt(l)).not.toMatch(/\b(pea|wheat|flax|lentil|buckwheat)\b|горох|пшениц|бұршақ/i);
  });
  it("gives each option its own reason", () => {
    for (const l of LANGS) {
      const plan = planNext(["wheat", "wheat", "wheat"], 2027, ffy);
      expect(new Set(plan.options.map((o) => optionText(l, o, plan).goal)).size).toBe(3);
    }
  });
});
