/**
 * Crop properties used for "What to sow" and "When to sow". Every value has a source tag.
 * null = no source we read lists it. It is never filled with a guess.
 * Checked against the source pages on 2026-12-24. Tags of dropped sources (C2, C4) are not reused.
 */

export type SourceTag = "C1" | "C3" | "C5" | "C6" | "C7" | "C8" | "C9" | "K1";

export const SOURCES: Record<SourceTag, { title: string; url: string; read: string }> = {
  C1: {
    title: "FAO, Irrigation Water Management Training Manual No. 3, Ch. 2, Table 4 (total growing period) and Table 5 (seasonal crop water need)",
    url: "https://www.fao.org/4/s2022e/s2022e02.htm",
    read: "2026-12-24",
  },
  C3: {
    title: "Government of Saskatchewan, Green Manuring with Legumes, Table 1 (nitrogen contribution of legumes)",
    url: "https://www.saskatchewan.ca/business/agriculture-natural-resources-and-industry/agribusiness-farmers-and-ranchers/crops-and-irrigation/soils-fertility-and-nutrients/green-manuring-with-legumes",
    read: "2026-12-24",
  },
  C5: {
    title: "Government of Saskatchewan, Varieties of Grain Crops 2026, p. 10, Relative Maturity (days from seeding to maturity)",
    url: "https://saskwheat.ca/wp-content/uploads/2026/02/2026-Varieties-of-Grain-Crops.pdf",
    read: "2026-12-24",
  },
  C6: {
    title: "Government of Saskatchewan, Organic Crop Production: Disease Management (breaks between related crops)",
    url: "https://www.saskatchewan.ca/business/agriculture-natural-resources-and-industry/agribusiness-farmers-and-ranchers/crops-and-irrigation/organic-crops/organic-crop-production-disease-management",
    read: "2026-12-24",
  },
  C7: {
    title: "SK Oilseeds (Saskatchewan), Crop Rotation (flax)",
    url: "https://saskoilseeds.com/resource/crop-rotation/",
    read: "2026-12-24",
  },
  C8: {
    title: "Field Crop News (Ontario Ministry of Agriculture), Buckwheat",
    url: "https://fieldcropnews.com/2025/10/buckwheat/",
    read: "2026-12-24",
  },
  C9: {
    title: "Canola Council of Canada, Crop rotation (wait period before canola)",
    url: "https://www.canolacouncil.org/canola-encyclopedia/field-characteristics/crop-rotation/",
    read: "2026-12-24",
  },
  K1: {
    title: "FAO, Conservation Agriculture in practice: Kazakhstan (crops for rotations in the north)",
    url: "https://www.fao.org/conservation-agriculture/in-practice/kazakhstan/en",
    read: "2026-12-24",
  },
};

export type Range = readonly [number, number];

/** How the crop list is grouped on screen. */
export type CropGroup = "cereal" | "oilseed" | "legume" | "other" | "fallow";
/** Plant family, for the breaks between related crops: relatives share diseases [C6]. */
export type Family = "cereal" | "brassica" | "flax" | "aster" | "legume" | "buckwheat" | "potato" | "beet" | "fallow";

export interface Crop {
  id: string;
  name: string;
  group: CropGroup;
  family: Family;
  /**
   * Days from sowing to maturity. Saskatchewan's own varieties [C5] where it lists the crop (a short, cold season),
   * else Ontario [C8] or FAO's rough world guide [C1].
   */
  days: { range: Range; source: "C1" | "C5" | "C8" } | null;
  /** Seasonal water need of a fully irrigated crop, mm [C1]. Only for comparing crops with each other. */
  waterMm: Range | null;
  /** Nitrogen fixed symbiotically, kg N/ha, and share of plant N from the air [C3]. */
  nFixKgHa: Range | null;
  nFromAirPct: number | null;
  /** Named for rotations in northern Kazakhstan (wheat, or a crop FAO names there [K1]). Only these are ever advised. */
  advised: boolean;
  notes?: string;
}

const c5 = (a: number, b: number) => ({ range: [a, b] as const, source: "C5" as const });
const fao = (a: number, b: number) => ({ range: [a, b] as const, source: "C1" as const });
const no = { nFixKgHa: null, nFromAirPct: null } as const;

