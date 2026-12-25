import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import { summarizeSeason } from "@/lib/indices/threats";
import type { PowerSeries } from "@/lib/power/types";
import { Pitch, type PitchFacts } from "./Pitch";

export const metadata: Metadata = {
  title: "Field Tracker: о проекте",
  description: "Что показывает Field Tracker, для кого он сделан, откуда данные и что будет дальше.",
};

/** Built once, from the same saved NASA POWER file and the same functions as the app, so the numbers never differ from it. */
export const dynamic = "force-static";

async function facts(): Promise<PitchFacts> {
  const series = JSON.parse(await readFile(join(process.cwd(), "public/data/kostanay.json"), "utf8")) as PowerSeries;
  const summary = summarizeSeason(series);
  if (!summary) throw new Error("No complete season in public/data/kostanay.json.");
  return { summary, dataEnd: series.end };
}

export default async function PitchPage() {
  return <Pitch {...await facts()} />;
}