export const CROPS: readonly Crop[] = [
  { id: "wheat", name: "Spring wheat", group: "cereal", family: "cereal", days: c5(97, 122), waterMm: [450, 650], ...no, advised: true, notes: "Bread wheat. FAO lists wheat, barley and oats in one row for water." },
  { id: "barley", name: "Barley", group: "cereal", family: "cereal", days: c5(80, 110), waterMm: [450, 650], ...no, advised: false },
  { id: "oats", name: "Oats", group: "cereal", family: "cereal", days: c5(84, 115), waterMm: [450, 650], ...no, advised: true },
  { id: "triticale", name: "Triticale", group: "cereal", family: "cereal", days: c5(105, 131), waterMm: null, ...no, advised: false },
  { id: "buckwheat", name: "Buckwheat", group: "cereal", family: "buckwheat", days: { range: [70, 90], source: "C8" }, waterMm: null, ...no, advised: true, notes: "Not a true cereal, so it is its own family. Very sensitive to frost, and to heat and dry weather in flower [C5]." },
  { id: "millet", name: "Millet", group: "cereal", family: "cereal", days: fao(105, 140), waterMm: [450, 650], ...no, advised: false, notes: "FAO water need is from the shared sorghum/millet row." },
  { id: "sorghum", name: "Sorghum", group: "cereal", family: "cereal", days: fao(120, 130), waterMm: [450, 650], ...no, advised: false, notes: "Grain sorghum. FAO names only forage sorghum for northern Kazakhstan [K1]." },
  { id: "maize", name: "Maize (grain)", group: "cereal", family: "cereal", days: fao(125, 180), waterMm: [500, 800], ...no, advised: false },

  { id: "flax", name: "Flax", group: "oilseed", family: "flax", days: c5(95, 125), waterMm: null, ...no, advised: true },
  { id: "rapeseed", name: "Canola (rapeseed)", group: "oilseed", family: "brassica", days: c5(95, 125), waterMm: null, ...no, advised: true, notes: "Argentine canola (Brassica napus) row." },
  { id: "sunflower", name: "Sunflower", group: "oilseed", family: "aster", days: c5(95, 120), waterMm: [600, 1000], ...no, advised: true, notes: "Early types; standard types need 110–140 days [C5]." },
  { id: "mustard", name: "Mustard", group: "oilseed", family: "brassica", days: c5(80, 110), waterMm: null, ...no, advised: false },
  { id: "safflower", name: "Safflower", group: "oilseed", family: "aster", days: c5(116, 140), waterMm: null, ...no, advised: false },

  { id: "pea", name: "Field pea", group: "legume", family: "legume", days: c5(90, 98), waterMm: [350, 500], nFixKgHa: [2, 200], nFromAirPct: 80, advised: true, notes: "Medium 90 days, plus 3–4 days for each later rating (two ratings) [C5]." },
  { id: "lentil", name: "Lentil", group: "legume", family: "legume", days: c5(100, 110), waterMm: null, nFixKgHa: [10, 150], nFromAirPct: 80, advised: true },
  { id: "chickpea", name: "Chickpea", group: "legume", family: "legume", days: c5(110, 120), waterMm: null, ...no, advised: false },
  { id: "faba", name: "Faba bean", group: "legume", family: "legume", days: c5(104, 107), waterMm: null, nFixKgHa: [178, 300], nFromAirPct: 90, advised: false },
  { id: "bean", name: "Dry bean", group: "legume", family: "legume", days: c5(100, 110), waterMm: [300, 500], ...no, advised: false },
  { id: "soybean", name: "Soybean", group: "legume", family: "legume", days: c5(118, 128), waterMm: [450, 700], ...no, advised: false },
  { id: "alfalfa", name: "Alfalfa (hay)", group: "legume", family: "legume", days: null, waterMm: [800, 1600], nFixKgHa: [114, 300], nFromAirPct: 80, advised: false, notes: "Perennial: it stays in the field for years, so days to harvest do not apply." },

  { id: "potato", name: "Potato", group: "other", family: "potato", days: fao(105, 145), waterMm: [500, 700], ...no, advised: false },
  { id: "sugarbeet", name: "Sugar beet", group: "other", family: "beet", days: fao(160, 230), waterMm: [550, 750], ...no, advised: false },
  { id: "fallow", name: "Fallow (no crop)", group: "fallow", family: "fallow", days: null, waterMm: null, ...no, advised: false },
];

export const CROP_GROUPS: readonly CropGroup[] = ["cereal", "oilseed", "legume", "other", "fallow"];

export const CROP_BY_ID: Record<string, Crop> = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export const mid = (r: Range) => (r[0] + r[1]) / 2;

/** Days from sowing to maturity of a middling variety: the middle of the source's range, so neither the fastest nor the slowest. */
export const typicalDays = (c: Crop): number | null => (c.days ? Math.round(mid(c.days.range)) : null);
